import {createInterface} from 'node:readline';
import {request} from 'node:http';

const base = 'http://127.0.0.1:4173';
const idType = {type:'string',pattern:'^[A-Za-z0-9_-]{1,128}$'};
const filmId = {...idType,description:'Film ID returned by list_films.'};
const shot = {type:'integer',minimum:1,description:'One-based shot number.'};
const text = {type:'string',maxLength:400};
const object = (properties,required=[]) => ({type:'object',properties,required,additionalProperties:false});
const tool = (name,description,inputSchema,readOnlyHint=true) => ({
  name,description,inputSchema,
  annotations:{readOnlyHint,destructiveHint:false,idempotentHint:readOnlyHint,openWorldHint:false}
});
const layer = object({
  key:{type:'string',minLength:1,maxLength:100},text,
  x:{type:'number',minimum:-1920,maximum:1920},
  y:{type:'number',minimum:-1080,maximum:1080},
  scale:{type:'number',minimum:.25,maximum:3}
},['key']);
export const tools = [
  tool('list_films','Find local Studio cuts and their current IDs. No media is returned.',object({})),
  tool('storyboard','Read shot timings, captions and editable layer names. Set shot to inspect one shot.',object({filmId,shot},['filmId'])),
  tool('open_shot','Get a verified local Studio link to open the selected shot in the browser.',object({filmId,shot},['filmId','shot'])),
  tool('edit_shot','Render one explicitly requested change as a new cut. Returns a job ID. Layer text, pixel offsets, scale and accent apply to layer-enabled films only.',object({
    filmId,shot,headline:{...text,minLength:1},caption:text,
    seconds:{type:'number',minimum:.5,maximum:120,description:'At least 1 second in a layer-enabled film.'},
    transition:{type:'string',enum:['cut','fade','wipe','slide','flash','scan','glitch']},
    accent:{type:'string',pattern:'^#[A-Fa-f0-9]{6}$'},
    layers:{type:'array',items:layer,minItems:1,maxItems:24}
  },['filmId','shot']),false),
  tool('render_status','Check a Studio render and get the revised film ID and link when ready.',object({jobId:idType},['jobId']))
];

// Use a direct loopback connection. No proxy, redirects or caller-provided file paths.
export function studio(path,body){
  return new Promise((resolve,reject)=>{
    const data=body?JSON.stringify(body):null;
    if(data&&Buffer.byteLength(data)>24000)return reject(Error('Shorten the edit before saving.'));
    const req=request({hostname:'127.0.0.1',port:4173,path,agent:false,
      method:data?'POST':'GET',headers:data?{'content-type':'application/json','x-afterbuild':'studio'}:{},
      signal:AbortSignal.timeout(6000)},res=>{
      const chunks=[];
      let length=0;
      res.on('data',chunk=>{
        if((length+=chunk.length)>2e6)res.destroy(Error('Studio response too large.'));
        else chunks.push(chunk);
      });
      res.on('error',reject);
      res.on('end',()=>{
        try {
          const result=JSON.parse(Buffer.concat(chunks).toString());
          if(res.statusCode!==200)return reject(Error(result.error||'Unexpected Studio response.'));
          resolve(result);
        } catch { reject(Error('Check that Afterbuild Studio is running on '+base)); }
      });
    });
    req.on('error',e=>reject(Error(e.code==='ECONNREFUSED'?'Start Afterbuild Studio with afterbuild studio.':
      data?'Studio did not confirm the edit. Check list_films before retrying.':'Studio is not responding.')));
    req.end(data);
  });
}

// Enforce the same input bounds on direct stdio calls as in a validating client.
function validate(value,schema,key='arguments'){
  const fail=()=>{throw Error('Invalid '+key)};
  if(schema.type==='object'){
    if(!value||typeof value!=='object'||Array.isArray(value))fail();
    for(const field of schema.required)if(!Object.hasOwn(value,field))throw Error('Missing '+field);
    for(const [k,v] of Object.entries(value)){
      if(!Object.hasOwn(schema.properties,k))fail();
      validate(v,schema.properties[k],k);
    }
  }else if(schema.type==='array'){
    if(!Array.isArray(value)||value.length<schema.minItems||value.length>schema.maxItems)fail();
    for(const item of value)validate(item,schema.items,key);
  }else if(schema.type==='string'){
    if(typeof value!=='string'||value.length<schema.minLength||value.length>schema.maxLength||
       (schema.pattern&&!new RegExp(schema.pattern).test(value))||(schema.enum&&!schema.enum.includes(value)))fail();
  }else if(!Number.isFinite(value)||schema.type==='integer'&&!Number.isInteger(value)||
           value<schema.minimum||value>schema.maximum)fail();
}

