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

// Keep asserted numbers and product names verbatim. A description may include
// instructions to the editor, which shouldn't become words on the screen.
const editorNote=/片頭|結尾|轉場|配樂|分鏡|字卡|色系|鏡頭|節奏|語氣|風格|^請|^不要|^用.+呈現|^直接(?:開始|進入|開場)|^\d+\s*(秒(鐘)?(的影片)?|seconds?)$|\b(?:intro|outro|pacing|transitions?|soundtrack|cinematic|minimalist|style|shots?|please|make it)\b/i;
const moodOnly=/^(?:(?:明亮|活潑|乾淨|沉穩|專業|科技感|極簡|電影感|簡潔|清爽|正式|學術)+|(?:bright|clean|modern|quiet|minimal|professional|brisk|playful|dark|calm|academic|and|\s)+)[.!！]?$/i;
export const filler=/顛覆|重新定義|前所未有|革命性|無限可能|\b(?:groundbreaking|revolutionary|seamless(?:ly)?|unlock (?:your |the )?(?:potential|power)|game[- ]chang\w+|next[- ]level|the future of)\b/i;
const observed=b=>b.result?.trim()||b.expectText||b.steps?.findLast?.(s=>s.text)?.text;
export function sceneLines(b){
 const action=b.action?.trim(),result=observed(b);
 if(action&&result)return [action,result];
 const used=new Set([b.name,...[b.opening].flat(),action,result,b.cta].filter(Boolean).map(t=>t.trim().toLowerCase()));
 const lines=[];
 for(const part of (b.description||'').split(/[。；;，\n→]|,\s+|[.]\s+|\s+->\s+/u)){
  const line=part.trim().replace(/^(?:接著|然後)(?=[\u3400-\u9fff])|^(?:then|finally)\s+/i,'').trim();
  if(!line||line.length>52||editorNote.test(line)||moodOnly.test(line)||filler.test(line)||used.has(line.toLowerCase()))continue;
  lines.push(line);
  used.add(line.toLowerCase());
 }
 if(action)return [action,...lines.slice(-1)];
 if(result)return [...lines.slice(0,1),result];
 // Leave enough reading time and always include the final observation.
 const limit=Math.max(2,Math.min(6,Math.floor((b.seconds||24)/2.5)));
 return lines.length>limit?[...lines.slice(0,limit-1),lines.at(-1)]:lines;
}

