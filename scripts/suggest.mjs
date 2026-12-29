import {choice,record,withModel} from './ai.mjs';
import {parseEdit,adjust,number} from './edit.mjs';
import {filler} from './init.mjs';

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
function checkRewrite(before,after){
 const numbers=s=>s.match(/[+−-]?\d+(?:[.,]\d+)*%?/g)?.join('|')||'';
 if(numbers(after)!==numbers(before))throw Error('建議改動了原文的數字，請用引號指定新文案。');
 if(filler.test(after))throw Error('建議加入了行銷用語，請指定畫面中的動作或結果。');
}
export function singleEdit(tl,index,exact,answer){
 const shot=tl.shots[index];
 if(!shot)throw Error('找不到指定鏡頭');
 const patch={};
 const seconds=shot.frames/tl.fps;
 if(answer){
  if(answer.pace!=='keep')patch.seconds=Math.max(.5,Math.round(seconds*(answer.pace==='longer'?1.25:.8)*10)/10);
  if(answer.transition!=='keep')patch.transition=answer.transition;
  if(answer.copy!=='keep'&&answer.text.trim()&&!['headline','caption','narration'].some(k=>exact[k]!==undefined)){
   const before=answer.copy==='headline'?shot.headline.join(' '):shot[answer.copy]||'';
   checkRewrite(before,answer.text);
   patch[answer.copy]=answer.text.trim();
  }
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
 let exact={},parseError;
 try{exact=parseEdit(prompt)}catch(e){parseError=e}
 for(const [,field,copy] of prompt.matchAll(/\b(headline|title|caption|narration)\s*(?:to|with|:)?\s*["“]([^"”]+)["”]/gi)){
  const name=field.toLowerCase();
  exact[name==='title'?'headline':name]=copy;
 }
 if(parseError&&r.provider==='template'&&!Object.keys(exact).length)throw parseError;
 const notes=prompt.replace(/[「『“"][^」』”"]*[」』”"]/g,' ');
 const target=notes.match(/第\s*([\d一二三四五六七八九十兩]+)\s*(?:幕|鏡頭|鏡|段)|shot\s*#?(\d+)/i);
 const index=exact.index??(target?number(target[1]||target[2])-1:r.index);
 if(!Number.isInteger(index)||!tl.shots[index])throw Error('請選擇要修改的鏡頭');
 if(r.provider==='template')return singleEdit(tl,index,exact);
 const s=tl.shots[index];
 return withModel(r.provider,false,async ask=>{
  const answer=await ask(
   '只修改指定鏡頭。pace 表示長短，沒提到的欄位用 keep。明確要求改寫時才填 copy 和 text，否則 text 留空。沿用原文語言、專有名稱、數字與單位。用具體動詞寫出畫面中的變化，刪除空泛形容詞。不得杜撰情節、口號或成效。',
   JSON.stringify({作品:tl.name,標題:s.headline,字幕:s.caption,旁白:s.narration,秒數:s.frames/tl.fps,指令:prompt}),schema);
  // Never introduce new copy when the actual request only concerns pacing.
  const field=/旁白|narrat/i.test(notes)?'narration':/字幕|caption/i.test(notes)?'caption':/標題|title|headline/i.test(notes)?'headline':null;
  if(field&&answer.copy!==field||!field&&!/文案|字卡|文字|字句|改寫|標語|rewrite/i.test(notes))answer.copy='keep';
  if(!/轉場|切換|過場|銜接|閃|transition|cut|fade/i.test(notes))answer.transition='keep';
  if(!/時間|長度|秒|節奏|快|慢|停留|呼吸|留白|pace|faster|slower|duration|seconds?/i.test(notes)||/只改(?:標題|文字|字幕|文案|旁白|轉場)|(?:時間|長度|秒數|節奏)(?:保持)?不變/.test(notes))answer.pace='keep';
  return singleEdit(tl,index,exact,answer);
 });
}
