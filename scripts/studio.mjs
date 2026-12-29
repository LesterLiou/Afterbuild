import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync,spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {scripts} from './python.mjs';
import {filmId,getDesign,layerData,resolveEntry,studioHome,patchDesign} from './design.mjs';
import {critique} from './critique.mjs';
import {providers} from './ai.mjs';
import {direct,design,inputBrief} from './sequence.mjs';
import {suggest} from './suggest.mjs';
import {parseEdit} from './edit.mjs';

const root=path.dirname(scripts);
const content={'.mp4':'video/mp4','.jpg':'image/jpeg','.srt':'text/plain; charset=utf-8','.css':'text/css','.js':'text/javascript','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.otioz':'application/zip'};
const read=file=>JSON.parse(fs.readFileSync(file));
function stream(req,res,file,attachment,filename=path.basename(file)){
 const size=fs.statSync(file).size;
 const headers={'Content-Type':content[path.extname(file)]||'application/octet-stream','Accept-Ranges':'bytes'};
 if(attachment)headers['Content-Disposition']="attachment; filename*=UTF-8''"+encodeURIComponent(filename);
 const match=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 const start=match?Number(match[1]):0,end=match&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
 if(match)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 res.writeHead(match?206:200,{...headers,'Content-Length':end-start+1});
 if(req.method==='HEAD')return res.end();
 const stream=fs.createReadStream(file,{start,end});
 res.on('close',()=>stream.destroy());stream.pipe(res);
}
function getFilm(dir,home){
 const out=path.join(dir,'output');
 const tl=read(path.join(out,'timeline.json'));
 const draft=!fs.existsSync(out+'/promo.mp4');
 const base=draft?'preview':'promo';
 const file=path.join(out,base+'.mp4');
 const named=fs.readdirSync(out).find(f=>/-[\d.]+s\.mp4$/.test(f));
 const audio=fs.readFileSync(out+'/mix.wav');
 const peaks=[];
 const stride=Math.max(1,Math.floor((audio.length-44)/4/550));
 for(let i=0;i<550;i++){
  let peak=0;
  for(let j=0;j<stride;j+=4){
   const pos=44+(i*stride+j)*4;
   if(pos+2<=audio.length)peak=Math.max(peak,Math.abs(audio.readInt16LE(pos)));
  }
  peaks.push(+Math.sqrt(peak/32768).toFixed(3));
 }
 const custom=getDesign(dir);
 if(custom){
  if(![home,studioHome].some(h=>fs.realpathSync(h)===path.dirname(dir)))throw Error('請先使用 afterbuild register 登錄原始版面。');
  resolveEntry(dir,custom);
 }
 const shots=tl.shots.map(s=>({...(custom?{layers:layerData(s,custom),accent:s.accent||null}:{}),from:s.from,frames:s.frames,headline:s.headline.join('\n'),caption:s.caption||'',narration:s.narration,layout:s.layout,transition:s.transition||'cut'}));
 if(!fs.existsSync(file))throw Error('Cannot find rendered video');
 const version=custom?(custom.revision?'修訂 '+custom.revision:'原版'):fs.existsSync(dir+'/visual-review.json')?'複檢版':fs.existsSync(dir+'/direction.json')&&read(dir+'/direction.json').stats?'AI 分鏡':'';
 const data={name:custom?.display||tl.name,custom:!!custom,brand:tl.brand,version,style:tl.style||'racing',voice:tl.voice||'off',composer:tl.composer||'synth',musicStyle:tl.musicStyle||tl.style||'racing',
  bpm:tl.bpm,duration:tl.duration,fps:tl.fps,draft,shots,peaks,captions:fs.existsSync(out+'/captions.srt')&&fs.statSync(out+'/captions.srt').size>0};
 return {dir,data,file,download:named&&!draft?path.join(out,named):file,board:out+'/'+base+'-board.jpg'};
}
export function serveStudio(entries,port=4173,home=path.join(root,'dist','studio')){
 fs.mkdirSync(home,{recursive:true});
 const catalog=home+'/library.json',films=new Map(),jobs=new Map(),uploads=new Map(),downloads=new Map();
 const add=dir=>{
  const absolute=fs.realpathSync(dir);
  for(const [key,v] of films)if(v.dir===absolute)return key;
  const id=filmId(absolute);films.set(id,getFilm(absolute,home));return id;
 };
 const save=()=>fs.writeFileSync(catalog,JSON.stringify(Array.from(films.values(),v=>v.dir),null,2));
 const discover=()=>{
  const dirs=fs.readdirSync(home).filter(name=>/^source-[a-f0-9]{20}$/.test(name));
  for(const dir of dirs.sort((a,b)=>fs.statSync(home+'/'+b).mtimeMs-fs.statSync(home+'/'+a).mtimeMs)){
   try{add(home+'/'+dir)}catch(e){console.warn('Cannot open local design:',e.message)}
  }
 };
 for(const entry of entries)add(entry);
 discover();
 if(fs.existsSync(catalog))for(const dir of read(catalog)){
  try{add(dir)}catch{console.warn('Unavailable film:',dir)}
 }
 if(entries.length)save();
 const proposals=new Map(),pictures=new Map(),stills=new Map();
 const expire=(map,key,file)=>{
  map.set(key,file);
  setTimeout(()=>{map.delete(key);fs.rmSync(file,{force:true})},3600000).unref();
 };
 let thinking=false;
 async function propose(r){
  const item=films.get(r.id);
  const input=r.task==='design'?uploads.get(r.upload):null;
  if(!input&&!item)throw Error('請先選擇影片');
  if(thinking||[...jobs.values()].some(j=>j.state==='running'))throw Error('請等候上一個工作完成');
  thinking=true;
  try{
   let answer;
   if(r.task==='design'&&!input)throw Error('請重新匯入錄影');
   if(input){
    const duration=Number(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','csv=p=0',input+'/recording.mp4'],{timeout:15000}));
    if(!(duration>0&&Number.isFinite(duration)))throw Error('無法讀取錄影長度');
    answer=await design(inputBrief({...r.brief,description:r.prompt}),r.provider,duration);
    answer.request.upload=r.upload;
   }else{
    if(item.data.custom&&r.task!=='shot')throw Error('這個專案使用自訂版面，請選擇修改單鏡。');
    const tl=read(item.dir+'/output/timeline.json');
    if(r.task==='review')answer=await critique(item.dir,r.provider);
    else if(r.task==='film')answer=await direct(tl,r);
    else answer=await suggest(tl,r);
   }
   const {request,...result}=answer;
   if(!request)return result;
   if(item?.data.custom&&!input&&request.shot?.narration!==undefined)throw Error('本片保留原始配樂，目前可修改標題、字幕、時間或轉場。');
   if(item?.data.custom&&!input)patchDesign(read(item.dir+'/output/timeline.json'),getDesign(item.dir),request);
   const key=randomUUID();
   if(proposals.size>=12)proposals.delete(proposals.keys().next().value);
   proposals.set(key,{...request,id:r.id,direction:result});
   return {...result,key};
  }finally{thinking=false}
 }
 function launch(request){
  if(thinking)throw Error('導演正在工作');
  if(request.action==='apply'){
   const saved=proposals.get(request.key);
   if(!saved||saved.id!==request.id)throw Error('提案已失效，請重新產生');
   proposals.delete(request.key);request=saved;
  }else if(!['new','resolve','edit'].includes(request.action))throw Error('未知的動作');
  if([...jobs.values()].some(j=>j.state==='running'))throw Error('已有一部影片正在處理');
  const item=films.get(request.id);
  const fresh=request.action==='new'||(request.action==='direct'&&!!request.upload);
  if(!fresh&&!item)throw Error('請先選擇影片');
  if(request.prompt)parseEdit(request.prompt);
  if(request.preview&&(!item?.data.custom||request.action!=='edit'))throw Error('請先選擇可編輯的圖層');
  const images={};
  if(item?.data.custom&&request.action==='edit'){
   for(const edit of request.changes||[request])for(const value of Object.values(edit.layers||{})){
    if(pictures.has(value))images[value]=pictures.get(value);
   }
  }
  const dest=fresh?uploads.get(request.upload):fs.mkdtempSync(home+'/edit-');
  if(!dest)throw Error('請先匯入 MP4');
  if(fresh)uploads.delete(request.upload);
  const key=randomUUID(),state={state:'running',progress:1};
  jobs.set(key,state);
  const proc=spawn(process.execPath,[scripts+'/studio-job.mjs'],{stdio:['pipe','pipe','pipe']});
  proc.stdin.end(JSON.stringify({base:fresh?null:item?.dir,request,dest,pictures:images}));
  let output='',error='';
  proc.stdout.on('data',buf=>{
   output+=buf.toString();
   for(const m of output.matchAll(/Render (\d+)%/g))state.progress=Math.round(4+Number(m[1])*.90);
  });
  proc.stderr.on('data',buf=>{error=(error+buf.toString()).slice(-2000)});
  proc.on('error',e=>Object.assign(state,{state:'error',error:e.message}));
  proc.on('close',code=>{
   try{
    if(code)throw Error(error.trim().split('\n').at(-1)||'Render failed');
    const value=JSON.parse(output.trim().split('RESULT ').at(-1));
    if(value.still){
     const file=home+'/still-'+key+'.jpg';
     fs.renameSync(value.still,file);expire(stills,key,file);state.still='/still/'+key;
    }else if(value.download){downloads.set(key,value.download);state.download='/download/'+key}
    else{state.id=add(value.dir);save();state.index=value.index||0;state.partial=value.partial;state.audit=value.audit}
    state.progress=100;state.state='done';
   }catch(e){state.state='error';state.error=e.message}
   finally{
    if(!fresh&&(state.still||state.download||state.state==='error'))fs.rmSync(dest,{force:true,recursive:true});
   }
  });
  return key;
 }
 const server=http.createServer(async(req,res)=>{
  const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  try{
   const host='127.0.0.1:'+server.address().port;
   if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host))return json({error:'Local requests only'},403);
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
   const url=new URL(req.url,'http://'+host),pathname=url.pathname;
   const [,kind,id,type]=pathname.split('/');
   if(req.method==='POST'){
    if(req.headers['x-afterbuild']!=='studio')return json({error:'Missing studio header'},403);
    if(kind==='image'){
     // The browser re-encodes the chosen picture as PNG. Accept pixels, never paths or markup.
     const size=Number(req.headers['content-length']);
     if(!size||size>16*1024*1024)throw Error('圖片上限 16 MB');
     const chunks=[];for await(const part of req)chunks.push(part);
     const png=Buffer.concat(chunks);
     if(png.length<33||png.toString('hex',0,8)!=='89504e470d0a1a0a'||png.toString('ascii',12,16)!=='IHDR'||
       png.readUInt32BE(16)*png.readUInt32BE(20)>20000000)throw Error('請選擇有效的 PNG 圖片');
     const token=randomUUID(),file=home+'/asset-'+token+'.png';
     execFileSync('ffmpeg',['-v','error','-xerror','-nostdin','-f','image2pipe','-c:v','png','-i','pipe:0','-frames:v','1','-c:v','png',file],
      {input:png,timeout:15000});
     expire(pictures,token,file);
     return json({token});
    }
    if(kind==='upload'){
     const size=Number(req.headers['content-length']);
     if(!size||size>512*1024*1024)throw Error('MP4 檔案大小上限是 512 MB');
     const folder=fs.mkdtempSync(home+'/new-'),file=folder+'/recording.mp4';
     await pipeline(req,fs.createWriteStream(file,{flags:'wx'}));
     const fd=fs.openSync(file,'r'),head=Buffer.alloc(12);fs.readSync(fd,head);fs.closeSync(fd);
     if(head.toString('ascii',4,8)!=='ftyp')throw Error('需要 MP4 影片');
     const key=randomUUID();uploads.set(key,folder);return json({upload:key});
    }
    if(kind==='job'||kind==='propose'){
     let body='';for await(const part of req){body+=part;if(body.length>128000)throw Error('指令過長')}
     if(kind==='propose')return json(await propose(JSON.parse(body)));
     return json({job:launch(JSON.parse(body))});
    }
   }else if(['GET','HEAD'].includes(req.method)){
    if(['/', '/app.js','/layers.js','/style.css'].includes(pathname))return stream(req,res,root+'/studio'+(pathname==='/'?'/index.html':pathname));
    if(pathname==='/brand.woff2')return stream(req,res,root+'/node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2');
     if(kind==='providers')return json(providers());
    if(kind==='films'){
     discover();
     return json([...films].map(([id,{data:d}])=>({id,name:d.name,style:d.style,seconds:d.duration/d.fps,draft:d.draft,version:d.version,custom:d.custom})));
    }
    if(kind==='still'&&stills.has(id))return stream(req,res,stills.get(id));
    if(kind==='job'&&jobs.has(id))return json(jobs.get(id));
    if(kind==='download'&&downloads.has(id))return stream(req,res,downloads.get(id),true);
    if(kind==='film'&&films.has(id)){
     const item=films.get(id);
     if(!type)return json(item.data);
     if(type==='board')return stream(req,res,item.board);
     if(type==='video')return stream(req,res,item.file);
     if(type==='mp4')return stream(req,res,item.download,true,item.data.custom?item.data.name+' · '+item.data.version+'.mp4':undefined);
     if(type==='srt'&&item.data.captions)return stream(req,res,item.dir+'/output/captions.srt',true);
    }
   }
   return json({error:'Not found'},404);
  }catch(e){if(!res.headersSent)json({error:e.message},400);else res.destroy()}
 });
 server.listen(port,'127.0.0.1',()=>console.log('Afterbuild Studio http://127.0.0.1:'+server.address().port));
 return server;
}
