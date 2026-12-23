// Inference never accepts a URL, executable, file or provider key from the UI.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {scripts} from './python.mjs';

const dir=path.resolve(scripts,'../.models/director');
const binary=process.env.AFTERBUILD_LLAMA || path.join(dir,'b13642',process.platform==='win32'?'llama-server.exe':'llama-server');
const weights=path.join(dir,'Qwen3.5-0.8B-Q8_0.gguf');
const projector=path.join(dir,'mmproj-Qwen3.5-0.8B-Q8_0.gguf');
const ollama=process.env.AFTERBUILD_OLLAMA_MODEL;
const installed=(file,size)=>fs.statSync(file,{throwIfNoEntry:false})?.size===size;
export function providers(){
 const local=fs.existsSync(binary)&&installed(weights,833590240);
 const vision=local&&installed(projector,115923616);
 return [
  {id:'local',name:'Qwen3.5 0.8B · 自動',ready:local,vision},
  {id:'cpu',name:'Qwen3.5 0.8B · CPU',ready:local,vision},
  {id:'ollama',name:'Ollama · '+(ollama||'未設定'),ready:Boolean(ollama),vision:false},
  {id:'template',name:'離線規則',ready:true,vision:false}
 ];
}
export const choice=(...values)=>({type:'string',enum:values});
export function record(properties){
 return {type:'object',properties,required:Object.keys(properties),additionalProperties:false};
}
export function validate(value,schema){
 if(schema.type==='object'){
  if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length!==schema.required.length)throw Error('模型欄位不符');
  for(const key of schema.required)validate(value[key],schema.properties[key]);
 }else if(typeof value!=='string'||(schema.enum&&!schema.enum.includes(value))||value.length>180||/[\x00-\x1F]/.test(value))throw Error('模型輸出超出限制');
 return value;
}
async function post(url,body,secret){
 const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
  headers:{'Content-Type':'application/json',...(secret?{Authorization:'Bearer '+secret}:{})},body:JSON.stringify(body)});
 if(!res.ok)throw Error('本機模型無法完成請求 ('+res.status+')，請嘗試縮短文字或改用 CPU');
 return res.json();
}
async function local(cpu,vision){
 const token=randomUUID();
 const args=['-v','-m',weights,'--offline','--host','127.0.0.1','--port','0','--api-key',token,
  '--no-webui','--no-slots','--no-warmup','--reasoning','off','-np','1','-c','4096','-t',String(Math.min(os.availableParallelism(),6)),
  ...(cpu?['-ngl','0','--device','none','--no-mmproj-offload']:['-ngl','auto','--split-mode','none']),
  ...(vision?['--mmproj',projector,'--image-max-tokens','1024']:['--no-mmproj'])];
 const proc=spawn(binary,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,NO_COLOR:'1',LLAMA_LOG_COLORS:'off'}});
 const stop=()=>{if(proc.exitCode===null&&!proc.killed)proc.kill()};
 process.once('exit',stop);
 proc.once('close',()=>process.off('exit',stop));
 let log='',backend;
 try{
  const port=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('模型啟動逾時')),45000);
   const consume=chunk=>{
    log=(log+chunk.toString()).slice(-16000);
    backend??=log.match(/using device (Vulkan\d+|CUDA\d+|Metal) \(([^)]+)\)/)?.[2];
    const m=log.match(/listening on http:\/\/(?:localhost|127\.0\.0\.1):(\d+)/i);
    if(m){clearTimeout(timer);resolve(m[1])}
   };
   proc.stdout.on('data',consume);proc.stderr.on('data',consume);
   proc.once('error',e=>{clearTimeout(timer);reject(e)});
   proc.once('close',()=>{clearTimeout(timer);reject(Error('推理引擎未啟動，請檢查模型與執行檔。'+log.split('\n').filter(s=>/invalid argument|unknown argument|error while loading/i.test(s)).slice(-1).join('')))});
  });
  return {stop,run:async(messages,schema)=>{
   const result=await post('http://127.0.0.1:'+port+'/v1/chat/completions',{
    messages,max_tokens:720,temperature:0,seed:73,chat_template_kwargs:{enable_thinking:false},
    response_format:{type:'json_schema',json_schema:{name:'edit',strict:true,schema}}
   },token);
   return {content:result.choices[0].message.content,tps:result.timings?.predicted_per_second,device:cpu?'CPU':backend||'auto'};
  }};
 }catch(e){stop();throw e}
}
async function installedOllama(){
 if(!/^[\w.-]+(:[\w.-]+)?$/.test(ollama)||/cloud/i.test(ollama))throw Error('僅允許本機 Ollama 模型');
 const url='http://127.0.0.1:11434/api/';
 const info=await post(url+'show',{model:ollama});
 if(info.remote_model||info.remote_host||info.details?.format!=='gguf'||!info.model_info?.['general.architecture'])throw Error('無法確定為本機 GGUF 模型');
 return {stop(){},run:async(messages,schema)=>{
  const out=await post(url+'chat',{model:ollama,stream:false,messages,format:schema,think:false,options:{temperature:0,num_predict:720,num_ctx:4096}});
  return {content:out.message.content,device:'Ollama'};
 }};
}
// Keep one engine for a group of shots and release it before rendering.
export async function withModel(provider,vision,work){
 const p=providers().find(v=>v.id===provider);
 if(!p?.ready||p.id==='template')throw Error('請先安裝本機模型或切換離線規則。');
 if(vision&&!p.vision)throw Error('此模式沒有視覺模組');
 const start=Date.now();
 let engine;
 try{
  if(provider==='ollama')engine=await installedOllama();
  else if(provider==='cpu')engine=await local(true,vision);
  else engine=await local(false,vision).catch(()=>local(true,vision));
  const stats={model:p.name,calls:0};
  const ask=async(system,prompt,schema,image)=>{
   const content=image?[{type:'image_url',image_url:{url:'data:image/jpeg;base64,'+image.toString('base64')}},{type:'text',text:prompt}]:prompt;
   const {content:json,tps,device}=await engine.run([{role:'system',content:system},{role:'user',content}],schema);
   stats.calls++;stats.device=device;if(tps)stats.tokensPerSecond=Math.round(tps);
   try{return validate(JSON.parse(json),schema)}catch{throw Error('模型輸出未通過格式檢查，請縮短指令或使用離線規則。')}
  };
  const output=await work(ask);
  return {...output,stats:{...stats,ms:Date.now()-start}};
 }finally{engine?.stop()}
}
