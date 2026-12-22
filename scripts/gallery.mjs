import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {styles} from './styles.mjs';
import {plan} from './plan.mjs';
import {score,render} from './render.mjs';

export async function gallery(dir,source){
 const title=source.shots.find(s=>s.layout==='title');
 const demo=source.shots.find(s=>s.layout==='feature'&&s.impact)||source.shots.find(s=>s.layout==='feature');
 if(!title||!demo)throw Error('Gallery needs a title and a feature shot.');
 const folder=dir+'/output/gallery';
 fs.mkdirSync(folder,{recursive:true});
 const parts=[];
 for(const style of Object.keys(styles)){
  const tmp=path.join(folder,style);
  fs.mkdirSync(tmp,{recursive:true});
  fs.cpSync(dir+'/media',tmp+'/media',{recursive:true});
  const tag=style.toUpperCase();
  const film=plan(tmp,{...source,style,musicStyle:style,seconds:undefined,soundtrack:undefined,shots:[
   {...title,tag,label:'AFTERBUILD     /     '+tag,beats:4},
   {...demo,tag,label:tag,beats:Math.min(4,demo.beats),transition:'wipe'}]});
  console.log(style);
  score(tmp,film);
  await render(tmp,film,true);
  parts.push(style+'/output/preview.mp4');
 }
 fs.writeFileSync(folder+'/list.txt',parts.map(name=>'file '+name).join('\n'));
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i',folder+'/list.txt','-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart',folder+'/Afterbuild-styles.mp4']);
 console.log(folder+'/Afterbuild-styles.mp4');
}
