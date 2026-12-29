"""File-based Resolve handoff. No running editor or Studio license required."""
import json, os, shutil, subprocess, sys, tempfile, wave, zipfile
from pathlib import Path
from urllib.parse import unquote, urlparse
import opentimelineio as otio
from opentimelineio import schema as sc, opentime as ot

def ff(*args):
    subprocess.run(['ffmpeg','-v','error','-xerror','-nostdin',*map(str,args)],check=True)

def probe(file):
    result=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',str(file)]))
    return result['streams']

def vid(file):
    return next(s for s in probe(file) if s['codec_type']=='video')

def validate_film(film):
    frame=0
    if film['fps'] not in [24,25,30,48,50,60]:raise ValueError('Use 24, 25, 30, 48, 50 or 60 fps for Resolve')
    for s in film['shots']:
        if s['from']!=frame or not isinstance(s['frames'],int) or s['frames']<1:
            raise ValueError('Missing, overlapping or empty shot')
        frame+=s['frames']
    if frame!=film['duration'] or not frame:raise ValueError('Invalid frame count')

def clip(name,file,at,frames,available,fps):
    def interval(i,n):return ot.TimeRange(ot.RationalTime(i,fps),ot.RationalTime(n,fps))
    ref=sc.ExternalReference(target_url=file.resolve().as_uri(),available_range=interval(0,available))
    return sc.Clip(name=name,source_range=interval(at,frames),media_reference=ref)

def verify(file):
    tl=otio.adapters.read_from_file(str(file))
    count=int(tl.duration().value)
    fps=int(tl.duration().rate)
    tracks=[]
    files=set()
    for track in tl.tracks:
        if track.duration().rescaled_to(fps).value!=count:raise ValueError('Track duration mismatch')
        for c in track:
            uri=c.media_reference.target_url
            files.add(unquote(urlparse(uri).path))
            a,b=c.media_reference.available_range,c.source_range
            if b.start_time<a.start_time or b.end_time_exclusive()>a.end_time_exclusive():
                raise ValueError('Source range outside media')
        tracks.append({'name':track.name,'clips':len(track)})
    if file.suffix=='.otioz':
        with zipfile.ZipFile(file) as z:
            if z.testzip() is not None:raise ValueError('Invalid OTIOZ archive')
            if not all(name in z.namelist() and z.getinfo(name).file_size>0 for name in files):
                raise ValueError('Broken OTIOZ media reference')
    elif not all(Path(name).is_file() for name in files):
        raise ValueError('Relink missing media')
    return {'fps':fps,'frames':count,'tracks':tracks,'media':len(files)}

