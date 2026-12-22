import path from 'node:path';
import fs from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {init} from './init.mjs';
import {create} from './create.mjs';
const examples=fileURLToPath(new URL('../examples/',import.meta.url));

// Serve only this example on an ephemeral local port. No project files are exposed.
export async function demo(name,dir,draft,exercise=false){
 if(!['orbit','tide'].includes(name))throw Error('Choose demo orbit or tide.');
 const folder=path.join(examples,name);
 const html=fs.readFileSync(folder+'/index.html');
 const server=createServer((req,res)=>{
  if(req.url!=='/'+name+'/'){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port+'/'+name+'/';
  init(dir,{brief:folder+'/brief.json'});
  if(exercise){
   const cfg=JSON.parse(fs.readFileSync(dir+'/capture.json'));
   cfg.steps.find(s=>s.text).timeout=120;
   fs.writeFileSync(dir+'/capture.json',JSON.stringify(cfg,null,2));
  }
  const film=JSON.parse(fs.readFileSync(dir+'/film.json'));
  return await create(dir,film,{recapture:true,url,draft,retries:1});
 }finally{server.close()}
}
