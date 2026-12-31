import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPHICS_PRESETS,normalizeGraphicsMode,showGraphicsOptions} from '../src/graphics-menu.mjs';

class Element {
 constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.handlers={};this.attributes={};}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(name,fn){this.handlers[name]=fn}
 setAttribute(name,value){this.attributes[name]=value}
 focus(){this.ownerDocument.focused=this}
}
function fakeRoot(){
 const d={createElement(tag){return new Element(tag,d)}};
 return d.createElement('div');
}
test('four settings with safe normalization for unsupported values',()=>{
 assert.deepEqual(Object.keys(GRAPHICS_PRESETS),['auto','low','balanced','high']);
 for(const id of Object.keys(GRAPHICS_PRESETS))assert.equal(normalizeGraphicsMode(id),id);
 for(const id of [null,undefined,'bad','__proto__',1])assert.equal(normalizeGraphicsMode(id),'auto');
});
test('menu reveals one selected option and updates it without rebuilding nodes',()=>{
 const root=fakeRoot(),set=[];
 showGraphicsOptions(root,{mode:'low',onChange:mode=>set.push(mode),details:mode=>mode==='high'?'Больше деталей.':''});
 const [fields,status]=root.children;
 const radios=fields.children[1].children.map(label=>label.children[0]);
 assert.equal(root.hidden,false);assert.equal(root.ownerDocument.focused,radios[1]);
 assert.equal(radios[1].checked,true);assert.equal(radios[3].checked,false);
 assert.equal(radios[0].attributes['aria-describedby'],'graphics-mode-auto-description');
 radios[3].checked=true;radios[3].handlers.change();
 assert.deepEqual(set,['high']);assert.equal(radios[1].checked,false);assert.equal(radios[3].checked,true);
 assert.match(status.textContent,/Высокая.*Больше деталей/);
 assert.equal(root.children[0],fields);
});
test('failed quality update restores prior setting and announces the failure',()=>{
 const root=fakeRoot();
 showGraphicsOptions(root,{mode:'auto',onChange:()=>false});
 const [fields,status]=root.children;
 const radios=fields.children[1].children.map(label=>label.children[0]);
 radios[1].checked=true;radios[1].handlers.change();
 assert.equal(radios[1].checked,false); assert.equal(radios[0].checked,true);
 assert.match(status.textContent,/Не удалось сменить качество/);
});
