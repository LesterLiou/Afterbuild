import test from 'node:test';
import assert from 'node:assert/strict';
import {bindLayers,layerData,patchDesign,resolveEntry} from '../scripts/design.mjs';
import {suggest} from '../scripts/suggest.mjs';

const rect={x:60,y:200,width:820,height:190};
const card=[
 {key:'title',type:'text',label:'Title',value:'Coastal survey',lines:2,maxLength:40,...rect},
 {key:'credit',type:'text',label:'Credit',value:'Lab',...rect},
 {key:'photo',type:'image',label:'Photograph',value:'photo.png',...rect}
];
const design={schema:{card},frames:360};
const input={name:'Coast',style:'research',bpm:100,fps:30,duration:360,seconds:12,
 shots:[0,120,240].map(from=>({kind:'card',from,frames:120,layout:'title',caption:'Test',transition:'cut',headline:['old']}))};
const tl=bindLayers(input,design.schema);
const edit=(r,p)=>patchDesign(tl,design,r,p);

test('bind the actual title and immutable original shot lengths',()=>{
 assert.equal(tl.shots[0].headline[0],'Coastal survey');
 assert.equal(input.shots[0].headline[0],'old');
 assert.equal(tl.shots[2].originalFrames,120);
 assert.deepEqual(layerData(tl.shots[0],design)[0].transform,{x:0,y:0,scale:1});
 assert.throws(()=>bindLayers(input,{}));
 assert.throws(()=>bindLayers(input,{card:[...card,card[0]]}));
 assert.throws(()=>bindLayers(input,{card:[...card,{...card[0],key:'__proto__'}]}));
 assert.throws(()=>bindLayers({...input,duration:359},design.schema));
 assert.throws(()=>resolveEntry('run',{renderer:'../another-entry'}));
});
test('retime multiple shots, move an image, preserve other layers and the original cut',()=>{
 const {film,index,visual}=edit({index:2,changes:[
  {index:0,shot:{seconds:2,transition:'fade'},layers:{photo:'token'},transform:{photo:{x:40,y:-12,scale:1.2}}},
  {index:2,shot:{headline:'Coast\n2026'},layers:{credit:'Team A'},accent:'#cc3355'}]},
  {token:'replacement.png'});
 assert.deepEqual(visual,[0,2]);assert.equal(index,2);
 assert.equal(film.duration,300);assert.equal(film.seconds,10);
 assert.deepEqual(film.shots.map(s=>s.from),[0,60,180]);
 assert.equal(film.shots[2].layers.title,'Coast\n2026');
 assert.equal(film.shots[2].layers.credit,'Team A');
 assert.equal(film.shots[2].accent,'#cc3355');
 assert.equal(film.shots[0].layers.photo,'replacement.png');
 assert.equal(film.shots[0].transform.photo.scale,1.2);
 assert.equal(film.shots[0].originalFrames,120);
 assert.equal(film.shots[1].layers.photo,'photo.png');
 assert.deepEqual(tl,bindLayers(input,design.schema));
});
test('caption-only changes bypass picture rendering, including through AI proposal contracts',async()=>{
 const answer=await suggest(tl,{provider:'template',index:0,prompt:'第二鏡字幕改為「Tide log」'});
 const {film,visual,index}=edit(answer.request);
 assert.deepEqual(visual,[]);assert.equal(index,1);
 assert.equal(film.shots[1].caption,'Tide log');
 assert.equal(film.shots[1].layers.title,'Coastal survey');
 const parsed=edit({index:0,prompt:'第三鏡縮短一秒，標題改成「Port」'});
 assert.equal(parsed.film.shots[2].layers.title,'Port');
 assert.equal(parsed.film.shots[2].frames,90);
 assert.equal(parsed.film.duration,330);
});
test('reject unknown fields, filenames, extreme transformations and invalid timing',()=>{
 for(const bad of [{index:3},{shot:{seconds:0}},{shot:{seconds:121}},{shot:{transition:'typo'}},
  {layers:{malformed:'X'}},{layers:{title:'one\ntwo\nthree'}},{layers:{photo:'../../image.png'}},
  {accent:'magenta'},{transform:{photo:{x:0,y:0,scale:30}}},{voice:'zh'},
  {changes:[{index:1},{index:1}]},{prompt:'第三鏡縮短一秒',layers:{title:'do not move this'}}]){
  assert.throws(()=>edit({index:0,...bad}));
 }
 assert.throws(()=>edit({index:0,layers:{photo:'token'}},{token:'../file.png'}));
});
