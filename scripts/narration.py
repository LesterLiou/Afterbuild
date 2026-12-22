"""Offline per-shot speech and linked stereo stems."""
from pathlib import Path
from functools import lru_cache
import os, re, json, subprocess, math
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from scipy.ndimage import maximum_filter1d, gaussian_filter1d

MODELS = Path(os.getenv("AFTERBUILD_MODELS", Path(__file__).resolve().parents[1] / ".models"))
VOICES = {"en":"en_US-kathleen-medium", "zh":"zh_CN-chaowen-medium"}
SR = 48000

@lru_cache(maxsize=2)
def load_voice(language):
    import onnxruntime
    onnxruntime.disable_telemetry_events()
    from piper_tts import PiperVoice
    model = MODELS / (VOICES[language] + ".onnx")
    if not model.is_file():
        raise ValueError("Install the optional local voices with scripts/install-voices.py")
    return PiperVoice.load(model)

def chinese_ids(text, table):
    """Use local pinyin dictionaries. No g2pW model downloads during rendering."""
    from pypinyin import lazy_pinyin, Style
    text = text.translate(str.maketrans("0123456789","零一二三四五六七八九"))
    ids = list(table['^'])
    for syllable in lazy_pinyin(text, style=Style.TONE3, neutral_tone_with_five=True, errors=list):
        m = re.fullmatch(r'(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?([aeiouv]+n?g?|er)([1-5])',syllable)
        if m:
            initial,final,tone=m.groups()
            for key in (initial or 'Ø',final,tone):
                if key not in table:
                    raise ValueError("Unsupported Mandarin syllable "+syllable)
                ids.extend(table[key])
        elif syllable in table and syllable not in '_^$':
            ids.extend(table[syllable])
        elif syllable.isalnum():
            raise ValueError('Use Chinese words for mixed-language names in a Mandarin narration line: '+syllable)
        else:
            continue
        ids.extend(table['_'])
    if len(ids)<5:raise ValueError("Empty Mandarin speech cue")
    return ids+table['$']

def speech(text,language):
    v=load_voice(language)
    if language=='zh':
        raw=v.phoneme_ids_to_audio(chinese_ids(text,v.config.phoneme_id_map))
    else:
        chunks=[c.audio_float_array for c in v.synthesize(text)]
        if not chunks:raise ValueError('No phonemes for English cue')
        raw=np.concatenate(chunks)
    active=np.flatnonzero(np.abs(raw)>max(.00001,.01*np.max(np.abs(raw))))
    if not active.size: raise ValueError("Voice synthesis returned silence")
    raw=raw[max(0,active[0]-900):active[-1]+1300]
    return resample_poly(raw,SR,v.config.sample_rate).astype('float32')

def voice_stem(f,n):
    out=np.zeros(n,dtype=np.float32)
    cues=[]
    mode=f.get("voice","off")
    if mode=="off":return out,cues
    if mode not in ("auto","zh","en"):raise ValueError("voice must be auto, en, zh or off")
    for i,s in enumerate(f["shots"]):
        text=s.get('narration',s.get('caption') or ' '.join(s['headline']))
        if not text:continue
        lang=('zh' if re.search('[一-鿿]',text) else 'en') if mode=='auto' else mode
        y=speech(text,lang)
        first=round((s['from']/f['fps']+.075)*SR)
        last=round(((s['from']+s['frames'])/f['fps']-.085)*SR)
        available=last-first
        rate=len(y)/max(available,1)
        if rate>1.45: raise ValueError(f'Shot {i+1} needs shorter narration or a longer hold ({len(y)/SR:.2f}s speech, {available/SR:.2f}s available)')
        if rate>1:
            y=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0','-af',f'atempo={rate*1.025:.6f}','-f','f32le','pipe:1'],input=y.astype('<f4').tobytes()),dtype='<f4')
        if len(y)>available+SR*.03:raise ValueError(f'Shorten narration at shot {i+1}')
        y=y[:available].copy()
        edge=min(400,len(y)//2)
        if not edge:raise ValueError("Empty speech wave")
        y[:edge]*=np.linspace(0,1,edge);y[-edge:]*=np.linspace(1,0,edge)
        y=np.tanh(.205*y/max(.0001,np.sqrt(np.mean(y*y))))
        pos=first+min(int(.12*SR),(available-len(y))//2)
        out[pos:pos+len(y)]=y
        cues.append(dict(shot=i+1,model=VOICES[lang],text=text,start=round(pos/SR,4),
                         end=round((pos+len(y))/SR,4),tempo=round(max(1,rate),3)))
    return out,cues

def duck(y,db=12):
    # 10 ms RMS blocks, look-ahead plus a smooth release.
    if not 0<=db<=30:raise ValueError('duckDb must be 0–30')
    rms=np.sqrt(np.mean(np.pad(y,(0,(-len(y))%480)).reshape(-1,480)**2,axis=1))
    active=maximum_filter1d(np.clip(rms/.045,0,1),size=31,origin=5)
    env=gaussian_filter1d(active,5)
    return 10**(-db*np.interp(np.arange(len(y))/480,np.arange(len(env)),env)/20)

def mixdown(out,f,music,fx,fade,notes):
    vocal,cues=voice_stem(f,len(music))
    envelope=duck(vocal,f.get("duckDb",12))
    bed=music*fade*envelope[:,None]
    effects=fx*fade*np.sqrt(envelope[:,None])
    # Apply the same instantaneous gain to every stem. Adding the PCM tracks
    # reproduces the master within integer rounding, including peak control.
    voice=np.repeat(vocal[:,None],2,axis=1)
    combined=bed+effects+voice
    gain=1.22 if not cues else 1.08
    ratio=np.tanh(gain*combined)/np.where(combined==0,1,combined)
    ratio[combined==0]=gain
    ratio*=min(1,.88/max(.001,np.max(np.abs(combined*ratio))))
    peak=max(float(np.max(np.abs(track*ratio))) for track in (bed,effects,voice))
    ratio*=min(1,.98/max(peak,.001))
    pcm=[np.rint(track*ratio*32767).astype('<i2') for track in (bed,effects,voice)]
    for name,buf in zip(('music','sfx','voice','mix'),[*pcm,np.sum(pcm,axis=0).astype('<i2')]):
        wavfile.write(str(out/(name+'.wav')),SR,buf)
    report=dict(composer=f.get('composer','synth') if not f.get('soundtrack') else 'file',
                melody=notes,voice=cues,duckDb=round(-20*math.log10(min(envelope)),2),
                sampleRate=SR,samples=len(vocal),credit=f.get('credit','Afterbuild local score'))
    (out/'audio.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
