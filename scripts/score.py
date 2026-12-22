"""Local stereo score at the editor's exact beat grid. No samples or API."""
import sys, json, math, subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from narration import mixdown
from melody import generate

def render(folder):
    f=json.loads((folder/'output/timeline.json').read_text())
    sr=48000
    beat=60/f["bpm"]
    n=round(f['duration']/f['fps']*sr)
    length=n/sr
    rng=np.random.default_rng(f.get('seed',37))
    music=np.zeros((n,2))
    fx=np.zeros_like(music)
    tau=np.pi*2
    def time(d):return np.arange(max(1,round(sr*d)))/sr
    def freq(note):return 440*2**((note-69)/12)
    def filt(y,hz,kind='lowpass'):return sosfilt(butter(2,hz,kind,fs=sr,output='sos'),y)
    def env(t,attack=.004,release=.04):
        return np.minimum(1,t/attack)*np.minimum(1,(t[-1]-t)/release)
    def mix(at,y,gain=1,pan=0,layer=music):
        k=round(at*sr); stop=min(k+len(y),n);start=max(k,0)
        if stop<=start:return
        a=y[start-k:stop-k]*gain
        layer[start:stop,0]+=a*math.sqrt(1-pan)
        layer[start:stop,1]+=a*math.sqrt(1+pan)
    def impact(at,scale):
        t=time(1.35)
        sub=np.sin(tau*(39*t+1.3*(1-np.exp(-12*t))))*np.exp(-3.5*t)
        grit=filt(rng.normal(size=len(t)),1100)*np.exp(-4*t)
        mix(at,(.5*sub+.6*grit)*env(t,.002,.15),scale,layer=fx)
    def sweep(at,d=.42):
        t=time(d+.24); a=t/d
        for pan in [-.65,.65]:
            s=filt(rng.normal(size=len(t)),[470,6500],'bandpass')
            arch=np.exp(-np.abs(a-1)*5)
            mix(at-d,(s*.21+.075*np.sin(tau*(155*t+425*t*t/d)))*arch*env(t,.08,.12),.85,pan,fx)
    def click(at,base=1270):
        for j in [0,1]:
            t=time(.09)
            sig=(np.sin(tau*(base+390*j)*t)*.6+rng.normal(size=len(t))*.31)*np.exp(-t*92)
            mix(at+j*.044,sig*env(t,.0005,.016),.23,(-1)**j*.23,fx)
    def kick(at,level=1):
        t=time(.42)
        phase=tau*(48*t+(143/37)*(1-np.exp(-37*t)))
        sig=np.tanh(1.6*np.sin(phase))*np.exp(-10*t)+rng.normal(size=len(t))*.18*np.exp(-t*170)
        mix(at,sig*env(t,.00065,.04),.67*level)
    def snare(at,level=1):
        t=time(.28)
        skin=np.sin(tau*(178*t+1-np.exp(-t*48)))*np.exp(-t*32)
        noise=filt(rng.normal(size=len(t)),[1050,10200],'bandpass')
        snap=sum(np.exp(-np.maximum(t-d,0)*66)*(t>=d) for d in [0,.011,.022])
        mix(at,(.44*skin+noise*(.27*snap+.26*np.exp(-t*12)))*env(t,.001),level*.8)
    def hat(at,opened=False,accent=1):
        t=time(.22 if opened else .07)
        mix(at,filt(rng.normal(size=len(t)),[7000,14800],'bandpass')*np.exp(-(18 if opened else 81)*t)*env(t,.001,.018),.135*accent,rng.uniform(-.55,.55))
    def bass(at,note,d):
        t=time(d)
        p=tau*freq(note)*t
        sig=.68*np.sin(p)+.32*np.sin(2*p)+.21*np.sin(3*p)+.13*np.sin(5*p)+.07*np.sin(7*p)
        y=np.tanh(1.55*sig)*env(t,.005,.026)*np.exp(-t*2.1)
        mix(at,y,.44)
    def arp(at,note,velocity,pan):
        t=time(.57)
        p=tau*freq(note)*t
        s=np.sin(p+.38*np.sin(2*p)*np.exp(-12*t))+.43*np.sin(2.003*p)+.2*np.sin(3*p)+.12*np.sin(4*p)
        y=s*env(t,.004,.08)*np.exp(-8.6*t)
        for j in range(4):mix(at+beat*.75*j,y,velocity*.134*(.36**j),pan*(-1)**j)
    def pad(at,chord,d,vol):
        t=time(d)
        for m in chord:
            for dr,pan in [(-.005,-.68),(.004,.68)]:
                p=tau*freq(m)*t*(1+dr)+rng.uniform(0,tau)
                y=sum(np.sin(k*p)/k for k in range(1,7))
                mix(at,env(t,.11,min(.47,d*.3))*y,vol,pan)
    # Beat-aligned changes of register and texture. The last bar resolves.
    root=f.get('tonic',29)
    drive=f.get('drive',1.0)
    style=f.get('musicStyle',f.get('style','racing'))
    def keys(at,note,decay,pan,level):
        t=time(min(3.2,5/decay))
        p=tau*freq(note)*t
        y=np.sin(p)+.34*np.sin(2.002*p)*np.exp(-4*t)+.17*np.sin(3.007*p)*np.exp(-8*t)
        mix(at,y*np.exp(-decay*t)*env(t,.009,.2),level,pan)
    def strings(at,midi,d):
        t=time(d)
        for i,note in enumerate(midi):
            for detune,pan in [(-.003,-.7),(.004,.7)]:
                phase=tau*freq(note)*t*(1+detune)+.14*np.sin(tau*4.8*t+i)
                harmonics=sum(np.sin(k*phase)/k**1.3 for k in range(1,10))
                mix(at,harmonics*env(t,d*.52,d*.43),.054,pan)
    def alternate(at,notes,bar):
        bassnote=notes[0]
        if style=='minimal':
            pad(at,[m+12 for m in notes[1:4]],beat*5,.014)
            for k,j in enumerate([2,4,1]):
                keys(at+beat*k*1.5,notes[j]+24,2.3,(k-1)*.3,.135)
        elif style=='cinematic':
            strings(at,[bassnote,notes[1]+12,notes[3]+12,notes[4]+12],beat*5)
            keys(at,notes[2]+24,1.5,-.38,.105)
            keys(at+2.5*beat,notes[3]+24,2,.32,.085)
            if not bar%2:impact(at,.54)
        elif style=='developer':
            kick(at,.68);snare(at+beat*2.08,.38)
            for k in [0,.58,1,1.58,2,2.58,3,3.58]:hat(at+k*beat,False,.26)
            bass(at,bassnote,1.68*beat)
            for k in [0,1.58,3]:
                for j in [1,3,4]:keys(at+beat*k,notes[j]+12,3.4,(j-2)*.15,.12)
        elif style=='startup':
            root2=root+[0,7,9,5][bar%4]
            triad=[0,3 if bar%4==2 else 4,7,12]
            for k in [0,1.5,2.5,3.5]:
                bass(at+k*beat,root2,beat*.4)
                for j in triad:keys(at+k*beat,root2+24+j,7,.2,.105)
            for k in range(4):
                (kick if k%2==0 else snare)(at+k*beat,.69)
                hat(at+beat*(k+.5),False,.52)
                arp(at+beat*(k+.5),root2+36+triad[k],.91,-.36)
        elif style=='cyberpunk':
            pad(at,[m+12 for m in notes[1:]],beat*4.6,.045)
            for i in range(8):
                when=at+i*beat/2
                bass(when,bassnote+(12 if i%3==2 else 0),beat*.43)
                if i%2:hat(when,True,.6)
                else:kick(when,.91)
                if i%4==2:snare(when,.8)
                arp(when,notes[[2,3,4,1][i%4]]+24,1.14,(-1)**i*.42)
        elif style=='research':
            pad(at,[m+12 for m in notes[1:4]],beat*4.6,.021)
            for k,j in enumerate([1,3,2,4,2,3]):
                keys(at+beat*k*2/3,notes[j]+24,5,(-1)**k*.45,.092)
            keys(at,bassnote+12,1.45,0,.143)
    bars=math.ceil(f['beats']/4)
    for bar in range(bars):
        at=4*beat*bar
        pos=bar/bars
        block=bar%4
        chord=[[0,7,12,15,19],[-4,3,8,12,15],[-2,5,10,14,17],[-5,2,7,10,14]][block]
        notes=[root+x for x in chord]
        if style!='racing':
            alternate(at,notes if bar!=bars-1 else [root+x for x in [0,7,12,15,19]],bar)
            continue
        if bar==bars-1 and bars>2:
            pad(at,[root+12,root+19,root+27,root+31],2.9*beat,.031)
            for k,m in enumerate([0,7,15,19]):arp(at+k*beat/3,root+24+m,1.1,(k-2)*.19)
            impact(at,.7)
            continue
        pad(at,[notes[j]+12 for j in [1,2,3,4]],4.25*beat,.021 if pos<.33 else .032)
        pattern=[1,3,2,4,1,2,3,0] if block%2==0 else [1,3,4,3,1,2,4,3]
        for i,j in enumerate(pattern):
            if bar==0 and i%2:continue
            arp(at+beat*i/2,notes[j]+24,.68 if i%2 else .97,(-1)**i*.33)
        if bar==0:
            bass(at,root,beat*1.65);kick(at,.9)
            for i in [2,2.5,3,3.5,3.75]:hat(at+i*beat,False,.63)
            continue
        for i in range(4):
            if bar==bars-2 and i>=2:break
            if i%2==0 or pos>=.25:kick(at+i*beat,.94)
            if i%2:snare(at+i*beat,drive*.87)
            hat(at+(i+.5)*beat,pos>.23,drive*.9)
            if i%2 and bar%2:hat(at+(i+.75)*beat,False,.64*drive)
            if i==3 and bar%4==2:
                for j in range(4):snare(at+(3+.25*j)*beat,.23+j*.085)
            if pos<.25:bass(at+(i+.16)*beat,notes[0],beat*.78)
            else:
                bass(at+(i+.17)*beat,notes[0],beat*.48)
                bass(at+(i+.70)*beat,notes[0]+(12 if i%2 else 0),beat*.27)
    for i,shot in enumerate(f['shots']):
        at=shot['from']/f['fps']
        if shot.get('transition') in ['wipe','slide','flash']:
            sweep(at,beat*.75)
        if i==0 or shot.get('impact') or shot['layout']=='end':impact(at,.91)
        if shot.get('cursor'):click(at+(shot['cursor']['t']-shot['at'])/shot['rate'])
        for off in shot.get('ticks',[]):click(at+beat*off,1140+160*off)
    if style!='racing':
        if style=='developer':music=sosfilt(butter(2,4100,fs=sr,output='sos'),music,axis=0)
        music*=.167/max(.001,np.sqrt(np.mean(music**2)))
        fx*=dict(minimal=.22,research=.32,developer=.54,cinematic=.84).get(style,.82)
    if f.get("soundtrack"):
        filename=folder/'media'/Path(f['soundtrack']).name
        if not f.get('credit'):raise ValueError('Include a source/rights note for your track.')
        data=subprocess.check_output(['ffmpeg','-loglevel','error','-nostdin','-ss',str(f.get('downbeat',0)),'-i',str(filename),'-t',str(length),'-ar',str(sr),'-ac','2','-f','f32le','-'])
        custom=np.frombuffer(data,dtype='<f4').reshape(-1,2)
        if len(custom)+sr*.01<n:raise ValueError('Track too short')
        music[:]=0
        music[:min(n,len(custom))]=custom[:n]*.185/max(.001,np.sqrt((custom**2).mean()))
    fade=env(time(length),.007,.44)[:,None]
    notes=[]
    if f.get('composer')=='neural' and not f.get('soundtrack'):
        notes=generate(f)
        music*=.80
        for i,event in enumerate(notes):
            keys(event['beat']*beat,event['midi'],3.6,.14*(-1)**i,.115)
    mixdown(folder/'output',f,music,fx,fade,notes)

if __name__=='__main__':render(Path(sys.argv[1]))
