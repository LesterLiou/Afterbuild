import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {viewport} from './styles.mjs';
import {prepare,cursorIssue} from './director.mjs';
const home=path.dirname(fileURLToPath(import.meta.url));
const read=file=>JSON.parse(fs.readFileSync(file));
const ff=args=>execFileSync('ffmpeg',['-v','error','-nostdin',...args],{maxBuffer:128*1024*1024});
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const full={x:0,y:0,w:1920,h:1080};

function region(s,style){
 if(!s.media)return full;
 if(style==='racing'&&s.layout==='split')return {x:915,y:100,w:890,h:880};
 const {x,y,w,h}=viewport(s,style);
 return {x:x+.03*w,y:y+.04*h,w:w*.94,h:h*.92};
}
function stats(frame,prev,{x,y,w,h}){
 let count=0,sum=0,squares=0,delta=0;
 for(let j=Math.ceil(y/4);j<(y+h)/4;j++){
  for(let i=Math.ceil(x/4);i<(x+w)/4;i++){
   const k=j*480+i,v=frame[k];
   count++;sum+=v;squares+=v*v;
   if(prev)delta+=Math.abs(v-prev[k]);
  }
 }
 if(!count)return {contrast:0,change:0};
 return {contrast:+Math.sqrt(Math.max(0,squares/count-(sum/count)**2)).toFixed(2),change:+(delta/count).toFixed(2)};
}
async function engine(){
 const [{createWorker,OEM,PSM},{default:eng}]=await Promise.all([import('tesseract.js'),import('@tesseract.js-data/eng')]);
 const worker=await createWorker('eng',OEM.LSTM_ONLY,{langPath:eng.langPath,gzip:true,cacheMethod:'none'});
 await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,user_defined_dpi:'160'});
 return worker;
}
export async function review(dir,base='promo'){
 const out=path.join(dir,'output');
 const film=read(out+'/timeline.json'),file=out+'/'+base+'.mp4';
 const qc=spawnSync(process.env.AFTERBUILD_PYTHON||process.env.PROMO_PYTHON||'python3',[home+'/check.py',dir,base],{encoding:'utf8'});
 if(!qc.stdout?.trim())throw qc.error||Error(qc.stderr||'Technical review failed');
 const technical=JSON.parse(qc.stdout);
 const issues=technical.issues.map(code=>({code}));
 const pre=prepare(film);
 const warnings=[...pre.warnings,...pre.changes];
 const shots=film.shots.map((s,i)=>({shot:i+1,frames:[.32,.57,.76].map(p=>s.from+Math.round(p*(s.frames-1)))}));
 const frames=[...new Set(shots.flatMap(s=>s.frames))];
 const pixels=ff(['-i',file,'-vf',"select='"+frames.map(f=>'eq(n,'+f+')').join('+')+"',scale=480:270,format=gray",'-vsync','0','-f','rawvideo','-']);
 const n=480*270;
 if(pixels.length!==frames.length*n)throw Error('Could not sample every shot.');
 const samples=new Map(frames.map((f,i)=>[f,pixels.subarray(i*n,(i+1)*n)]));
 let ocr;
 try{
  for(const [i,s] of film.shots.entries()){
   const row=shots[i],shot=i+1;
   const bounds=region(s,film.style||'racing');
   let prev;
   row.samples=row.frames.map(f=>{
    const img=samples.get(f),measures=stats(img,prev,bounds);
    prev=img;return measures;
   });
   if(row.samples.every(x=>x.contrast<3))issues.push({shot,code:'blank-shot'});
   if(s.expectMotion&&row.samples.every(x=>x.change<1.1))issues.push({shot,code:'little-motion'});
   const code=cursorIssue({...s,seconds:(s.frames-1)/film.fps},film.style||'racing');
   if(code)warnings.push({shot,code});
   // Test demo results inside the composited window, away from our own titles.
   const expected=s.expectText||(!i&&s.layout==='title'&&/^[A-Za-z ]{3,}[.!?]?$/.test(s.headline[0])?s.headline[0]:null);
   if(!expected)continue;
   ocr??=await engine();
   const factor=technical.dimensions[0]/1920;
   const {x,y,w,h}=bounds;
   const filter='crop='+[w,h,x,y].map(v=>Math.floor(v*factor)).join(':')+',scale=1600:-2,format=gray';
   row.ocr={expected,matched:false};
   for(const frame of [row.frames[2],row.frames[1]]){
    const png=ff(['-ss',String(frame/film.fps),'-i',file,'-vf',filter,'-frames:v','1','-vcodec','png','-f','image2pipe','-']);
    const {data}=await ocr.recognize(png);
    row.ocr.frame=frame;
    row.ocr.confidence=data.confidence;
    if(normalize(data.text).includes(normalize(expected))){row.ocr.matched=true;break;}
   }
   if(!row.ocr.matched)(s.expectText?issues:warnings).push({shot,code:'text-not-seen',expected});
  }
 }finally{await ocr?.terminate()}
 const report={passed:!issues.length,style:film.style||'racing',technical,shots,issues,warnings};
 fs.writeFileSync(out+'/'+base+'-review.json',JSON.stringify(report,null,2));
 return report;
}
