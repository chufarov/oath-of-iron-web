import {normalizeChapter} from './chapter.mjs';
export const SAVE='oath-of-iron-demo-v1';
export const START={x:0,z:13,yaw:0,pitch:-.03,pov:1,stage:'letter',proof:false,blade:false,drawn:false,hp:100,coins:7,repute:0,outcome:null,chapter:null};
export const objectives={letter:'Прочитайте письмо в съёмной комнате.',gear:'Возьмите старый меч у кровати.',host:'Поговорите с хозяином таверны у стойки.',contract:'Идите через рыночную площадь к старому складу.',return:'Вернитесь в таверну за расчётом.',done:'Поручение исполнено. Можно осмотреть квартал.'};
export const endings={
proof:{reward:18,rep:2,text:'Хозяин сдержал слово. Книгу он понесёт городской страже сам. Имя наёмника на рынке произносят с уважением.'},
mercy:{reward:12,rep:1,text:'Вы оставили Рупрехта в живых. Серебра досталось меньше, зато угрозы кончились без крови.'},
duel:{reward:18,rep:-1,text:'Трактирщик кладёт на стойку обещанное серебро. На рынке помнят, как вы решили это дело.'}
};
export function resolve(s,mode){
  if(s.stage!=='contract'||!Object.hasOwn(endings,mode)||((mode==='proof'||mode==='mercy')&&!s.proof))return false;
  s.outcome=mode;s.stage='return';return true;
}
export function pay(s){
  if(s.stage!=='return'||!s.outcome)return false;
  const e=endings[s.outcome];s.coins+=e.reward;s.repute+=e.rep;s.stage='done';return true;
}
export function restore(raw){
  try{
    const v=JSON.parse(raw);
    if(!v||!Object.hasOwn(objectives,v.stage)||!Number.isFinite(v.x)||!Number.isFinite(v.z)||Math.abs(v.x)>50||Math.abs(v.z)>50)return null;
    if(v.outcome!==null&&!Object.hasOwn(endings,v.outcome))return null;
    if((v.stage==='return'||v.stage==='done')&&!v.outcome)return null;
    return {...START,...v,chapter:v.stage==='done'?normalizeChapter(v.chapter,v.outcome):null};
  }catch{return null;}
}
export function blocked(boxes,x,z,r=.29){
  return boxes.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r);
}
export function segmentBox(ax,az,bx,bz,b,margin=0){
 let l=0,h=1;
 const dx=bx-ax,dz=bz-az,x=b.w*.5+margin,z=b.d*.5+margin;
 if(Math.abs(dx)<1e-8){if(Math.abs(ax-b.x)>x)return false;}
 else {const p=(b.x-x-ax)/dx,q=(b.x+x-ax)/dx;l=Math.max(l,Math.min(p,q));h=Math.min(h,Math.max(p,q));if(h<l)return false;}
 if(Math.abs(dz)<1e-8)return Math.abs(az-b.z)<=z;
 const p=(b.z-z-az)/dz,q=(b.z+z-az)/dz;
 return Math.min(h,Math.max(p,q))>=Math.max(l,Math.min(p,q));
}

// Build once. The extra margins cover player/guard hulls and the full camera arm.
export function makeCollisionIndex(boxes){
 const size=6,grid=new Map(),near=new Map();
 function add(table,b,margin){
  const minX=Math.floor((b.x-b.w*.5-margin)/size),maxX=Math.floor((b.x+b.w*.5+margin)/size);
  const minZ=Math.floor((b.z-b.d*.5-margin)/size),maxZ=Math.floor((b.z+b.d*.5+margin)/size);
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   const k=x*65536+z;if(!table.has(k))table.set(k,[]);table.get(k).push(b)
  }
 }
 for(const b of boxes){add(grid,b,.4);add(near,b,8);}
 const at=(x,z)=>Math.floor(x/size)*65536+Math.floor(z/size),empty=[];
 return {
  solid(x,z,r=.29){return blocked(r<=.4?grid.get(at(x,z))??empty:boxes,x,z,r);},
  visibility(ax,az,bx,bz,minHeight=1.25){
   for(const b of boxes)if(b.h>minHeight&&segmentBox(ax,az,bx,bz,b))return false;
   return true;
  },
  camera(a,b){
   const reach=Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z));
   return cameraFraction(a,b,reach<=7.8?near.get(at(a.x,a.z))??empty:boxes);
  }
 };
}

// Continuous 3D slab clipping avoids both 22 samples per frame and thin-wall tunnelling.
export function cameraFraction(a,b,boxes,margin=.16){
 let first=1;
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 for(const o of boxes){
  const xmin=o.x-o.w*.5-margin,xmax=o.x+o.w*.5+margin;
  const zmin=o.z-o.d*.5-margin,zmax=o.z+o.d*.5+margin,ymax=o.h+.14;
  if((a.x<xmin&&b.x<xmin)||(a.x>xmax&&b.x>xmax)||(a.z<zmin&&b.z<zmin)||(a.z>zmax&&b.z>zmax)||(a.y>ymax&&b.y>ymax))continue;
  let lo=0,hi=first;
  if(dx){const p=(xmin-a.x)/dx,q=(xmax-a.x)/dx;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));}
  if(dz){const p=(zmin-a.z)/dz,q=(zmax-a.z)/dz;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));}
  if(dy>0)hi=Math.min(hi,(ymax-a.y)/dy);
  if(dy<0)lo=Math.max(lo,(ymax-a.y)/dy);
  if(lo<=hi)first=lo;
 }
 return first<1?Math.max(0,first-.035):1;
}
