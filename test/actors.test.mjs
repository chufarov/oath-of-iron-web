import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ACTOR_ROLES,createActor} from '../src/actors.mjs';
function visibleParts(actor,withSword=false){
 actor.sword.visible=withSword;
 const a=[];actor.g.traverseVisible(o=>{if(o.isMesh&&o.layers.mask===1)a.push(o)});
 return a;
}
test('roles have old rig contract, indexed paint, and a compact draw-call budget',()=>{
 const scene=new T.Scene();
 assert.equal(ACTOR_ROLES.length,9);
 for(const role of ACTOR_ROLES){
  const a=createActor(scene,role);
  assert.equal(a.g.parent,scene);assert.equal(a.sword.parent,a.arms[1]);
  assert.equal(a.arms.length,2);assert.equal(a.legs.length,2);
  assert.equal(a.legs[0].position.y,.86);
  const six=visibleParts(a);
  assert.equal(six.length,6);
  assert.equal(visibleParts(a,true).length,7);
  for(const m of six){
   assert.ok(m.geometry.index);
   assert.ok(m.geometry.getAttribute('color').normalized);
   assert.ok(m.geometry.getAttribute('normal').normalized);
   assert.equal(m.material.map,null);
  }
  assert.ok(a.lowParts.every(o=>o.layers.mask!==1&&o.parent));
 }
});
test('actor shape and proxy matrices follow the same limb pivots',()=>{
 const scene=new T.Scene(),hero=createActor(scene,'hero');
 const warm=hero.lowParts.find(x=>x.parent===hero.arms[1]);
 const before=warm.getWorldPosition(new T.Vector3());
 const a=hero.lowParts.find(x=>x.parent===hero.arms[1]&&x.position.y<-.4);
 const hand=a.getWorldPosition(new T.Vector3());
 hero.arms[1].rotation.x=-1;
 assert.ok(warm.getWorldPosition(new T.Vector3()).distanceTo(before)<1e-6);
 assert.ok(a.getWorldPosition(new T.Vector3()).distanceTo(hand)>.3);
});
test('actors of one role reuse geometry and different roles vary coloration',()=>{
 const scene=new T.Scene(),a=visibleParts(createActor(scene,'hero')),b=visibleParts(createActor(scene,'hero')),c=visibleParts(createActor(scene,'guard'));
 assert.equal(a[0].geometry,b[0].geometry);
 assert.equal(a[0].material,c[0].material);
 const paint=m=>m.geometry.getAttribute('color').array.slice(0,8);
 assert.notDeepEqual(paint(a[0]),paint(c[0]));
});
