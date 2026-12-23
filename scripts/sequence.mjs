import {record,choice,withModel} from './ai.mjs';
import {instruction,describe,transitions} from './suggest.mjs';
import {styles,styleFor} from './styles.mjs';
import {direction,storyboard} from './init.mjs';
import {number} from './edit.mjs';

const looks=Object.keys(styles);
const text={type:'string'};
const fields={style:choice(...looks),music:choice(...looks),pace:choice('brisk','steady','linger'),
 transition:choice(...transitions),frame:choice('wide','original','detail')};
const rules='你是軟體宣傳片導演。按照客戶的目的選擇風格、音樂、節奏、過場和構圖。科技用 developer，研究用 research，電影用 cinematic，乾淨用 minimal，活潑用 startup，霓虹用 cyberpunk，賽車用 racing。wide 放大整個介面，detail 凸顯細節。沒有要求時保留所有操作。不要加入不存在的功能。';
export function inputBrief(r){
 const b={};
 for(const key of ['name','description','opening','actionLine','result','cta','style']){
  if(r[key]!==undefined&&(typeof r[key]!=='string'||r[key].length>(key==='description'?600:100)))throw Error('請縮短影片簡介或標題');
  b[key]=r[key]?.trim();
 }
 if(!b.name||b.name.length>30||!Number.isInteger(+r.seconds)||+r.seconds<6||+r.seconds>120)throw Error('請輸入產品名稱和 6 到 120 秒的片長');
 return {...b,seconds:+r.seconds,action:b.actionLine,language:'zh-TW'};
}

function fallback(prompt,style){
 const pick=direction({description:prompt});
 const look=pick.reason==='neutral default'?style:pick.style;
 return {style:look,music:look,focus:'',scope:'all',pace:'steady',transition:styleFor(look).transition,frame:'original'};
}
function settings(a,prompt){
 const mood=direction({tone:prompt.split(/配樂|音樂|soundtrack/i)[0]});
 if(mood.reason!=='neutral default')a.style=mood.style;
 if(/精華|短版|highlight/i.test(prompt))a.scope='highlights';
 if(/放慢|從容|留白|慢一點/.test(prompt))a.pace='linger';
 if(/明快|輕快|加快|快節奏/.test(prompt))a.pace='brisk';
 if(/看清|放大|全畫面/.test(prompt))a.frame='wide';
 // Use a named theme literally. The language model deals with mood and emphasis.
 for(const style of looks)if(prompt.toLowerCase().includes(style)&&!prompt.match(/配樂|music/i))a.style=style;
 if(/保留(?:全部|所有|每一)|不刪|不要刪|keep all/i.test(prompt))a.scope='all';
 if(/淡入淡出|淡化/.test(prompt))a.transition='fade';
 if(/硬切/.test(prompt))a.transition='cut';
 return a;
}

// Reuse the exact recorded source interval, even after changing screen time.
export function retime(shot,frames,fps,bpm){
 const s=structuredClone(shot);
 if(s.media)s.rate=(s.rate??1)*s.frames/frames;
 s.beats=frames*bpm/(60*fps);
 for(const k of ['at','ratio','cursor','from','frames','beat'])delete s[k];
 return s;
}
export function finish(tl,shots,style,music){
 const f={...tl,style,shots,seconds:tl.duration/tl.fps,musicStyle:tl.soundtrack?(tl.musicStyle||tl.style):music};
 for(const k of ['points','duration','beats'])delete f[k];
 return f;
}
export function proposal(source,note,rows,extra={}){
 return {request:{action:'direct',source,...extra},summary:source.style+'  ·  '+source.shots.length+' 鏡  ·  '+Number(source.seconds.toFixed(2))+' 秒',
  note:'配樂 '+(source.soundtrack?'沿用自備音軌':source.musicStyle)+'。'+note,
  shots:source.shots.map((s,i)=>({...describe(s,i,source.bpm),note:rows[i]}))};
}
function layout(s,mode){
 if(!s.media||mode==='original')return;
 if(mode==='wide')s.layout='feature';
 else if(s.box&&s.headline[0].length<20)s.layout='detail';
}
export function sequence(tl,a){
 const {fps,bpm,shots}=tl;
 const pool=shots.map((s,i)=>s.media?i:-1).filter(i=>i>=0);
 if(!pool.length)throw Error('這個版本沒有操作畫面');
 const focus=pool.includes(+a.focus-1)?+a.focus-1:pool.at(-1);
 // Keep chronological order and every title, ending and asserted demonstration.
 const start=Math.max(0,Math.min(pool.length-3,pool.indexOf(focus)-1));
 const selected=new Set(a.scope==='highlights'?pool.slice(start,start+3):pool);
 const order=shots.map((s,i)=>a.scope!=='highlights'||i===0||i===shots.length-1||s.expectText||s.expectMotion||selected.has(i)?i:-1).filter(i=>i>=0);
 const duration=order.reduce((sum,i)=>sum+shots[i].frames,0);
 const weights=order.map(i=>shots[i].frames*(i===focus?(a.pace==='linger'?1.6:1.25):shots[i].media&&a.pace==='brisk'?.76:1));
 const floors=order.map(i=>Math.ceil(shots[i].frames*(tl.voice&&tl.voice!=='off'?1:.72)));
 const extra=duration-floors.reduce((u,v)=>u+v,0);
 const total=weights.reduce((u,v)=>u+v,0);
 let prev=0,sum=0;
 const list=order.map((i,j)=>{
  sum+=weights[j];
  const end=Math.round(extra*sum/total);
  const s=retime(shots[i],floors[j]+end-prev,fps,bpm);
  prev=end;
  s.transition=!j?'cut':s.layout==='end'?'fade':i===focus?a.transition:a.pace==='brisk'?'cut':styleFor(a.style).transition;
  s.customTransition=true;
  if(i===focus)layout(s,a.frame);
  return s;
 });
 const source=finish({...tl,duration},list,a.style,a.music);
 const removed=shots.map((_,i)=>i+1).filter(n=>!order.includes(n-1));
 return proposal(source,'主鏡頭取自第 '+(focus+1)+' 鏡。'+(removed.length?'此版略過原鏡頭 '+removed.join('、')+'。':'保留全部鏡頭。')+
  (tl.voice&&tl.voice!=='off'?'保留旁白所需時間。':''),order.map(i=>'原鏡頭 '+(i+1)+(i===focus?' · 主鏡頭':'')+' · '+list[order.indexOf(i)].layout));
}
export async function direct(tl,r){
 const prompt=instruction(r.prompt);
 const pool=tl.shots.flatMap((s,i)=>s.media?[{id:String(i+1),title:s.headline.join(' ').slice(0,60),caption:s.caption?.slice(0,60)}]:[]);
 if(!pool.length||pool.length>24)throw Error('全片分鏡支援 1 到 24 個操作鏡頭');
 const build=a=>{
  const match=prompt.match(/(?:強調|凸顯|強化|聚焦|重點放在|突出|主打)\s*第\s*([\d一二三四五六七八九十兩]+)/);
  // Ground an explicit product term against the actual captions before trusting a guessed id.
  const terms=new Set([...prompt.toLowerCase().matchAll(/(?=([\u3400-\u9fff]{2}))|([a-z]{4,})/g)].map(m=>m[1]||m[2]));
  const matches=pool.map(s=>({id:s.id,hits:[...terms].filter(word=>(s.title+' '+(s.caption||'')).toLowerCase().includes(word)).length})).sort((a,b)=>b.hits-a.hits);
  if(matches[0].hits>0&&matches[0].hits>matches[1]?.hits)a.focus=matches[0].id;
  if(match){
   a.focus=String(number(match[1]));
   if(!pool.some(s=>s.id===a.focus))throw Error('主鏡頭必須是已有的操作畫面');
  }
  return sequence(tl,settings(a,prompt));
 };
 if(r.provider==='template')return build(fallback(prompt,tl.style||'racing'));
 return withModel(r.provider,false,async ask=>build(await ask(rules+' focus 選最能展示需求的鏡頭 id。scope 用 all，只有要求精華版時才用 highlights。',
  JSON.stringify({product:tl.name,shots:pool,request:prompt}),record({...fields,focus:choice(...pool.map(s=>s.id)),scope:choice('all','highlights')}))));
}

