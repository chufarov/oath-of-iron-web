const {chromium}=require('playwright');
const portable=require('@sparticuz/chromium');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const state=[['tavern-through',0,13,0,1],['tavern-back',0,13,Math.PI,1],['store-back',0,-16,0,1],['store-front',0,-16,Math.PI,1],['store-side',2.4,-16,-Math.PI/2,1],['store-front-third',0,-16,Math.PI,3]];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await portable.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const base=pathToFileURL(path.resolve(process.env.OATH_CURRENT||'dist/oath-of-iron.html')).href;
 const output=process.env.OATH_ARTIFACTS;
 if(output)fs.mkdirSync(output,{recursive:true});
 const images=new Map();
 for(const [name,x,z,yaw,pov] of state)for(const mode of ['noocclusion','cull']){
  const c=await b.newContext({viewport:{width:720,height:540},offline:true,deviceScaleFactor:1});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.addInitScript(({x,z,yaw,pov})=>{
   localStorage.setItem('oath-graphics','balanced');
   localStorage.setItem('oath-of-iron-demo-v1',JSON.stringify({stage:'host',outcome:null,x,z,yaw,pov,pitch:-.03,blade:true}));
   let active=0,stamp=0;
   const raf=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=cb=>raf(()=>{
    const running=document.getElementById('hud')?.hidden===false&&document.getElementById('veil')?.hidden===true;
    if(running&&++active>16)return;
    stamp+=1000/60;cb(stamp);
   });
  },{x,z,yaw,pov});
  await p.goto(base+'#perf'+(mode==='noocclusion'?',noocclusion':''));
  await p.getByRole('button',{name:'Продолжить путь',exact:true}).evaluate(el=>el.click());
  await p.waitForFunction(()=>window.oathPerf?.samples?.length>=12,null,{polling:50});
  const cdp=await c.newCDPSession(p);
  const image=await cdp.send('Page.captureScreenshot');
  images.set(name+':'+mode,image.data);
  if(output)fs.writeFileSync(path.join(output,name+'-'+mode+'.png'),Buffer.from(image.data,'base64'));
  console.log(name,mode,await p.evaluate(()=>({calls:oathPerf.calls,zone:oathPerf.occlusionZone,occluded:oathPerf.occluded,portals:oathPerf.openPortals})));
  assert.deepEqual(errors,[]);await c.close();
 }
 const diff=await b.newPage();
 for(const [name] of state){
  const result=await diff.evaluate(async([before,after])=>{
   const read=async s=>{const img=new Image();img.src='data:image/png;base64,'+s;await img.decode();
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    return g.getImageData(0,0,c.width,c.height).data;
   };
   const [a,b]=await Promise.all([read(before),read(after)]);let found=0,max=0;
   for(let i=0;i<a.length;i+=4){
    const err=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(err>2)found++;if(err>max)max=err;
   }
   return {changedPixels:found,max,ratio:found/(a.length/4)};
  },[images.get(name+':noocclusion'),images.get(name+':cull')]);
  console.log(name,JSON.stringify(result));
  assert.ok(result.ratio<.001,name+': visible pixels changed beyond tolerance');
 }
 await diff.close();
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
