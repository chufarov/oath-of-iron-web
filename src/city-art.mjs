import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const SIZE=256,PAD=7,COLS=4,ROWS=2;
const facePalettes=[
 ['#b2ab89','#49362c','#766856','#566147','#6c402f'],
 ['#bc9987','#5c3a31','#756560','#4b5553','#74473a'],
 ['#a8b0ad','#3a4547','#696c67','#435565','#725746'],
 ['#bcaa85','#523a32','#82786b','#545647','#5f3d37'],
 ['#b5aea0','#544238','#746d62','#625a48','#665146'],
 ['#a7a5a1','#384443','#6d7272','#536160','#5e5147'],
 ['#b29573','#4c392e','#78665c','#5a5b43','#704c39']
];
export function seeded(seed){
 let x=seed>>>0;
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const rgb=(r,g=r,b=r)=>'rgb('+r+','+g+','+b+')';

function speckle(c,rng,max,count){
 for(let i=0;i<count;i++){
  const x=rng()*max,y=rng()*max,w=.7+rng()*2.9,h=.45+rng()*1.7;
  c.fillStyle=rng()>.57?'rgba(246,236,215,.12)':'rgba(42,35,34,.10)';
  c.fillRect(x,y,w,h);
 }
}
function timber(c,x1,y1,x2,y2,thick,dark){
 c.lineCap='square';c.beginPath();c.moveTo(x1,y1+2);c.lineTo(x2,y2+2);c.strokeStyle='rgba(40,25,25,.27)';c.lineWidth=thick+2;c.stroke();
 c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=dark;c.lineWidth=thick;c.stroke();
 c.beginPath();c.moveTo(x1-1,y1-2);c.lineTo(x2-1,y2-2);c.strokeStyle='#c7a58240';c.lineWidth=1;c.stroke();
 c.fillStyle='#272722';
 for(const [x,y] of [[x1,y1],[x2,y2]]){c.beginPath();c.arc(x,y,1.35,0,Math.PI*2);c.fill();}
}
function stoneBase(c,x,y,w,h,stone,rng){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle='#514940';c.fillRect(x,y,w,h);
 for(let row=0;row<Math.ceil(h/13);row++){
  let px=x-(row%2)*14;
  while(px<x+w){
   const sw=14+rng()*26;c.fillStyle=stone;c.fillRect(px+1,y+row*13+1,sw-2,11);
   c.fillStyle=rng()<.5?'#dbd3bc27':'#2e29292c';c.fillRect(px+2,y+row*13+2,sw-4,9);
   c.fillStyle='#daceb938';c.fillRect(px+3,y+row*13+2,sw-6,1);
   c.fillStyle='#35312d40';c.fillRect(px+5,y+row*13+11,sw-8,1);
   px+=sw;
  }
 }
 c.restore();
}
function windowArt(c,x,y,w,h,shutter){
 c.fillStyle='#30282260';c.fillRect(x-4,y+1,w+9,h+8);
 c.fillStyle='#43342c';c.fillRect(x-4,y-4,w+8,h+9);
 c.fillStyle=shutter;c.fillRect(x-13,y-1,8,h+5);c.fillRect(x+w+5,y-1,8,h+5);
 c.fillStyle='#ded1a83b';for(let i=3;i<h;i+=5){c.fillRect(x-12,y+i,7,1);c.fillRect(x+w+6,y+i,6,1)}
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#393c3a');g.addColorStop(.44,'#736044');g.addColorStop(1,'#c89558');
 c.fillStyle=g;c.fillRect(x,y,w,h);
 c.strokeStyle='#e2c38849';c.lineWidth=1;for(let i=-1;i<5;i++){c.beginPath();c.moveTo(x+Math.max(0,i)*4,y+2);c.lineTo(x+Math.max(0,i+1)*4,y+h-2);c.stroke();}
 c.fillStyle='#43332a';c.fillRect(x+w*.48,y,2,h);c.fillRect(x,y+h*.46,w,2);
 c.fillStyle='#9f8c71';c.fillRect(x-6,y+h+2,w+12,3);
 c.fillStyle='#382e27';c.fillRect(x-6,y+h+5,w+12,2);
}
function door(c,x,y,w,h,wood,stone){
 const arch=()=>{
  c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+w*.5);c.arc(x+w*.5,y+w*.5,w*.5,Math.PI,0);c.lineTo(x+w,y+h);c.closePath();
 };
 arch();c.strokeStyle=stone;c.lineWidth=11;c.stroke();c.fillStyle=wood;c.fill();c.save();arch();c.clip();
 const g=c.createLinearGradient(x,y,x+w,y);g.addColorStop(0,'#30272398');g.addColorStop(.46,'#d7a07330');g.addColorStop(1,'#231f257d');c.fillStyle=g;c.fillRect(x,y,w,h);
 for(let i=0;i<w;i+=5){c.fillStyle='#241e2061';c.fillRect(x+i,y,1,h);c.fillStyle='#d1a87835';c.fillRect(x+i+1,y,1,h);}
 c.fillStyle='#343233';c.fillRect(x,y+h*.5,w,3);c.fillRect(x,y+h*.79,w,3);
 c.fillStyle='#c0a376';c.fillRect(x+w*.72,y+h*.62,3,7);c.restore();
 c.fillStyle='#a59783';c.fillRect(x-6,y+h-4,w+12,4);
}
function paintFace(c,index){
 const rng=seeded(50081+index*33271);
 const [plaster,beam,stone,shutter,wood]=facePalettes[index];
 c.fillStyle=plaster;c.fillRect(0,0,SIZE,SIZE);
 const wash=c.createLinearGradient(0,0,SIZE,SIZE);
 wash.addColorStop(0,'#fff0c428');wash.addColorStop(.48,'#ffffff00');wash.addColorStop(1,'#3f333437');c.fillStyle=wash;c.fillRect(0,0,SIZE,SIZE);
 for(let i=0;i<120;i++){const x=rng()*256,y=rng()*256;c.fillStyle=rng()<.6?'#ada18a24':'#68564c18';c.fillRect(x,y,1+rng()*33,1+rng()*23)}
 speckle(c,rng,256,1150);
 stoneBase(c,0,201,256,56,stone,rng);
 if(index>=5)stoneBase(c,0,0,256,201,stone,rng);
 if(index!==6){
  const vertical=index===1?[4,69,126,185,252]:index===3?[4,80,173,252]:[4,61,128,195,252];
  for(const x of vertical)timber(c,x,0,x,203,7,beam);
  for(const y of [5,105,117,198])timber(c,0,y,256,y,y===117?10:7,beam);
  if(index%2===0){timber(c,9,97,57,13,6,beam);timber(c,247,97,198,13,6,beam);}
  else {timber(c,8,122,50,195,5,beam);timber(c,248,122,205,195,5,beam);}
 }
 const horizontal=index<4?(index===3?[35,118,200]:[78,157]):[47,176];
 for(const x of horizontal)windowArt(c,x,29,index===3?19:24,index===1?52:44,shutter);
 if(index<4){windowArt(c,41,143,28,40,shutter);windowArt(c,187,143,25,37,shutter);door(c,index===1?125:107,152,42,103,wood,stone);}
 else if(index!==6){windowArt(c,91,144,24,39,shutter);windowArt(c,162,144,21,34,shutter);}
 else {timber(c,0,103,256,103,7,beam);timber(c,0,192,256,192,7,beam);}
}
function paintRoof(c){
 const rng=seeded(42136);
 c.fillStyle='#433d3a';c.fillRect(0,0,256,256);
 for(let y=-15,row=0;y<256;y+=18,row++)for(let x=-(row%2)*13;x<256;x+=28){
  const k=52+Math.round(rng()*17);c.fillStyle=rgb(k+22,k+1,k-6);
  c.beginPath();c.roundRect(x+1,y+1,27,19,[2,2,5,5]);c.fill();
  c.fillStyle='#e0b78c31';c.fillRect(x+4,y+2,20,1);
  c.fillStyle='#32262255';c.fillRect(x+4,y+16,20,1);
 }
 speckle(c,rng,256,705);
}
export function atlasTile(tile,u,v){
 if(!Number.isInteger(tile)||tile<0||tile>=COLS*ROWS)throw RangeError('unknown city atlas tile');
 const x=(tile%COLS)*SIZE+PAD+.5,y=Math.floor(tile/COLS)*SIZE+PAD+.5;
 const span=SIZE-2*PAD-1;
 return [(x+u*span)/(COLS*SIZE),1-(y+(1-v)*span)/(ROWS*SIZE)];
}
// Three's BoxGeometry groups are +X, -X, +Y, -Y, +Z, -Z.
// A painted side replaces the original face instead of hovering over it.
export function unpaintedBox(source,sides){
 const painted=new Set(sides.map(s=>[4,5,0,1][s]));
 const g=source.clone(),ids=[];
 for(let i=0;i<source.groups.length;i++)if(!painted.has(i)){
  const {start,count}=source.groups[i];
  for(let j=start;j<start+count;j++)ids.push(source.index.getX(j));
 }
 g.setIndex(ids);g.clearGroups();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function makeAtlas(){
 const image=canvas(SIZE*COLS,SIZE*ROWS),c=image.getContext('2d');
 for(let i=0;i<COLS*ROWS;i++){
  c.save();c.translate((i%COLS)*SIZE,Math.floor(i/COLS)*SIZE);
  c.beginPath();c.rect(0,0,SIZE,SIZE);c.clip();
  // UVs sample the interior. Extend paint at the edges to resist mip bleed.
  const tile=canvas(SIZE,SIZE),t=tile.getContext('2d');
  if(i===7)paintRoof(t);else paintFace(t,i);
  c.drawImage(tile,PAD,PAD,SIZE-2*PAD,SIZE-2*PAD);
  c.drawImage(tile,0,0,SIZE,1,PAD,0,SIZE-2*PAD,PAD);
  c.drawImage(tile,0,SIZE-1,SIZE,1,PAD,SIZE-PAD,SIZE-2*PAD,PAD);
  c.drawImage(tile,0,0,1,SIZE,0,0,PAD,SIZE);
  c.drawImage(tile,SIZE-1,0,1,SIZE,SIZE-PAD,0,PAD,SIZE);
  c.restore();
 }
 const texture=new T.CanvasTexture(image);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
}
export function cityFacades(){
 const map=makeAtlas(), material=new T.MeshLambertMaterial({map,shadowSide:T.BackSide});
 const matte=new T.MeshBasicMaterial({map,color:0xdfdbcb});const surfaces=new Set(),fixedRoofs=[];
 const chunks=new Map(), roofGeo=new T.BoxGeometry(1,1,1),a=roofGeo.attributes.uv;
 for(let i=0;i<a.count;i++){const [u,v]=atlasTile(7,a.getX(i),a.getY(i));a.setXY(i,u,v)}
 function face(x,z,w,d,h,side,tile){
  const key=Math.floor(x/9)+':'+Math.floor(z/9);
  if(!chunks.has(key))chunks.set(key,{xyz:[],norm:[],uv:[],idx:[]});
  const c=chunks.get(key),i=c.xyz.length/3, a=-w/2,b=w/2,l=-d/2,r=d/2;
  const e=[
   [[a,r],[b,r],[0,0,1]],[[b,l],[a,l],[0,0,-1]],
   [[b,r],[b,l],[1,0,0]],[[a,l],[a,r],[-1,0,0]]
  ][side];
  for(const [point,y] of [[e[0],0],[e[1],0],[e[1],h],[e[0],h]]){c.xyz.push(x+point[0],y,z+point[1]);c.norm.push(...e[2]);}
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])c.uv.push(...atlasTile(tile,u,v));
  c.idx.push(i,i+1,i+2,i,i+2,i+3);
 }
 function flush(scene){
  for(const c of chunks.values()){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(c.xyz,3));g.setAttribute('normal',new T.Float32BufferAttribute(c.norm,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(c.uv,2));g.setIndex(new T.Uint16BufferAttribute(c.idx,1));
   const m=new T.Mesh(g,material);m.receiveShadow=true;m.castShadow=true;m.matrixAutoUpdate=false;scene.add(m);surfaces.add(m);
  }
  chunks.clear();
  // Batch non-interactive roof surfaces by neighbourhood. Roofs that can hide
  // above the player stay independent, as do the ordinary colliders.
  scene.updateMatrixWorld(true);
  const blocks=new Map();
  for(const m of fixedRoofs){
   const el=m.matrixWorld.elements,k=Math.floor(el[12]/11)+':'+Math.floor(el[14]/11);
   if(!blocks.has(k))blocks.set(k,[]);blocks.get(k).push(m);
  }
  for(const block of blocks.values()){
   if(block.length<2)continue;
   const pieces=block.map(m=>m.geometry.clone().applyMatrix4(m.matrixWorld));
   const merged=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());
   if(!merged)continue;
   for(const m of block){m.removeFromParent();surfaces.delete(m);}
   const roof=new T.Mesh(merged,material);roof.castShadow=roof.receiveShadow=true;roof.matrixAutoUpdate=false;
   scene.add(roof);surfaces.add(roof);
  }
  fixedRoofs.length=0;
 }
 function setLite(low){for(const m of surfaces)m.material=low?matte:material;}
 function setSampling(n){if(map.anisotropy!==n){map.anisotropy=n;map.needsUpdate=true;}}
 function trackRoof(m,hideable){surfaces.add(m);if(!hideable)fixedRoofs.push(m);return m;}
 return {face,flush,material,roofGeo,trackRoof,setLite,setSampling,surfaces};
}

