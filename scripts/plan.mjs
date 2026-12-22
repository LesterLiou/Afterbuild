import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

import {styleFor} from './styles.mjs';
export function plan(dir,source,{write=true}={}) {
 const film=source?structuredClone(source):JSON.parse(fs.readFileSync(path.join(dir,'film.json')));
 film.style??='minimal';
 const style=styleFor(film.style);
 if(film.musicStyle!==undefined)styleFor(film.musicStyle);
 if(film.brand&&!/^#[a-f0-9]{6}$/i.test(film.brand))throw Error('Use #RRGGBB for brand.');
 const {fps=30,bpm=120,shots}=film;
 if(!Number.isInteger(fps)||fps<12||fps>60||!(bpm>=50&&bpm<=210)||!Array.isArray(shots)||!shots.length) throw Error('Invalid fps, bpm or shot list');
 const read=path.join(dir,'media/take.json');
 const take=fs.existsSync(read)?JSON.parse(fs.readFileSync(read)):{};
 if(!film.name||typeof film.name!=='string')throw Error('Include a product name');
 if(!Number.isFinite(bpm))throw Error('Enter BPM as a number');
 for(const key of ['logo','route','soundtrack']){
   if(film[key]&&(path.basename(film[key])!==film[key]||!fs.statSync(path.join(dir,'media',film[key])).isFile()))throw Error('Supply a local media file for '+key);
 }
 const frame=b=>Math.round(b*60*fps/bpm);
 const durations=new Map();
 let beat=0;
 for(const s of shots) {
   if(!['title','split','feature','end','detail'].includes(s.layout)||!Number.isFinite(s.beats)||s.beats<=0)throw Error('Invalid shot format: '+s.layout);
   if(!['cut','wipe','flash','slide','fade','glitch','scan',undefined].includes(s.transition))throw Error('Unknown transition');
   if(!Array.isArray(s.headline)||!s.headline.length||s.headline.some(x=>typeof x!=='string'||!x.trim()))throw Error('Include a headline array for each shot');
   if(s.layout==='split'&&s.headline.length!==2)throw Error('Split uses two lines');
   if(s.expectText!==undefined&&(typeof s.expectText!=='string'||!/^[ -~]+$/.test(s.expectText)||!/[a-z0-9]/i.test(s.expectText)))throw Error('Use a short English phrase for expectText');
   if(!s.customTransition && s.transition!=='cut' && beat && (film.style!=='racing' || !s.transition))s.transition=style.transition;
   for(const box of [s.box,s.move].filter(Boolean)){
     if(box.length!==4||!box.every(Number.isFinite)||box[0]<0||box[1]<0||box[2]<=0||box[3]<=0||box[0]+box[2]>1.00001||box[1]+box[3]>1.00001)throw Error('Crop must be inside the media bounds');
   }
   s.beat=beat; s.from=frame(beat);beat+=s.beats;
   s.frames=frame(beat)-s.from;
   if(s.frames<2)throw Error('Shot too short');
   if(!['end','title'].includes(s.layout)) {
     s.media=s.media||'take.mp4';
     if(path.basename(s.media)!==s.media)throw Error('Expected a local filename');
     const file=path.join(dir,'media',s.media);
     if(!durations.has(file)){
       const info=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,duration','-of','json',file])).streams[0];
       if(!info)throw Error('Missing video stream');
       durations.set(file,info);
     }
     const info=durations.get(file);
     s.ratio=info.width/info.height;
     s.at=(s.mark?take.marks?.[s.mark]:0)+(s.offset||0);
     s.rate=s.rate??1;
     if(!Number.isFinite(s.at)||s.at<0||!Number.isFinite(s.rate)||s.rate<=0)throw Error('Check mark, offset and rate of '+s.headline[0]);
     const short=s.at+s.frames*s.rate/fps-Number(info.duration);
     if(!Number.isFinite(short)||short>.001)throw Object.assign(Error('Short recording for '+s.headline[0]),{short,media:s.media});
     delete s.cursor;
     if(s.click && s.media==='take.mp4')s.cursor=take.clicks?.find(x=>x.t>=s.at&&x.t<s.at+s.frames*s.rate/fps);
   }
 }
 const duration=frame(beat);
 if(film.seconds!==undefined&&Math.round(film.seconds*fps)!==duration)throw Error('Shot beats do not match requested duration');
 fs.mkdirSync(path.join(dir,'media'),{recursive:true});
 const output=path.join(dir,'output');fs.mkdirSync(output,{recursive:true});
 const result={...film,bpm,fps,beats:beat,duration,shots};
 if(write)fs.writeFileSync(output+'/timeline.json',JSON.stringify(result,null,2));
 return result;
}