export function storyboard(b,recordingSeconds,plan={}){
 const {style,reason}=direction(b);
 if(b.musicStyle!==undefined)styleFor(b.musicStyle);
 const seconds=b.seconds??24;
 if(!b.name||!b.name.trim()||!Number.isFinite(seconds)||seconds<6||seconds>120)throw Error('Supply a name and a length from 6 to 120 seconds.');
 if(b.accent&&!/^#[0-9a-f]{6}$/i.test(b.accent))throw Error('Use #RRGGBB for accent.');
 const zh=b.language?b.language==='zh-TW':/[\u3400-\u9fff]/u.test([b.name,b.category,b.description,b.audience,b.opening,b.action,b.result].join(' '));
 const bpm=b.bpm??({minimal:90,developer:96,research:100,cinematic:80,racing:132,startup:120,cyberpunk:112})[style];
 if(!Number.isFinite(bpm)||bpm<50||bpm>210)throw Error('Use a tempo of 50–210 BPM.');
 const split=Array.isArray(b.opening)?b.opening:[b.opening||b.name];
 const text=(en,tw)=>zh?tw:en;
 const label=b.label||b.name;
 const opts={style,reason,language:zh?'zh-TW':'en',category:b.category,audience:b.audience,tone:b.tone,accent:b.accent,description:b.description};
 const live=!recordingSeconds;
 if(b.steps!==undefined&&!Array.isArray(b.steps))throw Error('Use an array of capture steps.');
 if(b.steps?.some(s=>['action','result'].includes(s.mark)))throw Error('The brief reserves the action and result markers.');
 if(b.logo&&path.basename(b.logo)!==b.logo)throw Error('Use a logo basename in media/.');
 const fps=b.fps||30,total=Math.round(seconds*fps);
 const beats=frames=>frames*bpm/(fps*60);
 const fixed=live||b.captions||b.narration||b.resultBox||b.expectMotion||b.expectText||b.actionTag||b.resultTag;
 const lines=sceneLines(b);
 const direct=!fixed&&!b.opening&&!b.tag&&/不要片頭|直接(?:開始|進入|開場)|no intro|skip (?:the )?intro/i.test(b.description);
 const first=direct?0:Math.round(fps*Math.min(seconds*.23,plan.pace==='brisk'?1.45:plan.pace==='linger'?2.9:2.15));
 const end=b.cta||b.endLabel||b.captions?.[3]||b.narration?.[3]?Math.round(fps*Math.min(seconds*.25,2.25)):0;
 const available=total-first-end;
 const rate=live?1:Math.min(1,recordingSeconds*.95*fps/available);
 if(rate<.35)throw Error('Choose a shorter film or supply a longer clip.');
 // Capture markers, timed captions and narration retain their original slots.
 const twoSlots=fixed||!lines.length&&!b.description;
 const onlyResult=lines.length===1&&observed(b);
 const media=twoSlots?[onlyResult?undefined:lines[0],lines.length>1?lines.at(-1):observed(b)]:lines.length?lines:[undefined];
 const focus=Number(plan.focus)-1;
 const weights=media.map((line,i)=>{
  const reading=Math.min(1.5,1+(line?.length||0)/60);
  return reading*(i===focus?(plan.pace==='linger'?1.6:1.25):i===media.length-1?1.12:1);
 });
 const sum=weights.reduce((a,v)=>a+v,0);
 const shots=first?[{layout:'title',beats:beats(first),headline:split,label,tag:b.tag||'',showPreview:!b.opening}]:[];
 let at=0,weight=0;
 media.forEach((line,i)=>{
  const last=i===media.length-1;
  weight+=weights[i];
  const until=last?available:Math.round(available*weight/sum);
  const title=line||(live&&!i?text('Live demo','實際操作'):b.name);
  const detail=last&&b.resultBox||i===focus&&plan.frame==='detail'&&line&&line.length<13;
  shots.push({layout:detail?'detail':'feature',beats:beats(until-at),headline:[title],label,rate,
   ...(!line?{placeholder:title}:{}),tag:(last?b.resultTag:b.actionTag)||'',
   ...(last?{box:b.resultBox,expectText:b.expectText,expectMotion:b.expectMotion}:{click:live&&!!b.steps?.some(s=>s.click)}),
   ...(live?{mark:last?'result':'action'}:{media:'source.mp4',offset:at*rate/fps}),
   transition:first&&!i?(plan.transition||styleFor(style).transition):'cut',customTransition:!!plan.transition});
  at=until;
 });
 if(end)shots.push({layout:'end',beats:beats(end),headline:[b.cta||b.name],label:b.endLabel||'',transition:'fade',customTransition:true});
 shots.forEach((s,i)=>{
  if(b.captions)s.caption=b.captions[i];
  if(b.narration)s.narration=b.narration[i];
  if(s.placeholder&&!s.caption)s.narration??='';
 });
 const film={name:b.name,style,voice:b.voice,composer:b.composer,duckDb:b.duckDb,musicStyle:b.musicStyle,brand:b.accent,logo:b.logo,seconds,fps,bpm,subtitleLanguage:zh?'zho':'eng',shots};
 if(!live)return {film,capture:undefined,direction:opts};
 const {beats:action}=shots[1],{beats:result}=shots[2];
 const capture={url:b.url,replaySafe:b.replaySafe===true,viewport:b.viewport||{width:1440,height:900},ready:b.ready,
  steps:[{mark:'action',wait:Math.round(Math.min(.55,action*30/bpm)*1000)},...(b.steps||[]),{wait:Math.ceil(1000*action*60/bpm)},{mark:'result',wait:Math.ceil(1000*result*60/bpm)+650}]};
 return {film,capture,direction:opts};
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
