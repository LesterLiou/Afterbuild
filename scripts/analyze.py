"""Tempo grid, high-energy passages and repeated-section candidates."""
import json, sys, subprocess
from pathlib import Path
import numpy as np
from scipy.signal import find_peaks, correlate
from scipy.ndimage import gaussian_filter1d

def analyze(x):
    if len(x)<4*16000 or np.max(np.abs(x))<.001:
        raise ValueError("Use at least four seconds of audible music")
    length=len(x)/16000
    x=x/np.max(np.abs(x))
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(512,512)),1024)[::160]
    window=np.hanning(1024)
    spec=np.concatenate([np.abs(np.fft.rfft(part*window,axis=1))[:,:385].astype('float32')
                         for part in np.array_split(frames,len(frames)//1200+1)])
    power=np.sqrt(np.mean(spec**2,axis=1))
    spectrum=np.log1p(spec)
    flux=np.maximum(0,np.diff(spectrum,axis=0,prepend=spectrum[:1])).mean(axis=1)
    onset=gaussian_filter1d(np.maximum(0,flux-gaussian_filter1d(flux,8)),1.2)
    if onset.max()<.001:raise ValueError('No reliable beat onsets. Set bpm manually.')
    peaks,_=find_peaks(onset,height=onset.max()*.10,distance=14)
    if len(peaks)<4:raise ValueError("Not enough onsets. Set bpm manually.")
    ac=correlate(onset,onset,mode='full',method='fft')[len(onset)-1:]
    ac/=ac[0]
    bpms=np.arange(50,210.01,.1)
    period=6000/bpms
    scores=sum(np.interp(period*k,np.arange(len(ac)),ac,right=0)/k for k in range(1,5))
    # Prefer a supported fundamental over its half-time alias, with a weak tempo prior.
    scores*=np.exp(-.14*np.log(bpms/116)**2)
    best=scores.argmax()
    bpm=round(float(bpms[best]),1)
    # A loud snare every other beat can dominate the autocorrelation. Only
    # promote the octave if the missing half-beats also have real transients.
    if bpm<=85:
        lag=6000/bpm
        supported=np.interp(lag/2,np.arange(len(ac)),ac)
        if supported>.32*ac[round(lag)] and scores[2*best+500]>.62*scores[best]:
            bpm=round(2*bpm,1)
    if abs(bpm-round(bpm))<=.25:bpm=float(round(bpm))
    step=6000/bpm
    phase=max(range(round(step)),key=lambda start:np.mean(np.interp(
        np.arange(start,len(onset),step),np.arange(len(onset)),onset)))
    if phase>step-3:phase=0
    times=np.arange(phase,len(onset),step)
    strength=np.interp(times,np.arange(len(onset)),onset)/onset.max()
    times=times/100
    span=min(length,max(2,4*60/bpm))
    smooth=gaussian_filter1d(power,span*22)
    center=int(smooth.argmax())/100
    climax=round(float(np.clip(center-span/2,0,length-span)),3)
    # Compare beat-synchronous spectral envelopes for repeated, prominent passages.
    bands=np.stack([np.log1p(np.mean(b,axis=1)) for b in np.array_split(spec[:,1:],24,axis=1)],axis=1)
    bb=np.array([bands[round(t*100):round(u*100)].mean(axis=0) for t,u in zip(times,times[1:])])
    repeat=None
    if len(bb)>=16:
        centered=bb-bb.mean(axis=0)
        windows=np.array([centered[i:i+8].ravel() for i in range(len(bb)-7)])
        windows/=np.maximum(1e-6,np.linalg.norm(windows,axis=1,keepdims=True))
        pairs=np.triu(windows@windows.T,k=8)
        energy=np.array([np.linalg.norm(bb[i:i+8]) for i in range(len(windows))])
        pairs[energy<energy.mean()*.95]=0
        i,j=np.unravel_index(pairs.argmax(),pairs.shape)
        if pairs[i,j]>.68:
            repeat={'start':round(float(times[i]),3),'repeat':round(float(times[j]),3),
                    'seconds':round(step*.08,3),'similarity':round(float(pairs[i,j]),3)}
    cuts=[]
    for t,v in zip(times,strength):
        if t>=length:break
        loud=float(smooth[min(len(smooth)-1,round(t*100))]/max(.001,smooth.max()))
        cuts.append({'at':round(float(t),4),'weight':round(.7*float(v)+.3*loud,3)})
    return dict(bpm=bpm,seconds=round(length,4),firstBeat=phase/100,
                confidence=round(float(np.clip(ac[round(step)],0,1)),3),
                climax={'start':climax,'end':round(climax+span,3)},chorusCandidate=repeat,beats=cuts)

if __name__=='__main__':
    file=Path(sys.argv[1]).resolve(strict=True)
    data=subprocess.check_output(['ffmpeg','-v','error','-nostdin','-protocol_whitelist','file,pipe',
        '-i',str(file),'-t','300','-vn','-ac','1','-ar','16000','-f','f32le','pipe:1'])
    print(json.dumps(analyze(np.frombuffer(data,dtype='<f4'))))
