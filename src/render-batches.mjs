import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const plain=m=>m?.isMeshStandardMaterial&&!m.map&&m.emissive.equals(black)&&!m.transparent&&!m.vertexColors;
const black=new T.Color(0);
const sunVector=new T.Vector3(-.4,.86,.37).normalize();
const painted=new T.MeshBasicMaterial({vertexColors:true});
const cell=(matrix,size)=>Math.floor(matrix.elements[12]/size)+':'+Math.floor(matrix.elements[14]/size);

export function materialBank(){
 const bySurface=new Map();
 return m=>{
  if(!plain(m))return m;
  // All untextured matte/tinted world materials are created with the same surface
  // settings apart from color and roughness/metalness. Hue moves into instanceColor.
  const key=m.roughness+':'+m.metalness;
  if(!bySurface.has(key)){const copy=m.clone();copy.color.setRGB(1,1,1);bySurface.set(key,copy)}
  return bySurface.get(key);
 };
}

function eligible(m,stop,exclude){
 if(!m.isMesh||Array.isArray(m.material)||exclude.has(m))return false;
 for(let p=m.parent;p&&p!==stop;p=p.parent)if(exclude.has(p))return false;
 return true;
}

export function staticLayers(scene,exclude){
 const full=new T.Group(), fast=new T.Group();
 scene.updateMatrixWorld(true);
 const collected=[];
 scene.traverse(m=>{if(eligible(m,scene,exclude)&&plain(m.material))collected.push(m)});
 for(const m of collected){
  m.matrix.copy(m.matrixWorld);m.matrixAutoUpdate=false;full.add(m);
 }
 scene.add(full,fast);fast.visible=false;
 function pack(root,skip){
  const groups=new Map();
  root.updateMatrixWorld(true);
  root.traverse(m=>{
   if(!eligible(m,root,skip))return;
   const mat=m.material;
   const id=[cell(m.matrixWorld,8),m.geometry.id,mat.id,m.castShadow,m.receiveShadow].join('/');
   if(!groups.has(id))groups.set(id,{mat,parts:[]});
   groups.get(id).parts.push(m);
  });
  for(const {mat,parts} of groups.values()){
   if(parts.length<3)continue;
   const first=parts[0], b=new T.InstancedMesh(first.geometry,mat,parts.length);
   b.castShadow=first.castShadow;b.receiveShadow=first.receiveShadow;
   b.matrixAutoUpdate=false;
   for(let i=0;i<parts.length;i++){
    const m=parts[i];b.setMatrixAt(i,m.matrixWorld);
       m.removeFromParent();
   }
   b.computeBoundingSphere();b.computeBoundingBox();root.add(b);
  }
  // Arena and house positions never move, so no decompositions on the hot path.
  root.traverse(o=>{if(eligible(o,root,skip)&&o.parent===root)o.matrixAutoUpdate=false;});
 }
 pack(full,new Set());pack(scene,new Set([...exclude,full,fast]));
 function populateFast(){
  if(fast.children.length)return;
  const cells=new Map(),normal=new T.Vector3(),matrix=new T.Matrix4(),color=new T.Color();
  function flatten(mesh,at,tint){
   const g=mesh.geometry.clone().applyMatrix4(at);
   const p=g.attributes.position,n=g.attributes.normal,rgb=new Uint16Array(p.count*3);
   for(let i=0;i<p.count;i++){
    normal.fromBufferAttribute(n,i);
    const shade=(.74+.30*Math.max(0,normal.dot(sunVector)))*(.83+.17*Math.min(1,Math.max(0,p.getY(i))*.7));
    rgb[i*3]=Math.min(65535,Math.round(tint.r*shade*65535));
    rgb[i*3+1]=Math.min(65535,Math.round(tint.g*shade*65535));
    rgb[i*3+2]=Math.min(65535,Math.round(tint.b*shade*65535));
   }
   for(const name of Object.keys(g.attributes))if(name!=='position')g.deleteAttribute(name);
   if(!g.index){const indices=new Uint16Array(p.count);for(let i=0;i<indices.length;i++)indices[i]=i;g.setIndex(new T.BufferAttribute(indices,1))}
   g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
   const key=cell(at,9);
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(g);
  }
  full.traverse(m=>{
   if(!m.isMesh)return;
   if(m.isInstancedMesh){
    for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);if(m.instanceColor)m.getColorAt(i,color);else color.copy(m.material.color);flatten(m,matrix,color);}
   }else flatten(m,m.matrixWorld,m.material.color);
  });
  for(const pieces of cells.values()){
   const geometry=mergeGeometries(pieces);
   pieces.forEach(g=>g.dispose());
   const m=new T.Mesh(geometry,painted);m.matrixAutoUpdate=false;fast.add(m);
  }
 }
 function show(useFast){
  if(useFast)populateFast();
  else if(fast.children.length){for(const m of fast.children)m.geometry.dispose();fast.clear();}
  full.visible=!useFast;fast.visible=useFast;
 }
 return {show};
}

