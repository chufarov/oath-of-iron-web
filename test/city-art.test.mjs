import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasTile,seeded} from '../src/city-art.mjs';
test('facade and roof UVs stay inside their own padded atlas cells',()=>{
 const boxes=[];
 for(let i=0;i<8;i++){
  const [u0,v0]=atlasTile(i,0,0),[u1,v1]=atlasTile(i,1,1);
  assert(u0>0&&u0<u1&&u1<1&&v0>0&&v0<v1&&v1<1);
  boxes.push([u0,u1,v0,v1]);
 }
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
  const [a,b,c,d]=boxes[i],[e,f,g,h]=boxes[j];
  assert(b<e||f<a||d<g||h<c);
 }
 assert.throws(()=>atlasTile(9,0,0),RangeError);
});
test('procedural detail has stable seeds and stays within the unit range',()=>{
 const a=seeded(42),b=seeded(42),d=seeded(43);
 assert.notEqual(a(),d());b();
 for(let i=0;i<200;i++){const n=a();assert(n>=0&&n<1);assert.equal(n,b());}
});

test('painted atlas sides replace the support faces instead of sharing depth',async()=>{
 const {unpaintedBox}=await import('../src/city-art.mjs');
 const {BoxGeometry}=await import('three');
 const source=new BoxGeometry(1,1,1);
 const cap=unpaintedBox(source,[0,1,2,3]),single=unpaintedBox(source,[0]);
 assert.equal(source.index.count,36);
 assert.equal(cap.index.count,12);
 assert.equal(single.index.count,30);
 const c=cap.attributes.normal;
 for(let i=0;i<cap.index.count;i++)assert.equal(Math.abs(c.getY(cap.index.getX(i))),1);
 for(let i=0;i<single.index.count;i++)assert.notEqual(single.attributes.normal.getZ(single.index.getX(i)),1);
});
