// Mux soft captions without recompressing the video or making a network request.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
export function exportFile(dir) {
 const output=path.join(dir,'output');
 const film=JSON.parse(fs.readFileSync(path.join(output,'timeline.json')));
 const name=film.name.replace(/[^a-zA-Z0-9_\u4e00-\u9fff-]/g,'_')||'film';
 const filename=path.join(output,name+'-'+film.duration/film.fps+'s.mp4');
 const subs=output+'/captions.srt';
 const hasSubs=fs.existsSync(subs)&&fs.statSync(subs).size>0;
 const lang=film.subtitleLanguage||'und';
 if(!/^[a-z]{3}$/.test(lang))throw Error('Provide a three-letter ISO 639-2 language code.');
 execFileSync('ffmpeg',['-loglevel','error','-nostdin','-y','-i',output+'/promo.mp4',
   ...(hasSubs?['-i',subs]:[]),'-map','0:v:0','-map','0:a:0','-c','copy',
   ...(hasSubs?['-map','1:0','-c:s','mov_text','-metadata:s:s:0','language='+lang,'-metadata:s:s:0','handler_name='+(film.subtitleTitle||'Captions'),'-disposition:s:0','0']:[]),
   '-movflags','+faststart',filename],{stdio:'inherit'});
 return filename;
}
