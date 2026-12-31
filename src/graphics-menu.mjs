const defaults={
 auto:{title:'Авто',text:'Подбирает качество по времени кадра. Рекомендуется для первого запуска.'},
 low:{title:'Лёгкая',text:'Цель: 30 FPS. Ниже разрешение, реже дождь, без динамических теней.'},
 balanced:{title:'Баланс',text:'Цель: 60 FPS. Среднее разрешение и тени от неподвижных объектов.'},
 high:{title:'Высокая',text:'Цель: 60 FPS. Чётче 3D-сцена, мягче тени, гуще дождь.'}
};
export const GRAPHICS_PRESETS=Object.freeze(
 Object.fromEntries(Object.entries(defaults).map(([key,v])=>[key,Object.freeze({...v})]))
);
export function normalizeGraphicsMode(mode){
 return typeof mode==='string'&&Object.hasOwn(GRAPHICS_PRESETS,mode)?mode:'auto';
}
export function showGraphicsOptions(root,{mode,onChange,details}){
 const doc=root.ownerDocument;
 const make=(tag,cls='',txt='')=>{
  const el=doc.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el;
 };
 const field=make('fieldset','graphics-group');
 const legend=make('legend','tag','Качество графики');field.append(legend);
 const cards=make('div','graphics-grid');field.append(cards);
 const status=make('p','graphics-status');status.setAttribute('role','status');
 status.setAttribute('aria-atomic','true');
 let selected=normalizeGraphicsMode(mode);
 const radios=new Map();
 function refresh(){
  for(const [key,input] of radios)input.checked=key===selected;
  status.textContent='Выбрано: '+GRAPHICS_PRESETS[selected].title+'.'+(details?' '+(details(selected)||''):'');
 }
 for(const [key,{title,text}] of Object.entries(GRAPHICS_PRESETS)){
  const label=make('label','graphics-choice');
  const input=make('input','graphics-radio');
  input.type='radio';input.name='graphics-mode';input.value=key;
  input.id='graphics-mode-'+key;
  const titleEl=make('span','graphics-name',title);
  titleEl.id=input.id+'-name';
  const textEl=make('span','graphics-description',text);
  textEl.id=input.id+'-description';
  input.setAttribute('aria-labelledby',titleEl.id);
  input.setAttribute('aria-describedby',textEl.id);
  input.addEventListener('change',()=>{
   if(!input.checked||key===selected)return;
   try{
    if(onChange(key)===false)throw Error('graphics mode refused');
    selected=key;refresh();
   }catch{
    refresh();status.textContent='Не удалось сменить качество. Остался режим «'+GRAPHICS_PRESETS[selected].title+'».';
    radios.get(selected).focus({preventScroll:true});
   }
  });
  const body=make('span','graphics-card');body.append(titleEl,textEl);label.append(input,body);cards.append(label);radios.set(key,input);
 }
 root.replaceChildren(field,status);
 root.hidden=false;refresh();
 radios.get(selected).focus({preventScroll:true});
}
