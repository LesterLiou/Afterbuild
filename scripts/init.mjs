import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {styleFor} from './styles.mjs';
import {validateURL} from './capture.mjs';

const cues={
 research:/research|academic|experiment|scientific|analytics|data viz|研究|學術|科學|數據|資料分析/i,
 developer:/\b(cli|api|sdk|devtools|developer|terminal|code|ide)\b|開發者|命令列|工程師|程式碼/i,
 racing:/racing|sports?|high.energy|fitness|競速|賽車|運動|動感/i,
 cyberpunk:/arcade|neon|sci.fi|cyber|gaming|game\b|電玩|霓虹|科幻|遊戲/i,
 cinematic:/cinematic|film|luxury|story|travel|photo|電影|精品|旅行|攝影|敘事/i,
 minimal:/minimal|calm|clean|quiet|writing|notes?|極簡|沈靜|清爽|筆記|寫作/i,
 startup:/bright|playful|consumer|education|startup|saas|shop|retail|活潑|電商|新創|教育|明亮/i
};
export function direction(b){
 if(b.style&&b.style!=='auto'){
  styleFor(b.style);return {style:b.style,reason:'explicit style'};
 }
 for(const field of ['tone','category','audience','description']){
  if(!b[field])continue;
  for(const [style,re] of Object.entries(cues)){
   const match=String(b[field]).match(re);
   if(match)return {style,reason:field+' → '+match[0]};
  }
 }
 return {style:'minimal',reason:'neutral default'};
}

export function storyboard(b,recordingSeconds){
 const {style,reason}=direction(b);
 if(b.musicStyle!==undefined)styleFor(b.musicStyle);
 const seconds=b.seconds??24;
 if(!b.name||!b.name.trim()||!Number.isFinite(seconds)||seconds<6||seconds>120)throw Error('Supply a name and a length from 6 to 120 seconds.');
 if(b.accent&&!/^#[0-9a-f]{6}$/i.test(b.accent))throw Error('Use #RRGGBB for accent.');
 const zh=b.language?b.language==='zh-TW':/[\u3400-\u9fff]/u.test([b.name,b.category,b.description,b.audience,b.opening,b.action,b.result].join(' '));
 const bpm=b.bpm??({minimal:90,developer:96,research:100,cinematic:80,racing:132,startup:120,cyberpunk:112})[style];
 if(!Number.isFinite(bpm)||bpm<50||bpm>210)throw Error('Use a tempo of 50–210 BPM.');
 const beats=seconds*bpm/60;
 const first=Math.min(Math.round(beats*.22*2)/2,bpm*2.6/60);
 const end=Math.min(Math.round(beats*.24*2)/2,bpm*3/60);
 const action=Math.round((beats-first-end)*.47*2)/2;
 const result=beats-first-end-action;
 const split=Array.isArray(b.opening)?b.opening:[b.opening||b.name];
 const text=(en,tw)=>zh?tw:en;
 const label=b.label||b.name;
 const opts={style,reason,language:zh?'zh-TW':'en',category:b.category,audience:b.audience,tone:b.tone,accent:b.accent,description:b.description};
 const live=!recordingSeconds;
 if(b.steps!==undefined&&!Array.isArray(b.steps))throw Error('Use an array of capture steps.');
 if(b.steps?.some(s=>['action','result'].includes(s.mark)))throw Error('The brief reserves the action and result markers.');
 if(b.logo&&path.basename(b.logo)!==b.logo)throw Error('Use a logo basename in media/.');
 const rate=live?1:Math.min(1,recordingSeconds*.95/((action+result)*60/bpm));
 if(rate<.35)throw Error('Choose a shorter film or supply a longer clip.');
 const shots=[
  {layout:'title',beats:first,headline:split,label,tag:b.tag||''},
  {layout:'feature',beats:action,headline:[b.action||text('In action','實際操作')],label,tag:b.actionTag||'',click:live&&!!b.steps?.some(s=>s.click),rate,...(live?{mark:'action'}:{media:'source.mp4'})},
  {layout:b.resultBox?'detail':'feature',beats:result,headline:[b.result||text('The result','成果預覽')],label,tag:b.resultTag||'',box:b.resultBox,expectText:b.expectText,expectMotion:b.expectMotion,rate,...(live?{mark:'result'}:{media:'source.mp4',offset:action*60/bpm*rate})},
  {layout:'end',beats:end,headline:[b.cta||text('Explore '+b.name,'探索 '+b.name)],label:b.endLabel||''}
 ];
 if(b.narration)shots.forEach((s,i)=>s.narration=b.narration[i]);
 if(b.captions)shots.forEach((s,i)=>s.caption=b.captions[i]);
 const film={name:b.name,style,voice:b.voice,composer:b.composer,duckDb:b.duckDb,musicStyle:b.musicStyle,brand:b.accent,logo:b.logo,seconds,fps:b.fps||30,bpm,subtitleLanguage:zh?'zho':'eng',shots};
 const capture={url:b.url,replaySafe:b.replaySafe===true,viewport:b.viewport||{width:1440,height:900},ready:b.ready,
  steps:[{mark:'action',wait:Math.round(Math.min(.55,action*30/bpm)*1000)},...(b.steps||[]),{wait:Math.ceil(1000*action*60/bpm)},{mark:'result',wait:Math.ceil(1000*result*60/bpm)+650}]};
 return {film,capture:live?capture:undefined,direction:opts};
}
export function init(dir,values){
 const brief=values.brief?JSON.parse(fs.readFileSync(path.resolve(values.brief))):{};
 for(const key of ['style','name','category','audience','tone','url','accent','language'])if(values[key]!==undefined)brief[key]=values[key];
 if(values.seconds)brief.seconds=Number(values.seconds);
 brief.name??=path.basename(dir);
 if(brief.url)validateURL(brief.url);
 if(brief.url&&values.input)throw Error('Use one source, either a local URL or an input file.');
 if(fs.existsSync(dir)&&fs.readdirSync(dir).length)throw Error('Use an empty project directory to protect existing files.');
 let duration;
 if(values.input){
  const input=path.resolve(values.input);
  if(!/\.mp4$/i.test(input))throw Error('Supply a constant-frame-rate MP4.');
  duration=Number(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','csv=p=0',input]));
  if(!Number.isFinite(duration)||duration<=0)throw Error('Missing video duration.');
 }
 const files=storyboard(brief,duration);
 fs.mkdirSync(dir+'/media',{recursive:true});
 if(values.input)fs.copyFileSync(path.resolve(values.input),dir+'/media/source.mp4',fs.constants.COPYFILE_EXCL);
 for(const [key,x] of Object.entries(files))if(x)fs.writeFileSync(dir+'/'+key+'.json',JSON.stringify(x,null,2)+'\n',{flag:'wx'});
 console.log(dir,files.direction.style,'('+files.direction.reason+')');
 console.log(values.input?'Review the source edits in film.json.':'Review local actions in capture.json and the proposed copy in film.json.');
}