export async function design(brief,provider,duration){
 const prompt=instruction(brief.description);
 const build=a=>{
  settings(a,prompt);
  const style=brief.style&&brief.style!=='auto'?brief.style:a.style;
  const line=(explicit,suggested,other)=>explicit||((suggested||'').trim().length<=32&&suggested?.trim())||other;
  const {film}=storyboard({...brief,style,opening:line(brief.opening,a.hook,brief.name),action:line(brief.action,a.action,'操作示範'),
   result:line(brief.result,a.result,'成果預覽'),cta:line(brief.cta,a.cta,brief.name)},duration);
  const [start,action,result,end]=film.shots;
  const count=brief.seconds<8||brief.action&&brief.result?2:({one:1,two:2,three:3}[a.scenes]||2);
  const steps=count===3?[action,{...action,headline:[line('',a.detail,brief.name)]},result]:count===1?[result]:[action,result];
  const total=brief.seconds*film.fps;
  const intro=Math.round(film.fps*Math.min(brief.seconds*.23,a.pace==='brisk'?1.45:a.pace==='linger'?2.9:2.25));
  const outro=Math.round(film.fps*Math.min(brief.seconds*.25,2.25));
  const available=total-intro-outro;
  const rate=Math.min(1,(duration-.08)*film.fps/available);
  if(rate<.35)throw Error('請選擇更長的錄影或縮短片長');
  const beats=n=>n*film.bpm/(film.fps*60);
  start.beats=beats(intro);end.beats=beats(outro);
  end.transition='fade';end.customTransition=true;
  let pos=0;
  steps.forEach((s,i)=>{
   const until=i===steps.length-1?available:Math.round(available*(i+1)/steps.length*(a.pace==='brisk'?.83:.94));
   Object.assign(s,{offset:pos*rate/film.fps,rate,beats:beats(until-pos),transition:i===0?a.transition:'cut',customTransition:true});
   if(i===steps.length-1&&a.frame==='detail'&&s.headline[0].length<13)s.layout='detail';
   pos=until;
  });
  film.shots=[start,...steps,end];
  film.musicStyle=a.music;
  return proposal(film,'依簡介和片長分段，請確認文案符合實錄內容。',film.shots.map(s=>s.media?'錄影 '+s.offset.toFixed(2)+' s · '+s.layout:'字卡'));
 };
 if(provider==='template')return build(fallback(prompt,'minimal'));
 return withModel(provider,false,async ask=>build(await ask(rules+' 根據簡介寫繁體中文短片。scenes 是操作分段數。hook 提出問題，action 描述操作，detail 說明細節，result 展示結果，cta 邀請試用。每句不超過十二字，不能添加數據、價格或新功能。',
   JSON.stringify({產品:brief.name,簡介:prompt,操作:brief.action,結果:brief.result,片長:brief.seconds}),record({...fields,scenes:choice('one','two','three'),hook:text,action:text,detail:text,result:text,cta:text}))));
}
