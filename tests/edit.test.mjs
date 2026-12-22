import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEdit,adjust} from '../scripts/edit.mjs';
const tl={style:'research',duration:180,fps:30,bpm:120,shots:[
 {layout:'title',frames:60,from:0,headline:['Before']},
 {layout:'feature',frames:45,from:60,headline:['Demo'],media:'take.mp4',at:3,rate:1},
 {layout:'feature',frames:75,from:105,headline:['Result'],media:'take.mp4',rate:.9,transition:'scan'}
]};
test('target a shot with Chinese commands, keep other lengths and source coverage',()=>{
 const {source,index,full}=adjust(tl,{prompt:'第三幕太慢了，把它縮短一秒，換一個更有速度感的轉場，其他地方保持不變。',index:0});
 assert.equal(index,2);assert.equal(full,false);
 assert.equal(source.shots[2].transition,'flash');
 assert.ok(source.shots[2].customTransition);
 assert.equal(source.shots[2].rate,1.5);
 assert.equal(source.seconds,5);
 assert.deepEqual(source.shots.map(s=>s.beats),[4,3,3]);
 assert.equal(tl.shots[2].frames,75);
});
test('multiple edits, localized numbers and invalid requests',()=>{
 assert.deepEqual(parseEdit('第十一鏡加長半秒，字幕改成「慢慢看」'),{index:10,delta:.5,caption:'慢慢看'});
 assert.deepEqual(parseEdit('第 2 幕改為2.5秒，轉場淡入'),{index:1,seconds:2.5,transition:'fade'});
 assert.throws(()=>adjust(tl,{prompt:'第四幕縮短一秒'}));
 assert.throws(()=>adjust(tl,{prompt:'第一幕縮短兩秒'}));
 assert.throws(()=>parseEdit('幫我做得特別一點'));
});
test('global style requests render the full picture',()=>{
 assert.equal(adjust(tl,{index:0,style:'cinematic'}).full,true);
 assert.equal(adjust(tl,{index:0,full:true}).full,true);
});
test('quoted copy never becomes an edit command',()=>{
 assert.deepEqual(parseEdit('第三幕標題改成「更快找到結果」'),{index:2,headline:'更快找到結果'});
 assert.deepEqual(parseEdit('字幕改為「第五鏡縮短一秒」'),{caption:'第五鏡縮短一秒'});
});
