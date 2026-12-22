// Renderer and reviewer share the same 1080p canvas geometry.
export const styles={
 minimal:   ['#f7f8f6','#1c2828','#187b6e','Inter','fade','ambient keys'],
 racing:    ['#080a0f','#f4f4ef','#ff4436','Barlow Condensed','wipe','electronic drive'],
 developer: ['#101621','#e8effc','#83e6ac','IBM Plex Mono','scan','lo-fi half time'],
 cinematic: ['#090e14','#fff7e9','#edc18c','Lora','fade','strings and low drums'],
 startup:   ['#fff7e8','#272250','#6640ca','Space Grotesk','slide','bright syncopated pop'],
 cyberpunk: ['#100922','#f5f2ff','#35ffe2','Space Grotesk','glitch','synthwave'],
 research:  ['#f3f4f0','#12283d','#135aac','Lora','scan','ambient arpeggios']
};
export function styleFor(name='racing'){
 if(!Object.hasOwn(styles,name))throw Error('Unknown style '+name+'. Choose '+Object.keys(styles).join(', '));
 const [bg,fg,accent,face,transition,music]=styles[name];
 return {bg,fg,accent,face,transition,music};
}
export function viewport(s,style){
 const ratio=s.ratio*(s.box?.[2]||1)/(s.box?.[3]||1);
 const wide=s.layout==='feature', racing=style==='racing';
 if(racing&&s.layout==='split')return {x:503,y:-244,w:1620,h:1610};
 const w=wide?Math.min(racing?1640:1600,(racing?702:676)*ratio):Math.min(racing?1120:1056,726*ratio);
 const h=w/ratio;
 return {x:(wide?960:racing?1270:1287)-w/2,y:(wide?racing?556:574:540)-h/2,w,h};
}
export function crop(s,p,w,h){
 const box=s.box||[0,0,1,1],end=s.move||box;
 const [u,v,bw,bh]=box.map((z,i)=>z+(end[i]-z)*p);
 const scale=Math.max(w/bw,h*s.ratio/bh);
 return {scale,sx:w/2-(u+bw/2)*scale,sy:h/2-(v+bh/2)*scale/s.ratio};
}
// Preserve the brand hue while raising text contrast against the chosen canvas.
export function legible(color,bg,fg){
 const channels=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16));
 const luminance=rgb=>rgb.map(c=>c/255).map(c=>c<.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
 const base=luminance(channels(bg)),target=channels(fg);
 let rgb=channels(color);
 for(let i=0;i<10;i++){
  const l=luminance(rgb);
  if((Math.max(base,l)+.05)/(Math.min(base,l)+.05)>=4.5)break;
  rgb=rgb.map((n,j)=>Math.round(.8*n+.2*target[j]));
 }
 return '#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('');
}

// Estimate conservative bounds with the same sizes used at render time.
export function typography(s,style){
 const hero=s.layout==='title',end=s.layout==='end',wide=s.layout==='feature';
 const dev=style==='developer',cine=style==='cinematic',academic=style==='research';
 const lines=s.layout==='detail'&&s.headline.length===1&&s.headline[0].includes(' ')?s.headline[0].split(' '):s.headline;
 const width=hero?933:end?1600:wide?1530:610;
 const limit=end?72:wide?66:hero?158:141;
 const units=line=>[...line].reduce((n,char)=>n+(/[^\x00-\xff]/.test(char)?1.03:dev?.61:/[ Iil.:]/.test(char)?.34:/[WMQO]/.test(char)?.99:cine||academic?.77:.74),0);
 const size=Math.floor(Math.min(limit, width/Math.max(...lines.map(units)),(wide?95:498)/lines.length));
 return {lines,width,size};
}
