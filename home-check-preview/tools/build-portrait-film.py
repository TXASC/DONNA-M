#!/usr/bin/env python3
"""Build a reversible, native-height portrait atlas from an existing CFR film.

No generated frames, no motion interpolation, no zoom, and no upscaling.
Every moving tile and held stop is cropped from the same decoded source frame.
The tool reads only the supplied film, and writes only the supplied output folder.
"""
import argparse, hashlib, io, json, math, subprocess
from fractions import Fraction
from pathlib import Path
from PIL import Image

def probe(path):
    cmd=['ffprobe','-v','error','-select_streams','v:0','-count_frames','-show_entries',
         'stream=width,height,r_frame_rate,avg_frame_rate,nb_read_frames,duration','-of','json',str(path)]
    s=json.loads(subprocess.check_output(cmd))['streams'][0]
    rate=Fraction(s['avg_frame_rate'])
    if rate != Fraction(s['r_frame_rate']): raise ValueError('Variable-rate source: render a CFR master first.')
    if not s.get('nb_read_frames') or int(s['nb_read_frames'])<2: raise ValueError('At least 2 decoded source frames required.')
    return int(s['width']),int(s['height']),rate,int(s['nb_read_frames'])

def nearest(t,rate,total):
    return max(0,min(total-1,math.floor(t*float(rate)+.5)))

def crop_left(center, w, cw):
    return min(w-cw,max(0,math.floor(center*w-cw/2+.5)))

def encode(image, path, quality):
    image.save(path,'WEBP',quality=quality,method=6)
    return path.stat().st_size

