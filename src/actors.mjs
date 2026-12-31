import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Original modular, vertex-painted costumes. Coordinates are in metres, facing -Z.
const roles=Object.freeze({
 hero: {label:'Наёмник',fit:1,depth:1,skin:0xb88665,coat:0x62765b,trim:0x3c4534,hood:0x485448,pants:0x464344,hair:0x422f28,style:'scarf',beard:true},
 host: {label:'Герд',fit:1.12,depth:1.18,skin:0xc4916f,coat:0x974f35,trim:0x5d392e,hood:0x7d5743,pants:0x564333,hair:0x8c8173,style:'apron',beard:true,old:true},
 guard:{label:'Рупрехт',fit:1.08,depth:1.08,skin:0xa8725d,coat:0x844337,trim:0x422d2a,hood:0x644444,pants:0x4c4940,hair:0x443329,style:'vest',beard:true},
 merchant:{label:'Торговка',fit:.93,depth:1.03,skin:0xb77e5d,coat:0x9d7849,trim:0x664238,hood:0x836953,pants:0x534a42,hair:0x584135,style:'kerchief'},
 traveler:{label:'Путник',fit:.95,depth:.91,skin:0x9a6e53,coat:0x50687a,trim:0x354854,hood:0x3d5365,pants:0x434a4b,hair:0x2d2726,style:'cloak'},
 artisan:{label:'Ремесленник',fit:1.05,depth:.98,skin:0xb38868,coat:0x81694e,trim:0x513e2d,hood:0x895141,pants:0x57534a,hair:0x583f30,style:'leather',beard:true},
 scribe:{label:'Лоренц',fit:.86,depth:.86,skin:0xc89b7a,coat:0x625776,trim:0x423950,hood:0x474050,pants:0x4e424f,hair:0x58443b,style:'scribe'},
 poet:{label:'Иво',fit:.91,depth:.95,skin:0xad8469,coat:0x45736b,trim:0x37534f,hood:0x5f6d5f,pants:0x4a5150,hair:0x827567,style:'poet',beard:true,old:true},
 captain:{label:'Эльза',fit:.99,depth:1.02,skin:0xb98562,coat:0x6d7476,trim:0x444a4d,hood:0x6a727b,pants:0x4c4950,hair:0x6d4b36,style:'armour'}
});
export const ACTOR_ROLES=Object.freeze(Object.keys(roles));
const linen=0xc4b290,bone=0xd4c4a4,leather=0x5d4637,boots=0x372d29,sole=0x242223,brass=0xb89658,steel=0xa4a4a0,ash=0x574742;
const vivid=new T.MeshLambertMaterial({name:'Vertex-painted figures',vertexColors:true});
const meshBank=new Map(),paintBank=new Map();
const indexTransform=new T.Matrix4(),rot=new T.Euler(),quat=new T.Quaternion(),offset=new T.Vector3(),scale=new T.Vector3();

