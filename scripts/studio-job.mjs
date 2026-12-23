import fs from 'node:fs';
import path from 'node:path';
import {auditCandidate} from './critique.mjs';
import {adjust} from './edit.mjs';
import {soundOptions} from './music.mjs';
import {score,render} from './render.mjs';
import {plan} from './plan.mjs';
import {review} from './review.mjs';
import {exportFile} from './publish.mjs';
import {create} from './create.mjs';
import {init} from './init.mjs';
import {runPy} from './python.mjs';

const read=p=>JSON.parse(fs.readFileSync(p));
const write=(p,obj)=>fs.writeFileSync(p,JSON.stringify(obj,null,2));
export async function work({request:r,base,dest}){
 if(r.action==='resolve'){
  const result=JSON.parse(runPy('interchange.py',['export',base,...(r.clean?['--clean']:[])]));
  return {download:result.folder+'/Afterbuild.otioz'};
 }
 if(r.action==='new'){
  const input=path.join(dest,'recording.mp4'),project=path.join(dest,'film');
  const brief={name:r.name,opening:r.opening||r.name,description:r.description,action:r.actionLine||'操作示範',result:r.result||'成果預覽',cta:r.cta||r.name,
               language:'zh-TW',style:r.style,seconds:Number(r.seconds)};
  write(dest+'/brief.json',brief);
  init(project,{brief:dest+'/brief.json',input});
  const done=await create(project,read(project+'/film.json'),{draft:!!r.draft});
  return {dir:path.dirname(path.dirname(done.file))};
 }
 const tl=base?read(base+'/output/timeline.json'):null;
 const {source,index,full}=r.action==='direct'?{source:r.source,index:0,full:true}:adjust(tl,r);
 if(base)fs.cpSync(base+'/media',dest+'/media',{recursive:true});
 else{
  fs.mkdirSync(dest+'/media');
  fs.copyFileSync(dest+'/recording.mp4',dest+'/media/source.mp4');
 }
 if(r.direction)write(dest+'/direction.json',r.direction);
 write(dest+'/film.json',source);
 const film=plan(dest,soundOptions(source,{}));
 score(dest,film);
 const draft=!!r.draft,baseFile=base+'/output/'+(draft?'preview':'promo')+'.mp4';
 const prior=tl?.shots[index],next=film.shots[index];
 let patch=null;
 if(!full&&fs.existsSync(baseFile)){
  const pad=Math.ceil(film.fps*7/30);
  const first=Math.max(0,next.from-pad),last=Math.min(film.duration,next.from+next.frames+pad);
  patch={file:baseFile,first,last,oldLast:last+prior.frames-next.frames,oldDuration:tl.duration,index};
 }
 await render(dest,film,draft,patch);
 const file=draft?dest+'/output/preview.mp4':exportFile(dest);
 const result=await review(dest,path.basename(file,'.mp4'));
 write(dest+'/review.json',{status:result.passed?'passed':'failed',file,result,rendered:patch?[patch.first,patch.last]:[0,film.duration],index});
 if(!result.passed)throw Error('審片未通過 '+result.issues.map(x=>x.code).join(', '));
 let audit;
 if(r.action==='direct'&&r.recheck){
  try{
   const comparison=await auditCandidate(dest,r.recheck,r.direction);
   write(dest+'/visual-review.json',comparison);
   audit='複檢建議 '+r.direction.audit.count+' → '+comparison.after.audit.count+' 項，另有 '+comparison.after.audit.manual+' 項需確認。';
  }catch(error){
   audit='成片已通過技術檢查，但視覺複檢未完成。'+error.message;
   write(dest+'/visual-review.json',{error:error.message,before:r.direction});
  }
 }
 return {dir:dest,index,partial:!!patch,audit};
}
if(import.meta.main || process.argv[1] && path.basename(process.argv[1])==='studio-job.mjs'){
 let text='';
 for await(const part of process.stdin)text+=part;
 try{console.log('RESULT '+JSON.stringify(await work(JSON.parse(text))))}
 catch(e){console.error(e.message);process.exitCode=1}
}