function link(id,number){
  validate(id,idType,'film ID'); validate(number,shot,'shot');
  return base+'/?film='+id+'&shot='+number;
}
function patch(args,film,current){
  const body={id:args.filmId,action:'edit',index:args.shot-1,shot:{}};
  for(const k of ['headline','caption','seconds','transition'])if(args[k]!==undefined)body.shot[k]=args[k];
  if(!film.custom&&(args.layers||args.accent))throw Error('This film has no editable layers.');
  if(film.custom&&args.seconds<1)throw Error('Use at least one second for this shot.');
  if(args.accent)body.accent=args.accent;
  const seen=new Set();
  for(const change of args.layers||[]){
    const {key}=change;
    const field=current.layers?.find(layer=>layer.key===key);
    if(!field||seen.has(key)||['__proto__','constructor','prototype'].includes(key))throw Error('Choose a unique layer from storyboard.');
    seen.add(key);
    if(change.text!==undefined){
      if(field.type!=='text')throw Error('Only text layers accept text.');
      if(key==='title'&&args.headline!==undefined)throw Error('Use either headline or layer title.');
      (body.layers??={})[key]=change.text;
    }
    const move={};
    for(const k of ['x','y','scale'])if(change[k]!==undefined)move[k]=change[k];
    if(Object.keys(move).length)(body.transform??={})[key]={x:0,y:0,scale:1,...field.transform,...move};
    else if(change.text===undefined)throw Error('A layer edit needs text or a transform.');
  }
  if(!Object.keys(body.shot).length&&!body.layers&&!body.transform&&!body.accent)throw Error('Specify what to change.');
  return body;
}
export async function invoke(name,args={},api=studio){
  const spec=tools.find(item=>item.name===name);
  if(!spec)throw Error('Unknown Afterbuild tool.');
  validate(args,spec.inputSchema);
  if(name==='list_films'){
    const films=await api('/films');
    return {films:films.map(({id,name,style,seconds,draft,version,custom})=>({
      filmId:id,name,style,seconds,draft,version,custom,url:link(id,1)
    }))};
  }
  if(name==='render_status'){
    const {state,progress,id,index,error}=await api('/job/'+args.jobId);
    return {state,progress,error,filmId:id,url:state==='done'&&id?link(id,(index??0)+1):undefined};
  }
  const {filmId:id,shot:number}=args;
  const film=await api('/film/'+id);
  const current=film.shots[number-1];
  if(number&&!current)throw Error('This cut has '+film.shots.length+' shots.');
  if(name==='open_shot')return {name:film.name,shot:number,url:link(id,number)};
  if(name==='edit_shot'){
    const {job}=await api('/job',patch(args,film,current));
    validate(job,idType,'job ID');
    return {jobId:job,state:'submitted',original:link(id,number)};
  }
  const shots=film.shots.flatMap((s,i)=>number&&number!==i+1?[]:[{
    shot:i+1,url:link(id,i+1),start:s.from/film.fps,seconds:s.frames/film.fps,
    headline:s.headline,caption:s.caption,transition:s.transition,accent:s.accent,
    layers:s.layers,transform:s.transform
  }]);
  return {filmId:id,name:film.name,fps:film.fps,custom:!!film.custom,shots};
}

export async function respond(message,api=studio){
  const {id,method,params}=message??{};
  const reply={jsonrpc:'2.0',id:id??null};
  if(!method||message.jsonrpc!=='2.0')return {...reply,error:{code:-32600,message:'Invalid request'}};
  if(id===undefined)return;
  if(method==='initialize'){
    const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
    return {...reply,result:{
      protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],
      capabilities:{tools:{}},serverInfo:{name:'afterbuild',version:'1.4.0'}
    }};
  }
  if(method==='ping')return {...reply,result:{}};
  if(method==='tools/list')return {...reply,result:{tools}};
  if(method!=='tools/call')return {...reply,error:{code:-32601,message:'Method not found'}};
  try {
    const output=await invoke(params.name,params.arguments,api);
    return {...reply,result:{content:[{type:'text',text:JSON.stringify(output)}],structuredContent:output}};
  }catch(error){
    return {...reply,result:{isError:true,content:[{type:'text',text:error.message}]}};
  }
}

if(import.meta.main){
  const input=createInterface({input:process.stdin,crlfDelay:Infinity});
  for await(const line of input){
    if(!line.trim())continue;
    let output;
    try{output=await respond(JSON.parse(line))}
    catch{output={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}}
    if(output)process.stdout.write(JSON.stringify(output)+'\n');
  }
}
