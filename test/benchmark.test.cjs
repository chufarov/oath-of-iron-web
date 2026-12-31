const test=require('node:test');
const assert=require('node:assert/strict');
const {envOptions,quantile,stats,summarize}=require('../benchmark.cjs');
test('balanced, offline paired test defaults',()=>{
 const x=envOptions({});assert.deepEqual(x.focus,['room','market','chapter']);assert.deepEqual(x.modes,['balanced']);
 assert.equal(x.width,720);assert.equal(x.height,540);assert.equal(x.runs,3);assert.equal(x.heap,false);
 assert.throws(()=>envOptions({OATH_MODES:'balanced,balanced'}),/distinct/);
 assert.throws(()=>envOptions({OATH_SAMPLES:'0'}),/integer/);
});
test('frame rate uses mean interval; percentiles interpolate',()=>{
 assert.deepEqual(stats([10,20,20,50]),{fps:40,p50:20,p95:45.5});
 assert.equal(quantile([null,undefined],.5),null);
});
test('comparison pairs by trial and exposes backing resolution and unavailable counters',()=>{
 const cfg={focus:['room'],modes:['balanced']};
 const row=(trial,version,fps,width=720)=>({trial,version,scene:'room',mode:'balanced',width,height:540,fps});
 const lines=summarize([row(1,'baseline',20),row(2,'baseline',40),row(2,'current',60,640),row(1,'current',40)],cfg);
 assert.equal(lines[1].fps,50);assert.equal(lines[2].matchedRuns,2);assert.equal(lines[2].pairedPercent.fps,75);
 assert.equal(lines[2].sameBackingSize,false);assert.equal(lines[2].pairedPercent.geometryBytes,null);
});
