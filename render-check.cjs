const {chromium,devices}=require('playwright');
const portable=require('@sparticuz/chromium');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const scenes={
 portrait:{x:4.7,z:1.55,yaw:-2.23,pitch:-.028,pov:1},
 pavers:{x:1.3,z:4.9,yaw:.55,pitch:-.47,pov:1},
 facade:{x:7.13,z:.7,yaw:-1.6,pitch:-.055,pov:1},
 grazing:{x:7.3,z:4.6,yaw:-.16,pitch:-.025,pov:1},
 roof:{x:5.7,z:3.3,yaw:-1.35,pitch:.56,pov:1},
 doorway:{x:0,z:-16,yaw:Math.PI,pitch:-.03,pov:3}
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await portable.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const focus=process.env.OATH_RENDER_FOCUS?.split(',')??Object.keys(scenes);
const modes=process.env.OATH_RENDER_MODES?.split(',')??['balanced','low','high'];
const errors=[];const old=process.env.OATH_BASELINE;const current=path.resolve('dist/oath-of-iron.html');const out=process.env.OATH_ARTIFACTS;
if(out)fs.mkdirSync(out,{recursive:true});
try{
 for(const [which,url] of [...(old?[['baseline',old]]:[]),['current',current]])for(const setting of modes){
  if(setting==='high'&&which==='baseline')continue;
  const c=await b.newContext(setting==='low'?{...devices['iPhone 13'],deviceScaleFactor:1,offline:true}:{viewport:{width:960,height:600},offline:true,deviceScaleFactor:1});
  const p=await c.newPage();p.on('pageerror',err=>errors.push(err.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  for(const [name,state] of Object.entries(scenes)){
   if(!focus.includes(name))continue;
   if(setting==='low'&&name!=='portrait'&&name!=='pavers')continue;
   if(setting==='high'&&name!=='roof')continue;
   await p.goto(pathToFileURL(url).href+'#perf');
   await p.evaluate(({state,setting})=>{
    localStorage.setItem('oath-graphics',setting);
    localStorage.setItem('oath-of-iron-demo-v1',JSON.stringify({stage:'done',outcome:'proof',chapter:{phase:'meet',order:true,manuscript:false,evidence:false},blade:true,...state}));
   },{state,setting});
   await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();await p.waitForFunction(()=>window.oathPerf?.samples?.length>=6);
   const v=await p.evaluate(()=>({mode:window.oathPerf.mode,calls:window.oathPerf.calls,width:window.oathPerf.width,height:window.oathPerf.height,nearRig:window.oathPerf.nearRig??null}));
   assert.equal(v.mode,setting);assert.ok(v.calls>0);
   if(which==='current'&&name==='portrait'&&setting==='low')assert.equal(v.nearRig,'Лоренц');
   console.log(which,name,setting,JSON.stringify(v));
   if(out)await p.screenshot({path:path.join(out,which+'-'+name+'-'+setting+'.png')});
  }
  await c.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Offline rendering: all tiers, iPhone viewport, close rig, facades, roof and portals; no page or shader errors.');
}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
