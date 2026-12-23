import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assess} from '../scripts/critique.mjs';
const film={style:'minimal',name:'Example',fps:30,bpm:120,duration:240,shots:[
 {layout:'title',frames:55,headline:['設計師，你的配色是否需要一點點溫暖？']},
 {layout:'feature',frames:125,headline:['色彩自然，設計更舒適'],media:'source.mp4',rate:1,ratio:1.8},
 {layout:'end',frames:60,headline:['現在試用，感受科技帶來的清新']}
]};
const readings=film.shots.map(()=>({reading:{scene:'interface',text:'small'},contrast:[25,24,28]}));
test('visual recut preserves length, words and footage, with no drift after line breaking',()=>{
 const r=assess(film,readings,'local');
 assert.equal(r.audit.count,3);
 const {shots}=r.request.source;
 assert.equal(shots[0].headline.join(''),film.shots[0].headline[0]);
 assert.equal(shots[0].headline[1].startsWith('是否'),true);
 const next=shots.map(s=>({...s,frames:Math.round(15*s.beats)}));
 assert.equal(next.reduce((sum,s)=>sum+s.frames,0),240);
 assert.equal(next[1].frames*next[1].rate,125);
 assert.ok(next[1].rate<=1.4);
 assert.equal(assess({...film,shots:next},readings,'local').request,undefined);
});
test('flat frames require manual review, never replace shots based on visual answers',()=>{
 const r=assess(film,readings.map(s=>({...s,contrast:[0,0,0]})),'local');
 assert.equal(r.request,undefined);assert.equal(r.audit.manual,3);
});
test('speech cues cannot donate frames',()=>{
 const r=assess({...film,voice:'auto'},readings,'local');
 assert.equal(r.audit.manual,2);
 assert.deepEqual(r.shots.map(s=>Math.round(s.seconds*30)),[55,125,60]);
});
test('visual reading can expand a detail only when geometry supports it',()=>{
 const tl=structuredClone(film);
 tl.shots[1].layout='detail';
 const proposed=assess(tl,readings,'local');
 assert.equal(proposed.request.source.shots[1].layout,'feature');
 const without=assess(tl,readings.map(({contrast})=>({contrast})),'template');
 assert.equal(without.request.source.shots[1].layout,'detail');
});
