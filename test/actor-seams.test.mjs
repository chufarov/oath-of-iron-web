import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ACTOR_ROLES,createActor} from '../src/actors.mjs';
function ring(g){
 const p=g.attributes.position,a=[];
 for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-.103)<1e-7)a.push([p.getX(i),p.getZ(i)].map(x=>x.toFixed(7)).join(','));
 return a.sort();
}
test('detail crown and exposed skin share twelve seam vertices per role with no third cap',()=>{
 const scene=new T.Scene();
 for(const role of ACTOR_ROLES){
  const a=createActor(scene,role),p=ring(a.head.children[0].geometry),n=new Map();
  for(const v of p)n.set(v,(n.get(v)??0)+1);
  assert.equal(p.length,24,role);
  assert.equal(n.size,12,role);
  assert.ok([...n.values()].every(x=>x===2),role);
 }
});
test('efficient head shares the exact uncapped seam; old pose and draw budgets hold',()=>{
 const scene=new T.Scene();
 for(const role of ACTOR_ROLES){
  const a=createActor(scene,role),[skin,crown]=a.lowParts.filter(o=>o.parent===a.head);
  assert.equal(ring(skin.geometry).length,8,role);
  assert.deepEqual(ring(skin.geometry),ring(crown.geometry),role);
  assert.equal(a.detailParts.length,7,role);
  assert.equal(a.sword.parent,a.arms[1],role);
  assert.equal(a.sword.visible,false,role);
 }
});
