import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneLines,storyboard} from '../scripts/init.mjs';
import {design,inputBrief,direct} from '../scripts/sequence.mjs';
import {singleEdit,suggest} from '../scripts/suggest.mjs';

const plan=async fields=>(await design(inputBrief({name:'Atlas',seconds:12,...fields}),'template',8)).request.source;
const titles=film=>film.shots.map(s=>s.headline.join(' '));

test('a short demonstration can start with its only action and end on that recording',async()=>{
 const film=await plan({description:'No intro. Plot the station readings.'});
 assert.deepEqual(titles(film),['Plot the station readings.']);
 assert.equal(film.shots[0].media,'source.mp4');
 assert.equal(film.shots[0].transition,'cut');
 assert.equal(film.subtitleLanguage,'eng');
});

test('brief supplies distinct lines and readings, not style instructions or invented results',async()=>{
 const film=await plan({description:'比較兩站潮位，配樂輕快，加入第二個測站，潮差 0.45 m，潮差 0.45 m，專業'});
 assert.deepEqual(titles(film),['Atlas','比較兩站潮位','加入第二個測站','潮差 0.45 m']);
 assert.equal(film.subtitleLanguage,'zho');
 assert.ok(film.shots[0].showPreview);
 assert.ok(new Set(film.shots.map(s=>s.beats)).size>1);
 let at=0,total=0;
 for(const s of film.shots){
  const seconds=s.beats*60/film.bpm;
  total+=seconds;
  if(!s.media)continue;
  assert.ok(Math.abs(s.offset-at)<1e-6);
  at+=seconds*s.rate;
 }
 assert.ok(at<=8&&Math.abs(total-film.seconds)<1e-6);
 assert.deepEqual(sceneLines({description:'Groundbreaking. Compare two traces; Display time 6.5 seconds'}),['Compare two traces','Display time 6.5 seconds']);
});

test('tone alone never becomes a spoken claim and explicit lines need no separate prompt',async()=>{
 const demo=await plan({description:'Clean and bright, minimal.'});
 assert.equal(demo.shots.length,2);
 assert.equal(demo.shots[1].narration,'');
 assert.equal(demo.shots[1].placeholder,'Atlas');
 const authored=await plan({actionLine:'Open the log',result:'2 warnings'});
 assert.deepEqual(titles(authored),['Atlas','Open the log','2 warnings']);
});

test('requested copy outranks inferred lines and auto omission of title cards',async()=>{
 const {shots}=await plan({description:'No intro. Compare rates.',opening:'Day 1',actionLine:'Sample at 30 Hz',result:'Signal 0.21 mV',cta:'Appendix B'});
 assert.deepEqual(titles({shots}),['Day 1','Sample at 30 Hz','Signal 0.21 mV','Appendix B']);
 assert.equal(shots.at(-1).layout,'end');
});

test('live verification text stays on its capture marker, aligned with supplied captions',()=>{
 const captions=['A','B','C','D'];
 const {film,capture}=storyboard({name:'Trace',captions,steps:[{click:'#go'},{text:'6 files'}]});
 assert.deepEqual(film.shots.map(s=>s.caption),captions);
 assert.equal(film.shots[2].mark,'result');
 assert.equal(film.shots[2].headline[0],'6 files');
 assert.equal(capture.steps.at(-1).mark,'result');
});

const tl={name:'Samples',style:'minimal',musicStyle:'research',fps:30,bpm:90,duration:90,
 shots:[{layout:'feature',media:'source.mp4',rate:1,frames:90,headline:['6 files'],caption:'6 files'}]};
test('AI rewrites cannot invent numbers or slogans, explicit author edits remain exact',async()=>{
 const edit=text=>singleEdit(tl,0,{}, {pace:'keep',transition:'keep',copy:'caption',text});
 assert.throws(()=>edit('60 files'),/數字/);
 assert.throws(()=>edit('6 files in a revolutionary app'),/行銷/);
 const user=await suggest(tl,{prompt:'Shot 1 caption to "24 files (no flash)"',provider:'template'});
 assert.deepEqual(user.request.shot,{caption:'24 files (no flash)'});
 const result=await direct(tl,{prompt:'強調第一鏡',provider:'template'});
 assert.equal(result.request.source.musicStyle,'research');
});
