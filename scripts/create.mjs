import {directMusic} from './music.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {capture} from './capture.mjs';
import {plan} from './plan.mjs';
import {score,render} from './render.mjs';
import {review} from './review.mjs';
import {exportFile} from './publish.mjs';
import {prepare,fixCursors,retryConfig,allowReplay} from './director.mjs';
import {styleFor} from './styles.mjs';

const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
export async function create(dir,source,{recapture=false,url,retries=1,draft=false}={}){
 let config=recapture?JSON.parse(fs.readFileSync(dir+'/capture.json')):null;
 const safe=allowReplay(recapture,config,retries);
 const {film:proposed,changes,warnings}=prepare(source);
 const film=directMusic(dir,proposed);
 film.style??='minimal';styleFor(film.style);
 const parent=path.join(dir,'output',film.style);
 fs.mkdirSync(parent,{recursive:true});
 const run=fs.mkdtempSync(parent+'/run-');
 console.log('Run:',run);
 if(proposed.sync){fs.mkdirSync(run+'/output');fs.copyFileSync(dir+'/output/beats.json',run+'/output/beats.json')}
 const log={style:film.style,status:'working',retries,replayAllowed:safe,changes,warnings,attempts:[]};
 const save=()=>write(run+'/review.json',log);
 save();
 let shoot=recapture;
 try{
  const media=run+'/media';
  if(fs.existsSync(dir+'/media'))fs.cpSync(dir+'/media',media,{recursive:true});
  else fs.mkdirSync(media);
  for(let i=0;i<=retries;i++){
   const attempt={attempt:i+1,capture:shoot};
   log.attempts.push(attempt);save();
   const more=i<retries;
   if(shoot){
    try{await capture(run,config,film.fps||30,url)}
    catch(error){
     attempt.error=error.message;
     if(!safe||!more||error.name!=='TimeoutError')throw error;
     attempt.retry='wait longer for demo controls';
     config=retryConfig(config);save();continue;
    }
    shoot=false;
   }
   let timeline;
   try{timeline=plan(run,film)}
   catch(error){
    attempt.error=error.message;
    if(!safe||!more||error.media!=='take.mp4'||!(error.short>0&&error.short<30))throw error;
    config=retryConfig(config,error.short);shoot=true;
    attempt.retry='record a longer tail';save();continue;
   }
   const corrected=fixCursors(timeline,film);
   if(corrected.length){changes.push(...corrected);timeline=plan(run,film)}
   write(run+'/film.json',film);
   score(run,timeline);
   await render(run,timeline,draft);
   const file=draft?run+'/output/preview.mp4':exportFile(run);
   const result=await review(run,path.basename(file,'.mp4'));
   attempt.result=result;save();
   if(result.passed){
    log.status='passed';log.file=file;save();
    console.log('Passed:',file,'\nReview:',run+'/review.json');
    return log;
   }
   const recoverable=result.issues.every(({shot,code})=>shot&&['blank-shot','little-motion','text-not-seen'].includes(code)&&timeline.shots[shot-1].media);
   if(!more||!recoverable)break;
   const shots=[...new Set(result.issues.map(x=>x.shot-1))];
   // First use spare frames in the same take. If they run out, request a
   // new longer take only for an explicitly replayable, local demo.
   const shifted=structuredClone(film);
   for(const j of shots)shifted.shots[j].offset=(shifted.shots[j].offset||0)+.4;
   try{
    if(i>0&&safe&&shots.every(j=>timeline.shots[j].media==='take.mp4'))throw Object.assign(Error(),{short:.4,media:'take.mp4'});
    plan(run,shifted,{write:false});
    attempt.retry='move the edit 0.4s later';
   }catch(error){
    if(!safe||error.media!=='take.mp4'||!(error.short>0&&error.short<30))break;
    config=retryConfig(config,error.short);shoot=true;
    attempt.retry='extend recording and move edit 0.4s later';
   }
   film.shots=shifted.shots;save();
  }
  throw Error('Review failed. See '+run+'/review.json');
 }catch(error){
  log.status='failed';log.error=error.message;save();throw error;
 }
}
