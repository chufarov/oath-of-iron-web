import {InstancedMesh,Matrix4,Vector3} from 'three';
const matrix=new Matrix4(),center=new Vector3();

export function distanceBand(distance,previous,{near=24,far=28}={}){
 return previous==='far'?(distance<near?'near':'far'):(distance>far?'far':'near');
}
export function clusterFoliage(scene,placements,detailed,coarse,material){
 const cells=new Map(),clusters=[];
 for(const a of placements){
  const k=Math.floor(a.x/8)+':'+Math.floor(a.z/8);
  if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);
 }
 for(const items of cells.values()){
  const high=new InstancedMesh(detailed,material,items.length);
  const low=new InstancedMesh(coarse,material,items.length);
  for(let i=0;i<items.length;i++){
   const {x,y,z,sx,sy,sz}=items[i];
   matrix.makeScale(sx,sy,sz);matrix.setPosition(x,y,z);
   high.setMatrixAt(i,matrix);low.setMatrixAt(i,matrix);
  }
  for(const m of [high,low]){
   m.computeBoundingSphere();m.computeBoundingBox();m.matrixAutoUpdate=false;
   m.castShadow=true;m.receiveShadow=true;scene.add(m);
  }
  low.visible=false;clusters.push({high,low,normal:'near',shown:'near'});
 }
 return (camera,shadowPass)=>{
  center.setFromMatrixPosition(camera.matrixWorld);
  for(const c of clusters){
   const b=c.high.boundingSphere;
   // Use the nearest possible point of the cluster, not its centre.
   const dist=Math.max(0,center.distanceTo(b.center)-b.radius);
   c.normal=distanceBand(dist,c.normal);
   const next=shadowPass?'near':c.normal;
   if(c.shown===next)continue;
   c.shown=next;c.high.visible=next==='near';c.low.visible=next==='far';
  }
 };
}
