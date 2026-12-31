import test from 'node:test';
import assert from 'node:assert/strict';
import {START,restore,blocked,segmentBox,resolve,pay} from '../src/rules.mjs';
test('all three conclusions persist with different rewards and reputation; no double payout',()=>{
 for(const [ending,coins,rep] of [['proof',25,2],['mercy',19,1],['duel',25,-1]]){
  const s={...START,stage:'contract',proof:ending!=='duel'};
  assert.equal(resolve(s,ending),true);assert.equal(s.stage,'return');
  assert.equal(pay(s),true);assert.equal(pay(s),false);assert.equal(s.coins,coins);assert.equal(s.repute,rep);
  assert.deepEqual(restore(JSON.stringify(s)),s);
 }
});
test('noncombat conclusions require evidence',()=>{for(const path of ['proof','mercy'])assert.equal(resolve({...START,stage:'contract'},path),false)});
test('bad position, stage and incomplete outcomes rejected',()=>{for(const s of ['{',JSON.stringify({...START,x:100}),JSON.stringify({...START,stage:'done'}),JSON.stringify({...START,stage:'garbage'})])assert.equal(restore(s),null)});
test('wall collision and line of sight can be blocked independently of segment orientation',()=>{
 const b={x:0,z:0,w:1,d:4};
 assert.equal(blocked([b],.72,0),true);assert.equal(blocked([b],.81,0),false);
 assert.equal(segmentBox(-2,0,3,0,b),true);assert.equal(segmentBox(3,0,-2,0,b),true);
 assert.equal(segmentBox(1,-5,1,6,b),false);assert.equal(segmentBox(0,3,0,6,b),false);
});

test('third person camera uses continuous intersections against narrow walls',async()=>{
 const {cameraFraction}=await import('../src/rules.mjs');
 const o={x:0,z:-1,w:2,d:.04,h:2};
 const eye={x:0,y:1.6,z:0};
 assert.ok(cameraFraction(eye,{x:0,y:1.6,z:-3},[o])<.33);
 assert.equal(cameraFraction({x:0,y:3,z:0},{x:0,y:3,z:-3},[o]),1);
 assert.equal(cameraFraction(eye,{x:0,y:1.6,z:3},[o]),1);
 assert.equal(cameraFraction({x:2,y:1.6,z:0},{x:2,y:1.6,z:-3},[o]),1);
});
