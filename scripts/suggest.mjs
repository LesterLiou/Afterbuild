import {choice,record,withModel} from './ai.mjs';
import {parseEdit,adjust,number} from './edit.mjs';

export const transitions=['cut','fade','wipe','flash','slide','scan','glitch'];
const schema=record({
 pace:choice('keep','shorter','longer'),
 transition:choice('keep',...transitions),
 copy:choice('keep','headline','caption','narration'),
 text:{type:'string'}
});
export function instruction(value){
 if(typeof value!=='string'||!value.trim()||value.length>600)throw Error('請用 1 至 600 字描述想改的效果');
 return value.trim();
}
export function singleEdit(tl,index,exact,answer){
 const shot=tl.shots[index];
 if(!shot)throw Error('找不到指定鏡頭');
 const patch={};
 const seconds=shot.frames/tl.fps;
 if(answer){
  if(answer.pace!=='keep')patch.seconds=Math.max(.5,Math.round(seconds*(answer.pace==='longer'?1.25:.8)*10)/10);
  if(answer.transition!=='keep')patch.transition=answer.transition;
  if(answer.copy!=='keep'&&answer.text.trim())patch[answer.copy]=answer.text.trim();
 }
 // Explicit time, transition and quoted text always take precedence.
 if(exact.delta!==undefined)patch.seconds=seconds+exact.delta;
 for(const k of ['seconds','headline','transition','caption','narration'])if(exact[k]!==undefined)patch[k]=exact[k];
 if(!Object.keys(patch).length)throw Error('這次沒有修改建議。請指定節奏、轉場或文案。');
 const request={action:'edit',index,shot:patch};
 const {source}=adjust(tl,request);
 if(!Object.keys(patch).some(k=>patch[k] !== (k==='seconds'?seconds:k==='headline'?shot.headline.join('\n'):shot[k])))throw Error('建議與原鏡頭相同，未改動。');
 return {request,summary:'鏡頭 '+(index+1),shots:[describe(source.shots[index],index,source.bpm)]};
}
export function describe(s,i,bpm){
 return {number:i+1,headline:s.headline.join('\n'),seconds:+(s.beats*60/bpm).toFixed(2),transition:s.transition||'cut',caption:s.caption,narration:s.narration};
}
export async function suggest(tl,r){
 const prompt=instruction(r.prompt);
 let exact={};
 try{exact=parseEdit(prompt)}catch(e){if(r.provider==='template')throw e}
 const target=prompt.match(/第\s*([\d一二三四五六七八九十兩]+)\s*(?:幕|鏡頭|鏡|段)/);
 const index=exact.index??(target?number(target[1])-1:r.index);
 if(!Number.isInteger(index)||!tl.shots[index])throw Error('請選擇要修改的鏡頭');
 if(r.provider==='template')return singleEdit(tl,index,exact);
 const s=tl.shots[index];
 return withModel(r.provider,false,async ask=>{
  const answer=await ask(
   '你是剪輯師。只修改指定鏡頭。pace 表示時間長短。趕快用 shorter，留白用 longer。溫柔用 fade，刺激用 flash。沒提到的欄位請用 keep。只有明確要求改寫文字時才填 copy 和 text，否則 text 留空。文字用繁體中文。',
   JSON.stringify({標題:s.headline,字幕:s.caption,秒數:s.frames/tl.fps,指令:prompt}),schema);
  // Never introduce new copy when the actual request only concerns pacing.
  if(!/文案|旁白|字[幕卡]|標題|文字|字句|改寫|標語|title|caption|narrat|rewrite/i.test(prompt))answer.copy='keep';
  if(!/轉場|切換|過場|銜接|閃|transition|cut|fade/i.test(prompt))answer.transition='keep';
  if(/只改(?:標題|文字|字幕|文案|旁白|轉場)|(?:時間|長度|秒數|節奏)(?:保持)?不變/.test(prompt))answer.pace='keep';
  return singleEdit(tl,index,exact,answer);
 });
}
