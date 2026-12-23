// Requires a local model, Chrome, and a completed Afterbuild run.
import fs from 'node:fs';
import path from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {serveStudio} from '../scripts/studio.mjs';

const [run,task,prompt,clip]=process.argv.slice(2);
const home=fs.mkdtempSync(path.resolve('dist/studio-smoke-'));
const server=serveStudio([path.resolve(run)],0,home);
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const request=(route,body)=>fetch(base+route,body?{method:'POST',headers:{'x-afterbuild':'studio'},body:Buffer.isBuffer(body)?body:JSON.stringify(body)}:{});
async function api(route,body){
 const res=await request(route,body);
 const data=await res.json();if(!res.ok)throw Error(data.error);
 return data;
}
try{
 const [{id}]=await api('/films');
 assert.ok((await api('/providers')).find(p=>p.id==='local').ready);
 const input={id,task,prompt,provider:'local',index:0};
 if(clip){
  const {upload}=await api('/upload',fs.readFileSync(clip));
  Object.assign(input,{upload,brief:{name:'Orbit',seconds:8,style:'auto'}});
 }
 const data=await api('/propose',input);
 console.log(home,data.summary,data.note,data.stats,data.shots.map(s=>s.headline));
 assert.equal((await request('/job',{id,action:'direct',source:{}})).status,400);
 assert.ok(data.key);
 const apply={id,action:'apply',key:data.key};
 assert.equal((await request('/job',{...apply,id:'other'})).status,400);
 const {job}=await api('/job',apply);
 assert.equal((await request('/job',apply)).status,400);
 for(let i=0;i<300;i++){
  const state=await api('/job/'+job);
  if(state.state==='error')throw Error(state.error);
  if(state.state==='done'){
   const [original,edited]=await api('/films');
   assert.equal(original.id,id);assert.equal(state.id,edited.id);
   const output=await api('/film/'+state.id);
   assert.equal(output.shots.length,data.shots.length);
   console.log('Passed',edited.name,output.duration,'frames',JSON.parse(fs.readFileSync(home+'/library.json')).at(-1));
   break;
  }
  if(i===299)throw Error('Timed out');
  await sleep(1000);
 }
}finally{server.close()}
