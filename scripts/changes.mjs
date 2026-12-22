import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {capture,validateURL} from './capture.mjs';
import {create} from './create.mjs';
import {batch} from './batch.mjs';
import {soundOptions} from './music.mjs';
export function releaseLanguage(value='und'){
 const code=({'zh-TW':'zho','zh-CN':'zho','zh':'zho','en':'eng','en-US':'eng'})[value]||value;
 if(typeof code!=='string'||!/^[a-z]{3}$/.test(code))throw Error('Use zh-TW, en or a three-letter subtitle language.');
 return code;
}

const git=(repo,args,encoding='utf8')=>execFileSync('git',['-C',repo,...args],{encoding,maxBuffer:12*1024*1024});
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
export function inspectChanges(repo,from,to='HEAD'){
 const resolve=ref=>git(repo,['rev-parse','--verify','--end-of-options',ref+'^{commit}']).trim();
 const before=resolve(from),after=resolve(to);
 if(before===after)throw Error('Choose two different commits.');
 const commits=git(repo,['log','--format=%h %s',before+'..'+after]).trim().split('\n').filter(Boolean);
 const diff=git(repo,['diff','--no-ext-diff','--no-textconv','--numstat',before,after,'--']);
 const files=diff.trim().split('\n').filter(Boolean).map(row=>{
  const [added,removed,...rest]=row.split('\t');return {file:rest.join('\t'),added,removed};
 });
 const features=commits.filter(s=>/\b(feat|add|introduc|support|implement|new|enable)\w*|新增|加入|支援/i.test(s));
 const evidence=[];
 for(const {file} of files.filter(x=>/\.(jsx?|tsx?|vue|html|svelte|py|go)$/.test(x.file)).slice(0,80)){
  const patch=git(repo,['diff','--no-ext-diff','--no-textconv','--unified=0',before,after,'--',file]);
  const names=[...new Set([...patch.matchAll(/^\+(?!\+).{0,100}?(?:function\s+|func\s+|id=["']|data-testid=["'])([a-z][\w-]{1,60})/gmi)].map(m=>m[1]))];
  if(names.length)evidence.push({file,names:names.slice(0,12)});
 }
 return {before,after,from,to,commits,files,featureCandidates:features,evidence,publication:'local-only'};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.webp':'image/webp','.ico':'image/x-icon'};
async function staticVersion(repo,sha,folder){
 const prefix=folder==='.'?'':folder.replace(/\/+$/,'')+'/';
 if(prefix.startsWith('/')||prefix.split('/').includes('..'))throw Error('Use a relative Git folder');
 const server=createServer((req,res)=>{
  try{
   let file=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
   const type=mime[path.extname(file)];
   if(!type||file.includes('..')||file.includes('\\'))throw Error();
   const data=git(repo,['show',sha+':'+prefix+file],null);
   res.writeHead(200,{'Content-Type':type});res.end(data);
  }catch{res.writeHead(404);res.end()}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port,stop:()=>server.close()};
}
async function launchDemo(spec,recipe,allow,repo,sha){
 if(spec.url)return {url:validateURL(spec.url).href,stop:()=>{}};
 if(spec.static)return staticVersion(repo,sha,spec.static);
 if(!allow||!Array.isArray(spec.command)||!spec.command.length)throw Error('Use static, an isolated local url, or review the command and pass --launch.');
 const [bin,...args]=spec.command;
 const proc=spawn(path.resolve(path.dirname(recipe),bin),args,{stdio:['pipe','pipe','inherit'],shell:false});
 const lines=createInterface({input:proc.stdout});
 const stop=()=>{lines.close();proc.stdin.end();proc.kill()};
 let timer;
 try{
  const first=await Promise.race([once(lines,'line'),once(proc,'error').then(([e])=>{throw e}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Demo did not print its local URL')),15000)})]);
  return {url:validateURL(first[0]).href,stop};
 }catch(error){stop();throw error}finally{clearTimeout(timer)}
}
function difference(dir){
 const sample=name=>execFileSync('ffmpeg',['-v','error','-sseof','-0.3','-i',dir+'/media/'+name+'.mp4','-vf','scale=320:180,format=gray','-frames:v','1','-f','rawvideo','-']);
 const a=sample('before'),b=sample('after');
 if(a.length!==57600||a.length!==b.length)throw Error('Could not compare both recordings');
 return a.reduce((n,x,i)=>n+Number(Math.abs(x-b[i])>16),0)/a.length;
}
export async function changes(dir,opt){
 if(!opt.repo||!opt.from)throw Error('Specify --repo LOCAL_CHECKOUT --from REF [--to REF]');
 const repo=path.resolve(opt.repo);
 const report=inspectChanges(repo,opt.from,opt.to);
 if(fs.existsSync(dir)&&fs.readdirSync(dir).length)throw Error('Use an empty output directory');
 fs.mkdirSync(dir,{recursive:true});
 write(dir+'/changes.json',report);
 console.log(report.commits.length,'commits,',report.files.length,'files.',dir+'/changes.json');
 if(!opt.recipe)return;
 const recipe=path.resolve(opt.recipe);
 const cfg=JSON.parse(fs.readFileSync(recipe));
 const fps=cfg.fps||24;
 const language=releaseLanguage(cfg.language);
 if(opt.soundtrack||opt.sync)throw Error('Use a local composer with changes. Add a licensed track to the resulting film directory with create.');
 const sound=soundOptions({composer:cfg.composer,voice:cfg.voice},opt);
 fs.mkdirSync(dir+'/media');
 const shots=[{layout:'title',headline:cfg.opening||["WHAT’S NEW",cfg.name],beats:4,label:cfg.name,tag:cfg.after.label||report.to}];
 for(const key of ['before','after']){
  const spec=cfg[key];
  if(!spec?.steps?.some(x=>x.text||x.visible))throw Error('Provide a visible UI assertion in each capture recipe');
  const demo=await launchDemo(spec,recipe,opt.launch,repo,report[key]);
  const work=dir+'/'+key;fs.mkdirSync(work);
  try{
   await capture(work,{viewport:cfg.viewport||{width:1440,height:900},ready:spec.ready,steps:spec.steps},fps,demo.url);
  }finally{demo.stop()}
  fs.copyFileSync(work+'/media/take.mp4',dir+'/media/'+key+'.mp4');
  const take=JSON.parse(fs.readFileSync(work+'/media/take.json'));
  const at=take.marks?.show??0;
  const beats=spec.beats??(key==='before'?4:8);
  if(at+beats/2>take.seconds)throw Error('Record a longer hold after show in '+key);
  shots.push({layout:'feature',media:key+'.mp4',offset:at,beats,headline:[spec.headline||spec.label||key],caption:spec.caption,narration:spec.narration,
   label:spec.label||key.toUpperCase(),tag:cfg.name,expectText:spec.expectText,transition:'wipe'});
 }
 report.changedPixels=difference(dir);
 report.capture=cfg.before.static&&cfg.after.static?'git-static':'configured-local-demo';
 write(dir+'/changes.json',report);
 if(report.changedPixels<.002)throw Error('Final demo frames look unchanged. Verify the new feature before rendering.');
 shots.push({layout:'end',headline:[cfg.cta||cfg.after.label||report.to],beats:4,label:cfg.name,transition:'fade'});
 if(cfg.narration)shots.forEach((s,i)=>s.narration=cfg.narration[i]??s.narration);
 const film={...sound,name:cfg.name,style:cfg.style||'minimal',brand:cfg.accent,fps,bpm:120,shots,subtitleLanguage:language};
 write(dir+'/film.json',film);
 const done=await create(dir,film,{draft:opt.draft,retries:0});
 if(!opt.draft){
  const [gif]=batch(path.dirname(path.dirname(done.file)),'gif');
  fs.copyFileSync(gif.file,dir+'/whats-new.gif');
  fs.copyFileSync(done.file,dir+'/whats-new.mp4');
  fs.writeFileSync(dir+'/README-snippet.md','![Product update](./whats-new.gif)\n');
 }
 return done;
}
