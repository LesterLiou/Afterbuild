// Exercise real requests against an ephemeral server and a full render.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {serveStudio} from '../scripts/studio.mjs';

const source=path.resolve(process.argv[2]);
const dest=fs.mkdtempSync(path.join(os.tmpdir(),'afterbuild-integration-'));
const server=serveStudio([source],0,dest);
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const api=async(route,body)=> {
 const r=await fetch(base+route,body?{method:'POST',headers:{'x-afterbuild':'studio'},body}:{});
 const data=await r.json();if(!r.ok)throw Error(data.error);return data;
};
try{
 const [item]=await api('/films');
 const range=await fetch(base+'/film/'+item.id+'/video',{headers:{Range:'bytes=0-127'}});
 assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,128);
 assert.equal((await fetch(base+'/job',{method:'POST',body:'{}'})).status,403);
 const {upload}=await api('/upload',fs.readFileSync(source+'/output/promo.mp4'));
 const data=await api('/job',JSON.stringify({action:'new',name:'Palette',description:'bright playful',opening:'Any color.',actionLine:'One click.',result:'New colors.',cta:'Try Palette.',seconds:8,style:'auto',upload}));
 for(let i=0;i<180;i++){
  const state=await api('/job/'+data.job);
  if(state.state==='error')throw Error(state.error);
  if(state.state==='done'){
   const film=await api('/film/'+state.id);
   assert.equal(film.name,'Palette');assert.equal(film.style,'startup');
   assert.equal(film.duration,8*film.fps);
   const download=await fetch(base+'/film/'+state.id+'/mp4');
   assert.ok(download.headers.get('content-disposition').includes('attachment'));
   assert.ok((await download.arrayBuffer()).byteLength>50000);
   console.log('New film, version library, range playback and MP4 download passed');
   break;
  }
  if(i===179)throw Error('Timed out');
  await sleep(1000);
 }
}finally{
 server.close();
 fs.rmSync(dest,{recursive:true,force:true});
}