def build(path,out,stops,rate_out,focal,width,quality,hold_quality,max_bytes,safe_aspect):
    w,h,source_rate,total=probe(path)
    if not 0<rate_out<=float(source_rate): raise ValueError('Output fps must be positive and no greater than source fps.')
    if width<=0 or width>w or h>2160 or width*h>2_500_000: raise ValueError('Invalid native portrait size; no upscaling.')
    if not stops or len(stops)<2: raise ValueError('Supply two or more actual stop times.')
    times=[float(s['time']) for s in stops]
    if times[0]<0 or any(b<=a for a,b in zip(times,times[1:])) or times[-1]>total/float(source_rate)+.0001: raise ValueError('Stop times must be increasing and in source duration.')
    centers=[float(s.get('focalX',focal)) for s in stops]
    if any(not 0<=c<=1 for c in centers): raise ValueError('focalX must be normalized [0,1].')
    source_stop=[nearest(t,source_rate,total) for t in times]
    if len(set(source_stop))!=len(source_stop):raise ValueError('Two stops select the same decoded source frame.')
    # A single crop path: fixed if all focalX values agree; smooth ease between authored focal stops otherwise.
    def center_at(frame):
        if frame<=source_stop[0]:return centers[0]
        if frame>=source_stop[-1]:return centers[-1]
        i=next(k for k in range(len(source_stop)-1) if source_stop[k]<=frame<=source_stop[k+1])
        p=(frame-source_stop[i])/(source_stop[i+1]-source_stop[i]); p=p*p*(3-2*p)
        return centers[i]+(centers[i+1]-centers[i])*p
    for i,s in enumerate(stops):
        if 'safeX' in s:
            lo,hi=map(float,s['safeX']); left=crop_left(centers[i],w,width)
            # Guarantee the interval within the center-cropped visible area even on the narrowest target phone.
            visible=min(width,h*safe_aspect); center=left+width/2
            if not 0<=lo<=hi<=1 or lo*w<center-visible/2 or hi*w>center+visible/2:
                raise ValueError(f'Stop {i} focal landmark safeX would fall outside the narrow phone view.')
    start,end=source_stop[0],source_stop[-1]
    frame_indices=set(source_stop)
    samples=math.floor((end-start)*rate_out/float(source_rate))
    for k in range(samples+1):frame_indices.add(nearest(start/float(source_rate)+k/rate_out,source_rate,total))
    frame_indices=sorted(i for i in frame_indices if start<=i<=end)
    lookup={f:i for i,f in enumerate(frame_indices)}
    out.mkdir(parents=True,exist_ok=True)
    if any(out.iterdir()): raise ValueError('Output folder must be empty, to prevent stale atlas chunks.')
    cols,rows=2,2
    cap=cols*rows
    sheets=[];holds=[];crop_x=[];sheet=None;sheet_count=0;sheet_first=0;source_n=0
    target=set(frame_indices); stop_by_frame={v:i for i,v in enumerate(source_stop)}
    cmd=['ffmpeg','-v','error','-i',str(path),'-map','0:v:0','-an','-sn','-dn','-vsync','0','-f','rawvideo','-pix_fmt','rgb24','pipe:1']
    process=subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    try:
        for source_n in range(end+1):
            data=process.stdout.read(w*h*3)
            if len(data)!=w*h*3:raise ValueError(f'Source ended before decoded frame {source_n}.')
            if source_n not in target:continue
            index=lookup[source_n];left=crop_left(center_at(source_n),w,width);crop_x.append(left)
            full=Image.frombytes('RGB',(w,h),data)
            frame=full.crop((left,0,left+width,h))
            if sheet is None:sheet=Image.new('RGB',(width*cols,h*rows));sheet_first=index;sheet_count=0
            j=sheet_count;sheet.paste(frame,((j%cols)*width,(j//cols)*h));sheet_count+=1
            if source_n in stop_by_frame:
                k=stop_by_frame[source_n];fn=f'hold-{k:02}.webp';size=encode(frame,out/fn,hold_quality)
                holds.append({'stop':k,'time':times[k],'frame':index,'file':fn,'bytes':size,'sourceFrame':source_n,'sourceTime':source_n/float(source_rate),'cropX':left})
            if sheet_count==cap or index==len(frame_indices)-1:
                fn=f'frames-{len(sheets):03}.webp';size=encode(sheet,out/fn,quality)
                if size>max_bytes:raise ValueError(f'{fn} exceeds {max_bytes} bytes ({size}); choose fewer pixels/frames consciously, do not silently degrade.')
                sheets.append({'first':sheet_first,'count':sheet_count,'file':fn,'bytes':size});sheet=None
    finally:
        process.stdout.close()
        if process.poll() is None:process.terminate()
        process.communicate(timeout=15)
    if len(holds)!=len(stops) or len(crop_x)!=len(frame_indices):raise ValueError('Incomplete portrait frame or stop set.')
    manifest={'version':2,'orientation':'portrait','fps':rate_out,'sourceFps':float(source_rate),'sourceWidth':w,'sourceHeight':h,'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
              'frames':len(frame_indices),'frameWidth':width,'frameHeight':h,'columns':cols,'rows':rows,
              'frameTimes':[f/float(source_rate) for f in frame_indices], 'sourceFrames':frame_indices,'cropX':crop_x,
              'sheets':sheets,'holds':holds,'initialPoster':holds[0]['file'],'lastHold':holds[-1]['file'],'safeAspect':safe_aspect}
    (out/'manifest.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
    print(json.dumps({'source':[w,h,float(source_rate),total],'portrait':[width,h],'frames':len(frame_indices),'sheets':len(sheets),'holds':len(holds),'firstPosterBytes':holds[0]['bytes'],'lastHoldBytes':holds[-1]['bytes'],'maxSheetBytes':max(x['bytes'] for x in sheets),'totalBytes':sum(x['bytes'] for x in sheets+holds),'estimatedDecodedCacheBytes':width*h*4*(2*cols*rows+3)},indent=2))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input',required=True,type=Path);p.add_argument('--out',required=True,type=Path)
    p.add_argument('--stops',required=True,type=Path,help='JSON array of {time,focalX?,safeX?}, or object with stops.')
    p.add_argument('--fps',type=float,default=12);p.add_argument('--focal',type=float,default=.5)
    p.add_argument('--width',type=int,default=608);p.add_argument('--quality',type=int,default=85)
    p.add_argument('--hold-quality',type=int,default=94);p.add_argument('--max-sheet-bytes',type=int,default=550000)
    p.add_argument('--safe-aspect',type=float,default=.43)
    a=p.parse_args();s=json.loads(a.stops.read_text());s=s.get('stops',[]) if isinstance(s,dict) else s
    build(a.input,a.out,s,a.fps,a.focal,a.width,a.quality,a.hold_quality,a.max_sheet_bytes,a.safe_aspect)
if __name__=='__main__':main()
