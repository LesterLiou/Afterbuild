import {styleFor} from './styles.mjs';

const digits={'一':1,'二':2,'兩':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'半':.5};
export function number(value){
 if(value in digits)return digits[value];
 if(value.includes('十')){
  const [a,b]=value.split('十');
  return (digits[a]||1)*10+(digits[b]||0);
 }
 return Number(value);
}
export function parseEdit(text){
 const raw=text.trim(),edit={};
 const p=raw.replace(/[「『“"][^」』”"]*[」』”"]/g,' ');
 if(!p)return edit;
 const target=p.match(/(?:第\s*|shot\s*#?)([\d一二三四五六七八九十兩]+)\s*(?:幕|鏡頭|鏡|段)?/i);
 if(target)edit.index=number(target[1])-1;
 const duration=p.match(/(縮短|減少|剪短|加長到|加長|延長|增加|改成|改為|shorten(?: by)?|extend(?: by)?)\s*([\d.]+|[一二三四五六七八九十兩半]+)\s*(?:秒|s)/i);
 if(duration){
  const n=number(duration[2]);
  if(/改|到/.test(duration[1]))edit.seconds=n;
  else edit.delta=n*(/縮|減|剪|short/i.test(duration[1])?-1:1);
 }
 const transitions=[['flash',/速度感|閃白|閃光|flash|更快/],['cut',/硬切|直接切|cut\b/],['fade',/淡入|淡出|淡化|柔和|fade/],['glitch',/故障|glitch/],['wipe',/擦拭|擦除|wipe/],['scan',/掃描|scan/],['slide',/滑動|滑入|slide/]];
 for(const [v,re] of transitions)if(re.test(p)){edit.transition=v;break}
 for(const [v,re] of [['headline',/標題(?:改成|改為|換成)?\s*[「『“"]([^」』”"]+)[」』”"]/],['caption',/字幕(?:改成|改為|換成)?\s*[「『“"]([^」』”"]+)[」』”"]/],['narration',/旁白(?:改成|改為|換成)?\s*[「『“"]([^」』”"]+)[」』”"]/]]){
  const m=raw.match(re);if(m)edit[v]=m[1];
 }
 if(Object.keys(edit).filter(x=>x!=='index').length===0)throw Error('請指定秒數、轉場或引號內的標題、字幕、旁白。');
 return edit;
}
export function adjust(tl,request){
 const f=structuredClone(tl);
 f.style??='racing';
 const {fps}=f;
 const patch=parseEdit(request.prompt||'');
 const index=patch.index??request.index;
 if(!Number.isInteger(index)||!f.shots[index])throw Error('找不到指定鏡頭');
 const edit={...(request.index===index?request.shot:{}),...patch};
 const shot=f.shots[index];
 const old=shot.frames;
 if(edit.seconds!==undefined||edit.delta!==undefined){
  const time=edit.delta!==undefined?old/fps+edit.delta:Number(edit.seconds);
  if(!Number.isFinite(time)||time<.5||time>120)throw Error('鏡頭長度須介於 0.5 至 120 秒');
  shot.frames=Math.round(time*fps);
  if(shot.media)shot.rate=shot.rate*old/shot.frames;
 }
 if(edit.transition!==undefined){
  if(!['cut','wipe','slide','fade','flash','glitch','scan'].includes(edit.transition))throw Error('未知的轉場');
  shot.transition=edit.transition;shot.customTransition=true;
 }
 for(const key of ['caption','narration','headline']){
  if(edit[key]===undefined)continue;
  if(typeof edit[key]!=='string'||edit[key].length>400)throw Error('請縮短文字');
  if(key==='headline'){
   const lines=edit[key].split('\n').map(x=>x.trim()).filter(Boolean);
   if(!lines.length||lines.length>4||shot.layout==='split'&&lines.length!==2)throw Error('請核對標題行數');
   shot.headline=lines;
  }else shot[key]=edit[key];
 }
 for(const key of ['style','musicStyle','voice','composer'])if(request[key]!==undefined)f[key]=request[key];
 styleFor(f.style);styleFor(f.musicStyle);
 if(f.style!==(tl.style||'racing')){
  for(const s of f.shots)if(!s.customTransition)delete s.transition;
 }
 let frames=0;
 for(const s of f.shots){
  if(f.style===(tl.style||'racing'))s.transition??='cut';
  s.beats=s.frames*f.bpm/(60*fps);
  frames+=s.frames;
  for(const key of ['at','from','cursor','ratio','beat','frames'])delete s[key];
 }
 f.seconds=frames/fps;
 delete f.beats;delete f.duration;delete f.points;
 return {source:f,index,full:!!request.full||f.style!==(tl.style||'racing')};
}
