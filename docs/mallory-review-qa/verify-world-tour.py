#!/usr/bin/env python3
"""Fail-closed, offline gate for a genuine, source-verified scroll tour.
Run from repository root: python docs/mallory-review-qa/verify-world-tour.py
The draft is intentionally blocked until real assets and reviewer evidence exist.
"""
import hashlib, json, math, re, subprocess, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[2]
WEB=ROOT/"home-check-preview"
ROUTE=WEB/"neighborhoods/downtown-dallas/index.html"
FILM=WEB/"assets/world-films/downtown-walk-home.mp4"
POSTER=FILM.with_name(FILM.stem+"-poster.webp")
END=FILM.with_name(FILM.stem+"-end.webp")
ATLAS=FILM.with_name(FILM.stem+"-frames")/"manifest.json"
EVIDENCE=FILM.with_name(FILM.stem+"-acceptance.json")
def digest(p):
    h=hashlib.sha256()
    with p.open("rb") as f:
        for buf in iter(lambda:f.read(1<<20),b""): h.update(buf)
    return h.hexdigest()
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.links=[];self.tracks=0;self.src=[];self.styles=[];self.noindex=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get("id"):self.ids.append(a["id"])
        if a.get("href"):self.links.append(a["href"])
        if "data-world-journey" in a:self.tracks+=1
        if a.get("data-film-src"):self.src.append(a["data-film-src"])
        if tag=="meta" and a.get("name")=="robots" and "noindex" in a.get("content",""):self.noindex=True
def check(errors,cond,msg):
    if not cond:errors.append(msg)