export function paintPaving(c,size=512){
 const rand=seeded(197799);
 c.fillStyle='#4b453f';c.fillRect(0,0,size,size);
 for(let row=-1;row<=12;row++)for(let col=-2;col<=10;col++){
  const tile=seeded(191000+((row%12+12)%12)*241+((col%8+8)%8)*71);
  const ox=col*(size/8)+(row%2)*(size/16),oy=row*(size/12);
  const p=oy+2+tile()*2, q=ox+3+tile()*2,w=(size/8)-9+tile()*3,h=(size/12)-7+tile()*2;
  const stone=72+Math.round(tile()*35);
  const g=c.createLinearGradient(q,p,q+w,p+h);g.addColorStop(0,rgb(stone+14,stone+9,stone+1));g.addColorStop(1,rgb(stone-6,stone-7,stone-12));
  c.fillStyle='#24282b82';c.beginPath();c.roundRect(q,p+3,w+1,h+1,7);c.fill();
  c.fillStyle=g;c.beginPath();c.roundRect(q,p,w,h,7);c.fill();
  c.strokeStyle='#cec1aa40';c.lineWidth=1.5;c.beginPath();c.moveTo(q+7,p+1);c.lineTo(q+w-7,p+1);c.stroke();
  if(tile()<.21){
   c.strokeStyle='#39383980';c.beginPath();c.moveTo(q+w*.62,p+1);c.lineTo(q+w*.57,p+h*.31);c.lineTo(q+w*.67,p+h*.55);c.stroke();
  }
  if(tile()<.14){c.fillStyle='#414e403d';c.fillRect(q+9,oy+42,w*.45,3)}
 }
 speckle(c,rand,size,1800);
}

