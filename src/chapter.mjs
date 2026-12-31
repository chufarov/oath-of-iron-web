const safe=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
export const CHAPTER_TITLE='Чернила и кровь';
export const CHAPTER_NPCS=Object.freeze([
 {id:'scribe',label:'Поговорить с писарём',x:5.8,z:2.4,r:1.75,yaw:.8,coat:0x5c5369,hood:0x645148},
 {id:'poet',label:'Поговорить с поэтом',x:5.7,z:-8.5,r:1.8,yaw:-.58,coat:0x546c5c,hood:0x746454},
 {id:'captain',label:'Поговорить с капитаном',x:-5.35,z:-8.45,r:1.75,yaw:2.9,coat:0x897349,hood:0x343b47}
].map(Object.freeze));
const hooks={
 proof:'«Стража признала печать из книги. Но нашла такую же на рыночной ведомости. Как раз сегодня у стойки ждал писарь барона. Велел передать, что у него есть дело для человека, умеющего читать чужие долги».',
 mercy:'«Рупрехт сдержал слово. Перед уходом сказал: платить его заставлял человек барона. У восточного ряда сидит баронский писарь. Поспрашивай, только Рупрехта не поминай».',
 duel:'«На рынке спорят не о книге, а о том, как ты вернулся со склада. Слух дошёл до барона. Его писарь ждёт у восточного ряда. Боится ли тебя барон или просто ищет, кому платить, не знаю».'
};
const results={
 expose:{title:'Имена вслух',coins:12,rep:3,text:'Капитан внесла имена погибших в протокол и опечатала книги сборщика. Поэт остался в городе и прочёл следующий стих под караулом. К утру баронскую печать на рынке узнавали прежде, чем её успевали приложить к бумаге.'},
 protect:{title:'Без подписи',coins:6,rep:1,text:'Иво передал рукопись семьям погибших и покинул город. Сегодня его больше не ищут по трактирам. Завтра барон снова пришлёт сборщика: бумаги с его печатью так и не попали к страже.'},
 bargain:{title:'Плата за тишину',coins:24,rep:-2,text:'Сборщик сжёг рукопись. Барон выплатил серебро, а стража забрала Иво. На рынке никто не спрашивает, кто выдал поэта, но теперь ни один торговец не хочет при вас говорить о переправе.'}
};
const base=()=>({phase:'meet',order:false,manuscript:false,evidence:false,outcome:null});
export function normalizeChapter(value,priorOutcome){
 if(priorOutcome!==undefined&&!safe(hooks,priorOutcome))return null;
 if(!value||typeof value!=='object')return null;
 if(value.phase!=='meet'&&value.phase!=='done')return null;
 const order=value.order===true,herald=order&&value.manuscript===true,evidence=herald&&value.evidence===true;
 if(value.phase==='done'&&(!safe(results,value.outcome)||!herald||(value.outcome==='expose'&&!evidence)))return null;
 return {phase:value.phase,order,manuscript:herald,evidence,outcome:value.phase==='done'?value.outcome:null};
}
const choice=(label,action=null,primary=false)=>({label,action,primary});
const panel=(kicker,title,body,choices,note='')=>({kicker,title,body,choices,note});
const tavern='Трактир «У чёрного кабана»';
const market='Восточный ряд · Вальденбург';
const nook='Восточный переулок · Вальденбург';
const watch='Западный пост · Вальденбург';
export function chapterObjective(s){
 if(s.stage!=='done')return null;
 const c=s.chapter;
 if(!c)return 'Поговорите с Гердом о новом деле.';
 if(c.phase==='done')return '«Чернила и кровь»: '+results[c.outcome].title+'.';
 if(!c.order)return 'Найдите баронского писаря у восточного края рынка.';
 if(!c.manuscript)return 'Найдите поэта Иво в восточном переулке за рынком.';
 if(c.evidence)return 'Решите судьбу рукописи: капитан, Иво или писарь.';
 return 'Поговорите с писарём о печати или решите судьбу рукописи.';
}
export function chapterSummary(s){
 if(s.stage!=='done')return '';
 const c=s.chapter;
 if(c?.phase==='done')return results[c.outcome].text;
 if(!c)return 'Герд услышал о новом поручении. Его можно найти у стойки.';
 return ['Барон ищет придворного поэта Иво.','Писарь — за восточным прилавком. Иво ждёт дальше на север по восточной стороне. Капитан — на западной стороне проезда к складу.',c.manuscript?'У вас есть рукопись с именами погибших.':'',c.evidence?'У вас есть заверенная копия приказа с баронской печатью.':''].filter(Boolean).join('\n\n');
}
export function chapterScene(s,id){
 if(s.stage!=='done')return null;
 const c=s.chapter;
 if(!c)return id==='host'?panel(tavern,'Герд: новая весть',hooks[s.outcome]??hooks.proof,[choice('Найти писаря','begin',true),choice('Позже')],CHAPTER_TITLE):null;
 if(c.phase==='done'){
  const e=results[c.outcome];
  return id==='host'?panel(tavern,e.title,e.text,[choice('Остаться в квартале',null,true)],'Итог поручения · '+CHAPTER_TITLE):null;
 }
 if(id==='host')return panel(tavern,'Герд, хозяин','«Вот что я тебе скажу: поэт сердит барона не рифмой. Плохие стихи у знати и так без наказания читают».',[choice('Вернуться к делу',null,true)]);
 if(id==='scribe'){
  if(!c.order)return panel(market,'Лоренц, писарь','«Иво когда-то писал застольные песни барону. Теперь читает по трактирам имена людей, погибших на переправе. Плата — двадцать четыре гроша за его рукопись. Найдёшь его за рядом, в переулке на север».',[choice('Выслушать поэта','order',true),choice('Отойти')]);
  if(!c.manuscript)return panel(market,'Лоренц, писарь','«За рукопись, не за разговоры. Иво ждёт за восточным рядом, ближе к складу».',[choice('Отойти',null,true)]);
  const evidenceText={proof:'«Ты уже видел эту печать в долговой книге. Сличи её с приказом о сборе за переправу. Жаловаться капитану тебе, не мне».',mercy:'«Рупрехт был под приказом. Оригинал не отдам, но вот копия. Печать настоящая. Если кто спросит, нашёл её на площади».',duel:'«На складе от бумаги стало мало толку. Но за эту я ручаюсь. В приказе есть печать и дата: деньги собрали до того, как назначили ремонт».'};
  const opts=c.evidence?[]:[choice('Взять копию приказа','evidence',true)];
  opts.push(choice('Отдать рукопись за 24 гроша','bargain'),choice('Отойти'));
  return panel(market,'Лоренц, писарь',c.evidence?'«За приказ я тебе ничего не обещал. А за рукопись по-прежнему двадцать четыре».':evidenceText[s.outcome]??evidenceText.proof,opts,'Передача рукописи завершит поручение.');
 }
 if(id==='poet'){
  if(!c.order)return panel(nook,'Иво','«Если ищешь балладу, сегодня не пою».',[choice('Отойти',null,true)]);
  if(!c.manuscript)return panel(nook,'Иво, бывший придворный поэт','«Брод стоял под водой. Деньги на починку у барона были с весны. Последней шла Мара, жена паромщика. Четыре имени я записал, пятого не узнал. Возьми лист. Барон хочет, чтобы ты забыл, что умеешь читать».',[choice('Взять лист с именами','manuscript',true),choice('Не сейчас')]);
  return panel(nook,'Иво, бывший придворный поэт','«Могу разнести списки семьям до темноты. Потом уйду. За вечер серебра не заработаю, но что есть, отдам. Только не веди меня к страже без приказа с печатью».',[choice('Вернуть рукопись и предупредить Иво','protect',true),choice('Пока оставить лист у себя')],'Если Иво уйдёт, расследование по этому поручению не откроется.');
 }
 if(id==='captain'){
  if(!c.evidence)return panel(watch,'Эльза, капитан стражи','«Я могу переписать хоть сотню имён. Но без приказа и печати барон скажет, что ни одного гроша не получил. Найдёшь оба — приходи».',[choice('Вернуться к делу',null,true)]);
  return panel(watch,'Эльза, капитан стражи','Эльза прикладывает приказ к фонарю. «Дата сходится. Оставишь мне обе бумаги — впишу сборщика в протокол. Поэта поставлю под охрану. Казна заплатит за показание, хоть и не по баронскому счёту».',[choice('Передать обе бумаги капитану','expose',true),choice('Пока оставить бумаги себе')],'Капитан внесёт дело в протокол.');
 }
 return null;
}
export function chapterAction(s,action){
 if(s.stage!=='done')return null;
 if(action==='begin'&&!s.chapter){s.chapter=base();return 'Новое поручение · '+CHAPTER_TITLE}
 const c=s.chapter;
 if(c?.phase!=='meet')return null;
 if(action==='order'&&!c.order){c.order=true;return 'Разыщите Иво в восточном переулке'}
 if(action==='manuscript'&&c.order&&!c.manuscript){c.manuscript=true;return 'Получена рукопись с именами погибших'}
 if(action==='evidence'&&c.manuscript&&!c.evidence){c.evidence=true;return 'Получена копия приказа с печатью'}
 if(!safe(results,action)||!c.manuscript||(action==='expose'&&!c.evidence))return null;
 const e=results[action];s.coins+=e.coins;s.repute+=e.rep;c.phase='done';c.outcome=action;
 return 'Поручение исполнено · '+e.title+' · +'+e.coins+' гр.';
}
