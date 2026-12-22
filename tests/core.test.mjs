import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {direction,storyboard,init} from '../scripts/init.mjs';
import {validateURL} from '../scripts/capture.mjs';
import {styles,styleFor,legible} from '../scripts/styles.mjs';
import {prepare,allowReplay,cursorIssue,retryConfig} from '../scripts/director.mjs';
import {plan} from '../scripts/plan.mjs';

test('seven distinct sound and visual styles, explicit direction wins',()=>{
 assert.equal(Object.keys(styles).length,7);
 assert.equal(new Set(Object.keys(styles).map(k=>styleFor(k).music)).size,7);
 for(const [category,style] of Object.entries({'研究':'research',CLI:'developer','精品':'cinematic','電商':'startup','極簡':'minimal','電玩':'cyberpunk','賽車':'racing'})){
  assert.equal(direction({category}).style,style);
  assert.equal(direction({category,style:'developer'}).style,'developer');
  assert.equal(direction({category,tone:'清爽'}).style,'minimal');
 }
 assert.equal(direction({}).style,'minimal');
 assert.throws(()=>styleFor('__proto__'));
});
test('brand contrast, multilingual intro and no product-specific defaults',()=>{
 assert.notEqual(legible('#ffffff','#ffffff','#000000'),'#ffffff');
 const b=storyboard({name:'拾頁',category:'筆記',accent:'#417F62'});
 assert.equal(b.film.style,'minimal');
 assert.equal(b.film.seconds,24);
 assert.equal(b.film.brand,'#417F62');
 assert.equal(b.film.subtitleLanguage,'zho');
 assert.equal(b.film.shots[1].headline[0],'實際操作');
 assert.equal(b.capture.replaySafe,false);
 assert.equal(storyboard({name:'拾頁',language:'en'}).film.subtitleLanguage,'eng');
 assert.throws(()=>storyboard({name:'Test',accent:'red'}));
});
test('a prepared film keeps the total frames at every tempo',()=>{
 for(const style of Object.keys(styles))for(const seconds of [6,8,9,15,24,30,60]){
  const {film}=prepare(storyboard({name:'Orbit',style,seconds}).film);
  const beats=film.shots.reduce((n,x)=>n+x.beats,0);
  assert.equal(Math.round(beats*60*film.fps/film.bpm),seconds*film.fps);
  assert.ok(film.shots.every(s=>s.beats>0));
 }
});
test('existing footage needs no browser and obeys the clip range',()=>{
 const p=storyboard({name:'Paper',seconds:9},5);
 assert.equal(p.capture,undefined);
 const shot=p.film.shots[2];
 assert.ok(shot.offset+shot.beats*60*shot.rate/p.film.bpm<=5);
 assert.throws(()=>storyboard({name:'Paper',seconds:24},1));
});
test('replay requires two explicit settings and is bounded',()=>{
 for(const flag of [false,undefined,'true',1,true])for(const choice of [false,undefined,'true',1,true]){
  assert.equal(allowReplay(flag,{replaySafe:choice},2),flag===true&&choice===true);
 }
 for(const invalid of [-1,1.5,3,Infinity,NaN])assert.throws(()=>allowReplay(true,{replaySafe:true},invalid));
 const config={steps:[{visible:'#result',timeout:200}]};
 const retry=retryConfig(config,.7);
 assert.equal(config.steps[0].timeout,200);
 assert.ok(retry.steps[0].timeout>200);
 assert.ok(retry.steps.at(-1).wait>700);
});
test('loopback capture only',()=>{
 assert.ok(validateURL('http://[::1]:9191'));
 assert.ok(validateURL('http://127.0.0.1:8181/demo'));
 for(const url of ['https://example.com','http://localhost.example.org','file:///tmp/test.html','http://localhost@another.test/'])assert.throws(()=>validateURL(url));
});
test('changes are non-destructive and redistribute short shots',()=>{
 const source={bpm:120,shots:[{layout:'title',headline:['A'],size:19,beats:8},{layout:'feature',headline:['Open'],beats:1},{layout:'end',headline:['Go'],beats:7}]};
 const {film,changes}=prepare(source);
 assert.equal(source.shots[0].size,19);
 assert.equal(film.shots[0].size,70);
 assert.equal(film.shots[0].beats,6);
 assert.equal(film.shots.reduce((n,x)=>n+x.beats,0),16);
 assert.deepEqual(changes.map(x=>x.code),['small-title','slow-opening','short-shot']);
});
test('avoid a cursor drawn over a point of interest or outside the video',()=>{
 const s={layout:'feature',click:true,at:0,rate:1,ratio:1.6,seconds:1,cursor:{x:.5,y:.5,t:.5}};
 assert.equal(cursorIssue(s,'minimal'),undefined);
 assert.equal(cursorIssue({...s,focus:[.5,.5,.1]},'minimal'),'cursor-over-focus');
 assert.equal(cursorIssue({...s,move:[0,0,.1,.1],box:[0,0,.1,.1]},'minimal'),'cursor-outside-crop');
});
test('project initialization protects existing files and timeline rejects invalid timing',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'afterbuild-test-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 init(dir,{name:'Orbit',category:'Education'});
 assert.throws(()=>init(dir,{name:'Different'}));
 assert.equal(JSON.parse(fs.readFileSync(dir+'/film.json')).name,'Orbit');
 const title={name:'Any',shots:[{layout:'title',headline:['Work'],beats:4}]};
 assert.equal(plan(dir,title).duration,60);
 assert.throws(()=>plan(dir,{...title,seconds:10}));
 assert.throws(()=>plan(dir,{...title,style:'foo'}));
 assert.throws(()=>plan(dir,{...title,shots:[{...title.shots[0],expectText:'結果'}]}));
});
test('long phrases trigger a legibility warning and music can follow an independent brief',()=>{
 const {film}=storyboard({name:'Acorn',category:'筆記',musicStyle:'cinematic',opening:['很長的標題'.repeat(8)]});
 assert.equal(film.style,'minimal');
 assert.equal(film.musicStyle,'cinematic');
 assert.ok(prepare(film).warnings.some(x=>x.code==='small-fitted-title'));
});
test('both self-contained examples produce distinct, repeatable plans',()=>{
 for(const [name,style] of [['tide','research'],['orbit','startup']]){
  const brief=JSON.parse(fs.readFileSync(new URL('../examples/'+name+'/brief.json',import.meta.url)));
  const project=storyboard(brief);
  assert.equal(project.film.style,style);
  assert.equal(project.capture.replaySafe,true);
  assert.ok(validateURL(project.capture.url));
 }
});