export function citySky(scene){
 const uniforms={horizon:{value:new T.Color()},zenith:{value:new T.Color()},gold:{value:new T.Color()}};
 const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,vertexShader:`
  uniform vec3 horizon;uniform vec3 zenith;uniform vec3 gold;
  varying vec3 vTint;
  void main(){
   vec3 d=normalize(position);float y=max(0.,d.y);
   float cloud=(sin(d.x*14.+d.z*8.+y*30.)*.5+.5)*(sin(d.z*15.-y*22.)*.5+.5);
   float warm=smoothstep(.35,1.,dot(d,normalize(vec3(-.72,.24,-.58))));
   vec3 tint=mix(horizon,zenith,smoothstep(0.,.77,y));
   tint=mix(tint,gold,warm*(1.-smoothstep(.15,.64,y))*.62);
   vTint=mix(tint,horizon,smoothstep(.54,.89,cloud)*smoothstep(.05,.35,y)*.42);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;
  }`,
 fragmentShader:`
  varying vec3 vTint;
  void main(){
   gl_FragColor=vec4(vTint,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const sky=new T.Mesh(new T.SphereGeometry(12,28,14),material);
 sky.renderOrder=900;sky.frustumCulled=false;scene.add(sky);
 function weather(late){
  uniforms.horizon.value.setHex(late?0xc0ad9a:0x9caab3);
  uniforms.zenith.value.setHex(late?0x607a8d:0x536877);
  uniforms.gold.value.setHex(late?0xe8c69b:0xafb3b0);
 }
 weather(false);
 return {sky,weather};
}
