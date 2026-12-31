import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterScene,chapterAction,chapterObjective,chapterSummary,normalizeChapter,CHAPTER_NPCS} from '../src/chapter.mjs';
function game(outcome='proof'){return {stage:'done',outcome,coins:20,repute:0};}
function reach(s){for(const a of ['begin','order','manuscript'])assert.ok(chapterAction(s,a));}
test('distinct hook per prologue outcome, progression locked until prologue payout',()=>{
 const stories=new Set(['proof','mercy','duel'].map(x=>chapterScene(game(x),'host').body));
 assert.equal(stories.size,3); assert.equal(CHAPTER_NPCS.length,3);
 assert.equal(chapterAction({stage:'return'},'begin'),null);
});
test('three resolutions uniquely change silver and reputation and are paid only once',()=>{
 for(const [a,coins,rep] of [['expose',32,3],['protect',26,1],['bargain',44,-2]]){
  const s=game();reach(s); if(a==='expose'){assert.equal(chapterAction(s,a),null);assert.ok(chapterAction(s,'evidence'));}
  assert.ok(chapterAction(s,a)); assert.equal(s.coins,coins);assert.equal(s.repute,rep);
  assert.equal(chapterAction(s,a),null); assert.equal(s.coins,coins);
  assert.equal(s.chapter.outcome,a);assert.equal(s.chapter.phase,'done');
  assert.match(chapterObjective(s),/Чернила и кровь/);assert.ok(chapterSummary(s));
  assert.deepEqual(normalizeChapter(JSON.parse(JSON.stringify(s.chapter)),s.outcome),s.chapter);
 }
});
test('every mutation is offered by the scene only when its prerequisites are met',()=>{
 const s=game();assert.equal(chapterScene(s,'captain'),null); chapterAction(s,'begin');
 assert.equal(chapterAction(s,'manuscript'),null);assert.equal(chapterAction(s,'evidence'),null);
 assert.ok(chapterScene(s,'scribe').choices.some(x=>x.action==='order'));chapterAction(s,'order');chapterAction(s,'manuscript');
 assert.ok(!chapterScene(s,'captain').choices.some(x=>x.action==='expose'));chapterAction(s,'evidence');
 assert.ok(chapterScene(s,'captain').choices.some(x=>x.action==='expose'));
});
test('legacy saves and forged unresolved endings cannot grant silver',()=>{
 assert.equal(normalizeChapter(undefined,'duel'),null);
 assert.equal(normalizeChapter({phase:'done',order:true,manuscript:true,outcome:'expose'},'duel'),null);
 assert.equal(normalizeChapter({phase:'done',outcome:'__proto__'},'duel'),null);
 assert.deepEqual(normalizeChapter({phase:'meet',manuscript:true,evidence:true},'proof'),{phase:'meet',order:false,manuscript:false,evidence:false,outcome:null});
});
