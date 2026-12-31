import test from 'node:test';
import assert from 'node:assert/strict';
import {angleDelta, stepFacing} from '../src/dialogue-facing.mjs';
function step({yaw=0,head=0,pitch=0,rest=0,x=0,z=0}={},target=null,dt=1/60){
 return stepFacing({yaw,head,pitch,rest,x,z},target,dt);
}
test('nearby speaker turns head before body catches up, then looks at hero',()=>{
 const target={x:-1,z:0,eyeY:1.63};
 let pose=step({},target);
 assert.ok(pose.yaw>0&&pose.yaw<.3&&pose.head>0);
 for(let i=0;i<80;i++)pose=step(pose,target);
 assert.ok(Math.abs(angleDelta(pose.yaw+pose.head,Math.PI/2))<.01);
 assert.ok(pose.pitch<0);
});
test('body takes shortest path across the wrap and returns to idle once hero leaves',()=>{
 const yaw=Math.PI-.05;
 assert.ok(angleDelta(yaw,step({yaw},{x:.05,z:1,eyeY:1.63}).yaw)>0);
 let pose={yaw:1,head:.3,pitch:-.2};
 for(let i=0;i<80;i++)pose=step(pose);
 assert.ok(Math.abs(pose.yaw)+Math.abs(pose.head)+Math.abs(pose.pitch)<.01);
});
test('crouch pitch is limited and coincident positions do not introduce NaN',()=>{
 const low={x:.06,z:0,eyeY:.1};
 let pose=step({},low,2);
 assert.ok(pose.pitch>=-.26&&pose.pitch<-.24);
 pose=step(pose,{x:0,z:0,eyeY:1.63},2);
 assert.ok(Math.abs(pose.yaw)+Math.abs(pose.head)+Math.abs(pose.pitch)<.003);
});