export function batchActors(scene,actors,surface){
 const groups=new Map(),items=[];
 const proj=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(new T.Vector3(),2);
 for(const a of actors){
  const parts=[];
  const register=m=>{
   if(!m.isMesh)return;
   const material=surface(m.material);
   const id=m.geometry.id+':'+material.id;
   if(!groups.has(id))groups.set(id,{geometry:m.geometry,material,capacity:0,index:0,batch:null,slots:[],dirtyColors:false});
   const group=groups.get(id);group.capacity++;
   parts.push({m,group,tint:m.material.color});
  };
  if(a.lowParts)for(const m of a.lowParts)register(m);else a.g.traverse(register);
  items.push({a,parts});
 }
 for(const g of groups.values()){
  const b=new T.InstancedMesh(g.geometry,g.material,g.capacity);
  b.instanceMatrix.setUsage(T.DynamicDrawUsage);b.receiveShadow=true;b.castShadow=false;b.frustumCulled=false;b.matrixAutoUpdate=false;
  // Allocate color once before compiling the instanced shader.
  b.setColorAt(g.capacity-1,new T.Color(0xffffff));b.instanceColor.setUsage(T.DynamicDrawUsage);
  b.count=0;g.batch=b;
 }
 let shown=false;
 function show(enable){
  if(shown===enable)return;shown=enable;
  for(const {a} of items){if(enable)a.g.removeFromParent();else scene.add(a.g);}
  for(const {batch} of groups.values()){if(enable)scene.add(batch);else{batch.removeFromParent();batch.dispose();}}
 }
 function sync(cam,detailed=()=>false){
  if(!shown)return;
  cam.updateMatrixWorld();
  proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);frustum.setFromProjectionMatrix(proj);
  for(const g of groups.values()){g.index=0;g.dirtyColors=false;}
  for(const {a,parts} of items){
   const keepModel=detailed(a);
   if(keepModel){if(a.g.parent!==scene)scene.add(a.g);continue;}
   if(a.g.parent===scene)a.g.removeFromParent();
   if(!a.g.visible)continue;
   bounds.center.copy(a.g.position);bounds.center.y+=.9;
   if(!frustum.intersectsSphere(bounds))continue;
   a.g.updateMatrixWorld(true);
   for(const {m,group,tint} of parts){
    let visible=true;
    for(let p=m;p!==a.g;p=p.parent)if(!p.visible){visible=false;break;}
    if(!visible||!frustum.intersectsObject(m))continue;
    const i=group.index++;
    group.batch.setMatrixAt(i,m.matrixWorld);
    if(group.slots[i]!==m){group.slots[i]=m;group.batch.setColorAt(i,tint);group.dirtyColors=true;}
   }
  }
  for(const g of groups.values()){
   g.batch.count=g.index;
   if(g.index){
    const matrices=g.batch.instanceMatrix, colors=g.batch.instanceColor;
    matrices.clearUpdateRanges();matrices.addUpdateRange(0,g.index*16);matrices.needsUpdate=true;
    if(g.dirtyColors){colors.clearUpdateRanges();colors.addUpdateRange(0,g.index*3);colors.needsUpdate=true;}
   }
  }
 }
 return {show,sync};
}

// Counts owned typed buffers once, not textures, JS objects or driver allocations.
export function geometryBytes(root){
 const arrays=new Set(),geometries=new Set();
 const add=a=>{const store=a?.isInterleavedBufferAttribute?a.data.array:a?.array;if(store)arrays.add(store.buffer)};
 root.traverse(o=>{
  const g=o.geometry;
  if(g&&!geometries.has(g)){
   geometries.add(g);add(g.index);
   for(const a of Object.values(g.attributes))add(a);
   for(const attrs of Object.values(g.morphAttributes??{}))for(const a of attrs)add(a);
  }
  add(o.instanceMatrix);add(o.instanceColor);
 });
 let bytes=0;for(const b of arrays)bytes+=b.byteLength;
 return bytes;
}
