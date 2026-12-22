import test from 'node:test';
import assert from 'node:assert/strict';
import {align,soundOptions} from '../scripts/music.mjs';
const film={fps:30,bpm:120,seconds:6,shots:[
 {layout:'title',beats:4},{layout:'feature',beats:4},{layout:'end',beats:4}
]};
const analysis={confidence:.8,seconds:10,bpm:100,climax:{start:2,end:4},
 beats:[{at:1.8,weight:.85},{at:4.2,weight:.74}]};
test('snap to an onset while preserving total runtime and recorded action',()=>{
 const {film:f,cuts}=align(film,analysis);
 assert.equal(f.bpm,100);assert.equal(cuts[0].at,1.8);
 assert.equal(f.shots[1].rate*72,60);
 assert.equal(Math.round(f.shots.reduce((t,s)=>t+s.beats*60/f.bpm,0)*30),180);
 assert.equal(film.bpm,120);
});
test('reject unreliable sync and uncredited soundtrack',()=>{
 assert.throws(()=>align(film,{...analysis,confidence:0}));
 assert.throws(()=>align(film,{...analysis,seconds:5}));
 assert.throws(()=>soundOptions(film,{soundtrack:'song.wav'}));
 assert.throws(()=>soundOptions(film,{soundtrack:'../my.wav',credit:'Band'}));
});
