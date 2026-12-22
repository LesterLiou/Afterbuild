import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';

export const chromePath=()=> process.env.AFTERBUILD_CHROME || process.env.PROMO_CHROME || ['/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
export function validateURL(s) {
  const u=new URL(s);
  if (!['127.0.0.1','localhost','[::1]'].includes(u.hostname)|| !['http:','https:'].includes(u.protocol)) throw Error('Use a local demo server.');
  return u;
}
export async function capture(dir, cfg, fps=30, endpoint) {
 if(!Number.isInteger(fps)||fps<12||fps>60)throw Error('Capture fps must be an integer between 12 and 60.');
 if(!Array.isArray(cfg.steps)||!cfg.steps.length)throw Error('Add capture steps first.');
 const url=validateURL(endpoint||cfg.url);
 const out=path.join(dir,'media');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:chromePath(),headless:true,chromiumSandbox:process.platform==='linux',args:['--force-device-scale-factor='+(cfg.dpr||1),'--disable-dev-shm-usage','--disable-background-networking']});
 const tmp=fs.mkdtempSync(path.join(dir,'.recording-'));
 const frames=[],marks={},clicks=[],labels=[],errors=[];
 let start, recorder;
 try {
  const viewport=cfg.viewport||{width:1600,height:900};
  const ctx=await browser.newContext({viewport,deviceScaleFactor:cfg.dpr||1,serviceWorkers:'block',locale:cfg.locale||'en-US'});
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url());
   return u.origin===url.origin || ['data:','blob:'].includes(u.protocol)?route.continue():route.abort();
  });
  await ctx.routeWebSocket('**/*',ws=>{
    const u=new URL(ws.url());
    if(u.host===url.host)ws.connectToServer();else ws.close();
  });
  const page=await ctx.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror',e=>{errors.push(e.message);console.warn(e.message)});
  page.on('response',r=>{if(r.status()>=400)console.warn('HTTP',r.status(),new URL(r.url()).pathname)});
  const response=await page.goto(url.href,{waitUntil:'load'});
  if(!response?.ok())throw Error('Demo returned HTTP '+response?.status());
  await page.evaluate(()=>document.fonts.ready);
  if(cfg.ready)await page.locator(cfg.ready).first().waitFor();
  await sleep(450);
  const cdp=await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
   cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
   const file=path.join(tmp,frames.length+'.jpg');
   fs.writeFileSync(file,Buffer.from(data,'base64'));
   if(!start)start=metadata.timestamp;
   frames.push({file,t:metadata.timestamp-start});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:96,maxWidth:Math.round(viewport.width*(cfg.dpr||1)),maxHeight:Math.round(viewport.height*(cfg.dpr||1)),everyNthFrame:1});
  for(let n=0;n<60&&!start;n++)await sleep(50);
  if(!start)throw Error('Chrome did not return a frame');
  const time=()=>Math.max(0,Date.now()/1000-start);
  try{for(const step of cfg.steps){
   if(step.mark){
    if(!/^[A-Za-z0-9_-]+$/.test(step.mark)||step.mark in marks)throw Error('Bad/duplicate mark');
    marks[step.mark]=time();console.log(step.mark,time().toFixed(2));
   }
   if(step.visible)await page.locator(step.visible).first().waitFor({timeout:step.timeout||10000});
   if(step.text)await page.getByText(step.text,{exact:true}).first().waitFor({timeout:step.timeout||10000});
   if(step.fill)await page.locator(step.fill).fill(step.value);
   if(step.select)await page.locator(step.select).selectOption(step.value);
   if(step.center)await page.locator(step.center).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   if(step.click){
    const loc=page.locator(step.click);await loc.scrollIntoViewIfNeeded();
    await loc.click({trial:true});
    const b=await loc.boundingBox();
    clicks.push({t:time(),x:(b.x+b.width/2)/viewport.width,y:(b.y+b.height/2)/viewport.height});
    await loc.click();
   }
   if(step.key)await page.keyboard.press(step.key);
   if(step.watch){
    const end=Date.now()+step.ms;
    while(Date.now()<end) {
      const values=await page.evaluate(ids=>ids.map(id=>document.querySelector(id)?.textContent.trim()),step.watch);
      labels.push([time(),...values]);await sleep(72);
    }
   }
   if(step.wait)await sleep(step.wait);
   if(step.snapshot){
     if(!/^[a-z0-9_-]+$/i.test(step.snapshot))throw Error('Bad snapshot name');
     await page.screenshot({path:path.join(out,step.snapshot+'.png')});
   }
  }
  }catch(e){
    await page.screenshot({path:path.join(dir,'failure.png')});
    throw e;
  }
  const seconds=time();
  await cdp.send('Page.stopScreencast');
  if(errors.length)throw Error(errors.join('\n'));
  await browser.close();
  console.log(frames.length,'captured frames',seconds.toFixed(2),'s');
  // Clock sampling preserves holds and live timing even if the compositor idles.
  const count=Math.ceil(seconds*fps);
  for(let i=0,j=0;i<count;i++){
    while (j+1<frames.length && frames[j+1].t <= i/fps) j++;
    fs.linkSync(frames[j].file,path.join(tmp,'v'+i+'.jpg'));
  }
  recorder=spawn('ffmpeg',['-loglevel','error','-nostdin','-framerate',String(fps),'-i',tmp+'/v%d.jpg','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p','-c:v','libx264','-preset','veryfast','-threads','6','-crf','12',tmp+'/take.mp4'],{stdio:'inherit'});
  if((await once(recorder,'exit'))[0]!==0)throw Error('Capture encode failed');
  const take={fps,seconds:count/fps,marks,clicks,labels,viewport,uniqueFrames:frames.length};
  fs.writeFileSync(tmp+'/take.json',JSON.stringify(take,null,2));
  for(const f of ['take.mp4','take.json'])fs.renameSync(path.join(tmp,f),path.join(out,f));
 } finally {
  await browser.close();
  fs.rmSync(tmp,{recursive:true,force:true});
 }
}
