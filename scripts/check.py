"""Check timeline, decodability, LUFS, silent or blank shots and length."""
from pathlib import Path
import json,re,subprocess,sys
from fractions import Fraction
root=Path(sys.argv[1])/'output'
base=sys.argv[2] if len(sys.argv)>2 else 'promo'
file=root/(base+'.mp4')
tl=json.loads((root/'timeline.json').read_text())
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams','-show_format',str(file)]))
v,a=[next(s for s in probe['streams'] if s['codec_type']==name) for name in ('video','audio')]
expected=(1920,1080) if base!='preview' else (960,540)
secs=tl['duration']/tl['fps']
issues=[]
if (v['width'],v['height'])!=expected: issues.append('size')
if Fraction(v['avg_frame_rate'])!=tl['fps'] or int(v['nb_frames'])!=tl['duration']: issues.append('frame rate/count')
if abs(float(a['duration'])-secs)>.05 or abs(float(v['duration'])-secs)>.001:issues.append('duration')
if int(a['channels'])!=2 or a['codec_name']!='aac' or v['codec_name']!='h264':issues.append('format')
r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-xerror','-i',str(file),'-vf','blackdetect=d=0.4:pix_th=0.045','-af','silencedetect=n=-60dB:d=1,ebur128=peak=true','-f','null','-'],stderr=subprocess.PIPE,text=True,check=True)
if 'black_start:' in r.stderr:issues.append('black interval')
if 'silence_start:' in r.stderr:issues.append('silent interval')
peaks=re.findall(r'Peak:\s+([-\d.]+) dBFS',r.stderr)
peak=float(peaks[-1]) if peaks else None
lufs=float(re.findall(r'I:\s+([-\d.]+) LUFS',r.stderr)[-1])
if peak is None or peak>-.3 or not -22<lufs<-8:issues.append('mix level')
report={'file':file.name,'dimensions':expected,'fps':tl['fps'],'frames':int(v['nb_frames']),'seconds':secs,'LUFS':lufs,'true_peak_dB':peak,'issues':issues}
print(json.dumps(report,ensure_ascii=False))
(root/(base+'-qc.json')).write_text(json.dumps(report,indent=2))
if issues:sys.exit(1)