function rings(rows,sides=8,{bottom=true,top=true}={}){
 const p=[],t=[];
 // Rows: [height, horizontal radius, depth radius, forward/back offset].
 for(const [h,rx,rz,z=0] of rows){
  for(let i=0;i<sides;i++){
   const k=i*Math.PI*2/sides;p.push(Math.sin(k)*rx,h,Math.cos(k)*rz+z);
  }
 }
 for(let r=1;r<rows.length;r++){
  for(let j=0;j<sides;j++){
   const i=(r-1)*sides+j,k=(r-1)*sides+(j+1)%sides;t.push(i,k,k+sides,i,k+sides,i+sides);
  }
 }
 const first=rows[0],last=rows.at(-1),upper=(rows.length-1)*sides;
 if(bottom){
  const center=p.length/3;p.push(0,first[0],first[3]??0);
  for(let j=0;j<sides;j++)t.push(center,(j+1)%sides,j);
 }
 if(top){
  const center=p.length/3;p.push(0,last[0],last[3]??0);
  for(let j=0;j<sides;j++)t.push(center,upper+j,upper+(j+1)%sides);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(t);g.computeVertexNormals();return g;
}
const block=new T.BoxGeometry(1,1,1);
block.deleteAttribute('uv');
const bodyShape=rings([[.75,.228,.15],[.86,.267,.172],[1.00,.231,.146],[1.21,.25,.164],[1.37,.292,.155],[1.46,.262,.139],[1.49,.14,.101]],10);
// Skin and headwear share one exact boundary. Neither section is capped here:
 // the old overlapping skull/cap shells produced a flickering, speckled hairline.
const faceRim=[.103,.144,.126,.012];
const faceShape=rings([[-.17,.071,.085,-.037],[-.12,.10,.123,-.018],[-.037,.139,.147,-.008],[.046,.151,.133,.004],faceRim],12,{top:false});
const crownRows={
 fabric:[[.137,.163,.137,.018],[.184,.143,.122,.023],[.207,.075,.078,.023]],
 hood:[[.132,.163,.146,.028],[.179,.147,.139,.032],[.207,.081,.082,.035]],
 apron:[[.133,.163,.139,.019],[.17,.155,.128,.021],[.187,.09,.082,.020]],
 armour:[[.135,.158,.146,.018],[.179,.133,.131,.020],[.2,.073,.082,.022]]
};
function faceDepth(x,y){
 const p=faceShape.attributes.position,i=faceShape.index;
 let nearest=Infinity;
 for(let n=0;n<i.count;n+=3){
  const a=i.getX(n),b=i.getX(n+1),c=i.getX(n+2);
  const ax=p.getX(a),ay=p.getY(a),bx=p.getX(b),by=p.getY(b),cx=p.getX(c),cy=p.getY(c);
  const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(Math.abs(den)<1e-10)continue;
  const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den,w=1-u-v;
  if(Math.min(u,v,w)>=-1e-6)nearest=Math.min(nearest,u*p.getZ(a)+v*p.getZ(b)+w*p.getZ(c));
 }
 if(!Number.isFinite(nearest))throw new Error('Facial paint outside sculpted skin surface');
 return nearest;
}
// Small polygons follow the sculpted cheek instead of floating as flat rectangles.
function paintedPatch(x,y,rx,ry,angle,lift){
 const p=[x,y,faceDepth(x,y)-lift],idx=[];
 for(let i=0;i<8;i++){
  const t=-i*Math.PI/4,u=Math.cos(t)*rx,v=Math.sin(t)*ry;
  const px=x+u*Math.cos(angle)-v*Math.sin(angle),py=y+u*Math.sin(angle)+v*Math.cos(angle);
  p.push(px,py,faceDepth(px,py)-lift);idx.push(0,i+1,(i+1)%8+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function visor(depth,width){
 const p=[],t=[];
 for(let i=0;i<=8;i++){
  const offset=(i-4)/4,k=Math.PI+offset*width,flare=Math.max(0,Math.cos(offset*Math.PI/2));
  const sin=Math.sin(k),cos=Math.cos(k),ix=sin*.141,iz=.012+cos*.122;
  const xx=sin*(.152+.024*flare),zz=.012+cos*(.129+depth*flare);
  const innerY=.108,outerY=.106-.021*flare;
  p.push(ix,innerY,iz,xx,outerY,zz,xx,outerY-.011,zz,ix,innerY-.011,iz);
  if(i){
   const a=(i-1)*4,b=i*4;
   t.push(a,a+1,b+1,a,b+1,b, a+1,a+2,b+2,a+1,b+2,b+1, a+3,b+3,b+2,a+3,b+2,a+2);
  }
 }
 t.push(0,3,2,0,2,1,32,33,34,32,34,35);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(t);g.computeVertexNormals();return g;
}
const limb=rings([[-.57,.056,.053,-.01],[-.43,.071,.07,-.005],[-.22,.095,.089],[0,.102,.103]],7);
const stocking=rings([[-.63,.068,.071],[-.36,.096,.092],[-.058,.114,.122]],7);
const soleSeam=[-.834,.107,.15,-.074];
const foot=rings([soleSeam,[-.802,.111,.154,-.075],[-.69,.071,.083,-.018],[-.56,.071,.073,0]],8,{bottom:false});
const hand=rings([[-.674,.023,.024,-.017],[-.626,.047,.042,-.021],[-.57,.048,.045,-.007],[-.535,.041,.039]],7);
const cuff=rings([[-.034,.077,.072],[.034,.084,.085]],7);
const nose=rings([[-.033,.028,.025,-.019],[.015,.026,.04,-.025],[.057,.011,.015,.006]],6);
const beltShape=rings([[-.026,.255,.165],[.029,.251,.17]],10);
const fabric=rings([[0,.224,.151], [.032,.251,.163], [.092,.239,.151]],8);
const blade=rings([[-.963,.005,.006],[-.87,.041,.014],[-.23,.037,.017],[-.16,.039,.017]],4);
const simpleBody=rings([[.75,.224,.15],[.89,.267,.172],[1.35,.29,.16],[1.49,.14,.101]],7);
const simpleFace=rings([[-.17,.071,.085,-.037],[-.046,.137,.146,-.01],[.047,.149,.13,.004],faceRim],8,{top:false});
const simpleHood=rings([faceRim,[.15,.161,.143,.023],[.202,.080,.083,.033]],8,{bottom:false});
const simpleArm=rings([[-.57,.057,.055,-.01],[-.25,.091,.087],[0,.102,.103]],6);
const simpleLeg=rings([[-.63,.068,.071],[-.058,.114,.122]],6);
const simpleFoot=rings([[-.856,.10,.147,-.074],[-.798,.105,.15,-.075],[-.56,.071,.073,0]],7);
const swordGrip=rings([[-.147,.024,.021],[-.025,.023,.02]],6);
const bootSole=rings([[-.855,.099,.142,-.073],soleSeam],8,{top:false});
const sphere=new T.IcosahedronGeometry(1,0);sphere.deleteAttribute('uv');
// IcosahedronGeometry is non-indexed; merge every painted piece as indexed geometry.
if(!sphere.index)sphere.setIndex(Array.from({length:sphere.attributes.position.count},(_,i)=>i));

function dyed(base,hex,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
 const g=base.clone();offset.set(x,y,z);quat.setFromEuler(rot.set(rx,ry,rz));scale.set(sx,sy,sz);
 g.applyMatrix4(indexTransform.compose(offset,quat,scale));
 const n=g.attributes.normal,p=g.attributes.position,c=new T.Color(hex),rgb=new Uint8Array(p.count*3);
 for(let i=0;i<p.count;i++){
  const tone=.9+.1*Math.max(0,n.getY(i))+.048*Math.max(0,-n.getZ(i));
  rgb[i*3]=Math.min(255,Math.round(c.r*tone*255));
  rgb[i*3+1]=Math.min(255,Math.round(c.g*tone*255));
  rgb[i*3+2]=Math.min(255,Math.round(c.b*tone*255));
 }
 g.setAttribute('color',new T.BufferAttribute(rgb,3,true));return g;
}
function bake(name,parts){
 const g=mergeGeometries(parts);
 for(const p of parts)p.dispose();
 if(!g)throw new Error('Can not combine actor geometry: '+name);
 g.name=name;
 const n=g.attributes.normal,a=new Int8Array(n.count*3);
 for(let i=0;i<n.count;i++){
  a[3*i]=Math.round(127*n.getX(i));a[3*i+1]=Math.round(127*n.getY(i));a[3*i+2]=Math.round(127*n.getZ(i));
 }
 g.setAttribute('normal',new T.BufferAttribute(a,3,true));
 g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function torso(r){
 const f=r.fit,d=r.depth;
 const torsoParts=[dyed(bodyShape,r.coat,0,0,0,f,1,d),
  dyed(fabric,r.trim,0,.745,0,f,1,d),
  dyed(beltShape,leather,0,1.017,0,f,1,d),
  dyed(block,brass,.075,1.019,-.176*d,.067,.053,.022),
  dyed(block,ash,.075,1.02,-.191*d,.037,.023,.007)];
 const top=r.style==='armour'?0x9f9074:linen;
 torsoParts.push(dyed(block,top,-.057,1.408,-.122*d,.105,.05,.028,0,0,-.24),
  dyed(block,top,.057,1.408,-.122*d,.105,.05,.028,0,0,.24));
 const cloth=(hex,x,y,z,w,h,ang=0)=>torsoParts.push(dyed(block,hex,x,y,z,w,h,.025,0,0,ang));
 if(r.style==='scarf'||r.style==='cloak'){
  torsoParts.push(dyed(rings([[1.09,.186,.12,.08],[1.26,.27,.15,.058],[1.45,.252,.14,.035]],8),r.trim,0,0,0,f,1,d));
  cloth(leather,-.051,1.25,-.159*d,.059,.43,-.43);
  torsoParts.push(dyed(block,0x765741,.19,.975,.128,.145,.186,.097,.14,.15,-.1));
 }else if(r.style==='apron'||r.style==='kerchief'||r.style==='leather'){
  const contrast=r.style==='apron'?0xa68768:r.style==='kerchief'?0xc09a62:0x614836;
  cloth(contrast,0,.893,-.161*d,.31*f,.20,.035);
  cloth(contrast,0,1.208,-.172*d,.20*f,.26);
  cloth(leather,-.12*f,1.355,-.133*d,.037,.11,.44);
  cloth(leather,.12*f,1.355,-.133*d,.037,.11,-.44);
 }else if(r.style==='armour'){
  torsoParts.push(dyed(rings([[1.065,.234,.163],[1.25,.25,.175],[1.4,.233,.15]],9),0x838991,0,0,0,f,1,d));
  cloth(0x885441,.055,1.237,-.177*d,.064,.39,.62);
  for(const x of [-.172,.172])torsoParts.push(dyed(block,brass,x,1.273,-.153*d,.027,.027,.016));
 }else{
  const ribbon=r.style==='vest'?0x6e5143:r.style==='poet'?0xb69b77:0x8f6e8d;
  cloth(ribbon,-.033,1.226,-.156*d,.037,.38,-.1);
  for(let j=0;j<3;j++)torsoParts.push(dyed(block,brass,.055,1.14+j*.073,-.166*d,.021,.022,.011));
 }
 if(r.style==='poet'||r.style==='scribe'){
  const x=r.style==='scribe'?-.223:.233;
  torsoParts.push(dyed(block,leather,x,1.005,-.132*d,.126,.178,.057,0,.1,.18),dyed(block,bone,x,1.009,-.162*d,.096,.155,.018,0,.1,.18));
 }
 return torsoParts;
}
function face(r){
 const eye=0x392b27,covered=['scarf','cloak','vest','poet','kerchief'].includes(r.style);
 const parts=[dyed(faceShape,r.skin),dyed(cuff,r.skin,0,-.19,.011,.83,1.55,.96),
  dyed(nose,r.skin,0,-.043,faceDepth(0,-.04)+.011,.75,.70,.70)];
 const paint=(hex,x,y,rx,ry,angle,lift)=>{
  const patch=paintedPatch(x,y,rx,ry,angle,lift);
  parts.push(dyed(patch,hex));patch.dispose();
 };
 paint(r.beard?0x745144:0x946252,0,-.103,.034,.005,-.06,.003);
 if(!r.beard)paint(0xa67261,0,-.115,.019,.004,-.05,.002);
 for(const side of [-1,1]){
  const x=side*.059,a=side*.13;
  if(!covered)parts.push(dyed(sphere,r.skin,side*.132,-.013,.018,.022,.038,.023));
  paint(0x7d574d,x,.018,.027,.010,a,.003);
  paint(0xc5ac93,x,.016,.021,.005,a,.0047);
  paint(eye,x-side*.002,.016,.008,.006,0,.0063);
  paint(r.hair,x,.046,.026,r.old?.006:.005,a,.003);
 }
 if(r.beard){
  const beardShape=rings([[-.193,.036,.053,-.048],[-.158,.073,.098,-.031],[-.116,.097,.113,-.020]],9);
  parts.push(dyed(beardShape,r.hair));
 }
 const style=r.style==='armour'?'armour':covered?'hood':r.style==='apron'?'apron':'fabric';
 const crown=rings([faceRim,...crownRows[style]],12,{bottom:false});
 parts.push(dyed(crown,r.hood));crown.dispose();
 if(!covered){
  const brim=visor(r.style==='armour'?.043:.052,r.style==='armour'?1.32:1.04);
  parts.push(dyed(brim,r.style==='armour'?0x9c9b8e:r.trim));brim.dispose();
 }else{
  const sideCount=r.style==='poet'||r.style==='kerchief'?[1]:[-1,1];
  for(const side of sideCount){
   // Tapered fabric flaps sit against the side/back, leaving both eyes unobstructed.
   parts.push(dyed(sphere,r.hood,side*.124,-.023,.030,.037,.13,.077,0,0,-side*.19));
  }
 }
 return parts;
}
function arm(r,side){
 const rolled=r.style==='apron'||r.style==='leather';
 const parts=[dyed(limb,r.coat,0,0,0,1,rolled?.8:1,1),dyed(hand,r.skin)];
 parts.push(dyed(cuff,rolled?linen:r.trim,0,rolled?-.443:-.513,-.002,1,1,1));
 if(rolled)parts.push(dyed(cuff,r.skin,0,-.495,-.007,.84,2.1,.92));
 if(r.style==='armour'||r.style==='vest'&&side===1)
  parts.push(dyed(sphere,r.style==='armour'?0x8b9297:leather,side*.018,-.069,-.006,.116,.13,.115));
 return parts;
}
function leg(r){
 const parts=[dyed(stocking,r.pants),dyed(foot,boots),dyed(bootSole,sole)];
 if(r.style==='scarf'||r.style==='vest'||r.style==='armour')
  parts.push(dyed(cuff,r.trim,0,-.511,-.007,.94,.58,.96));
 return parts;
}
let swordGeometry;
function detail(role,r){
 if(!meshBank.has(role)){
  const g={body:bake(role+' torso',torso(r)),face:bake(role+' head',face(r)),left:bake(role+' left arm',arm(r,-1)),right:bake(role+' right arm',arm(r,1)),boot:bake(role+' leg',leg(r))};
  meshBank.set(role,g);
 }
 swordGeometry??=bake('Iron sword',[
  dyed(blade,steel),dyed(swordGrip,boots),dyed(block,brass,0,-.151,0,.216,.031,.047,0,0,-.06),
  dyed(sphere,brass,0,-.019,0,.041,.035,.038)
 ]);
 return meshBank.get(role);
}
function lowMaterial(hex){
 if(!paintBank.has(hex))paintBank.set(hex,new T.MeshStandardMaterial({color:hex,roughness:.92}));
 return paintBank.get(hex);
}
export function createActor(scene,role){
 const r=roles[role];
 if(!Object.hasOwn(roles,role))throw new Error('Unknown character role: '+role);
 const shape=detail(role,r),g=new T.Group();g.name=r.label;scene.add(g);
 const group=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
 const detailParts=[];
 const sculpt=(parent,geometry)=>{const a=new T.Mesh(geometry,vivid);a.castShadow=true;a.receiveShadow=true;parent.add(a);detailParts.push(a);return a};
 const head=group(g,0,1.68,-.026);
 const arms=[group(g,-.34*r.fit,1.46),group(g,.34*r.fit,1.46)];
 const legs=[group(g,-.14*r.fit,.86),group(g,.14*r.fit,.86)];
 sculpt(g,shape.body);sculpt(head,shape.face);sculpt(arms[0],shape.left);sculpt(arms[1],shape.right);
 for(const l of legs)sculpt(l,shape.boot);
 const sword=group(arms[1],0,-.56,-.1);sculpt(sword,swordGeometry);sword.visible=false;

 const lowParts=[];
 const proxy=(parent,geo,color,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{
  const m=new T.Mesh(geo,lowMaterial(color));m.layers.set(31);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.matrixAutoUpdate=false;m.updateMatrix();parent.add(m);lowParts.push(m);
 };
 proxy(g,simpleBody,r.coat,0,0,0,r.fit,1,r.depth);
 proxy(g,block,r.style==='apron'?0xa68768:leather,0,r.style==='apron'?.977:1.017,-.169*r.depth,.37*r.fit,r.style==='apron'?.19:.05,.025);
 proxy(head,simpleFace,r.skin);
 proxy(head,simpleHood,r.hood);
 for(const l of legs){proxy(l,simpleLeg,r.pants);proxy(l,simpleFoot,boots);}
 for(const a of arms)proxy(a,simpleArm,r.coat);
 // Retain clear hands in the low silhouette without duplicating shaded textures.
 for(const a of arms)proxy(a,sphere,r.skin,0,-.583,-.012,.051,.07,.049);
 proxy(sword,blade,steel);
 proxy(sword,block,brass,0,-.151,0,.216,.031,.047);
 return {g,head,arms,legs,sword,lowParts,detailParts,lod:0};
}
