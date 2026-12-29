'use strict';
const $=id=>document.getElementById(id);
const video=$('player');
const styles=['minimal','racing','developer','cinematic','startup','cyberpunk','research'];
const music=['環境琴音','電子鼓','Lo-fi 節奏','電影弦樂','流行節拍','合成器','輕柔琶音'];
const capitalize=s=>s[0].toUpperCase()+s.slice(1);
$('newStyle').add(new Option('依簡介選擇','auto'));
styles.forEach((s,i)=>{
 for(const id of ['style','newStyle'])$(id).add(new Option(capitalize(s),s));
 $('musicStyle').add(new Option(music[i],s));
});
let current,film,selected=0,pending=false,noticeTimer;
const pad=n=>String(n).padStart(2,'0');
const stamp=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+'.'+pad(Math.floor((t*100+.001)%100));
function notify(text,error=false,stay=false){
 clearTimeout(noticeTimer);
 $('notice').hidden=false;$('notice').className=error?'error':'';$('notice').textContent=text;
 if(!stay)noticeTimer=setTimeout(()=>$('notice').hidden=true,error?8500:3600);
}
async function api(p,body){
 const response=await fetch(p,body===undefined?{}:{method:'POST',headers:{'x-afterbuild':'studio'},body:body instanceof Blob?body:JSON.stringify(body)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error);
 return data;
}
async function library(id,index=0){
 const items=await api('/films');
 $('library').replaceChildren();
 const seen=new Map();
 for(const item of items){
  const name=item.name+(item.custom?'':'  /  '+capitalize(item.style))+'  ·  '+Number(item.seconds.toFixed(2))+'s'+(item.draft?'  預覽':'')+(item.version?' · '+item.version:'');
  seen.set(name,(seen.get(name)||0)+1);
  $('library').add(new Option(name+(seen.get(name)>1?'  v'+seen.get(name):''),item.id));
 }
 if(items.length)await openFilm(items.some(item=>item.id===id)?id:items[0].id,index);
 else $('newFilm').showModal();
}
function waveform(){
 if(!film)return;
 const c=$('wave'),rect=c.getBoundingClientRect();
 c.width=rect.width*2;c.height=rect.height*2;
 const ctx=c.getContext('2d'),step=c.width/film.peaks.length;
 ctx.fillStyle=film.custom?'#b8a1ef':'#73cba6';
 film.peaks.forEach((peak,i)=>{
  const h=Math.max(2,c.height*peak*.95);
  ctx.fillRect(i*step,(c.height-h)/2,Math.max(1,step*.63),h);
 });
}
window.addEventListener('resize',waveform);
function select(i,seek=true){
 if(!film||i<0||i>=film.shots.length)return;
 selected=i;
 if(!pending)history.replaceState(null,'','/?film='+encodeURIComponent(current)+'&shot='+(i+1));
 const shot=film.shots[i];
 $('shotNo').textContent=pad(i+1);
 $('headline').value=shot.headline;$('seconds').value=Number((shot.frames/film.fps).toFixed(3));
 $('transition').value=shot.transition;$('caption').value=shot.caption;
 $('narration').value=shot.narration??'';
 showLayers(shot);
 Array.from($('shots').children).forEach((el,j)=>el.classList.toggle('active',j===i));
 if(seek){video.pause();video.currentTime=(shot.from+Math.round(.54*shot.frames))/film.fps}
}
async function openFilm(id,index=0){
 video.pause();current=id;film=await api('/film/'+id);
 if(!Number.isInteger(index)||!film.shots[index])index=0;
 setupDesign();
 $('library').value=id;
 $('length').textContent=Number((film.duration/film.fps).toFixed(2))+' s';
 $('format').textContent=film.draft?'540p':'1080p';
 $('duration').textContent=stamp(film.duration/film.fps);
 $('tempo').textContent=film.bpm+' BPM';$('fps').textContent=film.fps+' FPS';
 $('count').textContent=String(film.shots.length).padStart(2,'0')+' SHOTS';
 for(const key of ['style','voice','composer','musicStyle'])$(key).value=film[key];
 $('scope').value='one';$('prompt').value='';
 $('scale').replaceChildren();
 for(let i=0;i<=6;i++){
  const tick=document.createElement('span');
  tick.textContent=Number((i*film.duration/film.fps/6).toFixed(1))+'s';
  $('scale').append(tick);
 }
 $('shots').replaceChildren();
 const img=new Image(),cols=film.shots.length<=6?2:3;
 const painters=[];
 for(const [i,s] of film.shots.entries()){
  const b=document.createElement('button'),n=document.createElement('span'),frame=document.createElement('i');
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  painters.push(()=>canvas.getContext('2d').drawImage(img,8+(i%cols)*488,8+Math.floor(i/cols)*278,480,270,0,0,320,180));
  b.className='thumb';b.style.flexGrow=s.frames;
  b.title=s.headline+' · '+Number((s.frames/film.fps).toFixed(2))+'s';
  b.setAttribute('aria-label','鏡頭 '+(i+1)+' '+s.headline);
  b.onclick=()=>select(i);n.textContent=pad(i+1);frame.append(canvas);b.append(frame,n);$('shots').append(b);
 }
 img.onload=()=>painters.forEach(p=>p());img.src='/film/'+id+'/board';
 waveform();
 video.onloadedmetadata=()=>select(index);
 video.src='/film/'+id+'/video';
 $('saveMP4').href='/film/'+id+'/mp4';$('saveSRT').href='/film/'+id+'/srt';
 $('saveSRT').hidden=!film.captions;$('bundle').disabled=film.draft;
 $('generate').textContent=film.custom?'另存新版':film.draft?'生成正式版 ↗':'生成 ↗';
 document.title=film.name+' · Afterbuild Studio';
 select(index,false);
}
function tick(){
 if(!film)return;
 $('position').textContent=stamp(video.currentTime);
 $('needle').style.left=Math.min(100,video.currentTime*film.fps/film.duration*100)+'%';
 if(!video.paused){
  const i=film.shots.findLastIndex(s=>s.from<=video.currentTime*film.fps);
  if(i!==selected)select(i,false);
  requestAnimationFrame(tick);
 }
}
video.onseeked=tick;
video.onplay=()=>{$('symbol').setAttribute('d','M6 4h4v16H6zM14 4h4v16h-4Z');tick()};
video.onpause=()=>{$('symbol').setAttribute('d','M7 4 20 12 7 20Z');tick()};
video.onerror=()=>notify('瀏覽器未能解碼影片，請用支援 H.264 的瀏覽器開啟。',true);
$('library').onchange=e=>openFilm(e.target.value).catch(e=>notify(e.message,true));
$('play').onclick=video.onclick=()=>{if(film)video.paused?video.play():video.pause()};
$('sound').onclick=()=>{video.muted=!video.muted;$('sound').style.opacity=video.muted?.4:1};
$('expand').onclick=()=>{if(video.src)video.requestFullscreen()};
$('next').onclick=$('forward').onclick=()=>select(selected+1);
$('prev').onclick=$('back').onclick=()=>select(selected-1);
$('scope').onchange=()=>$('generate').textContent=$('scope').value==='ai'?'看提案 ↗':film?.custom?'另存新版':film?.draft?'生成正式版 ↗':'生成 ↗';
$('style').onchange=()=>{$('scope').value='all';$('scope').onchange()};
$('wave').onclick=$('scale').onclick=e=>{
 if(!film)return;
 const r=e.currentTarget.getBoundingClientRect();
 const at=(e.clientX-r.left)/r.width*film.duration;
 video.pause();video.currentTime=at/film.fps;
 select(film.shots.findLastIndex(s=>s.from<=at),false);
};
document.onkeydown=e=>{
 if(pending||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.code==='ArrowLeft')select(selected-1);
 if(e.code==='ArrowRight')select(selected+1);
};
for(const close of document.querySelectorAll('.close'))close.onclick=()=>close.closest('dialog').close();
$('new').onclick=()=>$('newFilm').showModal();
$('deliver').onclick=()=>drafts()?.size?notify('請先點「另存新版」，再匯出修改後的影片。'):film?$('exports').showModal():$('newFilm').showModal();
async function job(request){
 if(pending)return;
 pending=true;$('generate').disabled=true;
 const lock=on=>{
  for(const el of [document.querySelector('aside'),$('library'),$('monitor'),$('tracks'),document.querySelector('.transport'),$('previewFrame'),$('edit')])el.inert=on;
 };
 lock(true);
 $('direct').disabled=true;$('new').disabled=true;$('deliver').disabled=true;
 const label=request.action==='resolve'?'封裝 Resolve 時間軸':request.preview?'製作單格預覽':'輸出影片';
 try{
  const {job:key}=await api('/job',request);
  while(true){
   const state=await api('/job/'+key);
   if(state.state==='error')throw Error(state.error);
   if(state.state==='done'){
    if(state.still){
     $('still').src=state.still;$('still').hidden=false;$('showVideo').hidden=false;
     $('notice').hidden=true;
    }else if(state.download){
     const a=document.createElement('a');a.href=state.download;a.download='Afterbuild.otioz';a.click();
     notify('時間軸已封裝，字幕可另行下載。');
    }else{
     if(request.changes)edits.delete(current);
     await library(state.id,state.index);
     history.replaceState(null,'','/?film='+state.id+'&shot='+(state.index+1));
     notify(state.audit|| (state.partial?'單鏡更新完成，原版已保留。':'影片已完成，可從右上角匯出。'));
    }
    return;
   }
   notify(label+'　'+state.progress+'%',false,true);
   await new Promise(r=>setTimeout(r,800));
  }
 }catch(e){notify(e.message,true)}
 finally{pending=false;lock(false);for(const id of ['generate','new','direct','deliver'])$(id).disabled=false}
}
$('bundle').onclick=()=>{$('exports').close();job({id:current,action:'resolve'})};
$('edit').onsubmit=e=>{
 e.preventDefault();
 if(!film)return $('newFilm').showModal();
 video.pause();
 if($('scope').value==='ai')return openDirector(null);
 if(film.custom){
  try{job(requestDesign())}catch(e){notify(e.message,true)}
  return;
 }
 const r={id:current,action:'edit',index:selected,shot:{},prompt:$('prompt').value,full:$('scope').value==='all'};
 const s=film.shots[selected];
 for(const k of ['style','musicStyle','composer','voice'])if($(k).value!==film[k])r[k]=$(k).value;
 for(const k of ['headline','transition','caption','narration'])if($(k).value!==(s[k]??''))r.shot[k]=$(k).value;
 if(Math.abs(Number($('seconds').value)-s.frames/film.fps)>.001)r.shot.seconds=Number($('seconds').value);
 job(r);
};
$('uploadForm').onsubmit=async e=>{
 e.preventDefault();if(pending)return;
 const file=$('recording').files[0];if(!file)return;
 const request={action:'new',style:$('newStyle').value,seconds:$('newSeconds').value};
 for(const k of ['name','description','opening','actionLine','result','cta'])request[k]=$(k).value;
 const design=e.submitter?.id==='planNew';
 $('newFilm').close();notify('正在讀取本機錄影…',false,true);
 try{
  const {upload}=await api('/upload',file);
  if(design){$('notice').hidden=true;await openDirector({upload,brief:request})}
  else await job({...request,upload});
 }
 catch(e){notify(e.message,true)}
};
initLayers();
const urlParams=new URLSearchParams(location.search);
library(urlParams.get('film'),Number(urlParams.get('shot')||1)-1).catch(e=>notify(e.message,true));

let options=[],proposalKey,thinking=false,imported;
function line(parent,tag,text,cls){
 const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;parent.append(el);return el;
}
function resetProposal(){
 proposalKey=null;$('apply').hidden=true;$('proposal').replaceChildren();
 const provider=options.find(v=>v.id===$('provider').value);
 const review=$('task').value==='review';
 $('instructions').hidden=review;
 $('propose').textContent=review?'開始審片':'產生提案';
 $('brief').placeholder=$('task').value==='shot'?'讓這一鏡多一點呼吸空間，過場也柔和一些':imported?'介紹使用者、主要操作與看得到的成果':'做電影感精華版，強調第五鏡，節奏放慢';
 if(review){
  $('privacy').textContent=provider?.id==='template'?'只做本機畫面量測與排版檢查。':'每鏡抽查 3 幀，並用本機模型看中段 1 幀。套用後會另存一版並再次檢查。';
  return;
 }
 $('privacy').textContent=(provider?.id==='template'?'離線規則只辨識明確的秒數、轉場和文案。':'僅在本機推理。先核對建議，再決定是否另存。')+(imported?' 新錄影會依簡介分段。':$('task').value==='film'?' 會沿用原始文案和操作片段。':' 目前選取第 '+(selected+1)+' 鏡。');
}
function showProposal(data){
 const box=$('proposal');
 box.replaceChildren();
 line(box,'strong',data.summary);
 if(data.note)line(box,'p',data.note);
 for(const s of data.shots){
  const row=line(box,'article','');
  line(row,'span',pad(s.number));
  const title=line(row,'div',s.headline);
  if(s.caption)line(title,'small','字幕　'+s.caption);
  if(s.narration)line(title,'small','旁白　'+s.narration);
  if(s.note)line(title,'small',s.note);
  line(row,'small',s.seconds+' s  ·  '+s.transition);
 }
 if(data.stats)line(box,'p',data.stats.model+'  /  '+data.stats.device+'  /  '+(data.stats.ms/1000).toFixed(1)+' 秒');
 proposalKey=data.key;$('apply').hidden=!proposalKey;
}
$('direct').onclick=()=>openDirector(null);
async function openDirector(input){
 if(!input&&film?.custom&&drafts()?.size)return notify('請先另存或撤銷手動修改，再使用 AI 提案。');
 if(!input&&!film)return $('newFilm').showModal();
 if(pending||thinking)return notify('請等候目前工作完成。');
 video.pause();
 try{
  options=await api('/providers');
  const old=$('provider').value;$('provider').replaceChildren();
  for(const p of options){
   const o=new Option(p.name+(p.ready?'':'（未安裝）'),p.id);o.disabled=!p.ready;$('provider').add(o);
  }
  $('provider').value=options.find(p=>p.id===old&&p.ready)?.id||options.find(p=>p.ready).id;
  imported=input;
  $('task').disabled=!!input||film?.custom===true;
  $('task').value=input?'film':'shot';
  $('brief').value=input?input.brief.description:$('prompt').value;
  resetProposal();$('director').showModal();
 }catch(e){notify(e.message,true)}
};
for(const k of ['brief','task','provider'])$(k).oninput=resetProposal;
$('propose').onclick=async()=>{
 if(pending||thinking)return;
 resetProposal();
 const r={id:current,index:selected,prompt:$('brief').value,provider:$('provider').value,task:$('task').value};
 if(imported)Object.assign(r,imported,{task:'design'});
 thinking=true;
 const lock=state=>{for(const id of ['brief','propose','provider','task'])$(id).disabled=state};
 lock(true);$('propose').textContent='正在本機分析…';
 try{showProposal(await api('/propose',r))}
 catch(e){line($('proposal'),'p',e.message,'error')}
 finally{lock(false);$('task').disabled=!!imported||film?.custom===true;$('propose').textContent=$('task').value==='review'?'開始審片':'產生提案';thinking=false}
};
$('apply').onclick=()=>{
 if(!proposalKey||thinking||pending)return;
 $('director').close();
 job({id:current,action:'apply',key:proposalKey});
};
