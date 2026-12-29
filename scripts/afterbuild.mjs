#!/usr/bin/env node
import {python,scripts,runPy} from './python.mjs';
import {spawnSync} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {analyze,directMusic,soundOptions} from './music.mjs';
import {styleFor,styles} from './styles.mjs';
const pkg=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url)));
async function main(){
 const {values,positionals:[action,project,extra,...rest]}=parseArgs({allowPositionals:true,options:{
  ...Object.fromEntries(['brief','name','input','category','audience','tone','accent','seconds','language'].map(k=>[k,{type:'string'}])),
  ...Object.fromEntries(['repo','from','to','recipe'].map(k=>[k,{type:'string'}])),
  'trust-renderer':{type:'boolean'},provider:{type:'string'},fix:{type:'boolean'},port:{type:'string'},add:{type:'string',multiple:true},launch:{type:'boolean'},clean:{type:'boolean'},project:{type:'string'},formats:{type:'string'},
  sync:{type:'boolean'},voice:{type:'string'},composer:{type:'string'},soundtrack:{type:'string'},credit:{type:'string'},
  style:{type:'string'},recapture:{type:'boolean'},url:{type:'string'},retries:{type:'string'},
  draft:{type:'boolean'},version:{type:'boolean',short:'v'},help:{type:'boolean',short:'h'}
 }});
 if(values.version)return console.log('Afterbuild '+pkg.version);
 if(values.help||!action||action==='help')return console.log([
  'Afterbuild '+pkg.version+'   /   You build it. We film it.',
  'afterbuild styles',
  'afterbuild critique RUN [--provider local|cpu|template] [--fix]',
  'afterbuild studio [RUN] [--add OTHER_RUN] [--port 4173]',
  'afterbuild register RUN --trust-renderer [--name LABEL]   (trusted local composition)',
  'afterbuild changes EMPTY_DIR --repo LOCAL --from REF [--to REF] [--recipe FILE] [--launch] [--draft]',
  'afterbuild resolve RUN [--clean] | resolve-check FILE.otioz | resolve-status',
  'afterbuild resolve-import BUNDLE_DIR --project NAME | mcp RUN [--project NAME]',
  'afterbuild batch RUN --formats hd,web,vertical,square,gif',
  'afterbuild analyze TRACK',
  'afterbuild remix RUN [--composer neural|synth] [--voice auto|zh|en|off]',
  'create also supports --voice, --composer, or --soundtrack BASENAME --credit NOTE [--sync]',
  'afterbuild demo orbit|tide EMPTY_DIR [--draft]',
  'afterbuild init EMPTY_DIR [--brief brief.json] [--name NAME] [--category KIND] [--tone TONE] [--audience WHO] [--style auto|NAME] [--language zh-TW|en] [--accent "#RRGGBB"] [--seconds N] [--url LOCAL | --input clip.mp4]',
  'afterbuild create PROJECT [--style NAME] [--draft] [--recapture] [--url LOCAL] [--retries 0|1|2]',
  'afterbuild review RUN_OR_PROJECT [preview|promo|FILENAME]',
  'afterbuild gallery PROJECT',
  'afterbuild capture PROJECT [LOCAL_URL]',
  'afterbuild plan|score|preview|render PROJECT [--style NAME]',
  'afterbuild export PROJECT',
  'afterbuild all PROJECT [LOCAL_URL]  (one capture and render)',
  'create uses existing media unless --recapture is specified. Only replaySafe demos may repeat.'
 ].join('\n'));
 if(action==='register'){
  if(!project||extra||!values['trust-renderer'])throw Error('Review the local scripts/editable.jsx first. Use afterbuild register RUN --trust-renderer.');
  const {registerDesign}=await import('./design.mjs');
  const {id,name}=registerDesign(project,values.name);
  return console.log(name+'  http://127.0.0.1:4173/?film='+id);
 }
 if(action==='studio'){
  const {serveStudio}=await import('./studio.mjs');
  const entries=[project,...(values.add||[])].filter(Boolean),port=Number(values.port||4173);
  const server=serveStudio(entries,port);
  try{
   await once(server,'listening');
  }catch(error){
   // A desktop launch may already be serving this editor. Don't swallow other port conflicts.
   if(error.code!=='EADDRINUSE'||entries.length)throw error;
   const url='http://127.0.0.1:'+port;
   const running=await fetch(url,{headers:{Range:'bytes=0-255'},redirect:'error',signal:AbortSignal.timeout(1500)})
    .then(async res=>res.status===206&&(await res.text()).includes('<title>Afterbuild Studio</title>'))
    .catch(()=>false);
   if(!running)throw error;
   console.log('Afterbuild Studio already running at '+url);
  }
  return;
 }
 if(action==='resolve-status')return console.log(runPy('resolve.py',['status']).trim());
 if(action==='styles')return Object.keys(styles).forEach(s=>console.log(s.padEnd(13),styleFor(s).music));
 if(action==='demo'&&extra&&!rest.length){const {demo}=await import('./demo.mjs');return demo(project,path.resolve(extra),values.draft)}
 if(action!=='init'&&['brief','input','name','tone','category','audience','accent','seconds','language'].some(k=>values[k]!==undefined))throw Error('Use afterbuild init for brief options.');
 if(!project||rest.length||extra&&!['all','capture','review'].includes(action))throw Error('Check the project path. Run afterbuild --help.');
 const dir=path.resolve(project);
 if(action==='critique'){
  const {critique}=await import('./critique.mjs');
  const {request,...direction}=await critique(dir,values.provider||'local');
  console.log(JSON.stringify(direction,null,2));
  if(!request||!values.fix)return;
  const {work}=await import('./studio-job.mjs');
  const parent=path.resolve(scripts,'../dist/studio');
  fs.mkdirSync(parent,{recursive:true});
  const dest=fs.mkdtempSync(parent+'/review-');
  const result=await work({request:{...request,direction},base:dir,dest});
  console.log(result.audit,'\nRun:',result.dir);
  return;
 }
 if(action==='changes'){const {changes}=await import('./changes.mjs');return changes(dir,values)}
 if(action==='resolve'||action==='resolve-check'){
  return console.log(runPy('interchange.py',[action==='resolve'?'export':'verify',dir,...(values.clean?['--clean']:[])]).trim())
 }
 if(action==='batch'){const {batch}=await import('./batch.mjs');return batch(dir,values.formats)}
 if(action==='mcp'||action==='resolve-import'){
  const p=spawnSync(python,[path.join(scripts,'resolve.py'),action==='mcp'?'mcp':'import',dir,values.project||''],{stdio:'inherit'});
  if(p.error)throw p.error;
  process.exitCode=p.status??1;return;
 }
 if(action==='analyze')return console.log(JSON.stringify(analyze(dir),null,2));
 if(action==='remix'){const {remix}=await import('./remix.mjs');return remix(dir,values)}
 if(action==='init'){const {init}=await import('./init.mjs');return init(dir,values)}
 const load=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json')));
 if(action==='review'){
  const base=extra?.replace(/\.mp4$/,'')||'promo';
  if(!base||path.basename(base)!==base)throw Error('Pass a local video basename');
  const {review}=await import('./review.mjs');
  const r=await review(dir,base);
  console.log(JSON.stringify({passed:r.passed,issues:r.issues,warnings:r.warnings,technical:r.technical},null,2));
  if(!r.passed)process.exitCode=1;return;
 }
 if(action==='export'){
  const {exportFile}=await import('./publish.mjs');return console.log(exportFile(dir));
 }
 if(values.style!==undefined&&(action!=='init'||values.style!=='auto'))styleFor(values.style);
 if(action==='capture'||action==='all'){
  const {capture}=await import('./capture.mjs');
  await capture(dir,load('capture'),fs.existsSync(dir+'/film.json')?load('film').fps:30,values.url||extra);
  if(action==='capture')return;
 }
 if(!['create','gallery','score','plan','preview','render','all'].includes(action))throw Error('Unknown command. Run afterbuild --help.');
 const source=soundOptions(load('film'),values);
 if(values.style!==undefined)source.style=values.style;
 styleFor(source.style);
 if(action==='create'){
  if(values.url&&!values.recapture)throw Error('Specify --recapture to use a URL.');
  const {create}=await import('./create.mjs');
  return create(dir,source,{...values,retries:Number(values.retries??1)});
 }
 if(action==='gallery'){
  const {gallery}=await import('./gallery.mjs');return gallery(dir,source);
 }
 const {plan}=await import('./plan.mjs');
 const film=plan(dir,directMusic(dir,source));
 console.log(film.style,film.shots.length,'shots,',film.duration,'frames,',film.duration/film.fps,'seconds');
 if(action==='plan')return;
 const {score,render}=await import('./render.mjs');
 score(dir,film);
 if(action==='score')return;
 await render(dir,film,action==='preview');
 if(action!=='preview'){
  const {exportFile}=await import('./publish.mjs');
  console.log(exportFile(dir));
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
