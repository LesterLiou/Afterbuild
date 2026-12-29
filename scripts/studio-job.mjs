import fs from 'node:fs';
import path from 'node:path';
import {auditCandidate} from './critique.mjs';
import {adjust} from './edit.mjs';
import {soundOptions} from './music.mjs';
import {score,render,captions} from './render.mjs';
import {getDesign,patchDesign,resolveEntry,writeMix} from './design.mjs';
import {plan} from './plan.mjs';
import {review} from './review.mjs';
import {exportFile} from './publish.mjs';
import {create} from './create.mjs';
import {init} from './init.mjs';
import {runPy} from './python.mjs';

const read=p=>JSON.parse(fs.readFileSync(p));
const write=(p,obj)=>fs.writeFileSync(p,JSON.stringify(obj,null,2));
async function customEdit(base,dest,tl,design,r,pictures){
 const entry=resolveEntry(base,design);
 const {film,visual,index}=patchDesign(tl,design,r,Object.fromEntries(Object.entries(pictures).map(([key,file])=>[key,path.basename(file)])));
 const out=dest+'/output';
 fs.mkdirSync(out);
 fs.mkdirSync(dest+'/media');
 // Registered media are immutable. Revisions share their bytes, never overwrite a parent.
 for(const file of fs.readdirSync(base+'/media')){
  fs.linkSync(base+'/media/'+file,dest+'/media/'+file);
 }
 for(const file of new Set(Object.values(pictures))){
  fs.copyFileSync(file,dest+'/media/'+path.basename(file),fs.constants.COPYFILE_EXCL);
 }
 if(r.preview){
  const shot=film.shots[index];
  const fraction=Number.isFinite(r.position)&&r.position>=0&&r.position<=1?r.position:.55;
  const still=shot.from+Math.round((shot.frames-1)*fraction);
  await render(dest,film,false,null,{entry,still});
  return {still:out+'/still.jpg',index};
 }
 fs.linkSync(base+'/original.m4a',dest+'/original.m4a');
 write(dest+'/design.json',{...design,revision:design.revision+1});
 write(out+'/timeline.json',film);write(dest+'/film.json',film);
 captions(dest,film);
 if(!visual.length){
  for(const f of ['promo.mp4','promo-board.jpg','mix.wav'])fs.linkSync(base+'/output/'+f,out+'/'+f);
 }else{
  const first=film.shots[visual[0]].from;
  const last=visual.at(-1);
  const end=(timeline)=>timeline.shots[last].from+timeline.shots[last].frames;
  const patch={first,last:end(film),oldLast:end(tl),oldDuration:tl.duration,file:base+'/output/promo.mp4'};
  await render(dest,film,false,patch,{entry,frames:design.frames});
  writeMix(out,film);
 }
 const output=exportFile(dest);
 const file=out+'/edit-'+Number(film.seconds.toFixed(3))+'s.mp4';
 if(file!==output)fs.renameSync(output,file);
 const result=await review(dest,path.basename(file,'.mp4'));
 write(dest+'/review.json',{status:result.passed?'passed':'failed',file,result,index,visual});
 if(!result.passed)throw Error('審片未通過 '+result.issues.map(x=>x.code).join(', '));
 return {dir:dest,index,partial:true};
}
export async function work({request:r,base,dest,pictures={}}){
 if(r.action==='resolve'){
  const result=JSON.parse(runPy('interchange.py',['export',base,...(r.clean?['--clean']:[])]));
  return {download:result.folder+'/Afterbuild.otioz'};
 }
 if(r.action==='new'){
  const input=path.join(dest,'recording.mp4'),project=path.join(dest,'film');
  const brief={name:r.name,opening:r.opening,description:r.description,action:r.actionLine,result:r.result,cta:r.cta,
               style:r.style,seconds:Number(r.seconds)};
  write(dest+'/brief.json',brief);
  init(project,{brief:dest+'/brief.json',input});
  const done=await create(project,read(project+'/film.json'),{draft:!!r.draft});
  return {dir:path.dirname(path.dirname(done.file))};
 }
 const tl=base?read(base+'/output/timeline.json'):null;
 const design=base&&getDesign(base);
 if(design){
  if(r.action!=='edit')throw Error('請在原始版面使用單鏡修改。');
  return customEdit(base,dest,tl,design,r,pictures);
 }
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
