import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {staticLayers,materialBank,batchActors,geometryBytes} from '../src/render-batches.mjs';
import {makeCollisionIndex,blocked,cameraFraction} from '../src/rules.mjs';

const box=new T.BoxGeometry(1,1,1);
const colors=[0x724b43,0x597663,0x99894a,0x876b42];
const surfaces=()=>colors.map(color=>new T.MeshStandardMaterial({color,roughness:.92}));
const find=(scene,p)=>{const a=[];scene.traverse(o=>{if(p(o))a.push(o)});return a};

test('static batching keeps exact transforms and hues; lightweight buffers are lazy and disposable',()=>{
 const scene=new T.Scene(),wall=new T.Group(),color=surfaces()[0];
 wall.position.set(1,2,0);scene.add(wall);
 const originals=colors.map((_,i)=>{
  const m=new T.Mesh(box,color);m.position.x=i*.75;m.rotation.y=i*.2;m.castShadow=true;m.receiveShadow=true;wall.add(m);return m;
 });
 scene.updateMatrixWorld(true);
 const matrices=originals.map(m=>m.matrixWorld.clone()),expected=originals.map(m=>m.material.color.clone());
 const s=staticLayers(scene,new Set());
 const batches=find(scene,o=>o.isInstancedMesh);
 assert.equal(batches.length,1);const [b]=batches;
 assert.equal(b.count,colors.length);assert.equal(b.receiveShadow,true);assert.equal(b.castShadow,true);
 for(let i=0;i<b.count;i++){
  const m=new T.Matrix4(),c=b.material.color;b.getMatrixAt(i,m);
  assert.ok(m.elements.every((v,n)=>Math.abs(v-matrices[i].elements[n])<1e-6));
  assert.ok(Math.abs(c.r-expected[i].r)+Math.abs(c.g-expected[i].g)+Math.abs(c.b-expected[i].b)<1e-6);
 }
 const before=geometryBytes(scene);s.show(true);
 const mesh=find(scene,o=>o.isMesh&&!o.isInstancedMesh)[0];
 assert.equal(mesh.geometry.index.count,box.index.count*4);
 assert.ok(geometryBytes(scene)>before);
 let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);
 s.show(false);assert.equal(disposed,1);assert.equal(geometryBytes(scene),before);
 s.show(true);assert.ok(geometryBytes(scene)>before);
});

test('actor draw group tracks motion and drawn sword without drawing invisible characters',()=>{
 const scene=new T.Scene(),g=new T.Group(),sword=new T.Group();
 const a=new T.Mesh(box,surfaces()[0]),b=new T.Mesh(box,surfaces()[1]);
 a.position.set(0,.5,-4);sword.position.set(.9,.6,-4);
 g.add(a,sword);sword.add(b);scene.add(g);const layer=batchActors(scene,[{g}],materialBank());layer.show(true);const sync=layer.sync;
 const cam=new T.PerspectiveCamera(67,1,.05,30);
 sync(cam);const [batch]=find(scene,m=>m.isInstancedMesh);assert.equal(batch.count,2);
 sword.visible=false;g.position.x=2;sync(cam);assert.equal(batch.count,1);
 const matrix=new T.Matrix4();batch.getMatrixAt(0,matrix);assert.equal(matrix.elements[12],2);
 g.visible=false;sync(cam);assert.equal(batch.count,0);
 g.visible=true;g.position.x=50;sync(cam);assert.equal(batch.count,0);
 layer.show(false);assert.equal(g.parent,scene);assert.equal(batch.parent,null);
 layer.show(true);assert.equal(g.parent,null);sync(cam);assert.equal(batch.count,0);
 g.position.x=0;sync(cam,()=>true);assert.equal(g.parent,scene);assert.equal(batch.count,0);
 sync(cam,()=>false);assert.equal(g.parent,null);assert.equal(batch.count,1);
 
});

test('local collision lookup matches full scan across cell edges and camera reach',()=>{
 const boxes=[{x:6.1,z:-5.9,w:.27,d:6.3,h:3.4},{x:0,z:0,w:40,d:.25,h:5},{x:-2,z:5,w:1,d:2,h:.7}];
 const index=makeCollisionIndex(boxes);
 for(let x=-13;x<=13;x+=.29)for(let z=-12;z<=12;z+=.33){
  assert.equal(index.solid(x,z),blocked(boxes,x,z));
  const eye={x,y:1.55,z},tail={x:x+2.7,y:2.1,z:z-3.1};
  assert.equal(index.camera(eye,tail),cameraFraction(eye,tail,boxes));
 }
 assert.equal(index.visibility(0,-1,0,1),false);
 assert.equal(index.visibility(-2,4,-2,7),true);
});
