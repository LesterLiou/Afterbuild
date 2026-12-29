import {python} from './python.mjs';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {chromePath} from './capture.mjs';
const home=path.dirname(fileURLToPath(import.meta.url));
const cli=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
const ff=args=>cli('ffmpeg',['-loglevel','error','-nostdin','-y',...args]);
export async function render(dir,film,draft,patch=null,design=null){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'afterbuild-render-'));
 const out=path.join(dir,'output');
 const dest=out+(draft?'/preview':'/promo');
 const browserExecutable=chromePath();
 if(!browserExecutable)throw Error('Set AFTERBUILD_CHROME to a Chrome executable.');
 if(film.route)film.points=JSON.parse(fs.readFileSync(path.join(dir,'media',path.basename(film.route))));
 try{
  const serveUrl=await bundle({entryPoint:design?.entry||home+'/studio.jsx',rootDir:path.dirname(home),publicDir:dir+'/media',outDir:tmp+'/bundle',enableCaching:false,symlinkPublicDir:true});
  const inputProps={film};
  const options={serveUrl,inputProps,browserExecutable,chromeMode:'chrome-for-testing',logLevel:'error',chromiumOptions:{gl:process.env.AFTERBUILD_GL||process.env.PROMO_GL||null}};
  const composition=await selectComposition({...options,id:'Promo'});
  if(design?.still!==undefined){
   await renderStill({...options,composition,frame:design.still,imageFormat:'jpeg',jpegQuality:94,scale:2/3,output:out+'/still.jpg'});
   return;
  }
  let last=-1;
  await renderMedia({...options,composition,...(design?{colorSpace:'bt709'}:{}),...(patch?{frameRange:[patch.first,patch.last-1]}:{}),outputLocation:tmp+'/cut.mp4',codec:'h264',muted:true,licenseKey:'free-license',
    concurrency:Number(process.env.AFTERBUILD_JOBS||process.env.PROMO_JOBS||4),offthreadVideoThreads:3,offthreadVideoCacheSizeInBytes:512*1024*1024,
    x264Preset:'veryfast',jpegQuality:97,crf:draft?18:14,scale:draft?.5:1,timeoutInMilliseconds:70000,
    onProgress:({progress})=>{let percent=Math.floor(progress*10);if(percent>last){console.log('Render',percent*10+'%');last=percent}}});
  let video=tmp+'/cut.mp4';
  if(patch){
   const parts=[];
   if(patch.first>0)parts.push('[0:v]trim=end_frame='+patch.first);
   parts.push('[1:v]trim=end_frame='+(patch.last-patch.first));
   if(patch.oldLast<patch.oldDuration)parts.push('[0:v]trim=start_frame='+patch.oldLast);
   const graph=parts.map((piece,i)=>piece+',setpts=N/('+film.fps+'*TB),setsar=1[p'+i+']').join(';')+';'+parts.map((_,i)=>'[p'+i+']').join('')+'concat=n='+parts.length+':v=1:a=0[out]';
   ff(['-i',patch.file,'-i',video,'-filter_complex',graph,'-map','[out]','-an','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p',...(design?['-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']:[]),tmp+'/joined.mp4']);
   video=tmp+'/joined.mp4';
  }
  const audio=design?(design.frames===film.duration?['-c:a','copy']:
   ['-c:a','aac','-b:a','256k','-af','atempo='+design.frames/film.duration+',apad,atrim=end='+film.seconds]):
   ['-c:a','aac','-b:a','256k','-af','volume=-2.4dB'];
  ff(['-i',video,'-i',design?dir+'/original.m4a':out+'/mix.wav','-map','0:v','-map','1:a','-c:v','copy',...audio,'-movflags','+faststart','-metadata','title='+film.name,'-metadata','comment='+(film.credit||'Local procedural score'),dest+'.mp4']);
  const frames=film.shots.map(s=>s.from+Math.round((s.frames-1)*.56));
  const grid=film.shots.length<=6?2:3;
  ff(['-i',dest+'.mp4','-vf',"select='"+frames.map(v=>'eq(n,'+v+')').join('+')+"',scale=480:270,tile="+grid+'x'+Math.ceil(frames.length/grid)+':margin=8:padding=8:color=0x242830','-frames:v','1',dest+'-board.jpg']);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
export function score(dir,film){
 cli(python,[home+'/score.py',dir]);
 captions(dir,film);
}
export function captions(dir,film){
 const stamp=k=>new Date(Math.round(k/film.fps*1000)).toISOString().slice(11,23).replace('.',',');
 const caps=film.shots.filter(s=>s.caption).map((s,i)=>[i+1,stamp(s.from)+' --> '+stamp(s.from+s.frames),s.caption,''].join('\n')).join('\n');
 fs.writeFileSync(dir+'/output/captions.srt',caps);
}
