import {Themed} from './themes.jsx';
import {styleFor,crop,viewport} from './styles.mjs';
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, useCurrentFrame, useVideoConfig, Sequence, OffthreadVideo, Img, staticFile} from 'remotion';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';

const ink='#080a0f', paper='#f4f4ef', mono='"IBM Plex Mono",monospace', display='"Barlow Condensed","Noto Sans CJK TC",sans-serif';
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**4;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const lerp=(a,b,t)=>a+(b-a)*t;
const pos=(x,y,w,h)=>({position:'absolute',left:x,top:y,width:w,height:h});
const italic={fontFamily:display,fontWeight:800,fontStyle:'italic',whiteSpace:'nowrap',lineHeight:.94,letterSpacing:'-.018em'};
const micro={fontFamily:mono,fontWeight:500,whiteSpace:'pre',fontSize:23,letterSpacing:2};
const grid={backgroundImage:'radial-gradient(#7d899544 1.2px, transparent 1.4px)',backgroundSize:'28px 28px'};
const red='#ff4436';
function Logo({film,w}) {
 return film.logo?<Img src={staticFile(film.logo)} style={{width:w,maxHeight:w>600?213:70,objectFit:'contain',display:'block'}}/>:<div style={{...italic,fontSize:Math.min(w/3.5,w/(film.name.length*.52)),color:paper}}>{film.name}</div>;
}
function Stripes({color,n=3}){
 return <div style={{display:'flex',gap:6,transform:'skew(-24deg)'}}>{Array.from({length:n},(_,i)=><div key={i} style={{width:13,height:25,opacity:.24+.76*(i+1)/n,background:color}}/>)}</div>
}
function Frame({film,s,c}){
 return <>{(film.logo||s.headline.join(' ')!==film.name)&&<div style={pos(90,68)}><Logo film={film} w={190}/></div>}
  <div style={{...pos(0,72,1820),...micro,display:'flex',justifyContent:'flex-end',alignItems:'center',gap:27}}>{s.tag}<Stripes color={c}/></div>
  </>;
}
function Words({text,x,y,t,size,c,delay=0,style={}}){
 const a=ease((t-delay+.06)/.36);
 return <div style={{...pos(x,y),...italic,fontSize:size,color:c,transform:'translateX('+(-138*(1-a))+'px)',opacity:a,clipPath:'inset(-22% '+((1-a)*104-5)+'% -35% -9%)',...style}}>{text}</div>
}
function Trail({points,p,c}){
 const xx=points.map(a=>a[0]), yy=points.map(a=>a[1]);
 const x0=Math.min(...xx), y0=Math.min(...yy);
 const k=960/(Math.max(...xx)-x0);
 const ps=points.map(([x,y])=>[(x-x0)*k,(y-y0)*k]);
 const d='M'+ps.map(q=>q.map(x=>x.toFixed(1)).join(' ')).join('L')+'Z';
 const travel=(p*1.02+.05)%1;
 const a=ps[Math.floor(travel*ps.length)];
 return <svg width="1330" height="900" style={{...pos(785,120),overflow:'visible',transform:'rotate(-12deg) scale('+(.86-p*.076)+') translateX('+(56*(1-p))+'px)'}}>
 <g transform="translate(188 210)" strokeLinejoin="round" strokeLinecap="round" fill="none">
 {Array.from({length:9},(_,i)=><path key={i} d={d} transform={'translate(0 '+((8-i)*7)+')'} stroke={i===0?c:'#303641'} strokeWidth={i===0?4:1.6} opacity={i===0?.58:.9}/>)}
 <path d={d} stroke="#636976" strokeWidth="28"/><path d={d} stroke="#161b24" strokeWidth="25"/>
 <path d={d} stroke="#818795" strokeWidth="1.3" strokeDasharray="8 10"/>
 {[.3,.17,.08].map((amount,i)=><path key={i} d={d} pathLength={1} stroke={c} strokeWidth={7+i*3} strokeDasharray={amount+' '+(1-amount)} strokeDashoffset={amount-travel} opacity={[.38,.65,1][i]}/>)}
 <g transform={'translate('+a.join(' ')+')'}><circle r={42} fill={c} opacity=".15"/><circle r="22" fill={c}/><circle r="11" fill="#fff"/></g></g>
 </svg>
}
function Flow({c,t}){
 return <svg width="1920" height="1080" style={pos(0,0)}>{Array.from({length:32},(_,i)=>{
 const shift=Math.sin(i*.1+t*1.9)*72;
 const d='M-10 '+(925+i*6)+' H'+(990+shift)+' L'+(1380+shift)+' '+(165+i*9)+' H'+(1560+shift)+' L'+(1890+shift)+' '+(705+i*7)+' H2200';
 return <path key={i} d={d} stroke={i===0?paper:c} opacity={i===0?.84:1-i/36} fill="none" strokeWidth={i===0?5:2.4}/>;
 })}</svg>
}
function Title({s,film,t,c,p}){
 const size=s.size||Math.min(190,...s.headline.map(line=>fit(line,1160)));
 return <>
 <AbsoluteFill style={{...grid,maskImage:'linear-gradient(90deg,#0001,#000)'}}/>
 <AbsoluteFill style={{background:'radial-gradient(ellipse at 85% 55%,'+c+'27,transparent 52%)'}}/>
 {s.art==='route'&&film.points?<Trail points={film.points} p={p} c={c}/>:<Flow t={t} c={c}/>}
 <AbsoluteFill style={{background:'linear-gradient(90deg,#080a0f90,#080a0fa0 40%,transparent 73%)'}}/>
 <div style={{transform:'translateX('+(p*24)+'px)'}}>
 {s.headline.map((line,i)=><Words key={i} t={t} x={90} y={477-size*(s.headline.length-1)*.44+i*size*.9} text={line} size={size} delay={i*.22} c={i===0?paper:c}/>)}
 </div>
 {s.label&&s.label!==film.name&&<div style={{...pos(100,s.art==="traces"?840:935),...micro,display:'flex',alignItems:'center',gap:22}}><div style={{width:86*ease(t*3),height:4,background:c}}/>{s.label}</div>}
 <Frame film={film} s={s} c={c}/>
 </>
}
const fit=(line,width)=>Math.floor(width/[...line].reduce((n,ch)=>n+(/[^\x00-\xff]/.test(ch)?1.04:.57),0));
function Window({s,p,t,c,x,y,w,h,transform,border=true}){
 const {fps}=useVideoConfig();
 const {scale,sx,sy}=crop(s,p,w,h);
 const cursor=s.cursor, dif=cursor?t-(cursor.t-s.at)/s.rate:0;
 return <div style={{...pos(x,y,w,h),transform,background:ink,overflow:'hidden',borderRadius:border?23:0,boxShadow:border?'0 36px 70px #0008,0 0 0 2px #626e7e77':'none'}}>
  <OffthreadVideo muted src={staticFile(s.media)} trimBefore={Math.round(s.at*fps)} playbackRate={s.rate} style={{...pos(sx,sy,scale,scale/s.ratio),display:'block',maxWidth:'none'}}/>
  {s.focus&&<svg style={{...pos(0,0,w,h),opacity:ease((p-.16)*4)}}>
   <circle cx={s.focus[0]*w} cy={s.focus[1]*h} r={w*(s.focus[2]||.06)*(1.52-.52*ease((p-.16)*3))} fill={c+'10'} stroke={c} strokeWidth={4}/>
   <circle cx={s.focus[0]*w} cy={s.focus[1]*h} r={w*(s.focus[2]||.06)*(1.05+.43*((p*2)%1))} fill="none" opacity={1-(p*2)%1} stroke={c} strokeWidth={2}/>
  </svg>}
  {cursor&&dif>-.65&&dif<.36&&<div style={{...pos(sx+cursor.x*scale,sy+cursor.y*scale/s.ratio),opacity:clamp((.32-dif)*7)}}>
   {dif>0&&<div style={{...pos(-56,-56,112,112),transform:'scale('+(.22+dif*3.5)+')',border:'4px solid white',borderRadius:'100%',opacity:1-dif*3}}/>}
   <svg width="55" height="64" viewBox="0 0 55 64" style={{filter:'drop-shadow(0 4px 7px #0009)',transform:'translate('+(-280*(1-ease((dif+.63)/.62)))+'px,'+(200*(1-ease((dif+.63)/.62)))+'px)'}}><path d="M4 4L46 35L28 37L19 54Z" fill="#fff" stroke="#101318" strokeWidth="3" strokeLinejoin="round"/></svg>
  </div>}
 </div>;
}
function Split({film,s,t,p,c}){
 const a=ease(t/.54);
 return <>
 <AbsoluteFill style={{background:paper}}/>
 <Window {...{s,p,t,c}} x={503} y={-244} w={1620} h={1610} transform={'rotate(-8deg) translateX('+(130*(1-a))+'px)'} border={false}/>
 <div style={{...pos(-15,0,843,1080),background:c,clipPath:'polygon(0 0,100% 0,75% 100%,0 100%)'}}/>
 <div style={{...pos(90,76),color:ink,...micro,display:'flex',gap:24,alignItems:'center'}}><Stripes color={ink}/>{s.tag}</div>
 <Words t={t} text={s.headline[0]} x={72} y={175} size={s.bigSize||480} c={ink}/>
 <Words t={t} text={s.headline[1]} x={85} y={633} size={s.size||124} delay={.13} c={paper}/>
 <div style={{...pos(97,926),...micro,color:ink,fontSize:32}}>{s.label}</div>
 </>
}
function Demo({film,s,t,p,c}){
 const a=ease(t/.48);
 const detail=s.layout==='detail';
 const title=s.headline.join(' ');
 const label=s.label!==film.name?s.label:'';
 const placeholder=s.headline.length===1&&title===s.placeholder;
 const {w,h}=viewport(s,film.style);
 if(detail) return <>
  <AbsoluteFill style={{...grid,opacity:.54}}/>
  <div style={{...pos(0,0,1920,1080),background:'radial-gradient(ellipse at 78% 42%,'+c+'21,transparent 60%)'}}/>
  <div style={{...pos(0,0,1920,1080),background:c,clipPath:'polygon(88% 0,100% 0,100% 100%,72% 100%)',opacity:.16}}/>
  <Frame {...{film,s,c}}/>
  {label&&<div style={{...pos(93,300),...micro,color:c,display:'flex',alignItems:'center',gap:15}}><div style={{height:4,width:50,background:c}}/>{label}</div>}
  {!placeholder&&(s.headline.length>1?s.headline:s.headline[0].split(' ')).map((word,i,words)=><Words key={i} x={84} y={370+i*(words.length>2?125:160)} text={word} c={i===words.length-1?c:paper} size={s.size||Math.min(175,fit(word,640),words.length>2?130:190)} t={t} delay={i*.082}/>)}
  <Window {...{s,p,t,c}} x={1270-w/2} y={540-h/2} w={w} h={h} transform={'perspective(3500px) rotateY('+(-5+4*p)+'deg) translateX('+(85*(1-a))+'px)'}/>
 </>;
 return <>
 <AbsoluteFill style={{background:'radial-gradient(ellipse at 57% 70%,#2b3444 0%,#10141c 55%,#080a0f 95%)'}}/>
 <AbsoluteFill style={{...grid,opacity:.44}}/>
 <div style={{...pos(0,0,1920,1080),clipPath:'polygon(83% 0,85% 0,60% 100%,58% 100%)',background:c,opacity:.15}}/>
 {!placeholder&&<Words text={title} x={125} y={64} t={t} size={Math.min(117,fit(title,label?1170:1520))} c={paper}/>}
 <div style={{...pos(0,119,1787),...micro,display:'flex',gap:23,alignItems:'center',justifyContent:'flex-end'}}><Stripes color={c}/>{label}</div>
 <Window {...{s,p,t,c}} x={960-w/2} y={556-h/2} w={w} h={h} transform={'translateY('+(80*(1-a))+'px) scale('+(1-.047*(1-a)+.024*p)+')'}/>
 <div style={{...pos(132,961),...micro,color:'#cfd4de'}}>{s.tag}</div>
 <div style={pos(1620,958)}><Logo film={film} w={169}/></div>
 </>
}
function Outro({s,t,p,film,c}){
 const a=ease(t/.55);
 return <>
 <AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 50%,'+c+'18,transparent 68%)'}}/>
 <AbsoluteFill style={{...grid,opacity:.46,maskImage:'linear-gradient(100deg,black,#0001,black)'}}/>
 {[-1,1].map(j=><div key={j} style={{...pos(950+j*(820+150*p),-100,26,1380),transform:'skew(-19deg)',background:c,boxShadow:'45px 0 '+c+'80,90px 0 '+c+'40'}}/>)}
 <div style={{...pos(465,345,990),transform:'translateX('+(-200*(1-a))+'px) scale('+(1+.035*p)+')',clipPath:'inset(0 '+((1-a)*100)+'% 0 0)'}}><Logo film={film} w={990}/></div>
 {(film.logo||s.headline[0]!==film.name)&&<div style={{...pos(0,601,1920),fontFamily:display,fontWeight:700,fontSize:Math.min(78,fit(s.headline[0],1600)),textAlign:'center',opacity:ease((t-.45)/.38),transform:'translateY('+(38*(1-ease((t-.45)/.38)))+'px)'}}>{s.headline[0]}</div>}
 <div style={{...pos(0,858,1920),...micro,letterSpacing:5,textAlign:'center',opacity:ease((t-.8)/.4)}}>{s.label}</div></>;
}
function Shot({film,s}){
 const f=useCurrentFrame(),t=f/film.fps,p=f/(s.frames-1),c=s.color||film.brand||film.color||red;
 if(film.style&&film.style!=='racing')return <Themed {...{s,p,t,film,Window,Logo,Trail}}/>;
 const Body={feature:Demo,detail:Demo,title:Title,split:Split,end:Outro}[s.layout];
 return <AbsoluteFill style={{backgroundColor:ink,color:paper,overflow:'hidden'}}><Body {...{film,s,c,t,p}}/></AbsoluteFill>;
}
function Film({film}){
 const f=useCurrentFrame();
 return <AbsoluteFill style={{background:ink}}>
  {film.shots.map(s=><Sequence key={s.from} from={s.from} durationInFrames={s.frames}><Shot film={film} s={s}/></Sequence>)}
  {film.shots.map(s=>{
   const q=(f-s.from)*30/film.fps;
   if(!s.transition||s.transition==='cut'||q< -7||q>7)return null;
   const {bg,accent}=styleFor(film.style);
   if(s.transition==='fade')return <AbsoluteFill key={s.from} style={{background:bg,opacity:1-Math.abs(q)/7}}/>;
   if(s.transition==='scan'||s.transition==='glitch'){
    const glitch=s.transition==='glitch';
    const rows=glitch?15:1;
    return <AbsoluteFill key={s.from}>{Array.from({length:rows},(_,i)=><div key={i} style={{...pos(0,i*1080/rows,1920,1080/rows+1),background:glitch&&i%2?'#ff32bc':bg,borderTop:'6px solid '+accent,transform:glitch?'translateX('+(q*(.12+.09*(i%3))*1920)+'px)':'translateY('+q*220+'px)'}}/>)}</AbsoluteFill>
   }
   if(s.transition==='flash')return <AbsoluteFill key={s.from} style={{background:paper,opacity:.69*clamp(1-Math.abs(q)/3)}}/>;
   const x=lerp(-2360,2190,smooth((q+7)/14));
   return <div key={s.from} style={{...pos(x,-10,2310,1100),background:s.transition==='wipe'?film.brand||film.color||red:film.style==='startup'?accent:paper,transform:'skew(-15deg)',boxShadow:'62px 0 '+ink+',78px 0 '+paper}}/>;
  })}
  <AbsoluteFill style={{background:ink,opacity:1-clamp((film.duration-f-1)/(.28*film.fps))}}/>
 </AbsoluteFill>;
}
function Root(){return <Composition id="Promo" component={Film} width={1920} height={1080} fps={30} durationInFrames={720} calculateMetadata={({props})=>({durationInFrames:props.film.duration,fps:props.film.fps})}/>;}
registerRoot(Root);
