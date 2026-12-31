import * as T from 'three';
import {staticLayers,materialBank,batchActors} from './render-batches.mjs';
import {makeCollisionIndex} from './rules.mjs';
import {PRESETS,effectiveDpr} from './graphics.mjs';
import {CHAPTER_NPCS} from './chapter.mjs';
import {cityFacades,paintPaving,citySky,unpaintedBox} from './city-art.mjs';
import {createActor} from './actors.mjs';
import {createVisibility} from './visibility.mjs';
import {clusterFoliage} from './world-lod.mjs';
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const box=new T.BoxGeometry(1,1,1);
const skinnedWalls=new Map([[0,unpaintedBox(box,[0])],[1,unpaintedBox(box,[1])],[4,unpaintedBox(box,[0,1,2,3])]]);
const trunk=new T.CylinderGeometry(.13,.25,1,6), crown=new T.IcosahedronGeometry(1,1),farCrown=new T.IcosahedronGeometry(1,0);
const material=(color,roughness=.92)=>new T.MeshStandardMaterial({color,roughness});
const palette={wood:material(0x534038),dark:material(0x2d2722),stone:material(0x686b60),plaster:material(0xa19378),roof:material(0x63433a),metal:material(0x999e9d,.48),leaf:material(0x3e5542),linen:material(0xbbae8f),gold:material(0xb68b53)};
export function world(stage){
 const scene=new T.Scene();scene.background=new T.Color(0x839295);scene.fog=new T.FogExp2(0x839295,.028);
 const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',stencil:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.domElement.setAttribute('aria-label','Игровое поле');stage.append(renderer.domElement);
 const cam=new T.PerspectiveCamera(67,1,.065,105);const boxes=[],pointLights=[];
 const art=cityFacades(), sky=citySky(scene);
 const ambient=new T.HemisphereLight(0xcddbe3,0x64503b,2.0);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffddaa,2.25);sun.position.set(-15,26,13);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:65});sun.shadow.normalBias=.035;scene.add(sun);
 function mesh(parent,g,m,x,y,z,sx=1,sy=1,sz=1,cast=true){const v=new T.Mesh(g,m);v.position.set(x,y,z);v.scale.set(sx,sy,sz);v.castShadow=cast;v.receiveShadow=true;parent.add(v);return v}
 function cube(x,y,z,w,h,d,m,parent=scene){return mesh(parent,box,m,x,y,z,w,h,d)}
 function wall(x,z,w,d,h=3.2,m=palette.stone){boxes.push({x,z,w,d,h});return cube(x,h/2,z,w,h,d,m)}
 function paintWall(x,z,w,d,h,side,tile,m=palette.plaster){
  const solid=wall(x,z,w,d,h,m);solid.geometry=skinnedWalls.get(side);art.face(x,z,w,d,h,side,tile);return solid;
 }
 function propBox(x,z,w,d,h,m){boxes.push({x,z,w,d,h});return cube(x,h/2,z,w,h,d,m)}
 let seed=702;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function paving(){
  const cn=document.createElement('canvas');cn.width=cn.height=512;paintPaving(cn.getContext('2d'));
  const tx=new T.CanvasTexture(cn);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(35,35);tx.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return new T.MeshStandardMaterial({map:tx,roughness:.55});
 }
 const pavement=cube(0,-.17,0,96,.31,96,paving());
 for(const z of [-29,32])wall(0,z,52,1,4.7);for(const x of [-25,25])wall(x,1.5,1,61,4.7);
 for(let i=-24;i<=24;i+=2.6){cube(i,5,-29,1,0.65,1.1,palette.stone);cube(i,5,32,1,0.65,1.1,palette.stone)}
 const gableGeom=new T.BufferGeometry();
 gableGeom.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,1,0,.5,0,0,-.5,0,0,0,1,0],3));
 gableGeom.computeVertexNormals();
 const roofs=[];
 function roof(x,z,w,d,y,inCamera=false,pitch=.47,chimney=false){
  const ru=new T.Group();scene.add(ru);
  const rise=Math.tan(pitch)*(w*.26), roofY=y+.12+rise;
  const length=(w*.55+.21)/Math.cos(pitch);
  const a=art.trackRoof(mesh(ru,art.roofGeo,art.material,x-w/4,roofY,z,length,.16,d+.64),inCamera);a.rotation.z=pitch;
  const b=art.trackRoof(mesh(ru,art.roofGeo,art.material,x+w/4,roofY,z,length,.16,d+.64),inCamera);b.rotation.z=-pitch;
  cube(x,y+.20+rise*2,z,.17,.16,d+.70,palette.dark,ru);
  for(const zOff of [-d/2,d/2])mesh(ru,gableGeom,palette.wood,x,y-.02,z+zOff,w,Math.tan(pitch)*w*.50+.18,1);
  if(chimney){
   cube(x+w*.19,roofY+.52,z-d*.27,.49,1.35,.49,palette.stone,ru);
   cube(x+w*.19,roofY+1.23,z-d*.27,.61,.12,.61,palette.roof,ru);
  }
  if(inCamera)roofs.push({group:ru,x,z,w,d});
 }
 const glow=new T.MeshStandardMaterial({color:0xb78c60,emissive:0xd06830,emissiveIntensity:.82,roughness:.48});
 function windows(x,z,w,h,front=1){for(const k of [-.31,.0,.31]){cube(x+k*w,h,z+front*.015,.82,.82,.11,palette.dark);if(k!==0)cube(x+k*w,h,z+front*.081,.69,.69,.02,glow).castShadow=false;cube(x+k*w,h,z+front*.078,.06,.84,.04,palette.wood);cube(x+k*w,h,z+front*.078,.86,.06,.04,palette.wood)}}
 function house(x,z,w,d,h,i){
  const pitch=[.43,.56,.47,.59][i%4];
  const solid=wall(x,z,w,d,h,palette.plaster);solid.geometry=skinnedWalls.get(4);roof(x,z,w,d,h,false,pitch,i%3!==1);
  // Wall-sized painted textures replace dozens of separate trim/window meshes.
  art.face(x,z,w,d,h,0,i%4);art.face(x,z,w,d,h,1,(i+2)%4);
  art.face(x,z,w,d,h,2,(x<0?i%4:4+i%3));art.face(x,z,w,d,h,3,(x>0?i%4:4+i%3));
 }
 // Accessible tavern, with a central doorway on the north wall.
 wall(-4.3,11.5,.28,10,3.8,palette.plaster);wall(4.3,11.5,.28,10,3.8,palette.plaster);wall(0,16.5,8.6,.32,3.8,palette.plaster);
 paintWall(-2.66,6.6,3.28,.34,3.8,1,6);paintWall(2.66,6.6,3.28,.34,3.8,1,6);
 cube(0,3.25,6.6,2.12,1.13,.37,palette.wood);roof(0,11.55,8.65,10,3.8,true);
 cube(0,3.68,11.55,8.48,.13,9.78,palette.wood);
 for(let zz=7.1;zz<16;zz+=1.55)cube(0,3.53,zz,8.43,.21,.23,palette.dark);
 wall(-2.61,10.75,3.18,.18,3.54,palette.plaster);wall(2.61,10.75,3.18,.18,3.54,palette.plaster);
 cube(0,3.12,10.75,2.12,.93,.22,palette.wood);
 for(const xx of [-1.04,1.04,-4.12,4.12])cube(xx,1.76,10.85,.13,3.51,.13,palette.wood);

 cube(0,.012,11.55,8.3,.03,9.8,palette.wood);
 for(let x=-4;x<4;x+=.29)cube(x,.036,11.55,.019,.01,9.7,palette.dark);
 propBox(-2.6,13.8,1.35,2.05,.44,palette.dark);cube(-2.6,.51,13.8,1.28,.17,1.99,palette.linen);cube(-2.6,.64,14.48,.93,.1,.38,palette.plaster);cube(-2.6,.63,13.37,1.28,.09,1,palette.roof);
 propBox(1.35,13.5,.89,.73,.77,palette.wood);propBox(2.65,8.45,2.05,.73,.92,palette.dark);
 propBox(-2.9,8.7,1.1,.9,.72,palette.wood);
 windows(-.1,16.33,7.2,2.45,-1);windows(-2.6,6.81,2.65,2.42);windows(2.6,6.81,2.65,2.42);
 function lamp(x,z){const g=new T.PointLight(0xffb76b,18,8,2);g.position.set(x,2.1,z);pointLights.push(g);scene.add(g);cube(x,2.23,z,.19,.28,.19,new T.MeshStandardMaterial({color:0xe9aa53,emissive:0xf6862f,emissiveIntensity:1.75}))}
 lamp(-1.6,13);lamp(1.6,8.8);lamp(5.3,-17);
 // The warehouse has a wide street door and a side passage, both playable.
 wall(-3.9,-16.0,.38,9,3.9);wall(0,-20.4,8,.35,3.9);wall(3.9,-18.95,.38,3.1,3.9);wall(3.9,-13.1,.38,3.1,3.9);
 paintWall(-2.6,-11.6,2.68,.37,3.9,0,6,palette.stone);paintWall(2.6,-11.6,2.68,.37,3.9,0,6,palette.stone);
 for(const x of [-1.25,1.25])cube(x,1.34,-11.36,.18,2.68,.14,palette.wood);
 cube(0,3.28,-11.6,2.55,1.2,.39,palette.wood);
 roof(0,-16,8,9,3.9,true);cube(0,3.78,-16,7.75,.15,8.72,palette.wood);for(let zz=-12;zz>-20;zz-=1.4)cube(0,3.63,zz,7.6,.19,.2,palette.dark);cube(0,.018,-16,7.48,.035,8.25,palette.dark);
 propBox(-1.72,-15.0,2.05,1.0,1.34,palette.wood);propBox(1.9,-18.0,1.6,.83,.86,palette.wood);propBox(-2.3,-18.2,1.55,1.4,1.55,palette.dark);
 propBox(5.2,-14.5,.9,.9,.91,palette.wood);propBox(5.65,-13.1,1.12,1,1.2,palette.wood);
 const bld=[[-9,9,5,6,5],[9,9,5,6,4.3],[-10,1,5,5,4.3],[11,1,5.5,6.2,5],[-10,-7,5.8,5.3,5.2],[11,-8,5.4,5.8,4.2],[-10,-15,6,5.7,5.2],[11,-16,5.4,6,4.5],[-7,-23,7,5,4.9],[7,-23,6,5,5.8],[-9,20,7,4.8,4.6],[9,20,6,5,4.7]];
 bld.forEach((v,i)=>house(...v,i));art.flush(scene);
 const linenGold=material(0xb89062),sackFabric=material(0x9a8b69),produce=[material(0xa06241),material(0x71834d),material(0xb29255)];
 const sackGeo=new T.IcosahedronGeometry(1,1);
 for(const [x,z,c,variant] of [[-5.7,1,0x874c46,0],[5.5,0,0x526653,1],[-5.7,-3.6,0x967447,2]]){
  propBox(x,z,2.1,1.1,.82,palette.wood);
  const cloth=material(c);
  for(const dx of [-1,1])for(const dz of [-.51,.51])cube(x+dx,1.18,z+dz,.065,2.5,.065,palette.wood);
  const canopy=cube(x,2.4,z,2.34,.08,1.38,cloth);canopy.rotation.x=.12;
  cube(x,2.30,z+.65,2.34,.14,.035,cloth);cube(x,2.235,z+.67,2.35,.025,.025,linenGold);
  if(variant===1){
   for(let i=0;i<5;i++){const leaf=cube(x+(i-2)*.34,.91,z,.23,.04,.32,palette.linen);leaf.rotation.y=i*.22;}
  }else{
   for(let i=0;i<3;i++){
    cube(x+(i-1)*.52,.865,z,.46,.085,.38,palette.dark);
    for(let j=0;j<3;j++)mesh(scene,sackGeo,produce[(i+variant)%3],x+(i-1)*.52+(j-1)*.10,.953,z+(j%2)*.10,.065,.071,.068);
   }
  }
  mesh(scene,sackGeo,sackFabric,x+.95,.30,z-.45,.21,.33,.23);
 }
 const crowns=[];
 for(let i=0;i<32;i++){
  const x=(i%2?1:-1)*(15+rnd()*8),z=-25+rnd()*53,h=2+rnd()*2.2;
  mesh(scene,trunk,palette.wood,x,h*.45,z,1,h*.9,1);
  crowns.push({x,y:h,z,sx:1.25,sy:h*.5,sz:1.35});
 }
 for(let i=0;i<20;i++){const x=(i%2?1:-1)*(13+rnd()*5),z=-24+rnd()*51;cube(x,.09,z,1.3+rnd(),.18,1.2, palette.stone)}
 const letter=cube(1.33,.79,13.51,.31,.019,.23,palette.linen);letter.rotation.y=.23;
 const coinGeometry=new T.CylinderGeometry(.037,.037,.011,14);for(let i=0;i<5;i++)mesh(scene,coinGeometry,palette.gold,1.58+(i%2)*.074,.796+i*.004,13.37+i*.047);
 const oldSword=new T.Group();scene.add(oldSword);oldSword.position.set(-2.31,.76,13.51);oldSword.rotation.y=.19;
 cube(0,0,.16,.053,.035,.68,palette.metal,oldSword);cube(0,0,-.17,.23,.041,.046,palette.gold,oldSword);cube(0,0,-.26,.051,.056,.17,palette.dark,oldSword);
 const book=new T.Group();scene.add(book);cube(1.75,.88,-17.92,.36,.065,.27,palette.roof,book);cube(1.75,.886,-17.92,.26,.071,.21,palette.linen,book);
 function sign(title,x,y,z,facing){
   const c=document.createElement('canvas');c.width=512;c.height=100;const ctx=c.getContext('2d');ctx.fillStyle='#25291f';ctx.fillRect(0,0,512,100);ctx.strokeStyle='#c19b61';ctx.strokeRect(8,8,496,84);
   ctx.font='34px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ead5ae';ctx.fillText(title,256,50);
   const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
   const g=new T.Mesh(new T.PlaneGeometry(2.85,.56),new T.MeshBasicMaterial({map:texture}));g.position.set(x,y,z);g.rotation.y=facing;scene.add(g);
 }
 sign('У чёрного кабана',0,2.77,6.40,Math.PI);sign('Старый склад',0,2.80,-11.39,0);
 const actor=role=>createActor(scene,role);
 const contactCanvas=document.createElement('canvas');contactCanvas.width=contactCanvas.height=64;
 const cc=contactCanvas.getContext('2d'), grad=cc.createRadialGradient(32,32,1,32,32,31);
 grad.addColorStop(0,'rgba(24,18,14,.60)');grad.addColorStop(1,'rgba(24,18,14,0)');
 cc.fillStyle=grad;cc.fillRect(0,0,64,64);
 const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const shadowGeom=new T.PlaneGeometry(1.34,1.15);
 function contact(a){
  a.g.traverse(m=>{if(m.isMesh)m.castShadow=false});
  const shadow=new T.Mesh(shadowGeom,shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.y=.056;scene.add(shadow);
  a.shadow=shadow;return a;
 }
 const hero=actor('hero'),host=actor('host'),guard=actor('guard'),villagers=[
 {a:actor('merchant'),path:[[-4.8,4],[-4.8,-6],[2,-7],[2,4]],s:.45},
 {a:actor('traveler'),path:[[4.5,5],[5,-5],[2,-7],[2,3]],s:.63},
 {a:actor('artisan'),path:[[-3,-7],[-2,-1],[2,3],[2,-5]],s:.52}
 ];host.g.position.set(2.68,0,7.67);host.g.rotation.y=.25;
 const viewBlade=new T.Group();cam.add(viewBlade);scene.add(cam);
 cube(.13,-.29,-.43,.11,.08,.105,palette.wood,viewBlade);
 const steel=cube(.16,-.02,-.48,.041,.44,.038,palette.metal,viewBlade);steel.rotation.z=-.12;
 cube(.139,-.223,-.48,.16,.025,.054,palette.gold,viewBlade);
 cube(.137,-.252,-.48,.034,.067,.033,palette.dark,viewBlade);
 viewBlade.visible=false;viewBlade.traverse(m=>{if(m.isMesh)m.castShadow=false});
 // Landmarks are readable from the street; props are by the walls, off the routes.
 sign('Писчий ряд',8.20,2.52,3.35,-Math.PI/2);
 sign('Двор поэта',8.23,2.50,-8.56,-Math.PI/2);
 sign('Городская стража',-7.03,2.50,-8.51,Math.PI/2);
 propBox(7.65,2.75,.65,1.42,.77,palette.wood);
 for(let i=0;i<4;i++){const stack=cube(7.64,.8+i*.034,2.58,.46,.032,.34,palette.linen);stack.rotation.y=i*.10}
 const banner=material(0x753a42);
 cube(8.15,3.04,-9.41,.084,1.63,.88,banner);
 cube(8.10,3.09,-9.41,.045,.045,.86,palette.gold);
 cube(-6.98,3.04,-9.45,.08,1.4,.74,material(0x4a5367));
 cube(-6.94,3.15,-9.45,.035,.25,.25,palette.gold).rotation.x=.785;
 propBox(7.56,-9.88,.5,1.48,.46,palette.dark);
 cube(7.56,.51,-9.88,.63,.1,1.51,palette.wood);
 const chapterActors=CHAPTER_NPCS.filter(n=>n.id!=='host').map(n=>{
  const a=actor(n.id);a.g.position.set(n.x,0,n.z);a.g.rotation.y=n.yaw;a.g.visible=false;
  return {id:n.id,a};
 });
 const actors=[hero,host,guard,...villagers.map(n=>n.a),...chapterActors.map(n=>n.a)];
 actors.forEach(contact);
 const shadowActors=actors.filter(a=>a!==hero);
 function syncShadows(){
  for(const a of shadowActors){
   a.shadow.visible=a.g.visible;
   if(a.g.visible)a.shadow.position.set(a.g.position.x,.056,a.g.position.z);
  }
  hero.shadow.visible=hero.g.visible;
  if(hero.g.visible)hero.shadow.position.set(hero.g.position.x,.056,hero.g.position.z);
 }
 const exclusions=new Set([cam,letter,book,oldSword,pavement,...art.surfaces,...roofs.map(r=>r.group),...actors.flatMap(a=>[a.g,a.shadow])]);
 const surfaces=materialBank(),staticCity=staticLayers(scene,exclusions);
 const actorLayer=batchActors(scene,actors,surfaces);
 const actorCenter=vec();let closeActor=null;
 const lowDetail=a=>a.g.visible&&(a===hero||a===closeActor);
 function drawActors(camera){
  sky.sky.position.copy(camera.position);
  const low=quality==='low';
  if(low){
   // Keep the hero and one nearby interlocutor fully rendered. Let the active
   // nearby model persist slightly farther out to keep faces from flickering.
   const old=closeActor;
   let closestDistance=4.2;
   closeActor=null;
   for(const a of actors){
    if(a===hero||!a.g.visible)continue;
    actorCenter.copy(a.g.position);actorCenter.y+=.9;
    const dist=actorCenter.distanceTo(camera.position)-(a===old?.65:0);
    if(dist<closestDistance){closestDistance=dist;closeActor=a;}
   }
   for(const a of actors){
    const detail=lowDetail(a);
    if(a.lod!==(detail?0:1)){
     a.lod=detail?0:1;a.detailParts.forEach(m=>{m.visible=detail});a.lowParts.forEach(m=>{m.visible=!detail});
    }
   }
   actorLayer.sync(camera,lowDetail);return;
  }
  for(const a of actors){
   if(!a.g.visible)continue;
   actorCenter.copy(a.g.position);actorCenter.y+=.9;
   // At this distance facial details are under a pixel; use the same animated rig.
   const threshold=quality==='high'?23:17,dist=actorCenter.distanceToSquared(camera.position);
   const detail=a.lod===1?dist<(threshold-1)**2:dist<(threshold+1)**2;
   if(a.lod===(detail?0:1))continue;
   a.lod=detail?0:1;a.detailParts.forEach(m=>{m.visible=detail});a.lowParts.forEach(m=>{m.visible=!detail});
  }
 }

 const collision=makeCollisionIndex(boxes);
 const foliage=clusterFoliage(scene,crowns,crown,farCrown,palette.leaf);
 const visibility=createVisibility(scene,new Set([cam,sky.sky,letter,book,oldSword,...actors.flatMap(a=>[a.g,a.shadow])]));
 const groundHi=pavement.material;
 const groundLow=new T.MeshBasicMaterial({map:groundHi.map,color:0xdfd7ca});
 let appliedTier=null;
 const skies=[new T.Color(0x9caab3),new T.Color(0xc0ad9a)];
 let weather=-1;
 function setChapter(late){
  if(weather===Number(late))return;weather=Number(late);
  scene.background.copy(skies[weather]);scene.fog.color.copy(skies[weather]);scene.fog.density=appliedTier==='low'?(late?.038:.048):(late?.022:.029);
  sun.color.setHex(late?0xffc991:0xffddbe);sun.intensity=late?2.55:1.9;
  ambient.color.setHex(late?0xe0e8ed:0xc2d6e5);ambient.groundColor.setHex(late?0x76563c:0x57524a);sky.weather(late);
 }
 setChapter(false);
 const rg=new T.BufferGeometry(), pts=new Float32Array(1800);
 for(let i=0;i<pts.length;i+=6){pts[i]=(rnd()-.5)*53;pts[i+1]=rnd()*15;pts[i+2]=(rnd()-.5)*57;pts[i+3]=pts[i]-.07;pts[i+4]=pts[i+1]-.42;pts[i+5]=pts[i+2]+.025}
 rg.setAttribute('position',new T.BufferAttribute(pts,3));const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0xd9e4e6,transparent:true,opacity:.27,depthWrite:false}));scene.add(rain);
 let quality='balanced',budget=PRESETS.balanced,qualityMult=1,rainClock=0,logicalW=0,logicalH=0;
 function cameraLayers(low){if(low)cam.layers.disable(31);else cam.layers.enable(31);for(const a of actors)a.lod=-1;}
 function setQuality(tier,mult=1){
  if(!Object.hasOwn(PRESETS,tier))return;
  quality=tier;budget=PRESETS[tier];qualityMult=mult;
  if(appliedTier!==tier){
   appliedTier=tier;
   staticCity.show(budget.fast);actorLayer.show(budget.fast);art.setLite(budget.fast);
   cameraLayers(budget.fast);
   pavement.material=budget.fast?groundLow:groundHi;
   const sampling=Math.min(renderer.capabilities.getMaxAnisotropy(),tier==='high'?12:tier==='balanced'?8:4);
   art.setSampling(sampling);
   if(groundHi.map.anisotropy!==sampling){groundHi.map.anisotropy=sampling;groundHi.map.needsUpdate=true;}
   for(const light of pointLights)light.visible=!budget.fast;
   const shade=budget.shadow;
   renderer.shadowMap.enabled=shade>0;renderer.shadowMap.needsUpdate=shade>0;
   if(shade&&sun.shadow.mapSize.x!==shade){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shade,shade);}
   cam.far=budget.far;cam.updateProjectionMatrix();
   scene.fog.density=budget.fast?(weather?.038:.048):(weather?.022:.029);
   rg.setDrawRange(0,budget.rain*2);visibility.rebuild();
  }
  resize();
 }
 function rainStep(dt,inside){
  rain.visible=!inside&&(!weather||quality==='high');
  if(!rain.visible){rainClock=0;return;}
  rainClock+=dt;if(rainClock<1/30)return;
  dt=rainClock;rainClock=0;
  for(let i=0;i<budget.rain*6;i+=6){pts[i+1]-=9*dt;if(pts[i+1]<0)pts[i+1]+=15;pts[i+4]=pts[i+1]-.42}rg.attributes.position.needsUpdate=true;
 }
 function resize(){
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  const dpr=effectiveDpr(budget,w,h,quality==='high'?Math.max(1.30,window.devicePixelRatio):window.devicePixelRatio,qualityMult);
  if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
  if(w!==logicalW||h!==logicalH){
   logicalW=w;logicalH=h;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
  }
 }
 window.addEventListener('resize',resize);setQuality('balanced');
 return {scene,renderer,cam,boxes,hero,host,guard,villagers,letter,book,oldSword,roofs,rainStep,viewBlade,syncShadows,setQuality,setChapter,chapterActors,collision,syncActors:drawActors,
  prepareVisibility:(enabled=true)=>{
   cam.updateMatrixWorld();
   const shadowPass=renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate;
   foliage(cam,shadowPass);
   return visibility.apply(cam,{skip:shadowPass,enabled});
  },nearRig:()=>quality==='low'?closeActor?.g.name??null:null,activeTier:()=>quality};
}
