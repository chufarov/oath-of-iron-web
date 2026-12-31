import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GraphicsBudget,effectiveDpr,normalizeMode,PRESETS} from '../src/graphics.mjs';

test('legacy graphics preferences migrate and manual choices do not move',()=>{
 assert.equal(normalizeMode('light'),'low');
 assert.equal(normalizeMode('detail'),'high');
 assert.equal(normalizeMode('toString'),'auto');
 const b=new GraphicsBudget('high');
 for(let i=0;i<1000;i++)assert.equal(b.sample(42),null);
 assert.equal(b.profile().tier,'high');
});
test('auto lowers its budget under sustained slow frames and recovers conservatively',()=>{
 const b=new GraphicsBudget('auto');
 assert.equal(b.profile().tier,'balanced');
 for(let i=0;i<140;i++)b.sample(31);
 assert.equal(b.profile().mult,.78);
 for(let i=0;i<120;i++)b.sample(40);
 assert.equal(b.profile().tier,'low');
 let changed=false;
 for(let i=0;i<140;i++)changed=Boolean(b.sample(16))||changed;
 assert.equal(changed,false);
 for(let i=0;i<800;i++)b.sample(16);
 assert.equal(b.profile().tier,'balanced');
});
test('low caps pixels and uses a smaller budget than high',()=>{
 const low=effectiveDpr(PRESETS.low,1920,1080,2);
 const high=effectiveDpr(PRESETS.high,1920,1080,2);
 assert.ok(1920*1080*low*low<=PRESETS.low.pixels+1);
 assert.ok(high>low);
 assert.ok(effectiveDpr(PRESETS.low,720,540,1,.76)<.70);
});
