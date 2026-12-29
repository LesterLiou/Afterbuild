'use strict';
// Fields are scoped to this film and shot. Switching shots keeps unsaved edits in memory.
const edits=new Map();
let activeLayer,uploading=false;
function hasDraft(){return [...edits.values()].some(changes=>changes.size)}
window.addEventListener('beforeunload',e=>{if(hasDraft()){e.preventDefault();e.returnValue=true}});
function drafts(){return edits.get(current)}
function patchFor(i=selected){
 return drafts()?.get(i)||{index:i,shot:{},layers:{},transform:{}};
}
function stopPreview(){
 $('still').hidden=true;$('showVideo').hidden=true;
 $('still').removeAttribute('src');
}
function updateDraftMarks(){
 const count=drafts()?.size||0;
 $('draftState').textContent=count?count+' 鏡未儲存':'';
 $('draftState').hidden=!count;
 $('discardShot').disabled=!drafts()?.has(selected);
 Array.from($('shots').children).forEach((b,i)=>b.classList.toggle('dirty',!!drafts()?.has(i)));
}
function keep(patch){
 const has=Object.keys(patch.shot).length||Object.keys(patch.layers).length||Object.keys(patch.transform).length||patch.accent!==undefined;
 if(has)drafts().set(patch.index,patch);
 else drafts().delete(patch.index);
 stopPreview();updateDraftMarks();
}
function setupDesign(){
 const on=!!film.custom;
 document.body.classList.toggle('custom',on);
 for(const key of ['filmSettings','standardTitle','narrationBox','allOption'])$(key).hidden=on;
 for(const key of ['designTools','customFoot','previewFrame','canvas'])$(key).hidden=!on;
 $('seconds').min=on?1:.5;
 $('prompt').placeholder=on?'例如「第三鏡縮短一秒」':'描述修改，例如「第三幕縮短一秒，換成閃白轉場」';
 $('scope').options[0].textContent=on?'手動剪輯':'單鏡修改';
 if(on&&!edits.has(current))edits.set(current,new Map());
 stopPreview();
}
function place(el,l,t){
 const w=l.width*t.scale,h=l.height*t.scale;
 Object.assign(el.style,{left:(l.x+t.x+(l.width-w)/2)/19.2+'%',top:(l.y+t.y+(l.height-h)/2)/10.8+'%',
  width:w/19.2+'%',height:h/10.8+'%'});
}
function fitCanvas(){
 const w=Math.min($('monitor').clientWidth,$('monitor').clientHeight*16/9);
 $('canvas').style.width=w+'px';$('canvas').style.height=w*9/16+'px';
}
function chooseLayer(layer,scroll=false){
 activeLayer=layer;
 const p=patchFor(),text=layer.type==='text',value=p.layers[layer.key];
 $('layerName').textContent=layer.label;
 $('copy').hidden=!text;$('picture').hidden=text;
 $('copy').maxLength=layer.maxLength||400;
 $('copy').value=text?value??layer.value:'';
 $('pictureName').textContent=value?'已選取新圖，可預覽確認':layer.value;
 const tr=p.transform[layer.key]||layer.transform;
 $('posX').value=tr.x;$('posY').value=tr.y;$('zoom').value=Math.round(tr.scale*100);
 for(const b of $('layers').children){
  const active=b.dataset.key===layer.key;b.setAttribute('aria-pressed',String(active));
  if(scroll&&active)b.scrollIntoView({block:'nearest'});
 }
 for(const b of $('hitAreas').children)b.classList.toggle('picked',b.dataset.key===layer.key);
}
function moveLayer(tr){
 const l=activeLayer,p=patchFor(),old=l.transform;
 if(old.x===tr.x&&old.y===tr.y&&old.scale===tr.scale)delete p.transform[l.key];
 else p.transform[l.key]=tr;
 keep(p);
 const el=Array.from($('hitAreas').children).find(b=>b.dataset.key===l.key);
 if(el)place(el,l,tr);
 markLayer(l);
}
function markLayer(l){
 const p=patchFor();
 const b=Array.from($('layers').children).find(b=>b.dataset.key===l.key);
 b?.classList.toggle('modified',p.layers[l.key]!==undefined||p.transform[l.key]!==undefined);
}
function moveStart(e,l){
 if(pending||e.button!==0)return;
 e.preventDefault();video.pause();chooseLayer(l,true);
 const el=e.currentTarget,origin=patchFor().transform[l.key]||l.transform;
 const k=1920/$('canvas').clientWidth;
 el.setPointerCapture(e.pointerId);
 el.onpointermove=ev=>{
  const x=Math.max(-1920,Math.min(1920,Math.round(origin.x+(ev.clientX-e.clientX)*k)));
  const y=Math.max(-1080,Math.min(1080,Math.round(origin.y+(ev.clientY-e.clientY)*k)));
  $('posX').value=x;$('posY').value=y;moveLayer({x,y,scale:origin.scale});
 };
 el.onlostpointercapture=()=>{el.onpointermove=null};
}
function listLayers(shot,key){
 $('layers').replaceChildren();$('hitAreas').replaceChildren();
 const p=patchFor();
 $('layerCount').textContent=shot.layers.length+' 層 · 可直接拖曳';
 for(const l of shot.layers){
  const b=line($('layers'),'button','');
  b.type='button';b.dataset.key=l.key;b.onclick=()=>chooseLayer(l);
  line(b,'span',l.type==='text'?'T':'▧','glyph');line(b,'span',l.label);
  markLayer(l);
  if(![l.x,l.y,l.width,l.height].every(Number.isFinite))continue;
  const box=line($('hitAreas'),'button','');box.type='button';box.tabIndex=-1;
  box.title=l.label;box.dataset.key=l.key;box.setAttribute('aria-label','拖曳'+l.label);
  box.onpointerdown=e=>moveStart(e,l);
  place(box,l,p.transform[l.key]||l.transform);
 }
 $('caption').value=p.shot.caption??shot.caption;
 $('transition').value=p.shot.transition??shot.transition;
 $('seconds').value=p.shot.seconds??Number((shot.frames/film.fps).toFixed(3));
 const accent=p.accent===undefined?shot.accent:p.accent;
 $('accent').value=accent||film.brand||'#6e36ae';$('colorCode').textContent=accent||'原版配色';
 chooseLayer(shot.layers.find(l=>l.key===key)||shot.layers[0]);
 fitCanvas();
}
function showLayers(s){
 stopPreview();
 if(film.custom)listLayers(s);
 updateDraftMarks();
}
function requestDesign(preview=false){
 if(uploading)throw Error('請等待圖片讀取完成');
 const prompt=preview?'':$('prompt').value.trim();
 const changes=preview?[patchFor()]:[...drafts().values()];
 if(prompt){
  const p=changes.find(v=>v.index===selected)||patchFor();
  if(!changes.includes(p))changes.push(p);
  changes[changes.indexOf(p)]={...p,prompt};
 }
 if(!changes.length)throw Error('請先修改圖層、字幕或時間。');
 const shot=film.shots[selected];
 const position=Math.max(0,Math.min(1,(video.currentTime*film.fps-shot.from)/(shot.frames-1)));
 return {id:current,index:selected,action:'edit',changes,preview,position};
}
function initLayers(){
 new ResizeObserver(fitCanvas).observe($('monitor'));
 $('copy').oninput=()=>{
  const l=activeLayer,p=patchFor();
  if($('copy').value===l.value)delete p.layers[l.key];else p.layers[l.key]=$('copy').value;
  keep(p);markLayer(l);
 };
 $('replaceImage').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const id=current,i=selected,l=activeLayer;
  try{
   uploading=true;
   if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>32*1024*1024)throw Error('請選擇 32 MB 內的 PNG、JPEG 或 WebP 圖片。');
   const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');
   const scale=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));
   canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale;
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const png=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
   if(!png)throw Error('圖片讀取失敗');
   const {token}=await api('/image',png);
   if(current!==id||selected!==i)return;
   const p=patchFor();p.layers[l.key]=token;keep(p);chooseLayer(l);markLayer(l);
   notify('已換圖。按「預覽這一鏡」檢查構圖。');
  }catch(err){notify(err.message,true)}finally{uploading=false}
 };
 for(const id of ['posX','posY','zoom'])$(id).onchange=()=>{
  const fields=['posX','posY','zoom'].map($);
  if(fields.some(f=>!f.value||!f.reportValidity()))return chooseLayer(activeLayer);
  moveLayer({x:+fields[0].value,y:+fields[1].value,scale:+fields[2].value/100});
 };
 for(const key of ['seconds','transition','caption'])$(key).addEventListener('input',()=>{
  if(!film?.custom)return;
  const s=film.shots[selected],p=patchFor();
  const value=key==='seconds'?Number($(key).value):$(key).value;
  if(key==='seconds'?Math.abs(value-s.frames/film.fps)<.001:s[key]===value)delete p.shot[key];
  else p.shot[key]=value;
  keep(p);
 });
 $('accent').oninput=()=>{
  const p=patchFor();p.accent=$('accent').value;$('colorCode').textContent=p.accent;keep(p);
 };
 $('resetAccent').onclick=()=>{
  const s=film.shots[selected],p=patchFor();if(s.accent)p.accent=null;else delete p.accent;
  keep(p);$('accent').value=film.brand||'#6e36ae';$('colorCode').textContent='原版配色';
 };
 $('resetLayer').onclick=()=>{
  const p=patchFor(),k=activeLayer.key;delete p.layers[k];delete p.transform[k];keep(p);
  listLayers(film.shots[selected],k);
 };
 $('discardShot').onclick=()=>{drafts().delete(selected);showLayers(film.shots[selected])};
 $('previewFrame').onclick=()=>{
  try{video.pause();job(requestDesign(true))}catch(e){notify(e.message,true)}
 };
 $('showVideo').onclick=stopPreview;
 $('layers').title='點選圖層，或在畫面上拖曳。調整後按「預覽這一鏡」。';
 video.addEventListener('play',()=>{stopPreview();$('canvas').hidden=true});
 video.addEventListener('pause',()=>{$('canvas').hidden=!film?.custom});
}
