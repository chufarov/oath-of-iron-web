const test=require('node:test');
const assert=require('node:assert/strict');
const {envOptions,scenes,summarize}=require('../benchmark.cjs');
const legacy=['room','market','chapter'];
const occlusion=['tavern-wall','tavern-back','warehouse-back','warehouse-front','warehouse-side','market'];
test('legacy defaults and dedicated occlusion suite are deterministic',()=>{
 assert.deepEqual(envOptions({}).focus,legacy);
 const cfg=envOptions({OATH_SUITE:'occlusion'});
 assert.deepEqual(cfg.focus,occlusion);
 assert.equal(cfg.width,720);assert.equal(envOptions({OATH_BASELINE_OCCLUSION:'off'}).disableOcclusion.baseline,true);assert.equal(cfg.height,540);assert.deepEqual(cfg.modes,['balanced']);
 assert.deepEqual(envOptions({OATH_SUITE:'occlusion',OATH_SCENES:'warehouse-back,market'}).focus,['warehouse-back','market']);
 assert.throws(()=>envOptions({OATH_SUITE:'nope'}),/standard or occlusion/);
});
test('opposite warehouse and tavern views keep camera position and hide combat NPCs',()=>{
 for(const [a,b] of [['warehouse-back','warehouse-front'],['tavern-wall','tavern-back']]){
  const rear=scenes[a].state,front=scenes[b].state;
  assert.equal(rear.x,front.x);assert.equal(rear.z,front.z);assert.equal(Math.abs(rear.yaw-front.yaw),Math.PI);
 }
 for(const key of occlusion.filter(x=>x!=='market')){
  assert.equal(scenes[key].state.stage,'host');
  assert.equal(scenes[key].state.pov,1);
 }
 assert.equal(scenes['warehouse-side'].state.yaw,-Math.PI/2);
 assert.equal(scenes['warehouse-side'].state.x,2.4);
});
test('summary distinguishes an absent baseline counter from an observed zero',()=>{
 const cfg={focus:['market'],modes:['balanced']};
 const [old,now,pair]=summarize([
  {trial:1,version:'baseline',scene:'market',mode:'balanced',width:720,height:540,calls:120},
  {trial:1,version:'current',scene:'market',mode:'balanced',width:720,height:540,calls:120,occluded:0,openPortals:0,occlusionZone:'street'}
 ],cfg);
 assert.equal(old.occluded,null);assert.equal(now.occluded,0);assert.equal(now.openPortals,0);
 assert.deepEqual(now.occlusionZones,['street']);
 assert.equal(pair.pairedDelta.occluded,null);assert.equal(pair.pairedDelta.calls,0);assert.equal(pair.sameBackingSize,true);
});
