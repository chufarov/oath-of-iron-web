import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createVisibility,zoneFor} from '../src/visibility.mjs';
import {distanceBand} from '../src/world-lod.mjs';
import {frameSummary,gpuMeter} from '../src/performance-monitor.mjs';
const actor=(s,x,y,z,w=.45)=>{
 const m=new T.Mesh(new T.BoxGeometry(w,w,w),new T.MeshBasicMaterial());m.position.set(x,y,z);s.add(m);return m;
};
const camera=(x,y,z,look)=>{
 const c=new T.PerspectiveCamera(67,4/3,.065,100);
 c.position.set(x,y,z);c.lookAt(...look);c.updateMatrixWorld();return c;
};
test('warehouse closed view rejects the street, keeps interior, and restores before updating shadows',()=>{
 const s=new T.Scene(),wall=actor(s,0,1.4,-19),street=actor(s,0,1.4,-24);
 const c=camera(0,1.6,-16,[0,1.6,-28]),visibility=createVisibility(s);
 visibility.rebuild();
 let result=visibility.apply(c);
 assert.equal(result.occlusionZone,'warehouse');assert.equal(result.openPortals,0);
 assert.equal(result.occluded,1);assert.equal(street.layers.isEnabled(0),false);assert.equal(wall.layers.isEnabled(0),true);
 result=visibility.apply(c,{skip:true});assert.equal(result.occluded,0);assert.equal(street.layers.isEnabled(0),true);
 visibility.apply(c);assert.equal(street.layers.isEnabled(0),false);
 c.position.set(0,1.6,-11.7);c.updateMatrixWorld();visibility.apply(c);
 assert.equal(street.layers.isEnabled(0),true);assert.equal(result.occlusionZone,'street');
});
test('both warehouse doors preserve the exterior seen through their apertures',()=>{
 const s=new T.Scene(),front=actor(s,0,1.6,-7.2),right=actor(s,7,1.6,-16),behindWall=actor(s,7,1.6,-20.3);
 const v=createVisibility(s);v.rebuild();
 const c=camera(0,1.6,-16,[0,1.6,-4]);let got=v.apply(c);
 assert.equal(got.openPortals,1);assert.equal(front.layers.isEnabled(0),true);
 c.position.set(-.25,1.6,-16);c.lookAt(12,1.6,-16);c.updateMatrixWorld();got=v.apply(c);
 assert.equal(got.openPortals,1);assert.equal(right.layers.isEnabled(0),true);assert.equal(behindWall.layers.isEnabled(0),false);
 v.apply(c,{enabled:false});assert.equal(behindWall.layers.isEnabled(0),true);
});
test('tavern rear room crosses two door openings and zone edges are safely excluded',()=>{
 const s=new T.Scene(),straight=actor(s,0,1.6,2),aside=actor(s,5,1.6,2);
 const v=createVisibility(s);v.rebuild();const c=camera(0,1.6,13,[0,1.6,2]);
 assert.equal(zoneFor(c.position)?.id,'tavern-back');
 assert.equal(v.apply(c).openPortals,1);assert.equal(straight.layers.isEnabled(0),true);assert.equal(aside.layers.isEnabled(0),false);
 c.position.set(0,1.6,10.75);c.updateMatrixWorld();v.apply(c);
 assert.equal(zoneFor(c.position),null);assert.equal(aside.layers.isEnabled(0),true);
});
test('distance detail keeps hysteresis and frame percentile reports tails',()=>{
 assert.equal(distanceBand(27,'near'),'near');assert.equal(distanceBand(29,'near'),'far');
 assert.equal(distanceBand(25,'far'),'far');assert.equal(distanceBand(23,'far'),'near');
 assert.deepEqual(frameSummary([20,20,20]),{fps:50,p95:20});
 assert.equal(frameSummary([16,16,16,110]).p95,110);
});
test('GPU timer reads results only when ready and not on disjoint samples',()=>{
 let ready=false,disjoint=false,reads=0,ended=0,released=0;
 const ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};
 const gl={QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,isContextLost:()=>false,createQuery:()=>({}),beginQuery(){},endQuery(){ended++},
  deleteQuery(){released++},getParameter:()=>disjoint,getQueryParameter:(q,k)=>{if(k===3)return ready;reads++;return 4200000}};
 const g=gpuMeter(gl,ext);g.start();g.end();g.start();
 assert.equal(ended,1);assert.equal(reads,0);assert.equal(g.value(),null);
 ready=true;g.start();assert.equal(reads,1);assert.equal(g.value(),4.2);assert.equal(released,1);
 ready=false;for(let i=0;i<20;i++){g.start();g.end();}
 disjoint=true;g.start();assert.equal(g.value(),null);g.cancel();
});
