const {chromium,devices}=require('playwright');
const portableChromium=require('@sparticuz/chromium');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await portableChromium.executablePath(), args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const url=pathToFileURL(path.resolve('dist/oath-of-iron.html')).href+'#perf,facing';
 const errors=[];
 try{
  const c=await browser.newContext({viewport:{width:720,height:540},offline:true});const p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.getByRole('button',{name:'Настройки графики и обзора'}).click();
  await p.getByRole('radio',{name:'Авто',exact:true}).waitFor();
  assert.ok(await p.getByRole('radio',{name:'Авто',exact:true}).isChecked());
  await p.locator('label').filter({hasText:'Лёгкая'}).click();
  assert.ok(await p.getByRole('radio',{name:'Лёгкая',exact:true}).isChecked());
  await p.getByRole('button',{name:'Лимит кадров: по профилю',exact:true}).click();
  await p.getByRole('button',{name:'Лимит кадров: 30 FPS',exact:true}).click();
  await p.waitForFunction(()=>window.oathPerf?.tier==='low'&&window.oathPerf?.targetHz===60);
  await p.reload();
  await p.getByRole('button',{name:'Настройки графики и обзора'}).click();
  await p.getByRole('button',{name:'Лимит кадров: 60 FPS',exact:true}).click();
  await p.waitForFunction(()=>window.oathPerf?.tier==='low'&&window.oathPerf?.targetHz===30);
  await p.getByRole('button',{name:'Назад',exact:true}).click();
  await p.getByRole('button',{name:'Начать странствие'}).click();
  await p.locator('#goal').getByText('Прочитайте письмо',{exact:false}).waitFor();
  await p.keyboard.press('e');await p.getByRole('heading',{name:'Не опаздывай'}).waitFor();
  await p.getByRole('button',{name:'Сложить письмо'}).click();
  await p.keyboard.down('a');await p.locator('#prompt').getByText('Взять старый меч',{exact:false}).waitFor();await p.keyboard.up('a');await p.keyboard.press('e');
  await p.locator('#goal').getByText('Поговорите с хозяином',{exact:false}).waitFor();
  await p.keyboard.press('v');await p.locator('#notice').getByText('Вид от третьего лица').waitFor();
  await p.keyboard.press('j');await p.getByRole('heading',{name:'Долг трактирщика'}).waitFor();
  await p.getByRole('button',{name:'Закрыть дневник'}).click();
  await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();
  await p.locator('#goal').getByText('Поговорите с хозяином',{exact:false}).waitFor();
  async function seed(state){await p.evaluate(state=>{ const k='oath-of-iron-demo-v1';localStorage.setItem(k,JSON.stringify({...JSON.parse(localStorage.getItem(k)),...state}));},state);await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();}
  // Host turns to the player before E; never through the tavern exterior wall.
  const facing=()=>p.waitForFunction(()=>{
   const a=window.oathPerf?.facing?.host;
   return a&&Math.cos(a.yaw+a.head-Math.PI/2)>.98;
  });
  await seed({x:2.68,z:5.83,yaw:Math.PI,pitch:0,stage:'host',pov:1});
  await p.waitForFunction(()=>window.oathPerf?.facing?.host&&window.oathPerf.frames>=4);
  assert.ok(Math.abs((await p.evaluate(()=>window.oathPerf.facing.host.yaw))-.25)<.01);
  assert.equal(await p.locator('#prompt').isVisible(),false);
  await seed({x:-.4,z:7.67,yaw:0,stage:'host',pov:1});
  await p.keyboard.down('d');
  await p.locator('#prompt').getByText('Поговорить с хозяином',{exact:false}).waitFor();
  await p.keyboard.up('d');
  await facing();
  await p.keyboard.press('v');
  await facing();
  await p.keyboard.press('e');
  await p.getByRole('heading',{name:'Герд, хозяин'}).waitFor();
  await p.getByRole('button',{name:'Я ещё подумаю'}).click();
  await p.keyboard.down('a');
  await p.waitForFunction(()=>Math.abs((window.oathPerf?.facing?.host?.yaw??0)-.25)<.05,{},{timeout:2500});
  await p.keyboard.up('a');
  await seed({x:1.55,z:7.55,stage:'host',pov:1});
  await p.keyboard.press('e');await p.getByRole('button',{name:'Взяться за поручение'}).click();
  await p.locator('#goal').getByText('Идите через рыночную площадь',{exact:false}).waitFor();
  await seed({x:1.65,z:-16.53,stage:'contract'});
  await p.locator('#prompt').getByText('Взять долговую книгу',{exact:false}).waitFor();await p.keyboard.press('e');
  await p.locator('#notice').getByText('Долговая книга найдена').waitFor();
  await seed({x:1.55,z:7.55,stage:'contract',proof:true});
  await p.keyboard.press('e');await p.getByRole('button',{name:'Передать книгу страже через Герда'}).click();
  await p.getByRole('button',{name:'Принять 18 грошей'}).click();
  await p.locator('#stats').getByText('25 гр. · Молва 2').waitFor();
  await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();
  await p.locator('#goal').getByText('Поручение исполнено',{exact:false}).waitFor();
  await seed({x:.03,z:-12.25,stage:'contract',proof:true,outcome:null,hp:100,coins:7,repute:0,yaw:0});
  await p.locator('#prompt').getByText('Показать Рупрехту книгу',{exact:false}).waitFor();
  await p.keyboard.press('e');
  await p.getByRole('button',{name:'Дать ему прочесть запись и предложить уйти'}).click();
  await p.getByRole('button',{name:'Отнести весть трактирщику'}).click();
  await p.locator('#goal').getByText('Вернитесь в таверну',{exact:false}).waitFor();
  await seed({x:.03,z:-12.31,stage:'contract',proof:false,outcome:null,hp:100,coins:7,repute:0,yaw:0,drawn:true});
  await p.keyboard.press('f');
  for(let i=0;i<8;i++){
   await p.mouse.click(360,270);
   await p.waitForTimeout(620);
   if((await p.locator('#goal').textContent()).includes('Вернитесь'))break;
  }
  await p.locator('#goal').getByText('Вернитесь в таверну',{exact:false}).waitFor({timeout:3000});
  // Exercise all chapter II branches through the shipped HTML, not directly through state functions.
  const market={x:5.7,z:3.60,yaw:0},poet={x:5.7,z:-7.1,yaw:0},watch={x:-5.35,z:-6.95,yaw:0};
  async function pick(name){await p.keyboard.press('e');await p.getByRole('button',{name,exact:true}).click();}
  for(const [prior,route,result,delta] of [['proof','expose','Имена вслух',12],['mercy','protect','Без подписи',6],['duel','bargain','Плата за тишину',24]]){
   await seed({x:1.55,z:7.55,stage:'done',outcome:prior,chapter:null,hp:100,coins:25,repute:0,drawn:false});
   await pick('Найти писаря');
   await p.locator('#goal').getByText('Найдите баронского писаря',{exact:false}).waitFor();
   await seed(market);await pick('Выслушать поэта');
   await seed(poet);await pick('Взять лист с именами');
   if(route==='expose'){
    await seed(market);await pick('Взять копию приказа');
    await seed(watch);await pick('Передать обе бумаги капитану');
   }else if(route==='protect')await pick('Вернуть рукопись и предупредить Иво');
   else {await seed(market);await pick('Отдать рукопись за 24 гроша');}
   await p.getByRole('heading',{name:result,exact:true}).waitFor();
   await p.getByRole('button',{name:'Остаться в квартале'}).click();
   await p.locator('#stats').getByText((25+delta)+' гр.',{exact:false}).waitFor();
   await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();
   await p.locator('#goal').getByText(result,{exact:false}).waitFor();
   await p.keyboard.press('j');await p.getByRole('heading',{name:'Чернила и кровь'}).waitFor();
   await p.getByRole('button',{name:'Закрыть дневник'}).click();
  }
  await p.keyboard.press('Escape');
  await p.getByRole('button',{name:'Настройки графики и обзора'}).click();
  assert.ok(await p.getByRole('radio',{name:'Лёгкая',exact:true}).isChecked());
  await p.locator('label').filter({hasText:'Высокая'}).click();
  assert.ok(await p.getByRole('radio',{name:'Высокая',exact:true}).isChecked());
  await p.reload();await p.getByRole('button',{name:'Продолжить путь'}).click();
  await p.keyboard.press('Escape');await p.getByRole('button',{name:'Настройки графики и обзора'}).click();
  assert.ok(await p.getByRole('radio',{name:'Высокая',exact:true}).isChecked());
  await p.locator('label').filter({hasText:'Баланс'}).click();
  await p.getByRole('button',{name:'Счётчик FPS: выкл.',exact:true}).click();
  await p.getByRole('button',{name:'Назад',exact:true}).click();
  await p.getByRole('button',{name:'Продолжить путь',exact:true}).click();
  await p.locator('#metrics').getByText('FPS',{exact:false}).waitFor();
  await seed({x:0,z:13,yaw:Math.PI,pitch:-.03,pov:1,stage:'host',outcome:null,chapter:null,drawn:false});
  await p.waitForFunction(()=>window.oathPerf?.occlusionZone==='tavern-back'&&window.oathPerf?.occluded>0&&window.oathPerf?.openPortals===0);
  await seed({x:0,z:-16,yaw:Math.PI,pitch:-.03,pov:1});
  await p.waitForFunction(()=>window.oathPerf?.occlusionZone==='warehouse'&&window.oathPerf?.openPortals===1);
  await p.keyboard.down('w');
  await p.waitForFunction(()=>window.oathPerf?.occlusionZone==='street'&&window.oathPerf?.occluded===0);
  await p.keyboard.up('w');
  await seed({x:2.55,z:-16,yaw:-Math.PI/2,pitch:-.03,pov:1});
  await p.waitForFunction(()=>window.oathPerf?.occlusionZone==='warehouse'&&window.oathPerf?.openPortals===1);
  await p.keyboard.down('w');
  await p.locator('#place').getByText('Складской проезд',{exact:true}).waitFor();
  await p.keyboard.up('w');
  await p.evaluate(()=>localStorage.setItem('oath-graphics','low'));
  await seed({x:4.7,z:1.55,yaw:-2.23,pitch:-.03,pov:1,stage:'done',outcome:'proof',proof:true,
   chapter:{phase:'meet',order:true,manuscript:false,evidence:false},drawn:false});
  await p.waitForFunction(()=>window.oathPerf?.tier==='low'&&window.oathPerf.nearRig==='Лоренц');
  await seed({x:-2,z:5,yaw:0,pitch:-.03,pov:1});
  await p.waitForFunction(()=>window.oathPerf?.tier==='low'&&window.oathPerf.nearRig!=='Лоренц');
  const mobile=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:1,offline:true});const mp=await mobile.newPage();mp.on('pageerror', e=>errors.push(e.message));
  await mp.goto(url);await mp.getByRole('button',{name:'Начать странствие'}).tap();
  await mp.getByRole('button',{name:'Действие',exact:true}).tap();await mp.getByRole('heading',{name:'Не опаздывай'}).waitFor();
  await mp.getByRole('button',{name:'Сложить письмо'}).tap();await mp.getByRole('button',{name:'Вперёд'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Offline Chromium: intro/read/equip, camera, journal, quest acceptance, evidence, all three endings, saved progress, all three chapter II branches, quality and FPS limit persistence, GPU/FPS HUD, both warehouse exits, Low portrait LOD, touch intro; no page errors.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
