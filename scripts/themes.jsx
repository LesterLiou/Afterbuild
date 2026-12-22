import React from 'react';
import {AbsoluteFill} from 'remotion';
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
  {hero&&<div style={{...xy(1080,270,750),font:'32px/1.9 '+mono,color:'#8fa3bd'}}>
   {['const demo = {','  project: "'+film.name.slice(0,13)+'",','  scene: "'+((s.tag||'intro').trim().slice(0,15))+'",','  fps: '+film.fps, '}', '', 'await play(demo)'].map((line,i)=>
    <div key={i} style={{whiteSpace:'pre',opacity:clamp((t-.08*i)*4),color:i===6?c:undefined}}><span style={{color:'#53627d'}}>{'0'+(i+1)+'   '}</span>{line}</div>)}
  </div>}</>}
 {style==='cinematic'&&<>
  <AbsoluteFill style={{background:glow('#25465c99',(68+p*12)+'% 55%')+','+glow('#ad663c63','91% 15%')+',linear-gradient(118deg,#070a0c,#161d23)'}}/>
  <div style={{...xy(1030+p*320,-200,610,1660),transform:'skew(-25deg)',background:'linear-gradient(90deg,transparent,#fff1ca0b,#ffe9b707,transparent)'}}/>
  {hero&&<svg width="1920" height="1080" style={xy(0,0)}>{Array.from({length:74},(_,i)=><circle key={i} cx={920+(i*127)%1030-25*p} cy={120+(i*131)%900-p*100} r={i%3+.65} fill={c} opacity={.19+.17*Math.sin(i+t)}/>)}</svg>}
  <div style={{...xy(0,0,1920,48),background:'black',boxShadow:'0 1032px black'}}/>
 </>}
 {style==='research'&&<>
  <AbsoluteFill style={{backgroundImage:'linear-gradient(#3655870a 1px,transparent 1px),linear-gradient(90deg,#3655870a 1px,transparent 1px)',backgroundSize:'36px 36px'}}/>
  <div style={{...xy(100,124,1720,2),background:'#143a6166'}}/>
  {hero&&<svg style={xy(1060,248)} width="740" height="600">
   <path d="M10 0V570H740" fill="none" stroke="#2469a9" strokeWidth="2"/>
   {Array.from({length:10},(_,i)=><path key={i} d={'M'+(i*73+10)+' 560v20'} stroke="#2469a9" strokeWidth="2"/>)}
   {!route&&Array.from({length:4},(_,i)=><polyline key={i} points={Array.from({length:150},(_,k)=>[k*4.8+10,500-i*36-2*k-58*Math.sin(k*.1+i+t*.8)].join(' ')).join(' ')} fill="none" stroke={c} strokeWidth="4" opacity={1-.19*i} strokeDasharray={1400*ease(t)+' 1500'}/>)}
  </svg>}</>}
 {style==='cyberpunk'&&<>
  <AbsoluteFill style={{background:glow('#ac16e075','82% 45%')+','+glow('#0b367e82','12% 5%')}}/>
  <div style={{...xy(-500,490,3100,1200),transform:'perspective(550px) rotateX(64deg)',backgroundImage:'linear-gradient(#e93eb07a 2px,transparent 2px),linear-gradient(90deg,#cd3aff77 2px,transparent 2px)',backgroundPosition:'0 '+p*360+'px',backgroundSize:'130px 90px'}}/>
  {hero&&<div style={{...xy(1180,228,590,590),borderRadius:'100%',background:'linear-gradient(#f9af96,#ff35b4)',maskImage:'repeating-linear-gradient(#000 0 22px,transparent 22px 29px)'}}/>}
 </>}
 {route&&!['developer','cyberpunk'].includes(style)&&<div style={{...xy(0,0),transformOrigin:'1470px 540px',transform:'scale(.79)',opacity:style==='cinematic'?.85:1}}><Trail points={film.points} p={p} c={c}/></div>}
 </>;
}
export function Themed({film,s,p,t,Window,Trail,Logo}) {
 const style=film.style;
 const {bg,fg,accent,face}=styleFor(style);
 const c=film.brand?legible(film.brand,bg,fg):accent;
 const hero=s.layout==='title',end=s.layout==='end',wide=s.layout==='feature';
 const dev=style==='developer',neon=style==='cyberpunk',cine=style==='cinematic',academic=style==='research',pop=style==='startup';
 const light=['minimal','startup','research'].includes(style);
 const a=ease(t/.5);
 const number=String(film.shots.indexOf(s)+1).padStart(2,'0');
 const {lines,width,size}=typography(s,style);
 const font={fontFamily:'"'+face+'","Noto Sans CJK TC",sans-serif',fontWeight:dev||academic||cine?500:pop||neon?700:600,letterSpacing:dev?'-.04em':'-.045em'};
 const left=hero?116:end?160:wide?195:108;
 const top=end?608:wide?144:540-lines.length*size*.55;
 const viewportBox=hero||end?null:viewport(s,style);
 const brand=w=>film.logo?<div style={{filter:light&&film.logoOnLight!=='original'?'brightness(0)':undefined}}><Logo film={film} w={w}/></div>:<div style={{...font,fontSize:Math.min(w*.22,w/Math.max(1,[...film.name].length)),lineHeight:1.02,color:fg,whiteSpace:'nowrap'}}>{film.name}</div>;
 return <AbsoluteFill style={{background:bg,color:fg,overflow:'hidden',...font}}>
 <Art {...{style,t,p,film,s,hero,Trail,c}}/>
 {!end&&<>
   <div style={{...xy(dev?216:106,79),...label,color:fg}}>{dev?'~/'+film.name.toLowerCase()+' / '+(s.label||'demo'):academic?'FIG. '+number+'     '+(s.label||film.name):s.label||film.name}</div>
   <div style={{...xy(102,79,1710),...label,textAlign:'right',color:pop?fg:c}}>{s.tag||film.name}</div>
   <div style={{...xy(105,940,1710),...label,color:fg,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
    {brand(155)}<div style={{display:'flex',alignItems:'center',gap:22}}><div style={{width:120,height:2,background:fg+'40'}}><div style={{width:(p*100)+'%',height:2,background:fg}}/></div>{number}</div>
   </div>
 </>}
 {viewportBox&&<Window {...{s,p,t,c,...viewportBox}} transform={pop?'translateY('+(70*(1-a)-10*Math.sin(p*3.14))+'px) rotate('+(2*(1-a))+'deg)':neon?'translateX('+(t<.12?Math.sin(t*90)*45:0)+'px)':'scale('+(.98+.02*a+.012*p)+')'} border={style!=='research'}/>}
 {end&&<>
  <div style={{...xy(0,375,1920),opacity:a,display:'flex',justifyContent:'center',transform:'scale('+(.92+.08*a+.035*p)+')'}}>{brand(795)}</div>
  <div style={{...xy(0,819,1920),...label,textAlign:'center',letterSpacing:5,opacity:ease((t-.58)/.35)}}>{s.label}</div>
 </>}
 <div style={{...xy(left,top,width),lineHeight:1.09,textAlign:end||wide?'center':'left',whiteSpace:'nowrap',fontSize:size}}>
  {lines.map((line,i)=>{
    const f=ease((t+.03-.115*i-(end?.21:0))/.44);
    const chars=Math.floor(line.length*clamp((t+.03-.16*i)/.49));
    return <div key={i} style={{color:i%2?c:fg,fontStyle:cine&&i%2?'italic':'normal',transform:neon?'skew(-8deg) translateX('+(t<.17?Math.sin(t*101)*48:0)+'px)':'translateY('+(32*(1-f))+'px)',opacity:f,textShadow:neon?'5px 0 #ff22b8,0 0 24px #4fdffd55':'none'}}>
     {dev?<>{line.slice(0,chars)}{chars<line.length&&<span style={{color:c}}>▌</span>}</>:line}
    </div>})}
 </div>
 {neon&&<AbsoluteFill style={{background:'repeating-linear-gradient(transparent 0 4px,#01051422 4px 6px)'}}/>}
 </AbsoluteFill>;
}
