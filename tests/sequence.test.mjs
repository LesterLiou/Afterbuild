import {test} from 'node:test';
import assert from 'node:assert/strict';
import {design,direct,inputBrief} from '../scripts/sequence.mjs';
const tl={style:'startup',fps:24,bpm:120,name:'demo',duration:7*48,
 shots:['A','B','C','畫筆粗細','D','E','F'].map((label,i)=>({headline:[label],frames:48,from:i*48,
  ...(i===0||i===6?{layout:i?'end':'title'}:{layout:'feature',media:'demo.mp4',rate:1,offset:i*2})}))};
const template=prompt=>direct(tl,{prompt,provider:'template'});
test('direction preserves total frames and source intervals',async()=>{
 const copy=structuredClone(tl);
 const {request:{source}}=await template('電影感，強調第四鏡，保留所有鏡頭');
 assert.equal(source.seconds,14);assert.equal(source.style,'cinematic');assert.equal(source.shots.length,7);
 assert.ok(source.shots[3].beats>4);
 for(const shot of source.shots.filter(s=>s.media))assert.ok(Math.abs(shot.rate*shot.beats-4)<1e-6);
 assert.deepEqual(tl,copy);
});
test('highlights ground the focus in existing copy and report omissions',async()=>{
 const p=await template('畫筆粗細精華版');
 assert.equal(p.request.source.seconds,10);
 assert.equal(p.shots[2].headline,'畫筆粗細');
 assert.match(p.note,/2、6/);
 await assert.rejects(template('強調第八鏡'));
});
test('new recording uses bounded duration and user supplied copy',async()=>{
 const brief=inputBrief({name:'Ink',seconds:9,description:'乾淨的繪圖工具',actionLine:'調整畫筆',result:'畫出細線',style:'developer'});
 const {request:{source}}=await design(brief,'template',5);
 assert.equal(source.style,'developer');
 assert.equal(source.shots[1].headline[0],brief.action);
 assert.ok(Math.abs(source.shots.reduce((a,s)=>a+s.beats,0)*60/source.bpm-9)<1e-6);
 for(const s of source.shots.filter(s=>s.media))assert.ok(s.offset+s.beats*60/source.bpm*s.rate<=5);
 assert.throws(()=>inputBrief({...brief,seconds:121}));
 await assert.rejects(design(brief,'template',.2));
});
