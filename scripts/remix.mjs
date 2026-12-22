import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {score} from './render.mjs';
import {exportFile} from './publish.mjs';
import {review} from './review.mjs';
import {soundOptions} from './music.mjs';

export async function remix(dir,values){
 const out=path.join(dir,'output');
 const film=soundOptions(JSON.parse(fs.readFileSync(out+'/timeline.json')),values);
 if(film.sync)throw Error('Use create for cuts that move to the music.');
 const run=fs.mkdtempSync(out+'/remix-');
 fs.mkdirSync(run+'/output');
 if(fs.existsSync(dir+'/media'))fs.cpSync(dir+'/media',run+'/media',{recursive:true});
 fs.writeFileSync(run+'/output/timeline.json',JSON.stringify(film,null,2));
 fs.writeFileSync(run+'/film.json',JSON.stringify(film,null,2));
 score(run,film);
 execFileSync('ffmpeg',['-v','error','-nostdin','-i',out+'/promo.mp4','-i',run+'/output/mix.wav',
   '-map','0:v:0','-map','1:a:0','-c:v','copy','-af','volume=-2.4dB','-c:a','aac','-b:a','256k',
   '-map_metadata','-1','-metadata','title='+film.name,'-metadata','comment='+(film.credit||'Afterbuild local score'),run+'/output/promo.mp4']);
 if(fs.existsSync(out+'/promo-board.jpg'))fs.copyFileSync(out+'/promo-board.jpg',run+'/output/promo-board.jpg');
 const file=exportFile(run);
 const result=await review(run,path.basename(file,'.mp4'));
 fs.writeFileSync(run+'/review.json',JSON.stringify({status:result.passed?'passed':'failed',file,result},null,2));
 if(!result.passed)throw Error('Review failed. See '+run+'/review.json');
 console.log('Run:',run,'\nPassed:',file);
}
