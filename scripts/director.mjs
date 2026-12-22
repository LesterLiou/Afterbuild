import {crop,viewport,typography} from './styles.mjs';

// Changes are applied to a private edit decision list. Only title/end cards can
// donate time, so extending a short shot never steals a recorded action.
export function prepare(source){
 const film=structuredClone(source), changes=[], warnings=[];
 const {shots,bpm=120}=film;
 const beats=seconds=>seconds*bpm/60;
 const min=shots.map((s,i)=>beats(Math.max(i===0?1.35:.83,s.layout==='end'?1.65:0,
   Math.min(3,s.headline.join(' ').length/22+.2))));
 const note=(list,i,code,extra={})=>list.push({shot:i+1,code,...extra});
 const donors=shots.map((s,i)=>({s,i})).filter(({s})=>['title','end'].includes(s.layout));
 for(const [i,s] of shots.entries()){
  if(!Number.isFinite(s.beats)||s.beats<=0)throw Error('Provide positive beat counts.');
  if(s.size!==undefined&&s.size<58){
   note(changes,i,'small-title',{before:s.size,after:70});s.size=70;
  }
  if(i===0&&s.beats>beats(3)&&s.layout==='title'){
   const last=shots.at(-1);
   if(last!==s&&last.layout==='end'){
    note(changes,i,'slow-opening',{before:s.beats,after:beats(3)});
    last.beats+=s.beats-beats(3);s.beats=beats(3);
   }else note(warnings,i,'slow-opening');
  }
  const missing=Math.ceil((min[i]-s.beats)*4-1e-6)/4;
  if(missing>0){
   const donor=donors.filter(d=>d.i!==i&&d.s.beats-min[d.i]>=missing).at(-1);
   if(donor){
    donor.s.beats-=missing;s.beats+=missing;
    note(changes,i,'short-shot',{beatsAdded:missing,fromShot:donor.i+1});
   }else note(warnings,i,'short-shot',{neededBeats:min[i]});
  }
  const text=s.headline.join(' ');
  if(film.style!=='racing'){
   const {size}=typography(s,film.style);
   if(size<44)note(warnings,i,'small-fitted-title',{estimatedPixels:size});
  }
  if(text.length/(s.beats*60/bpm)>22)note(warnings,i,'dense-copy');
  if(i===0&&text.length>36)note(warnings,i,'long-opening');
  if(i>=2&&s.beats===shots[i-1].beats&&s.beats===shots[i-2].beats&&s.layout===shots[i-1].layout&&s.layout===shots[i-2].layout)note(warnings,i,'repeated-pacing');
 }
 return {film,changes,warnings};
}
export function cursorIssue(s,style){
 if(!s.click)return;
 if(!s.cursor)return 'no-click-in-trim';
 const {w,h}=viewport(s,style);
 const p=(s.cursor.t-s.at)/s.rate/(s.seconds||1);
 const {sx,sy,scale}=crop(s,p,w,h);
 const x=sx+s.cursor.x*scale,y=sy+s.cursor.y*scale/s.ratio;
 if(x<0||x>w-24||y<0||y>h-30)return 'cursor-outside-crop';
 if(s.focus&&Math.hypot(x+18-s.focus[0]*w,y+22-s.focus[1]*h)<(s.focus[2]||.06)*w+27)return 'cursor-over-focus';
}
export function fixCursors(timeline,film){
 const changes=[];
 timeline.shots.forEach((s,i)=>{
  const code=cursorIssue({...s,seconds:(s.frames-1)/timeline.fps},timeline.style);
  if(!code)return;
  changes.push({shot:i+1,code,action:'hide-overlay'});
  film.shots[i].click=false;
 });
 return changes;
}
export function retryConfig(cfg,extraSeconds=0){
 const c=structuredClone(cfg);
 for(const s of c.steps){
  if(s.visible||s.text)s.timeout=Math.min(90000,(s.timeout||10000)+2500);
 }
 if(extraSeconds>0)c.steps.push({wait:Math.ceil(1000*extraSeconds)+300});
 return c;
}
export function allowReplay(requested,cfg,retries){
 if(!Number.isInteger(retries)||retries<0||retries>2)throw Error('Choose --retries 0, 1 or 2');
 return requested===true&&cfg?.replaySafe===true;
}
