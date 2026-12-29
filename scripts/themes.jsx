import React from 'react';
import {AbsoluteFill,Freeze} from 'remotion';
import '@fontsource/inter/latin-600.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-500-italic.css';
import '@fontsource/space-grotesk/latin-700.css';
import {styleFor,viewport,legible,typography} from './styles.mjs';
const xy=(left,top,width,height)=>({position:'absolute',left,top,width,height});
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**4;
const mono='"IBM Plex Mono",monospace';
const label={fontFamily:mono,fontSize:22,letterSpacing:2.6,fontWeight:500,whiteSpace:'pre'};
function Art({style,c,t,p,hero,film,s,Trail}) {
 const cx=1450+Math.cos(p*2)*42;
 const route=hero&&s.art==='route'&&film.points;
 const glow=(color,at)=>'radial-gradient(ellipse at '+at+','+color+',transparent 54%)';
 return <>
 {style==='minimal'&&hero&&<svg width="1920" height="1080" style={xy(0,0)}>
  <circle cx={cx} cy="535" r={356+18*p} fill="#e4eee8"/>
  {[0,1,2,3].map(i=><circle key={i} cx={cx+i*27} cy={535-i*24} r={310-i*28} fill="none" stroke={c} strokeOpacity=".28" strokeWidth="2"/>)}
  <circle cx={cx+310*Math.cos(2+p*2)} cy={535+310*Math.sin(2+p*2)} r="14" fill={c}/>
 </svg>}
 {style==='startup'&&<>
  <div style={{...xy(1070,60,880,880),borderRadius:'42% 58% 70% 30%',background:'#ffc453',transform:'rotate('+(28*p)+'deg)'}}/>
  <div style={{...xy(1375,528,760,700),borderRadius:'50%',background:'#fb8166',transform:'translateY('+(-p*86)+'px)'}}/>
  <div style={{...xy(-320,920,1110,620),borderRadius:'50%',background:'#d7c7ff',transform:'rotate('+(-p*10)+'deg)'}}/></>}
 {style==='developer'&&<>
  <div style={{...xy(64,44,1792,992),border:'2px solid #354052',borderRadius:22,background:'#ffffff02'}}/>
  <div style={{...xy(95,83,16,16),background:'#ff817d',borderRadius:16,boxShadow:'30px 0 #f5d778,60px 0 #79d9a9'}}/>
  <div style={{...xy(94,129,1730,2),background:'#354052'}}/>
 </>}
 {style==='cinematic'&&<>
  <AbsoluteFill style={{background:glow('#25465c99',(68+p*12)+'% 55%')+','+glow('#ad663c63','91% 15%')+',linear-gradient(118deg,#070a0c,#161d23)'}}/>
  <div style={{...xy(1030+p*320,-200,610,1660),transform:'skew(-25deg)',background:'linear-gradient(90deg,transparent,#fff1ca0b,#ffe9b707,transparent)'}}/>
  {hero&&<svg width="1920" height="1080" style={xy(0,0)}>{Array.from({length:74},(_,i)=><circle key={i} cx={920+(i*127)%1030-25*p} cy={120+(i*131)%900-p*100} r={i%3+.65} fill={c} opacity={.19+.17*Math.sin(i+t)}/>)}</svg>}
  <div style={{...xy(0,0,1920,48),background:'black',boxShadow:'0 1032px black'}}/>
 </>}
 {style==='research'&&<>
  <AbsoluteFill style={{backgroundImage:'linear-gradient(#3655870a 1px,transparent 1px),linear-gradient(90deg,#3655870a 1px,transparent 1px)',backgroundSize:'36px 36px'}}/>
  <div style={{...xy(100,124,1720,2),background:'#143a6166'}}/>
 </>}
 {style==='cyberpunk'&&<>
  <AbsoluteFill style={{background:glow('#ac16e075','82% 45%')+','+glow('#0b367e82','12% 5%')}}/>
  <div style={{...xy(-500,490,3100,1200),transform:'perspective(550px) rotateX(64deg)',backgroundImage:'linear-gradient(#e93eb07a 2px,transparent 2px),linear-gradient(90deg,#cd3aff77 2px,transparent 2px)',backgroundPosition:'0 '+p*360+'px',backgroundSize:'130px 90px'}}/>
  {hero&&<div style={{...xy(1180,228,590,590),borderRadius:'100%',background:'linear-gradient(#f9af96,#ff35b4)',maskImage:'repeating-linear-gradient(#000 0 22px,transparent 22px 29px)'}}/>}
 </>}
 {route&&!['developer','cyberpunk'].includes(style)&&<div style={{...xy(0,0),transformOrigin:'1470px 540px',transform:'scale(.79)',opacity:style==='cinematic'?.85:1}}><Trail points={film.points} p={p} c={c}/></div>}
 </>;
}
// Use a frame inside the first selected interval, never extra footage outside it.
function Preview({film,Window,c,p}){
 const source=film.shots.find(shot=>shot.media);
 if(!source)return null;
 const frame=Math.round((source.frames-1)*.57);
 const s={...source,at:source.at+frame*source.rate/film.fps,cursor:undefined};
 const ratio=s.ratio*(s.box?.[2]||1)/(s.box?.[3]||1);
 const w=Math.min(730,640*ratio),h=w/ratio;
 return <Freeze frame={0}><Window {...{s,c,w,h}} p={.57} t={0} x={1450-w/2} y={540-h/2}
  transform={'scale('+(1+.025*p)+')'} border={false}/></Freeze>;
}
export function Themed({film,s,p,t,Window,Trail,Logo}) {
 const style=film.style;
 const {bg,fg,accent,face}=styleFor(style);
 const c=film.brand?legible(film.brand,bg,fg):accent;
 const hero=s.layout==='title',end=s.layout==='end',wide=s.layout==='feature';
 const dev=style==='developer',neon=style==='cyberpunk',cine=style==='cinematic',academic=style==='research',pop=style==='startup';
 const light=['minimal','startup','research'].includes(style);
 const a=ease(t/.5);
 const preview=hero&&!s.art&&(s.showPreview||dev||academic);
 const placeholder=s.headline.length===1&&s.headline[0]===s.placeholder;
 const titleIsName=!placeholder&&s.headline.join(' ')===film.name;
 const {lines,width,size}=typography(s,style);
 const font={fontFamily:'"'+face+'","Noto Sans CJK TC",sans-serif',fontWeight:dev||academic||cine?500:pop||neon?700:600,letterSpacing:dev?'-.04em':'-.045em'};
 const left=hero?116:end?160:wide?195:108;
 const top=end?608:wide?144:540-lines.length*size*.55;
 const viewportBox=hero||end?null:viewport(s,style);
 const brand=w=>film.logo?<div style={{filter:light&&film.logoOnLight!=='original'?'brightness(0)':undefined}}><Logo film={film} w={w}/></div>:<div style={{...font,fontSize:Math.min(w*.22,w/Math.max(1,[...film.name].length)),lineHeight:1.02,color:fg,whiteSpace:'nowrap'}}>{film.name}</div>;
 return <AbsoluteFill style={{background:bg,color:fg,overflow:'hidden',...font}}>
 <Art {...{style,t,p,film,s,hero:hero&&!preview,Trail,c}}/>
 {preview&&<Preview {...{film,Window,c,p}}/>}
 {!end&&<>
   {s.label&&s.label!==film.name&&<div style={{...xy(dev?216:106,79),...label,color:fg}}>{s.label}</div>}
   {s.tag&&<div style={{...xy(102,79,1710),...label,textAlign:'right',color:pop?fg:c}}>{s.tag}</div>}
   {(!titleIsName||film.logo)&&<div style={{...xy(105,940,1710),color:fg}}>{brand(155)}</div>}
 </>}
 {viewportBox&&<Window {...{s,p,t,c,...viewportBox}} transform={pop?'translateY('+(70*(1-a)-10*Math.sin(p*3.14))+'px) rotate('+(2*(1-a))+'deg)':neon?'translateX('+(t<.12?Math.sin(t*90)*45:0)+'px)':'scale('+(.98+.02*a+.012*p)+')'} border={style!=='research'}/>}
 {end&&<>
  <div style={{...xy(0,375,1920),opacity:a,display:'flex',justifyContent:'center',transform:'scale('+(.92+.08*a+.035*p)+')'}}>{brand(795)}</div>
  <div style={{...xy(0,819,1920),...label,textAlign:'center',letterSpacing:5,opacity:ease((t-.58)/.35)}}>{s.label}</div>
 </>}
 <div style={{...xy(left,top,width),lineHeight:1.09,textAlign:end||wide?'center':'left',whiteSpace:'nowrap',fontSize:size}}>
  {!placeholder&&!(end&&titleIsName&&!film.logo)&&lines.map((line,i)=>{
    const f=ease((t+.03-.115*i-(end?.21:0))/.44);
    const chars=Math.floor(line.length*clamp((t+.03-.16*i)/.49));
    return <div key={i} style={{color:i%2?c:fg,fontStyle:cine&&i%2?'italic':'normal',transform:neon?'skew(-8deg) translateX('+(t<.17?Math.sin(t*101)*48:0)+'px)':'translateY('+(32*(1-f))+'px)',opacity:f,textShadow:neon?'5px 0 #ff22b8,0 0 24px #4fdffd55':'none'}}>
     {dev?<>{line.slice(0,chars)}{chars<line.length&&<span style={{color:c}}>▌</span>}</>:line}
    </div>})}
 </div>
 {neon&&<AbsoluteFill style={{background:'repeating-linear-gradient(transparent 0 4px,#01051422 4px 6px)'}}/>}
 </AbsoluteFill>;
}
