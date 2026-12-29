// Local, explicitly trusted compositions. HTTP clients can edit values, never the JSX entry point.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {scripts} from './python.mjs';
import {parseEdit} from './edit.mjs';

const read=file=>JSON.parse(fs.readFileSync(file));
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2));
const hash=data=>createHash('sha256').update(data).digest('hex');
export const filmId=dir=>hash(fs.realpathSync(dir)).slice(0,24);
const ff=args=>execFileSync('ffmpeg',['-v','error','-nostdin','-y',...args],{stdio:'inherit'});
const hex=/^#[a-fA-F0-9]{6}$/;
const safeKey=k=>/^[A-Za-z][a-zA-Z0-9_]{0,47}$/.test(k)&&!Object.hasOwn(Object.prototype,k);
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const inRange=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const local=f=>typeof f==='string'&&f===path.basename(f)&&f[0]!=='.'&&!f.includes('\\');
const image=f=>local(f)&&/\.(png|jpe?g|webp)$/i.test(f);
export const studioHome=path.resolve(scripts,'../dist/studio');
export const getDesign=dir=>fs.existsSync(dir+'/design.json')?read(dir+'/design.json'):null;
export function resolveEntry(dir,design){
 if(!/^[0-9a-f]{64}$/.test(design.renderer))throw Error('Invalid renderer reference');
 const file=path.resolve(dir,'../designs',design.renderer+'.jsx');
 if(!fs.existsSync(file)||hash(fs.readFileSync(file))!==design.renderer)throw Error('找不到已核准的版面，請重新登錄原始專案。');
 return file;
}

export function bindLayers(timeline,schema){
 const film=structuredClone(timeline);
 if(!Array.isArray(film.shots)||!film.shots.length||!Number.isInteger(film.fps)||!inRange(film.fps,12,60))throw Error('Invalid source timeline');
 let at=0;
 for(const s of film.shots){
  const specs=schema[s.kind];
  if(!Array.isArray(specs)||!specs.some(l=>l.key==='title'&&l.type==='text'))throw Error('Missing title layer for '+s.kind);
  if(s.from!==at||!Number.isInteger(s.frames)||s.frames<2)throw Error('Invalid shot bounds');
  at+=s.frames;
  s.layers={};s.transform={};s.originalFrames=s.frames;
  for(const spec of specs){
   const {key,type,value,label}=spec;
   if(typeof key!=='string'||!safeKey(key)||Object.hasOwn(s.layers,key)||typeof value!=='string'||!label||
      !['text','image'].includes(type)||(type==='image'&&!image(value)))throw Error('Invalid layer in '+s.kind);
   if(![spec.x,spec.y,spec.width,spec.height].every(Number.isFinite)||spec.width<=0||spec.height<=0)throw Error('Invalid bounds for '+key);
   s.layers[key]=value;
  }
  s.headline=s.layers.title.split('\n');
 }
 if(at!==film.duration)throw Error('Timeline frame count mismatch');
 return film;
}

export function board(out,film){
 const frames=film.shots.map(s=>s.from+Math.round((s.frames-1)*.56));
 const cols=frames.length<=6?2:3;
 ff(['-i',out+'/promo.mp4','-vf',"select='"+frames.map(v=>'eq(n,'+v+')').join('+')+
  "',scale=480:270,tile="+cols+'x'+Math.ceil(frames.length/cols)+':margin=8:padding=8:color=0x242830','-frames:v','1','-q:v','2',out+'/promo-board.jpg']);
}
export function writeMix(out,film){
 const samples=Math.round(film.duration*48000/film.fps);
 ff(['-i',out+'/promo.mp4','-map','0:a:0','-ac','2','-ar','48000','-af','aresample=48000,apad,atrim=end_sample='+samples,'-c:a','pcm_s16le',out+'/mix.wav']);
}
export function registerDesign(run,label,home=studioHome){
 const dir=fs.realpathSync(run),parent=path.dirname(dir),out=dir+'/output';
 const bytes=fs.readFileSync(parent+'/scripts/editable.jsx');
 const schema=read(parent+'/studio-layers.json');
 const film=bindLayers(read(out+'/timeline.json'),schema);
 const renderer=hash(bytes);
 const display=label||film.name;
 if(typeof display!=='string'||!display.trim()||display.length>100)throw Error('Check project name');
 const source=local(film.name)&&fs.existsSync(out+'/'+film.name+'.mp4')?out+'/'+film.name+'.mp4':out+'/promo.mp4';
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',source]));
 const v=probe.streams.find(s=>s.codec_type==='video');
 if(!v||v.width!==1920||v.height!==1080||Number(v.nb_frames)!==film.duration||
    Math.abs(+v.duration-film.duration/film.fps)>.002||!probe.streams.some(s=>s.codec_type==='audio'&&s.codec_name==='aac'))
  throw Error('Supply a complete 1080p render with AAC, matching the shot list.');
 const sourceKey=hash(JSON.stringify([dir,renderer,film,schema,display,fs.statSync(source).mtimeMs]));
 const dest=path.join(home,'source-'+sourceKey.slice(0,20));
 const entry=path.join(home,'designs',renderer+'.jsx');
 fs.mkdirSync(path.dirname(entry),{recursive:true});
 if(!fs.existsSync(entry))fs.writeFileSync(entry,bytes,{flag:'wx'});
 if(!fs.existsSync(dest)){
  const tmp=fs.mkdtempSync(home+'/register-');
  try{
   fs.mkdirSync(tmp+'/media');fs.mkdirSync(tmp+'/output');
   for(const f of fs.readdirSync(dir+'/media')){
    const file=dir+'/media/'+f;
    if(!local(f)||!fs.lstatSync(file).isFile())continue;
    fs.copyFileSync(file,tmp+'/media/'+f,fs.constants.COPYFILE_FICLONE);
   }
   for(const s of film.shots)for(const l of schema[s.kind]){
    if(l.type==='image'&&!fs.existsSync(tmp+'/media/'+l.value))throw Error('Missing image '+l.value);
   }
   const output=tmp+'/output';
   write(tmp+'/design.json',{renderer,schema,display,revision:0,frames:film.duration});
   write(output+'/timeline.json',film);
   write(tmp+'/film.json',film);
   fs.copyFileSync(source,output+'/promo.mp4');
   if(fs.existsSync(out+'/captions.srt'))fs.copyFileSync(out+'/captions.srt',output+'/captions.srt');
   ff(['-i',source,'-map','0:a:0','-c:a','copy',tmp+'/original.m4a']);
   writeMix(output,film);board(output,film);
   fs.renameSync(tmp,dest);
  }finally{fs.rmSync(tmp,{force:true,recursive:true})}
 }
 return {id:filmId(dest),name:display,dir:dest};
}