def export(run,clean=False):
    root=run/'output'
    film=json.loads((root/'timeline.json').read_text())
    validate_film(film)
    fps=film['fps'];frames=film['duration']
    src=root/'promo.mp4'
    video=vid(src)
    if int(video['nb_frames'])!=frames or abs(float(video['duration'])-frames/fps)>.001:
        raise ValueError('Picture and edit do not match. Render the full film again.')
    dest=Path(tempfile.mkdtemp(prefix='resolve-',dir=root))
    media=dest/'media';media.mkdir()
    name=film['name']+(' · clean' if clean else ' · Afterbuild')
    timeline=sc.Timeline(name=name,global_start_time=ot.RationalTime(0,fps))
    picture=sc.Track(name='V1 · Picture',kind=sc.TrackKind.Video)
    timeline.tracks.append(picture)
    codec=['-c:v','dnxhd','-profile:v','dnxhr_sq','-pix_fmt','yuv422p','-threads','4','-an','-map_metadata','-1']
    master=media/'Picture.mov'
    ff('-i',src,'-map','0:v:0',*codec,master)
    def check_video(file,expected):
        v=vid(file)
        if v['codec_name']!='dnxhd' or int(v['nb_frames'])!=expected or (v['width'],v['height'])!=(1920,1080):
            raise ValueError('Invalid DNxHR picture')
        ff('-i',file,'-f','null','-')
    check_video(master,frames)
    for i,s in enumerate(film['shots'],1):
        label=f'{i:02d}  '+(' '.join(s['headline']))
        if clean and s.get('media'):
            path=(run/'media'/s['media']).resolve()
            if path.parent!=(run/'media').resolve():raise ValueError('Expected local media')
            target=media/f'Source-{i:02d}.mov'
            # Keep a small handle at each end when source media permits it.
            rate=float(s['rate'])
            dt=float(s['at'])
            length=float(vid(path)['duration'])
            pre=min(int(.4*fps),int(dt*fps/rate))
            post=max(0,min(int(.4*fps),int((length-dt)*fps/rate)-s['frames']))
            n=s['frames']+pre+post
            vf=f'setpts=(PTS-STARTPTS)/{rate},fps={fps},scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,tpad=stop_mode=clone:stop_duration=0.1'
            ff('-ss',max(0,dt-pre*rate/fps),'-i',path,'-map','0:v:0','-vf',vf,'-frames:v',n,*codec,target)
            check_video(target,n)
            item=clip(label,target,pre,s['frames'],n,fps)
        else:
            item=clip(label,master,s['from'],s['frames'],frames,fps)
        item.metadata['Afterbuild']={'layout':s['layout'],'sourceSeconds':float(s.get('at',0)),'rate':float(s.get('rate',1))}
        picture.append(item)
        timeline.tracks.markers.append(sc.Marker(name=label,marked_range=ot.TimeRange(ot.RationalTime(s['from'],fps),ot.RationalTime(1,fps)),color=sc.MarkerColor.CYAN))
    audio=json.loads((root/'audio.json').read_text()) if (root/'audio.json').exists() else {}
    mastered = (run/'design.json').exists()
    stems = ['mix'] if mastered else (['music','sfx','voice'] if audio.get('voice') else ['music','sfx'])
    for i,stem in enumerate(stems,1):
        file=media/(stem.title()+'.wav')
        ff('-i',root/(stem+'.wav'),'-af','anull' if mastered else 'volume=-2.4dB','-ac','2','-ar','48000','-c:a','pcm_s16le',file)
        with wave.open(str(file)) as w:
            if abs(w.getnframes()-round(frames*48000/fps))>1:raise ValueError('Bad stem length')
        track=sc.Track(name=f'A{i} · {stem.title()}',kind=sc.TrackKind.Audio)
        track.append(clip(stem.title(),file,0,frames,frames,fps))
        timeline.tracks.append(track)
    for ext in ['otio','otioz']:
        filename=dest/('Afterbuild.'+ext)
        otio.adapters.write_to_file(timeline,str(filename))
        report=verify(filename)
        if (report['frames'],report['fps'],report['tracks'][0]['clips'])!=(frames,fps,len(film['shots'])):
            raise ValueError('OTIO round-trip changed the timeline')
    for extra in ['captions.srt','promo-board.jpg']:
        if (root/extra).exists() and (root/extra).stat().st_size:shutil.copy2(root/extra,dest/extra)
    for note in (run/'media').glob('*-MIT.txt'):shutil.copy2(note,dest/note.name)
    report.update(name=name,clean=clean,credit=film.get('credit','Afterbuild local score'),
                  subtitles='captions.srt' if (dest/'captions.srt').exists() else None,
                  note='Import Afterbuild.otioz via File > Import > Timeline. Add the SRT separately at frame 0. Titles and transitions in the composed picture are rendered pixels.')
    (dest/'manifest.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    return {'folder':str(dest),**report}

if __name__=='__main__':
    value=verify(Path(sys.argv[2])) if sys.argv[1]=='verify' else export(Path(sys.argv[2]).resolve(),'--clean' in sys.argv)
    print(json.dumps(value,ensure_ascii=False,indent=2))
