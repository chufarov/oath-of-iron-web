import {Box3,DynamicDrawUsage,Frustum,Matrix4,Plane,Vector3} from 'three';
const V=(x,y,z)=>new Vector3(x,y,z);
const box=(x0,y0,z0,x1,y1,z1)=>new Box3(V(x0,y0,z0),V(x1,y1,z1));
function portal(corners){
 const volume=new Box3().setFromPoints(corners).expandByScalar(.04);
 return {corners,volume,center:volume.getCenter(new Vector3())};
}
const acrossZ=(z,x0,x1,top)=>portal([V(x0,-.12,z),V(x1,-.12,z),V(x1,top,z),V(x0,top,z)]);
const acrossX=(x,z0,z1,top)=>portal([V(x,-.12,z0),V(x,-.12,z1),V(x,top,z1),V(x,top,z0)]);
// The aperture bounds are deliberately larger than the holes in world.mjs.
const tavernDoor=acrossZ(6.6,-1.16,1.16,2.85);
const partition=acrossZ(10.75,-1.16,1.16,2.81);
const loadingDoor=acrossZ(-11.6,-1.44,1.44,2.84);
const sideDoor=acrossX(3.9,-17.57,-14.48,3.83);
// Render meshes intersecting the footprint stay; only fully external bounding
// boxes are candidates. Camera bounds sit safely inside the opaque shell.
const tavernOuter=box(-5.1,-3,5.75,5.1,10,17.35);
const storeOuter=box(-4.65,-3,-21.12,4.65,10,-10.92);
export const ZONES=[
 {id:'tavern-back',inside:box(-3.99,.1,10.96,3.99,3.48,16.15),outer:tavernOuter,paths:[[partition,tavernDoor]]},
 {id:'tavern-hall',inside:box(-3.99,.1,6.94,3.99,3.48,10.53),outer:tavernOuter,paths:[[tavernDoor]]},
 {id:'warehouse',inside:box(-3.52,.1,-20.07,3.52,3.58,-11.94),outer:storeOuter,paths:[[loadingDoor],[sideDoor]]}
];

export function zoneFor(point,zones=ZONES){return zones.find(z=>z.inside.containsPoint(point))??null;}

// Four planes through the eye and the expanded opening. A box can only be
// rejected if it is completely outside a plane, never from centre points.
export function setCone(planes,eye,opening){
 for(let i=0;i<4;i++){
  const p=planes[i];
  p.setFromCoplanarPoints(eye,opening.corners[i],opening.corners[(i+1)%4]);
  if(p.distanceToPoint(opening.center)<0)p.negate();
 }
 return planes;
}
export function fitsCone(bounds,planes){
 for(const {normal:n,constant} of planes){
  const px=n.x>=0?bounds.max.x:bounds.min.x;
  const py=n.y>=0?bounds.max.y:bounds.min.y;
  const pz=n.z>=0?bounds.max.z:bounds.min.z;
  if(n.x*px+n.y*py+n.z*pz+constant<-.035)return false;
 }
 return true;
}
function staticMesh(node,exclusions){
 if(!node.isMesh||node.isSkinnedMesh||!node.layers.isEnabled(0))return false;
 // Low-detail actor instance transforms are written every frame, not static.
 if(node.isInstancedMesh&&node.instanceMatrix.usage===DynamicDrawUsage)return false;
 for(let p=node;p;p=p.parent)if(exclusions.has(p))return false;
 return true;
}

export function createVisibility(scene,exclusions=new Set(),zones=ZONES){
 const lists=new Map(),hidden=new Map(),desired=new Set(),eye=new Vector3();
 const view=new Matrix4(),prevView=new Matrix4(),prevProjection=new Matrix4(),frustum=new Frustum();
 const openingSets=new Map();
 for(const zone of zones)for(const path of zone.paths)for(const opening of path)
  if(!openingSets.has(opening))openingSets.set(opening,{onScreen:false,planes:Array.from({length:4},()=>new Plane())});
 const stats={occlusionZone:'street',occluded:0,openPortals:0};
 let dirty=true,prevZone=null,heldForShadow=false;
 function reset(){
  for(const [object,mask] of hidden)object.layers.mask=mask;
  hidden.clear();desired.clear();stats.occluded=0;stats.openPortals=0;prevZone=null;
 }
 function rebuild(){
  reset();lists.clear();dirty=true;
  const byOuter=new Map();
  for(const z of zones){if(!byOuter.has(z.outer))byOuter.set(z.outer,[]);lists.set(z,byOuter.get(z.outer))}
  scene.updateMatrixWorld(true);
  scene.traverse(m=>{
   if(!staticMesh(m,exclusions))return;
   if(m.isInstancedMesh&&m.count===0)return;
   if(m.isInstancedMesh&&!m.boundingBox)m.computeBoundingBox();
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
   const local=m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;
   if(!local||local.isEmpty())return;
   const bounds=local.clone().applyMatrix4(m.matrixWorld);
   for(const [outer,objects] of byOuter)if(!outer.intersectsBox(bounds))objects.push({m,bounds});
  });
 }
 function apply(camera,{skip=false,enabled=true}={}){
  camera.updateMatrixWorld();
  eye.setFromMatrixPosition(camera.matrixWorld);
  const zone=zoneFor(eye,zones);
  stats.occlusionZone=zone?.id??'street';
  // Three's shadow pass uses the main camera's layer mask. Keep all casters
  // on the one frame that rebuilds the shadow map; then reuse the map.
  if(skip||!enabled||!zone){
   if(hidden.size||prevZone)reset();
   heldForShadow=skip;return stats;
  }
  if(!dirty&&!heldForShadow&&prevZone===zone&&prevView.equals(camera.matrixWorldInverse)
     &&prevProjection.equals(camera.projectionMatrix))return stats;
  heldForShadow=false;dirty=false;prevZone=zone;
  prevView.copy(camera.matrixWorldInverse);prevProjection.copy(camera.projectionMatrix);
  view.multiplyMatrices(prevProjection,prevView);frustum.setFromProjectionMatrix(view);
  const active=[];
  for(const path of zone.paths){
   let visible=true;
   for(const opening of path){
    const info=openingSets.get(opening);
    info.onScreen=frustum.intersectsBox(opening.volume);
    if(!info.onScreen){visible=false;break}
    setCone(info.planes,eye,opening);
   }
   if(visible)active.push(path);
  }
  desired.clear();
  for(const {m,bounds} of lists.get(zone)??[]){
   if(!frustum.intersectsBox(bounds))continue;
   let visible=true;for(let p=m;p;p=p.parent)if(!p.visible){visible=false;break;}
   if(!visible)continue;
   let passed=false;
   for(const path of active){
    let inside=true;
    for(const opening of path)if(!fitsCone(bounds,openingSets.get(opening).planes)){inside=false;break;}
    if(inside){passed=true;break;}
   }
   if(!passed)desired.add(m);
  }
  for(const [m,mask] of hidden)if(!desired.has(m)){m.layers.mask=mask;hidden.delete(m);}
  for(const m of desired)if(!hidden.has(m)){hidden.set(m,m.layers.mask);m.layers.disable(0);}
  stats.occluded=hidden.size;stats.openPortals=active.length;
  return stats;
 }
 return {rebuild,apply,stats,reset};
}