export function layerData(shot,design){
 return design.schema[shot.kind].map(spec=>({...spec,value:shot.layers[spec.key],
  transform:shot.transform[spec.key]||{x:0,y:0,scale:1}}));
}

// Edits are one shot per entry. The browser can save multiple edited shots together.
export function patchDesign(tl,design,request,pictures={}){
 const film=structuredClone(tl);
 const changes=request.changes??[request];
 if(!Array.isArray(changes)||!changes.length||changes.length>film.shots.length)throw Error('請選擇要修改的鏡頭');
 const edited=new Set(),visual=new Set();
 for(const r of changes){
  if(!plain(r)||['layers','shot','transform'].some(k=>r[k]!==undefined&&!plain(r[k])))throw Error('無效的圖層修改');
  const exact=parseEdit(r.prompt||'');
  const index=exact.index??r.index;
  if(!Number.isInteger(index)||!film.shots[index]||edited.has(index))throw Error('請核對鏡頭編號，單次不能重複指定');
  if(index!==r.index&&(r.layers||r.transform||r.accent||Object.keys(r.shot||{}).length))throw Error('請先選取指令指定的鏡頭，再調整圖層');
  edited.add(index);
  const s=film.shots[index],specs=design.schema[s.kind];
  const patch={...r.shot,...exact};
  if(patch.narration!==undefined||['musicStyle','voice','composer','style'].some(k=>r[k]!==undefined))throw Error('原始版面沿用錄製好的音軌，請修改圖層、字幕或時間。');
  if(patch.caption!==undefined){
   if(typeof patch.caption!=='string'||patch.caption.length>800||/\n\s*\n/.test(patch.caption))throw Error('請檢查字幕長度或空行');
   s.caption=patch.caption.trim();
  }
  if(patch.seconds!==undefined||patch.delta!==undefined){
   const sec=patch.delta===undefined?patch.seconds:s.frames/film.fps+patch.delta;
   if(!inRange(sec,1,120))throw Error('每鏡須介於 1 至 120 秒');
   s.frames=Math.round(sec*film.fps);
  }
  if(patch.transition!==undefined){
   if(!['cut','fade','wipe','flash','slide','scan','glitch'].includes(patch.transition))throw Error('未知的轉場');
   s.transition=patch.transition;
  }
  if(r.accent!==undefined){
   if(r.accent!==null&&(typeof r.accent!=='string'||!hex.test(r.accent)))throw Error('請選擇有效色碼');
   if(r.accent===null)delete s.accent;else s.accent=r.accent;
  }
  const layers={...r.layers};
  if(patch.headline!==undefined)layers.title=patch.headline;
  for(const [key,value] of Object.entries(layers)){
   const spec=specs.find(l=>l.key===key);
   if(!spec||typeof value!=='string')throw Error('無效的圖層');
   if(spec.type==='image'){
    if(!Object.hasOwn(pictures,value)||!image(pictures[value]))throw Error('請重新選擇圖片');
    s.layers[key]=pictures[value];
   }else{
    if((key==='title'&&!value.trim())||value.length>(spec.maxLength||400)||value.split('\n').length>(spec.lines||8))throw Error('請檢查「'+spec.label+'」的字數或行數');
    s.layers[key]=value;
   }
  }
  for(const [key,t] of Object.entries(r.transform||{})){
   if(!specs.some(l=>l.key===key)||!plain(t)||!inRange(t.x,-1920,1920)||!inRange(t.y,-1080,1080)||!inRange(t.scale,.25,3))throw Error('圖層位置或比例超出範圍');
   s.transform[key]={x:t.x,y:t.y,scale:t.scale};
  }
  s.headline=s.layers.title.split('\n');
  if(JSON.stringify({...s,caption:''})!==JSON.stringify({...tl.shots[index],caption:''}))visual.add(index);
 }
 let at=0;
 for(const s of film.shots){
  s.from=at;s.beat=at*film.bpm/(film.fps*60);s.beats=s.frames*film.bpm/(film.fps*60);at+=s.frames;
 }
 film.duration=at;film.seconds=at/film.fps;film.beats=film.seconds*film.bpm/60;
 if(at<design.frames/2||at>design.frames*2)throw Error('請把總片長控制在原片的 50% 到 200%，以便同步音樂。');
 return {film,visual:[...visual].sort((a,b)=>a-b),index:changes.length===1?[...edited][0]:(edited.has(request.index)?request.index:[...edited][0])};
}
