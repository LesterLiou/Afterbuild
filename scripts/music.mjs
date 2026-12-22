import fs from 'node:fs';
import path from 'node:path';
import {runPy} from './python.mjs';

export const analyze=file=>JSON.parse(runPy('analyze.py',[path.resolve(file)]));

export function soundOptions(film,values){
 const src=structuredClone(film);
 for(const key of ['composer','voice','soundtrack','credit','sync'])if(values[key]!==undefined)src[key]=values[key];
 if(!['neural','synth'].includes(src.composer??'synth'))throw Error('Choose --composer neural or synth');
 if(!['auto','off','zh','en'].includes(src.voice??'off'))throw Error('Choose --voice auto, en, zh or off');
 if(src.sync&&!src.soundtrack)throw Error('Use --sync with a local soundtrack');
 if(src.soundtrack){
  if(path.basename(src.soundtrack)!==src.soundtrack||!src.credit?.trim())throw Error('Use a filename in media/ and provide --credit for the soundtrack');
  if(src.composer==='neural')throw Error('Choose either neural composition or a supplied track.');
 }
 return src;
}

export function align(source,analysis){
 const film=structuredClone(source);
 const {shots,bpm=120,fps=30,downbeat=0}=film;
 const edges=[0];
 for(const shot of shots)edges.push(edges.at(-1)+shot.beats*60/bpm);
 const total=edges.at(-1);
 if(!Number.isFinite(downbeat)||downbeat<0||analysis.seconds+.01<total+downbeat)throw Error('Not enough music to cover the requested cut');
 if(analysis.confidence<.10)throw Error('Low beat confidence. Choose a different track or supply manual timing without sync.');
 const snapped=[0];
 const cuts=[];
 for(let i=1;i<shots.length;i++){
  const desired=edges[i],s=shots[i];
  const limit=Math.min(.38,.23*(desired-edges[i-1]),.23*(edges[i+1]-desired));
  const candidates=analysis.beats.map(b=>({...b,at:b.at-downbeat})).filter(b=>Math.abs(b.at-desired)<=limit);
  for(const b of candidates){
   const peak=b.at+downbeat>=analysis.climax.start&&b.at+downbeat<=analysis.climax.end;
   const repeat=analysis.chorusCandidate;
   const chorus=repeat&&Math.abs(b.at+downbeat-repeat.repeat)<.09;
   b.score=b.weight+(peak?.25:0)+(chorus?.35:0)-Math.abs(b.at-desired)*1.3;
  }
  const chosen=candidates.sort((a,b)=>b.score-a.score)[0];
  const at=chosen?Math.round(chosen.at*fps)/fps:desired;
  snapped.push(at);
  if(chosen&&s.transition===undefined)s.transition=chosen.weight<.36?'cut':undefined;
  if(chosen?.weight>.76)s.impact??=true;
  cuts.push({shot:i+1,original:desired,at,weight:chosen?.weight??null});
 }
 snapped.push(total);
 const frame=x=>Math.round(x*fps);
 for(const [i,s] of shots.entries()){
  s.beats=(snapped[i+1]-snapped[i])*analysis.bpm/60;
  if(['detail','split','feature'].includes(s.layout)){
   // Preserve the recorded in/out when moving a cut onto the music grid.
   s.rate=(s.rate??1)*(frame(edges[i+1])-frame(edges[i]))/(frame(snapped[i+1])-frame(snapped[i]));
  }
 }
 film.bpm=analysis.bpm;film.sync=false;
 return {film,cuts};
}
export function directMusic(dir,source){
 const src=soundOptions(source,{});
 if(!src.sync)return src;
 const analysis=analyze(path.join(dir,'media',src.soundtrack));
 const {film,cuts}=align(src,analysis);
 fs.mkdirSync(path.join(dir,'output'),{recursive:true});
 fs.writeFileSync(path.join(dir,'output','beats.json'),JSON.stringify({...analysis,cuts},null,2));
 return film;
}
