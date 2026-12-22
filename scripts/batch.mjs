import path from 'node:path';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

export function batch(dir,formats='hd,vertical,square'){
 const out=path.join(dir,'output');
 const src=path.join(out,'promo.mp4');
 if(!fs.existsSync(src))throw Error('Batch delivery needs a full promo.mp4');
 const targets=[...new Set(formats.split(','))];
 const specs={hd:[1920,1080],web:[1280,720],square:[1080,1080],vertical:[1080,1920],gif:[640,360]};
 if(targets.some(k=>!Object.hasOwn(specs,k)))throw Error('Choose hd, web, vertical, square or gif');
 const dest=fs.mkdtempSync(out+'/delivery-');
 const tl=JSON.parse(fs.readFileSync(out+'/timeline.json'));
 const rows=[];
 for(const format of targets){
  const [w,h]=specs[format];
  const file=path.join(dest,format+(format==='gif'?'.gif':'.mp4'));
  const gif=format==='gif';
  const filter=gif?'[0:v]fps=12,scale=640:360:flags=lanczos,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=bayer[v]':
   w===h||h>w?'[0:v]split[a][b];[a]scale='+w+':'+h+':force_original_aspect_ratio=increase,crop='+w+':'+h+',boxblur=30:2,eq=brightness=-0.23[bg];[b]scale='+w+':-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]':'[0:v]scale='+w+':'+h+'[v]';
  const args=['-v','error','-nostdin','-i',src,'-filter_complex_threads','3','-filter_complex',filter,'-map','[v]'];
  args.push(...(gif?['-an','-loop','0']:['-map','0:a:0','-c:a','copy','-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart']));
  execFileSync('ffmpeg',[...args,file],{stdio:'inherit'});
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file])).streams;
  const v=info.find(x=>x.codec_type==='video');
  if(v.width!==w||v.height!==h||Math.abs(+v.duration-tl.duration/tl.fps)>(gif?.12:.002)||(!gif&&!info.some(x=>x.codec_type==='audio')))throw Error('Unexpected output for '+format);
  rows.push({format,file,width:w,height:h,seconds:+v.duration});
 }
 const subs=path.join(out,'captions.srt');
 if(fs.existsSync(subs)&&fs.statSync(subs).size)fs.copyFileSync(subs,dest+'/captions.srt');
 fs.writeFileSync(dest+'/delivery.json',JSON.stringify(rows,null,2));
 console.log(dest);
 return rows;
}