def verify():
    errors=[]
    if not ROUTE.is_file():return ["Route missing"]
    html=ROUTE.read_text(encoding="utf-8")
    p=Page();p.feed(html)
    check(errors,p.tracks==1,"Exactly one authored world track required")
    check(errors,p.noindex,"Review must remain noindex")
    check(errors,len(p.ids)==len(set(p.ids)),"Duplicate DOM IDs")
    check(errors,not any(x.startswith("#") and len(x)>1 and x[1:] not in p.ids for x in p.links),"Broken same-page anchor")
    check(errors,"district-storyboards/downtown" not in html and 'id="day-home"' not in html,"Detached picture progression remains")
    check(errors,len(p.src)==1 and (ROUTE.parent/p.src[0]).resolve()==FILM.resolve(),"Film source must point to the approved master")
    try:
        cfg=json.loads(re.search(r'data-world-journey[\s\S]+?<script type="application/json">([\s\S]*?)</script>',html).group(1));stops=cfg["stops"]
        times=[float(s["time"]) for s in stops]
        check(errors,len(stops)==6 and times[0]>=0 and all(math.isfinite(x) for x in times) and all(b>a for a,b in zip(times,times[1:])),"Exactly six ascending actual cue points")
        check(errors,all(not s.get("action") and not s.get("href") for s in stops[:-1]),"Premature sales CTA")
        check(errors,stops[-1].get("action")=="Tour with Mallory" and "area=downtown-dallas" in stops[-1].get("href",""),"Final CTA must carry selected district")
    except Exception as e:
        errors.append("Invalid route cue manifest");times=[]
    for asset in (FILM,POSTER,END,ATLAS,EVIDENCE):
        check(errors,asset.is_file(),f"Required asset missing: {asset.relative_to(WEB)}")
    if not all(x.is_file() for x in (FILM,POSTER,END,ATLAS,EVIDENCE)):return errors
    try:
        probe=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(FILM)],text=True,timeout=30))
        v=next(x for x in probe["streams"] if x["codec_type"]=="video")
        dur=float(probe["format"]["duration"])
        check(errors,v["width"]>=1920 and v["height"]>=1080,"Master below 1080p")
        num,den=map(float,v["avg_frame_rate"].split("/")); fps=num/den if den else 0
        check(errors,23.9<=fps<=30.1,"Master must be 24/25/30 fps")
        check(errors,55<=dur<=70,"Master must contain the full ~60 sec route")
        check(errors,not any(s["codec_type"]=="audio" for s in probe["streams"]),"Master must be silent")
        check(errors,len(times)==6 and times[-1]<dur and dur-times[-1]<=4,"Final cue must land near actual finished hold within runtime")
        # Obvious still/black repeats are mechanically rejected. This is not a substitute for reviewing actual camera translation.
        if len(times)==6 and times[-1]<dur:
            samples=[]
            for t in times:
                frame=subprocess.check_output(["ffmpeg","-v","error","-ss",str(t),"-i",str(FILM),"-frames:v","1","-vf","scale=64:36","-pix_fmt","gray","-f","rawvideo","-"],timeout=15)
                check(errors,len(frame)==64*36 and max(frame,default=0)-min(frame,default=0)>=20,"Blank or missing hold frame")
                samples.append(frame)
            check(errors,all(len(a)==len(b)==64*36 and sum(abs(x-y) for x,y in zip(a,b))/len(a)>=3 for a,b in zip(samples,samples[1:])),"Repeated or nearly identical hold frames; inspect original film")
        # Frame atlas must identify the very same delivered master.
        m=json.loads(ATLAS.read_text(encoding="utf-8"));sha=digest(FILM)
        check(errors,m.get("source_sha256")==sha,"Frame atlas is not bound to exact master")
        check(errors,m.get("version")==1 and isinstance(m.get("fps"),(int,float)) and 1<=m["fps"]<=30,"Invalid frame-atlas version/fps")
        w,h=int(m["frameWidth"]),int(m["frameHeight"]);cols,rows=int(m["columns"]),int(m["rows"])
        check(errors,w>0 and h>0 and w*h<=2500000 and 0<cols*rows<=24,"Invalid atlas dimensions")
        check(errors,abs(m["frames"]/m["fps"]-dur)<=1.0,"Frame atlas duration does not match master")
        from PIL import Image
        expected=0
        for s in m["sheets"]:
            filename=s["file"]
            if not re.fullmatch(r"frames-\d+\.webp",filename):raise ValueError("unsafe frame sheet")
            count=int(s["count"])
            check(errors,s["first"]==expected and 1<=count<=cols*rows,"Missing or overlapping frame sheets");expected+=count
            with Image.open(ATLAS.parent/filename) as im:
                check(errors,im.size==(w*cols,h*rows) and im.format=="WEBP","Frame sheet size or format incorrect")
        check(errors,expected==m["frames"],"Frame atlas coverage incomplete")
        for path in (POSTER,END):
            with Image.open(path) as im:check(errors,im.format=="WEBP" and im.width>=960 and im.height>=540,"Insufficient hold still resolution")
        e=json.loads(EVIDENCE.read_text(encoding="utf-8"))
        check(errors,e.get("master_sha256")==sha,"Reviewer evidence is not bound to this master")
        evidence_keys=("actual_route_verified","aac_facade_roof_plaza_verified","condo_sightline_plausible","spatial_motion_not_zoom","all_joins_reviewed","all_captions_match_painted_hold","desktop_forward_reverse","phone_forward_reverse","iphone_safari_reviewed","reduced_motion_escape","final_context_preserved","no_real_lead_sent")
        check(errors,all(e.get(k) is True for k in evidence_keys),"Independent visual/interaction acceptance evidence incomplete")
        check(errors,isinstance(e.get("reviewer"),str) and bool(e["reviewer"].strip()) and isinstance(e.get("review_date"),str) and bool(e["review_date"]),"Reviewer and date missing")
        check(errors,isinstance(e.get("cue_times"),list) and e["cue_times"]==times,"Review cue timestamps do not match page")
    except Exception as e:
        errors.append("Media/acceptance validation failed: "+type(e).__name__+": "+str(e)[:160])
    return errors
if __name__=="__main__":
    issues=verify()
    if issues:
        print("BLOCKED — DO NOT DEPLOY")
        for issue in issues:print(" - "+issue)
        sys.exit(1)
    print("World tour release gate passed; still requires Josh’s deployment approval.")
