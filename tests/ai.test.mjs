import {test} from 'node:test';
import assert from 'node:assert/strict';
import {choice,record,validate,withModel} from '../scripts/ai.mjs';
import {singleEdit,suggest} from '../scripts/suggest.mjs';

const film={style:'minimal',fps:24,bpm:120,shots:[{layout:'feature',headline:['Demo'],media:'clip.mp4',frames:72,rate:1}]};
test('schema rejects invented properties, commands and unknown transitions',()=>{
 const spec=record({mode:choice('fade','wipe')});
 for(const obj of [{mode:'cut'},{mode:'fade',command:'x'},null,{},['fade']])assert.throws(()=>validate(obj,spec));
 assert.equal(validate({mode:'fade'},spec).mode,'fade');
});
test('no arbitrary external provider',async()=>{
 await assert.rejects(withModel('https://example.com',false,()=>{}));
 await assert.rejects(withModel('template',true,()=>{}));
});
test('explicit time and transition win without changing source',()=>{
 const p=singleEdit(film,0,{delta:-1,transition:'flash'},{pace:'longer',transition:'fade',copy:'keep'});
 assert.deepEqual(p.request.shot,{seconds:2,transition:'flash'});
 assert.equal(film.shots[0].frames,72);
 assert.throws(()=>singleEdit(film,0,{delta:-3}));
});
test('offline editing works without inference',async()=>{
 const p=await suggest(film,{index:0,provider:'template',prompt:'第一鏡延長半秒'});
 assert.equal(p.shots[0].seconds,3.5);
 await assert.rejects(suggest(film,{provider:'template',prompt:'第三幕縮短一秒'}));
});
