import {world,vec} from './world.mjs';
import {SAVE,START,objectives,endings,resolve,pay,restore} from './rules.mjs';
import {CHAPTER_NPCS,chapterScene,chapterAction,chapterObjective,chapterSummary} from './chapter.mjs';
import {GraphicsBudget,normalizeMode} from './graphics.mjs';
import {showGraphicsOptions,GRAPHICS_PRESETS} from './graphics-menu.mjs';
import {geometryBytes} from './render-batches.mjs';
import {gpuMeter,frameSummary} from './performance-monitor.mjs';
import {stepFacing} from './dialogue-facing.mjs';
const $=id=>document.getElementById(id);
const stage=$('stage'), veil=$('veil'), hud=$('hud'), questTitle=$('quest-title');
const isTouch=matchMedia('(pointer:coarse)').matches;
document.body.classList.toggle('mobile',isTouch);
let W;
try{W=world(stage)}catch(e){$('copy').textContent='Не удалось запустить 3D-графику. Откройте файл в браузере с поддержкой WebGL 2, а не в окне предварительного просмотра.';console.error(e);throw e}
const graphicsPanel=$('graphics-options'), qualityKey='oath-graphics';
const fpsKey='oath-frame-limit',fpsChoices=['profile','30','60'];
const fpsNames={profile:'по профилю','30':'30 FPS','60':'60 FPS'};
let mode='auto',fpsChoice='profile',showMetrics=false;
const metricsKey='oath-metrics',metricsEl=$('metrics');
try{
 mode=normalizeMode(localStorage.getItem(qualityKey));
 showMetrics=localStorage.getItem(metricsKey)==='yes';
 const savedFps=localStorage.getItem(fpsKey);if(fpsChoices.includes(savedFps))fpsChoice=savedFps;
}catch{}
const graphics=new GraphicsBudget(mode,{mobile:isTouch,cores:navigator.hardwareConcurrency||8});
let renderConfig=graphics.profile();
W.setQuality(renderConfig.tier,renderConfig.mult);
const ui=Object.fromEntries(['notice','place','goal','stats','hp','st','prompt','alert'].map(id=>[id,$(id)]));
const setText=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const setHidden=(el,v)=>{if(el.hidden!==v)el.hidden=v};
const bar=(el,v)=>{const w=Math.round(v)+'%';if(el.style.width!==w)el.style.width=w};
let s={...START}, active=false, paused=true, stamina=100, duck=false, jump=0,jv=0,dodge=0,attack=0,hitDone=false,displayTime=0,noticeTime=0,saveTick=0,locked=false, audio, sens=1;
let foe={x:0,z:-13.6,angle:0,hp:3,susp:0,strike:0,cool:0,path:0,look:0};
let speaking=null;
const speakers=[{id:'host',a:W.host,r:2.1,yaw:.25},...W.chapterActors.map(n=>({...CHAPTER_NPCS.find(c=>c.id===n.id),a:n.a}))];
const keys=new Set(), guardRoute=[[0,-12.7],[-.65,-14], [0.35,-15.8],[0,-13]];
const limit=(v,min,max)=>Math.max(min,Math.min(v,max));
const distance=(x,z,a,b)=>Math.hypot(x-a,z-b);
function getSave(){try{return restore(localStorage.getItem(SAVE))}catch{return null}}
function save(){try{localStorage.setItem(SAVE,JSON.stringify(s));return true}catch{return false}}
function tone(f=220,t=.13,type='triangle',volume=.06){
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});
 const osc=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime;
 osc.type=type;osc.frequency.setValueAtTime(f,now);osc.frequency.exponentialRampToValueAtTime(Math.max(28,f*.45),now+t);
 gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+t);osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+t);
 }catch{}
}
function open(k,h,body,opts,n=''){
 metricsEl.hidden=true;
 graphicsPanel.hidden=true;paused=true;keys.clear();if(document.pointerLockElement)document.exitPointerLock();
 $('kicker').textContent=k;$('heading').textContent=h;$('copy').textContent=body;$('notes').textContent=n;
 $('choices').replaceChildren();opts.forEach(([label,cb,primary])=>{const b=document.createElement('button');b.textContent=label;b.onclick=cb;if(primary)b.className='primary';$('choices').append(b)});veil.hidden=false;
}
const controls='WASD — ходьба · мышь или перетаскивание — обзор · E — действие · V — вид · R — клинок · ЛКМ — удар · ПКМ — блок · Alt — рывок · J — дневник';
function menu(){
 const old=getSave();const opts=old?[['Продолжить путь',()=>start(old),true],['Начать странствие',confirmNew]]:[['Начать странствие',()=>start({...START}),true]];
 opts.push(['Настройки графики и обзора',()=>settings(menu)]);
 open('Вальденбург · главы I–II','Клятва железа','Дождь шёл с самой заутрени. Наёмник проснулся от звона колоколов. На столе ждёт письмо, а за дверью уже спорят о серебре.',opts,isTouch?'Стрелки — ходьба. Проведите пальцем по сцене, чтобы оглядеться.':controls);
}
function confirmNew(){open('Новое странствие','Начать заново?','Старая запись будет заменена.',[['Начать заново',()=>start({...START}),true],['Вернуться в меню',menu]])}
function start(data){
 for(const {a,yaw} of speakers){a.g.rotation.y=yaw;a.head.rotation.set(0,0,0,'YXZ');}
 W.guard.head.rotation.set(0,0,0,'YXZ');
 s={...data};stamina=100;duck=false;jump=jv=dodge=attack=0;locked=false;foe={x:0,z:-13.6,angle:0,hp:3,susp:0,strike:0,cool:0,path:0,look:0};
 active=true;hud.hidden=false;W.setChapter(chapterActive());resume();save();tone(170,.9,'sine',.055);notify(chapterActive()?'Вальденбург · после дождя':'Вальденбург · раннее утро');
}
function resume(){speaking=null;veil.hidden=true;paused=false;keys.clear();nextDraw=0;lastTime=lastDraw=0;displayDt=0;if(showMetrics){frameTimes=[];lastMetrics=0;}}
function notify(v){$('notice').textContent=v;$('notice').hidden=false;noticeTime=3.0}
function pause(){
 if(!active)return;
 open('Вальденбург · пауза','Передышка','Путь можно продолжить с последней записи.',[['Продолжить путь',resume,true],['Сохранить',()=>{resume();notify(save()?'Странствие сохранено':'Браузер заблокировал сохранение')}],['Настройки графики и обзора',()=>settings(pause)],['Главное меню',()=>{save();hud.hidden=true;active=false;menu()}]],isTouch?'Обзор: ведите пальцем по игровому полю.':controls);
}
function applyProfile(next){
 renderConfig=next;
 W.setQuality(next.tier,next.mult);renderDirty=true;
}
function settings(back){
 renderDirty=true;open('Параметры','Графика и обзор','Чувствительность: '+(sens===1?'обычная':sens===.65?'низкая':'высокая')+' · Поле зрения: '+W.cam.fov+'°.',
 [['Сменить чувствительность',()=>{sens=sens===1?1.5:sens===1.5?.65:1;settings(back)}],
  ['Сменить поле зрения',()=>{W.cam.fov=W.cam.fov===67?78:W.cam.fov===78?60:67;W.cam.updateProjectionMatrix();settings(back)}],
  ['Лимит кадров: '+fpsNames[fpsChoice],()=>{
   fpsChoice=fpsChoices[(fpsChoices.indexOf(fpsChoice)+1)%fpsChoices.length];
   try{localStorage.setItem(fpsKey,fpsChoice)}catch{}
   settings(back);
   [...$('choices').children].find(b=>b.textContent.startsWith('Лимит кадров:'))?.focus({preventScroll:true});
  }],['Счётчик FPS: '+(showMetrics?'вкл.':'выкл.'),()=>{
   showMetrics=!showMetrics;
   try{localStorage.setItem(metricsKey,showMetrics?'yes':'no')}catch{}
   if(!showMetrics)meter?.cancel();
   settings(back);
   [...$('choices').children].find(b=>b.textContent.startsWith('Счётчик FPS:'))?.focus({preventScroll:true});
  }],['Назад',back,true]]);
 showGraphicsOptions(graphicsPanel,{mode,onChange(key){
  mode=key;applyProfile(graphics.select(key));
  try{localStorage.setItem(qualityKey,key)}catch{}
 },details:key=>key==='auto'?'Сейчас: '+GRAPHICS_PRESETS[renderConfig.tier].title+'.':null});
}
function journal(){
 if(chapterActive()){
  open('Вальденбург · дневник','Чернила и кровь',chapterObjective(s)+'\n\n'+chapterSummary(s)+'\n\nИз первого поручения: '+endings[s.outcome].text,[['Закрыть дневник',resume,true]],'Кошель: '+s.coins+' гр. · Молва: '+s.repute);
  return;
 }
 const tale=['Таверна стоит на юге. На севере, за рынком, видны каменные стены склада.','В ряду ящиков на складе лежит долговая книга. С ней можно вернуться к хозяину или потребовать, чтобы Рупрехт отступил.'];
 open('Вальденбург · дневник','Долг трактирщика',objectives[s.stage]+'\n\n'+tale[s.stage==='contract'?1:0]+(s.proof?'\nДолговая книга у вас.':'')+(s.stage==='done'?'\n'+endings[s.outcome].text:''),[['Закрыть дневник',resume,true]],'Кошель: '+s.coins+' гр. · Молва: '+s.repute);
}
const near=(x,z,r)=>distance(s.x,s.z,x,z)<=r;
function chapterActive(){return s.stage==='done'&&Boolean(s.chapter?.phase)}
function talkChapter(id){
 const scene=chapterScene(s,id);if(!scene)return;
 open(scene.kicker,scene.title,scene.body,scene.choices.map(({label,action,primary})=>[label,()=>{
  if(action==null){resume();return;}
  const result=chapterAction(s,action);if(result){save();notify(result)}W.setChapter(chapterActive());
  if(result&&s.chapter?.phase==='done'){talkChapter('host');return;}resume()
 },primary]),scene.note);
}
const hostAvailable=()=>['host','contract','return','done'].includes(s.stage);
function canReachSpeaker(x,z,r){
 return near(x,z,r)&&W.collision.visibility(s.x,s.z,x,z);
}
function options(){
 if(chapterActive()){
  for(const n of CHAPTER_NPCS)if(canReachSpeaker(n.x,n.z,n.r)&&chapterScene(s,n.id))return [n.label,n.id==='host'?'host':n.id];
 }
 if(s.stage==='letter'&&near(1.33,13.5,2.0))return ['Прочитать письмо','letter'];
 if(s.stage==='gear'&&near(-1.9,13,2.1))return ['Взять старый меч','gear'];
 if(hostAvailable()&&canReachSpeaker(2.68,7.67,2.1))return ['Поговорить с хозяином','host'];
 if(s.stage==='contract'&&!s.proof&&near(1.75,-17.92,1.58))return ['Взять долговую книгу','proof'];
 if(s.stage==='contract'&&s.proof&&canReachSpeaker(foe.x,foe.z,2.15))return ['Показать Рупрехту книгу','mercy'];
 return null;
}
function finish(mode){
 if(!resolve(s,mode))return;
 save();if(mode==='duel'){notify('Рупрехт больше не чинит помех. Вернитесь к хозяину.');return}
 if(mode==='mercy'){open('Старый склад','Довольно','Рупрехт несколько раз пробегает взглядом по странице. «Уговор есть уговор. Отныне моих людей здесь не будет».',[['Отнести весть трактирщику',resume,true]]);return}
 host();
}
function host(){
 if(s.stage==='host'){open('Трактир «У чёрного кабана»','Герд, хозяин','«Человек по имени Рупрехт зачастил за мнимым долгом. Сидит на старом складе, за площадью. Добьёшься, чтобы он оставил нас в покое, получишь восемнадцать грошей».',[['Взяться за поручение',()=>{s.stage='contract';save();resume();notify('Получено новое поручение')},true],['Я ещё подумаю',resume]]);return}
 if(s.stage==='contract'){open('Трактир «У чёрного кабана»','Герд, хозяин',s.proof?'«Покажи-ка книгу. Вот и печать сборщика. С такими записями его примет сама стража».':'«Склад за площадью. Каменный, с боковым проходом. Наберись терпения и держи глаза открытыми».',s.proof?[['Передать книгу страже через Герда',()=>finish('proof'),true],['Пока оставить книгу себе',resume]]:[['Отойти',resume,true]]);return}
 if(s.stage==='return'){const e=endings[s.outcome];open('Трактир «У чёрного кабана»','Расчёт','«Слово моё крепко».\n'+e.text,[['Принять '+e.reward+' грошей',()=>{pay(s);save();resume();notify('Поручение исполнено · +'+e.reward+' гр.')},true]]);return}
 if(s.stage==='done'&&chapterScene(s,'host'))talkChapter('host');
 else if(s.stage==='done')open('Вальденбург · трактир','Долг трактирщика',endings[s.outcome].text,[['Остаться в квартале',resume,true]]);
}
function use(){
 const a=options();if(!a)return;
 switch(a[1]){
 case 'letter':open('Съёмная комната · письмо','Не опаздывай','Наёмнику, чьего имени я покуда не знаю.\n\nКоли ищешь заработка и не страшишься трудностей, спустись в трактир «У чёрного кабана». Спроси хозяина о поручении.\n\nПлата скромная, но серебро честное.',[['Сложить письмо',()=>{s.stage='gear';save();resume()},true]]);break;
 case 'gear':s.blade=true;s.stage='host';save();tone(345,.13);notify('Снаряжение: старый меч');break;
 case 'proof':s.proof=true;W.book.visible=false;save();notify('Долговая книга найдена');break;
 case 'mercy':open('Старый склад','Рупрехт','«Стало быть, ты от Герда. Ну и что покажешь?»',[['Дать ему прочесть запись и предложить уйти',()=>finish('mercy'),true],['Уйти с книгой',resume]]);break;
 case 'host':host();break;
 default:talkChapter(a[1]);
 }
 if(paused){
  speaking=a[1]==='mercy'?{a:W.guard,yaw:foe.angle}:speakers.find(n=>n.id===a[1])??null;
 }
}
function action(a){
 if(!active||paused)return;
 if(a==='use')use();if(a==='view'){s.pov=s.pov===1?3:1;notify(s.pov===1?'Вид от первого лица':'Вид от третьего лица')}
 if(a==='draw'){if(!s.blade){notify('Клинка при вас нет');return}s.drawn=!s.drawn;tone(360,.12);notify(s.drawn?'Клинок обнажён':'Клинок в ножнах')}
 if(a==='attack'&&s.drawn&&attack<=0&&stamina>=19){attack=.53;hitDone=false;stamina-=19;tone(160,.11,'sawtooth',.018)}
 if(a==='dodge'&&dodge<=0&&stamina>=24){dodge=.32;stamina-=24}
 if(a==='duck')duck=!duck;
 if(a==='lock'&&s.stage==='contract'&&near(foe.x,foe.z,12))locked=!locked;
}
$('journal').onclick=journal;$('pause').onclick=pause;$('view').onclick=()=>action('view');
const binds={KeyE:'use',KeyV:'view',KeyR:'draw',AltLeft:'dodge',AltRight:'dodge',KeyF:'lock'};
addEventListener('keydown',e=>{if(!active||paused)return;if(['Space','AltLeft','AltRight','Tab'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='Escape')pause();else if(e.code==='KeyJ')journal();else if(binds[e.code])action(binds[e.code]);else if(e.code==='Space'&&jump===0)jv=4.2});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
stage.addEventListener('contextmenu',e=>e.preventDefault());
let drag=null;
stage.addEventListener('pointerdown',e=>{
 if(paused)return;
 if(e.pointerType==='touch'||!stage.requestPointerLock){drag=[e.pointerId,e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);return}
 if(e.button===2){keys.add('Block');return}
 if(e.button===0){if(s.drawn)action('attack');if(!document.pointerLockElement){drag=[e.pointerId,e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);try{stage.requestPointerLock()?.catch(()=>{})}catch{}}}
});
addEventListener('pointerup',e=>{if(e.button===2)keys.delete('Block');if(drag?.[0]===e.pointerId)drag=null});stage.addEventListener('pointercancel',()=>drag=null);
function look(dx,dy){if(paused)return;s.yaw-=dx*.0026*sens;s.pitch=limit(s.pitch-dy*.0026*sens,-1.13,1.13)}
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===stage)look(e.movementX,e.movementY)});
stage.addEventListener('pointermove',e=>{if(document.pointerLockElement||drag?.[0]!==e.pointerId)return;look(e.clientX-drag[1],e.clientY-drag[2]);drag=[e.pointerId,e.clientX,e.clientY]});
document.querySelectorAll('[data-hold]').forEach(b=>{const key=b.dataset.hold;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key)});for(const h of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(h,()=>keys.delete(key))});
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>action(b.dataset.action));
function move(a,dx,dz,r=.29){
 const nx=limit(a.x+dx,-24,24),nz=limit(a.z+dz,-28,31);
 if(!W.collision.solid(nx,a.z,r))a.x=nx;if(!W.collision.solid(a.x,nz,r))a.z=nz;
}
function angleTo(ax,az,bx,bz){return Math.atan2(ax-bx,az-bz)}
function face(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t}
function animate(a,t,v,crouch=false,swing=0,block=false){
 a.g.scale.y=crouch?.79:1;
 const f=Math.sin(t*8)*v*.60;
 a.legs[0].rotation.x=f;a.legs[1].rotation.x=-f;a.arms[0].rotation.x=-f*.57;a.arms[1].rotation.x=f*.57;
 if(swing>0){a.arms[1].rotation.x=-.5-1.6*Math.sin(Math.PI*swing);a.arms[1].rotation.z=-.75*Math.sin(Math.PI*swing)}else{a.arms[1].rotation.z=block?-.58:0;if(block)a.arms[1].rotation.x=-1.05}
}
let stepClock=0,lastTime=0,guardMoving=0,guardSwing=0;const viewPos=vec(),eye=vec(),ahead=vec(),behind=vec(),want=vec(),lookAt=vec();
let renderDirty=true,nextDraw=0,lastDraw=0,displayDt=0;
const pose={walking:false,sneaky:false,block:false,speed:0,moved:false};
function simulate(dt){
 displayTime+=dt;if(!active||paused)return;
 noticeTime-=dt;if(noticeTime<=0)setHidden(ui.notice,true);
 const sneaky=duck||keys.has('ControlLeft')||keys.has('ControlRight'), block=keys.has('Block')&&s.drawn;
 if(locked&&s.stage==='contract')s.yaw=face(s.yaw,angleTo(s.x,s.z,foe.x,foe.z),Math.min(1,dt*8));else locked=false;
 const fw=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0), right=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 const walking=Boolean(fw||right), sprint=walking&&!sneaky&&!block&&stamina>7&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
 const vx=-Math.sin(s.yaw),vz=-Math.cos(s.yaw),v=walking?Math.hypot(fw,right):1,speed=dodge>0?7.2:sneaky?1.65:block?1.9:sprint?5.4:3.58;
 const ax=(vx*fw-vz*right)/v,az=(vz*fw+vx*right)/v;
 const oldX=s.x,oldZ=s.z;if(walking||dodge>0)move(s,(walking?ax:-vx)*speed*dt,(walking?az:-vz)*speed*dt);
 const traveled=distance(oldX,oldZ,s.x,s.z);stepClock+=traveled;if(stepClock>(sprint?.62:.83)){stepClock=0;tone(sneaky?61:84,.09,'triangle',sneaky?.014:.027)}
 if(jv||jump){jump=Math.max(0,jump+jv*dt);jv=jump>0?jv-13*dt:0}
 stamina=limit(stamina+(sprint?-17:block?-8:attack>0?3:21)*dt,0,100);dodge=Math.max(0,dodge-dt);attack=Math.max(0,attack-dt);
 const d=distance(s.x,s.z,foe.x,foe.z);
 if(s.stage==='contract'){
  const sight= d<10&&W.collision.visibility(foe.x,foe.z,s.x,s.z);
  const toward=angleTo(foe.x,foe.z,s.x,s.z);
  const cone=Math.cos(toward-foe.angle)>(sneaky?.75:.34);
  const visible=sight&&(d<1.6||(cone&&d<(sneaky?4.3:9.2))||(sprint&&d<4.8));
  foe.susp=limit(foe.susp+dt*(visible?(sneaky?.72:1.75):-.29),0,1.7);
  const aggro=foe.susp>=.95||foe.strike>0, p=guardRoute[foe.path];
  const following=aggro&&sight;
  const tx=following?s.x:p[0],tz=following?s.z:p[1];
  const md=distance(foe.x,foe.z,tx,tz), heading=angleTo(foe.x,foe.z,tx,tz);
  foe.angle=face(foe.angle,heading,Math.min(1,dt*5));guardMoving=md>(aggro&&sight?1.48:.28)&&!foe.strike?1:0;
  if(guardMoving){const x=-Math.sin(heading),z=-Math.cos(heading);const sp=aggro?2.45:.85;move(foe,x*sp*dt,z*sp*dt,.25)}
  else if(!aggro||!sight){if(md<.35)foe.path=(foe.path+1)%guardRoute.length}
  foe.cool=Math.max(0,foe.cool-dt);if(aggro&&d<1.95&&sight&&!foe.cool&&!foe.strike){foe.strike=.65;foe.cool=1.28}
  if(foe.strike){foe.strike-=dt;if(foe.strike<=0){foe.strike=0;
   if(d<2.1&&sight&&!dodge){const guarded=block&&stamina>=12&&Math.cos(toward+Math.PI-s.yaw)>.25;stamina=Math.max(0,stamina-(guarded?12:0));s.hp-=guarded?3:23;tone(guarded?485:68,.20,guarded?'square':'triangle',.046);if(s.hp<=0){const old=getSave()??{...START};open('Вальденбург','Вы пали','В этом прологе можно повторить попытку с последней безопасной записи.',[['Вернуться к записи',()=>start(old),true],['Главное меню',()=>{active=false;hud.hidden=true;menu()}]]);return}}
  }}
  if(attack>0&&attack<.34&&!hitDone){hitDone=true;if(sight&&d<2.13&&Math.cos(angleTo(s.x,s.z,foe.x,foe.z)-s.yaw)>.43){foe.hp--;foe.susp=1.6;foe.strike=0;foe.cool=Math.max(foe.cool,.43);tone(290,.14,'square',.030);if(foe.hp<=0)finish('duel')}}
  guardSwing=foe.strike/.65;
 }
 pose.walking=walking;pose.sneaky=sneaky;pose.block=block;pose.speed=speed;pose.moved=traveled>.0008;
 const danger=s.stage==='contract'&&(foe.susp>.34||foe.strike);
 saveTick+=dt;if(saveTick>5){saveTick=0;if(s.hp>=65&&!danger)save()}
}
const gazeTarget={x:0,z:0,eyeY:0};
function faceSpeaker({a,yaw},target,dt){
 const g=a.g,head=a.head;
 const pose=stepFacing({yaw:g.rotation.y,head:head.rotation.y,pitch:head.rotation.x,rest:yaw,x:g.position.x,z:g.position.z},target,dt);
 const changed=pose.yaw!==g.rotation.y||pose.head!==head.rotation.y||pose.pitch!==head.rotation.x;
 if(changed){g.rotation.y=pose.yaw;head.rotation.set(pose.pitch,pose.head,0,'YXZ');}
 return changed;
}
function updateAttention(dt){
 if(dt<=0)return false;
 gazeTarget.x=s.x;gazeTarget.z=s.z;gazeTarget.eyeY=(pose.sneaky?1.14:1.63)+jump;
 if(paused)return speaking?faceSpeaker(speaking,gazeTarget,dt):false;
 for(const n of speakers){
  if(!n.a.g.visible)continue;
  const {x,z}=n.a.g.position;
  const available=n.id==='host'?hostAvailable():chapterActive();
  const target=available&&canReachSpeaker(x,z,n.r+.48)?gazeTarget:null;
  faceSpeaker(n,target,dt);
 }
 // Conversation is cosmetic: on resuming, leave the guard's patrol/combat yaw alone.
 W.guard.head.rotation.set(0,0,0,'YXZ');
 return false;
}
function present(dt){
 const {walking,sneaky,block,speed,moved}=pose;
 const vx=-Math.sin(s.yaw),vz=-Math.cos(s.yaw);
 W.hero.g.position.set(s.x,jump,s.z);W.hero.g.rotation.y=s.yaw;W.hero.g.visible=s.pov===3;
 W.hero.sword.visible=s.drawn;if(s.pov===3)animate(W.hero,displayTime,moved?limit(speed/4,0,1):0,sneaky,attack/.53,block);
 W.guard.g.position.set(foe.x,0,foe.z);W.guard.g.rotation.y=foe.angle;W.guard.sword.visible=foe.susp>.95;W.guard.g.visible=s.stage==='contract';if(W.guard.g.visible)animate(W.guard,displayTime,guardMoving*.65,false,guardSwing);
 W.letter.visible=s.stage==='letter';W.book.visible=!s.proof;W.oldSword.visible=!s.blade;
 for(let i=0;i<W.villagers.length;i++){
  const n=W.villagers[i];
  const t=(displayTime*n.s*.2+i*1.1)%n.path.length, j=Math.floor(t), f=t-j,a=n.path[j],b=n.path[(j+1)%n.path.length];
  n.a.g.position.set(a[0]+(b[0]-a[0])*f,0,a[1]+(b[1]-a[1])*f);n.a.g.rotation.y=angleTo(...a,...b);if((n.a.g.position.x-s.x)**2+(n.a.g.position.z-s.z)**2<625)animate(n.a,displayTime,.43);
 }
 const inT=s.z>6.48&&s.z<16.52&&Math.abs(s.x)<4.4, inW=s.z<-11.57&&s.z>-20.52&&Math.abs(s.x)<4;
 for(const n of W.chapterActors)n.a.g.visible=chapterActive()&&!(n.id==='poet'&&['protect','bargain'].includes(s.chapter.outcome));
 W.syncShadows();
 eye.set(s.x,(sneaky?1.14:1.63)+jump,s.z);
 ahead.set(vx*Math.cos(s.pitch),Math.sin(s.pitch),vz*Math.cos(s.pitch));
 if(s.pov===1)W.cam.position.copy(eye);
 else{
  // Pull the camera forward before it can clip through a 3D obstacle.
  behind.copy(eye).addScaledVector(ahead,-3.5);behind.y=limit(behind.y+.52,.56,inT||inW?3.29:7);
  const frac=W.collision.camera(eye,behind);
  want.copy(eye).lerp(behind,frac);
  if(viewPos.distanceToSquared(want)>5.76||frac<.999)viewPos.copy(want);else viewPos.lerp(want,Math.min(1,dt*14));
  if(W.collision.camera(eye,viewPos)<.999)viewPos.copy(want);
  W.cam.position.copy(viewPos);
 }
 W.viewBlade.visible=s.pov===1&&s.drawn;W.viewBlade.rotation.z=block?.78:-attack*2.7;W.viewBlade.position.set(walking?Math.sin(displayTime*10)*.008:0,jump*.02,0);
 W.cam.lookAt(lookAt.copy(eye).addScaledVector(ahead,s.pov===1?10:5));
 for(const r of W.roofs){
  const visible=!(Math.abs(s.x-r.x)<r.w/2+.25&&Math.abs(s.z-r.z)<r.d/2+.2);
  if(r.group.visible!==visible){r.group.visible=visible;W.renderer.shadowMap.needsUpdate=true}
 }
 W.rainStep(dt,inT||inW);
 setText(ui.place,inT?'У чёрного кабана':inW?'Старый склад':s.z<-7?'Складской проезд':'Вальденбург · рынок');
 setText(questTitle,chapterActive()?'Чернила и кровь':'Долг трактирщика');
 setText(ui.goal,chapterActive()?chapterObjective(s):objectives[s.stage]);setText(ui.stats,s.coins+' гр. · Молва '+s.repute+(sneaky?' · Скрытно':''));
 bar(ui.hp,limit(s.hp,0,100));bar(ui.st,stamina);
 const p=options();setHidden(ui.prompt,!p);if(p)setText(ui.prompt,(isTouch?'':'E · ')+p[0]);
 const al=s.stage==='contract'&&(foe.susp>.34||foe.strike);setHidden(ui.alert,!al);
 if(al)setText(ui.alert,foe.strike?'Рупрехт замахивается':foe.susp>.95?'Рупрехт настороже':'Рупрехт прислушивается');

}
W.cam.position.set(10,4,9);W.cam.lookAt(0,2,1);menu();
addEventListener('resize',()=>{renderDirty=true});
document.addEventListener('visibilitychange',()=>{
 lastTime=lastDraw=nextDraw=0;displayDt=0;graphics.resetSamples();meter?.cancel();lastMetrics=0;frameTimes=[];renderDirty=true;
});
const flags=new Set(location.hash.slice(1).split(','));
const profile=flags.has('perf')?window.oathPerf={frames:0,samples:[]}:null;
const occlusionEnabled=!flags.has('noocclusion');
let meter=null,lastMetrics=0,frameTimes=[];
function updateMeter(show){
 if(!show||meter)return;
 const gl=W.renderer.getContext();meter=gpuMeter(gl,gl.getExtension('EXT_disjoint_timer_query_webgl2'));
}
function updateMetrics(now,elapsed,cpuMs,vis){
 if(!showMetrics||paused){metricsEl.hidden=true;return;}
 if(elapsed>0&&elapsed<800){frameTimes.push(elapsed);if(frameTimes.length>80)frameTimes.shift();}
 if(now-lastMetrics<650)return;
 lastMetrics=now;const v=frameSummary(frameTimes);if(!v)return;
 const gpu=meter?.value();
 const info=W.renderer.info.render;
 metricsEl.textContent=Math.round(v.fps)+' FPS · p95 '+v.p95.toFixed(1)+' мс\n'
  +'CPU '+cpuMs.toFixed(1)+' · GPU '+(gpu==null?'н/д':gpu.toFixed(1))+' мс\n'
  +info.calls+' команд · '+vis.occluded+' скрыто';
 metricsEl.hidden=false;
}
function frame(now){
 requestAnimationFrame(frame);
 const elapsed=now-(lastTime||now);lastTime=now;
 if(document.hidden)return;
 const running=active&&!paused;
 const cpuStart=running&&showMetrics?performance.now():0;
 if(running){
  // Move gameplay in slices at low FPS; never pay for extra scene traversal per slice.
  let remain=Math.min(.133,elapsed/1000);
  displayDt+=remain;
  while(remain>0&&!paused){const step=Math.min(1/30,remain);simulate(step);remain-=step;}
  if(!paused){const changed=graphics.sample(elapsed);if(changed)applyProfile(changed);}
 }
 const due=running&&now+1.5>=nextDraw;
 const settle=!running&&speaking&&updateAttention(Math.min(.05,elapsed/1000));
 if(!renderDirty&&!due&&!settle)return;
 if(running){const dt=Math.min(.2,displayDt);present(dt);updateAttention(dt);}
 const drawStart=profile?performance.now():0;
 W.syncActors(W.cam);
 const visible=W.prepareVisibility(occlusionEnabled);
 const doGPU=running&&(showMetrics||flags.has('gpu'));
 if(doGPU){updateMeter(true);meter.start();}
 try{W.renderer.render(W.scene,W.cam);}finally{if(doGPU)meter.end();}
 renderDirty=false;displayDt=0;
 const paintedMs=lastDraw?now-lastDraw:0;
 if(running)updateMetrics(now,paintedMs,cpuStart?performance.now()-cpuStart:0,visible);
 const targetHz=fpsChoice==='profile'?renderConfig.preset.hz:Number(fpsChoice);
 const interval=1000/targetHz;
 nextDraw=nextDraw>0&&Math.abs(now-nextDraw)<interval?nextDraw+interval:now+interval;
 if(profile){
  const {calls,triangles}=W.renderer.info.render, ms=lastDraw?now-lastDraw:0;
  if(running&&ms){profile.samples.push(ms);if(profile.samples.length>600)profile.samples.shift();}
  const tier=W.activeTier();
  if(flags.has('facing'))profile.facing=Object.fromEntries([...speakers,{id:'guard',a:W.guard}].map(({id,a})=>[id,{yaw:a.g.rotation.y,head:a.head.rotation.y,pitch:a.head.rotation.x,x:a.g.position.x,z:a.g.position.z,visible:a.g.visible}]));
  if(profile.tier!==tier)profile.geometryBytes=geometryBytes(W.scene);
  profile.geometries=W.renderer.info.memory.geometries;profile.textureCount=W.renderer.info.memory.textures;
  Object.assign(profile,{nearRig:W.nearRig(),occluded:visible.occluded,occlusionZone:visible.occlusionZone,openPortals:visible.openPortals,gpuMs:doGPU?meter.value():null,frames:profile.frames+1,ms,calls,triangles,dpr:W.renderer.getPixelRatio(),mode,tier:W.activeTier(),drawMs:performance.now()-drawStart,width:W.renderer.domElement.width,height:W.renderer.domElement.height,targetHz})
 }
 lastDraw=now;
}
requestAnimationFrame(frame);
