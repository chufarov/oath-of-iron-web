const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
export const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const approach=(from,to,alpha)=>{
 const d=angleDelta(from,to);
 return Math.abs(d)<.003?to:from+d*alpha;
};

// The character mesh faces local -Z. Head rotation is relative to the body.
export function stepFacing({yaw,head=0,pitch=0,rest,x,z},target,dt){
 const dx=(target?.x??x)-x,dz=(target?.z??z)-z;
 const looking=dx*dx+dz*dz>.0025;
 const aim=looking?Math.atan2(-dx,-dz):rest;
 const body=approach(yaw,aim,1-Math.exp(-7*Math.max(0,dt)));
 const headAim=looking?clamp(angleDelta(body,aim),-.62,.62):0;
 const pitchAim=looking?clamp(Math.atan2(target.eyeY-1.68,Math.hypot(dx,dz)),-.26,.26):0;
 const fast=1-Math.exp(-13*Math.max(0,dt));
 return {yaw:body,head:approach(head,headAim,fast),pitch:approach(pitch,pitchAim,fast)};
}
