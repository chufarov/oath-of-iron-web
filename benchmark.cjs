/* Compare two standalone offline builds; run from repo root: npm ci && node benchmark.cjs */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const tavern='У чёрного кабана',warehouse='Старый склад',prologue='Долг трактирщика';
const fixed=(x,z,yaw,place,note)=>({state:{x,z,yaw,pitch:-.03,pov:1,stage:'host',outcome:null},place,quest:prologue,zone:place===tavern?'tavern-back':'warehouse',note});
const scenes={
 room:{state:{x:0,z:13,yaw:0,pov:1,stage:'host',outcome:null},place:'У чёрного кабана',quest:'Долг трактирщика'},
 market:{state:{x:1,z:4,yaw:0,pov:3,stage:'host',outcome:null},place:'Вальденбург · рынок',quest:'Долг трактирщика',zone:'street'},
 chapter:{state:{x:3.2,z:-4,yaw:-.31,pov:3,stage:'done',outcome:'proof',proof:true,chapter:{phase:'meet',order:true,manuscript:false,evidence:false,outcome:null}},place:'Вальденбург · рынок',quest:'Чернила и кровь'}
,
 'tavern-wall':fixed(0,13,0,tavern,'Bedroom toward the aligned doorways; most exterior sectors are behind the walls.'),
 'tavern-back':fixed(0,13,Math.PI,tavern,'Bedroom looking into the closed back wall, away from the doorways.'),
 'warehouse-back':fixed(0,-16,0,warehouse,'Warehouse looking into the closed back wall at z≈−20.4.'),
 'warehouse-front':fixed(0,-16,Math.PI,warehouse,'Same origin and FOV looking out through the front street doorway.'),
 'warehouse-side':fixed(2.4,-16,-Math.PI/2,warehouse,'Warehouse looking east through the side opening.')
};
const suites={
 standard:['room','market','chapter'],
 occlusion:['tavern-wall','tavern-back','warehouse-back','warehouse-front','warehouse-side','market']
};
const numericMetrics=['fps','p50','p95','calls','triangles','drawMs','geometries','geometryBytes','textureCount','jsHeapUsedBytes','occluded','openPortals'];
function positiveInt(value,fallback,name,max=Infinity){
 if(value===undefined||value==='')return fallback;
 const n=Number(value);
 assert(Number.isSafeInteger(n)&&n>0&&n<=max,name+' must be an integer in 1..'+max);
 return n;
}
function list(value,fallback,allowed,name){
 const out=value===undefined||value===''?fallback:value.split(',').map(s=>s.trim());
 assert(out.length&&out.every(x=>allowed.includes(x))&&new Set(out).size===out.length,name+' must contain distinct '+allowed.join(', '));
 return out;
}
function quantile(values,p){
 const a=values.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!a.length)return null;
 const i=(a.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);
 return a[lo]+(a[hi]-a[lo])*(i-lo);
}
const fmt=(n,d=2)=>Number.isFinite(n)?Number(n.toFixed(d)):null;
const median=(v)=>quantile(v,.5);
function stats(intervals){
 const total=intervals.reduce((sum,n)=>sum+n,0);
 assert(total>0&&intervals.every(x=>Number.isFinite(x)&&x>0),'Invalid rendered frame intervals');
 return {fps:fmt(1000*intervals.length/total),p50:fmt(quantile(intervals,.5)),p95:fmt(quantile(intervals,.95))};
}
function envOptions(env=process.env){
 const modes=list(env.OATH_MODES,['balanced'],['auto','low','balanced','high'],'OATH_MODES');
 const suite=env.OATH_SUITE||'standard';
 assert(Object.hasOwn(suites,suite),'OATH_SUITE must be standard or occlusion');
 const focus=list(env.OATH_SCENES,suites[suite],Object.keys(scenes),'OATH_SCENES');
 return {files:[...(env.OATH_BASELINE?[['baseline',path.resolve(env.OATH_BASELINE)]]:[]),['current',path.resolve(env.OATH_CURRENT||'dist/oath-of-iron.html')]],
  suite,modes,focus,disableOcclusion:{baseline:env.OATH_BASELINE_OCCLUSION==='off',current:env.OATH_CURRENT_OCCLUSION==='off'},runs:positiveInt(env.OATH_RUNS,3,'OATH_RUNS',12),warmup:positiveInt(env.OATH_WARMUP,16,'OATH_WARMUP',100),samples:positiveInt(env.OATH_SAMPLES,40,'OATH_SAMPLES',300),
  timeout:positiveInt(env.OATH_TIMEOUT_MS,45000,'OATH_TIMEOUT_MS',180000),
  width:positiveInt(env.OATH_WIDTH,720,'OATH_WIDTH',3200),height:positiveInt(env.OATH_HEIGHT,540,'OATH_HEIGHT',2400),
  limit:list(env.OATH_FRAME_LIMIT,['profile'],['profile','30','60'],'OATH_FRAME_LIMIT')[0],
  heap:env.OATH_HEAP==='1',chromiumPath:env.CHROMIUM_PATH||null,baselineLow:env.OATH_BASELINE_MODE_LOW||'low'};
}
function summarize(rows,cfg){
 const lines=[];
 for(const scene of cfg.focus)for(const mode of cfg.modes){
  const first=rows.filter(r=>r.scene===scene&&r.mode===mode&&r.version==='baseline');
  const second=rows.filter(r=>r.scene===scene&&r.mode===mode&&r.version==='current');
  for(const sample of [first,second].filter(x=>x.length)){
   const record={type:'summary',summary:true,version:sample[0].version,scene,mode,runs:sample.length,
    sizes:[...new Set(sample.map(r=>r.width+'x'+r.height))],tiers:[...new Set(sample.map(r=>r.tier))],dpr:fmt(median(sample.map(r=>r.dpr))),
    occlusionZones:[...new Set(sample.map(r=>r.occlusionZone).filter(z=>z!=null))]};
   for(const name of numericMetrics)record[name]=fmt(median(sample.map(r=>r[name])));
   lines.push(record);
  }
  if(first.length&&second.length){
   const pairs=first.map(a=>[a,second.find(b=>b.trial===a.trial)]).filter(x=>x[1]);
   const sameBackingSize=pairs.length>0&&pairs.every(([a,b])=>Number.isFinite(a.width)&&Number.isFinite(a.height)&&a.width===b.width&&a.height===b.height);
   const pairedPercent={}, pairedDelta={};
   for(const key of numericMetrics){
    const valid=pairs.filter(([a,b])=>Number.isFinite(a[key])&&Number.isFinite(b[key]));
    pairedPercent[key]=fmt(median(valid.filter(([a])=>a[key]>0).map(([a,b])=>100*(b[key]-a[key])/a[key])));
    pairedDelta[key]=fmt(median(valid.map(([a,b])=>b[key]-a[key])));
   }
   lines.push({type:'comparison',scene,mode,matchedRuns:pairs.length,sameBackingSize,pairedPercent,pairedDelta});
  }
 }
 return lines;
}
const dependency=(name)=>require(require.resolve(name,{paths:[__dirname,process.cwd()]}));
async function trial(browser,config,version,file,scene,mode,trialIndex){
 const context=await browser.newContext({viewport:{width:config.width,height:config.height},deviceScaleFactor:1,offline:true});
 const page=await context.newPage();page.setDefaultTimeout(config.timeout);
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 try{
  const {state,quest,place,zone}=scenes[scene],savedMode=version==='baseline'&&mode==='low'?config.baselineLow:mode;
  await page.addInitScript(({state,savedMode,limit})=>{
   localStorage.setItem('oath-graphics',savedMode);
   localStorage.setItem('oath-frame-limit',limit);
   localStorage.setItem('oath-of-iron-demo-v1',JSON.stringify({blade:true,pitch:-.03,...state}));
  },{state,savedMode,limit:config.limit});
  const occlusionDisabled=config.disableOcclusion[version];
  await page.goto(pathToFileURL(file).href+(occlusionDisabled?'#perf,noocclusion':'#perf'));
  await page.getByRole('button',{name:'Продолжить путь',exact:true}).click();
  await page.waitForFunction(({quest,place,n})=>window.oathPerf?.samples?.length>=n&&
   document.getElementById('quest-title')?.textContent===quest&&document.getElementById('place')?.textContent===place,
   {quest,place,n:config.warmup},{timeout:config.timeout,polling:50});
  const data=await page.evaluate(({count,timeout})=>new Promise((resolve,reject)=>{
   const start=window.oathPerf.samples.length;
   let frame=window.oathPerf.frames,points=[];
   const abort=setTimeout(()=>reject(Error('Timed out waiting for '+count+' rendered frames')),timeout);
   function take(){
    const a=window.oathPerf;
    if(a.frames!==frame){
     frame=a.frames;
     points.push({calls:a.calls,triangles:a.triangles,drawMs:a.drawMs,occluded:a.occluded,openPortals:a.openPortals});
    }
    if(a.samples.length<start+count){requestAnimationFrame(take);return;}
    clearTimeout(abort);
    const canvas=document.querySelector('#stage canvas');
    const gl=canvas?.getContext('webgl2');
    const ext=gl?.getExtension('WEBGL_debug_renderer_info');
    resolve({targetHz:a.targetHz??null,intervals:a.samples.slice(start,start+count),points,selected:a.mode,tier:a.tier,dpr:a.dpr,
     width:a.width??canvas?.width,height:a.height??canvas?.height,
     geometries:a.geometries,geometryBytes:a.geometryBytes,textureCount:a.textureCount??a.textures,
     occluded:a.occluded??null,occlusionZone:a.occlusionZone??null,openPortals:a.openPortals??null,
     renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null});
   }
   requestAnimationFrame(take);
  }),{count:config.samples,timeout:config.timeout});
  assert.equal(data.intervals.length,config.samples,'Rendered sample count mismatch');
  assert.equal(data.selected??savedMode,savedMode,'Loaded wrong quality preset');
  if(version==='current'&&config.limit!=='profile')assert.equal(data.targetHz,Number(config.limit),'Loaded wrong FPS cap');
  let jsHeapUsedBytes=null;
  if(config.heap){
   await page.keyboard.press('Escape');
   const cdp=await context.newCDPSession(page);
   try{
    await cdp.send('HeapProfiler.collectGarbage');
    ({usedSize:jsHeapUsedBytes}=await cdp.send('Runtime.getHeapUsage'));
   }finally{await cdp.detach();}
  }
  assert.deepEqual(errors,[],'Browser page errors');
  const {intervals,points,renderer,selected,...sample}=data;
  for(const k of ['geometries','geometryBytes','textureCount'])sample[k]=fmt(sample[k]);
  for(const k of ['calls','triangles','drawMs'])sample[k]=fmt(median(points.map(p=>p[k])));
  sample.occluded=fmt(median(points.map(p=>p.occluded)))??sample.occluded;
  sample.openPortals=fmt(median(points.map(p=>p.openPortals)))??sample.openPortals;
  const zoneMatches=!occlusionDisabled&&zone&&sample.occlusionZone!=null?sample.occlusionZone===zone:null;
  return {type:'trial',version,scene,mode,trial:trialIndex,frames:intervals.length,observedDraws:points.length,occlusionDisabled,zoneMatches,
   ...stats(intervals),...sample,jsHeapUsedBytes,renderer};
 }catch(err){
  if(errors.length)err.message+='; page errors: '+errors.join('; ');
  throw new Error(version+' '+scene+' '+mode+' trial '+trialIndex+': '+err.message,{cause:err});
 }finally{await context.close();}
}
async function run(){
 const config=envOptions();
 for(const [,file] of config.files)assert(fs.existsSync(file),'Build not found: '+file);
 const {chromium}=dependency('playwright');
 const executablePath=config.chromiumPath||await dependency('@sparticuz/chromium').executablePath();
 const args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'];
 const browser=await chromium.launch({executablePath,args});
 const {width,height,warmup,samples,heap,runs}=config;
 const rows=[], log=(o)=>console.log(JSON.stringify(o));
 log({type:'config',chromium:browser.version(),renderBackend:'Chromium ANGLE/SwiftShader (software WebGL)',width,height,browserDpr:1,warmup,samples,runs,
  suite:config.suite,modes:config.modes,scenes:config.focus,frameLimit:config.limit,heap,disableOcclusion:config.disableOcclusion,
  sceneViews:Object.fromEntries(config.focus.map(k=>{
   const {state,note,zone}=scenes[k],{x,z,yaw,pitch=-.03,pov}=state;
   return [k,{x,z,yaw,pitch,pov,defaultFov:67,expectedOcclusionZone:zone??null,note:note??'Legacy control pose.'}];
  })),
  expectations:config.suite==='occlusion'?'Rear wall should shed more exterior render work than an open doorway. Compare calls/triangles at matching backing size; street is a control. Diagnostics alone cannot verify that visible pixels were preserved.':undefined,
  metrics:{occluded:'in-frustum render leaves rejected by occlusion; null when uninstrumented',occlusionZone:'optional active visibility region name',openPortals:'optional open visibility portal count',fps:'1000 / mean rendered frame interval, not simulation ticks',p50:'rendered frame interval ms, median',p95:'rendered frame interval ms, 95th percentile',
   drawMs:'median CPU-side render submission ms',geometryBytes:'unique scene-side typed attribute backing bytes (including instance data); not total GPU or browser memory',
   geometries:'Three.js loaded geometry object count',textureCount:'Three.js loaded texture object count',jsHeapUsedBytes:'V8 used heap after GC; not total process or GPU memory'}});
 try{
  for(let i=0;i<runs;i++){
   const order=i%2?[...config.files].reverse():config.files;
   const shift=i%config.focus.length;
   const rotated=[...config.focus.slice(shift),...config.focus.slice(0,shift)];
   for(const scene of rotated)for(const mode of config.modes)for(const [version,file] of order){
    const row=await trial(browser,config,version,file,scene,mode,i+1);
    rows.push(row);log(row);
   }
  }
  for(const line of summarize(rows,config))log(line);
 }finally{await browser.close();}
}
module.exports={envOptions,quantile,stats,summarize,scenes};
if(require.main===module)run().catch(err=>{console.error(err);process.exitCode=1;});
