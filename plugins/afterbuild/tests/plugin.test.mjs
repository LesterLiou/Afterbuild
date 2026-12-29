import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {invoke,respond,tools} from '../server.mjs';

const film={name:'Example',fps:30,custom:true,shots:[
  {headline:'Opening',from:0,frames:21},
  {headline:'Second',from:21,frames:90,
   layers:[{key:'label',type:'text',value:'One'},{key:'photo',type:'image',transform:{x:5,y:1,scale:1.25}}]}
]};
const id={filmId:'cut-a',shot:2};
const get=async path=>{
  assert.equal(path,'/film/cut-a');
  return film;
};
test('portable and compatibility manifests point to the same release and scripts',async()=>{
  const read=path=>JSON.parse(fs.readFileSync(new URL('../'+path,import.meta.url)));
  const main=read('plugin.json'),legacy=read('.codex-plugin/plugin.json');
  const hello=await respond({jsonrpc:'2.0',method:'initialize',id:1,params:{protocolVersion:'2025-06-18'}});
  assert.deepEqual(hello.result.serverInfo,{name:main.name,version:main.version});
  assert.equal(main.version,legacy.version);
  assert.equal(main.name,legacy.name);
  assert.deepEqual(main.extensions['com.openai'].interface,legacy.interface);
  assert.ok(Array.from(legacy.interface.shortDescription).length<=30);
  assert.deepEqual(read('mcp.json').mcpServers.afterbuild.args,read('.codex-plugin/mcp.json').mcpServers.afterbuild.args);
  assert.equal((await respond({jsonrpc:'2.0',method:'tools/list',id:2})).result.tools,tools);
  assert.equal(await respond({jsonrpc:'2.0',method:'notifications/initialized'}),undefined);
});
test('shot two resolves to the matching timeline offset and local link',async()=>{
  const data=await invoke('storyboard',id,get);
  assert.equal(data.shots[0].start,.7);
  assert.equal(data.shots[0].url,'http://127.0.0.1:4173/?film=cut-a&shot=2');
  assert.equal((await invoke('open_shot',id,get)).url,data.shots[0].url);
  assert.deepEqual(data.shots[0].layers,film.shots[1].layers);
});
test('a requested edit creates one job and preserves offsets not supplied',async()=>{
  const calls=[];
  const job=await invoke('edit_shot',{...id,caption:'',transition:'fade',layers:[
    {key:'photo',x:10},{key:'label',text:'Two'}]},async(path,data)=>{
      if(!data)return get(path);
      calls.push({path,data});
      return {job:'task-b'};
    });
  assert.deepEqual(calls,[{path:'/job',data:{id:'cut-a',index:1,action:'edit',shot:{caption:'',transition:'fade'},
    layers:{label:'Two'},transform:{photo:{x:10,y:1,scale:1.25}}}}]);
  const result=await invoke('render_status',{jobId:job.jobId},async path=>{
    assert.equal(path,'/job/task-b');
    return {id:'cut-b',state:'done',index:1,progress:100};
  });
  assert.equal(result.url,'http://127.0.0.1:4173/?film=cut-b&shot=2');
});
test('invalid ID, unsupported field, missing shot and unknown layers never submit a job',async()=>{
  for(const bad of [{},{filmId:'../upload'},{shot:3},{shot:0},{accent:'red'},{action:'resolve'},
    {layers:[{key:'unknown',text:'foo'}]},{layers:[{key:'photo',text:'./file'}]},
    {layers:[{key:'photo',scale:0}]},{caption:'a'.repeat(401)}]){
    let submitted=false;
    await assert.rejects(invoke('edit_shot',{...id,...bad},async(path,data)=>{
      if(data)submitted=true;
      return film;
    }));
    assert.equal(submitted,false);
  }
  await assert.rejects(invoke('edit_shot',{...id,accent:'#123456'},async()=>({...film,custom:false})));
});
