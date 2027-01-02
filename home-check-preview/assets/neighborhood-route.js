/* Scroll film: a single normalized page coordinate drives chapter, progress and media target.
   Mobile uses original decoded atlas frames on demand; desktop seeks source video.
   All source attribution stays intact. Never load the MP4 on a frames-mode page. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=x=>Math.max(0,Math.min(1,x));
// Piecewise monotone, camera-motion-weighted timeline. No internal scroll holds.
const motion=new URLSearchParams(location.search).get('motion');
const touch=matchMedia('(max-width: 700px), (pointer: coarse)').matches||motion==='frames'||motion==='portrait';
const reducedPreference=matchMedia('(prefers-reduced-motion: reduce)');
function interp(value,curve,from,to){let lo=0,hi=curve.length-1;if(value<=curve[0][from])return curve[0][to];if(value>=curve[hi][from])return curve[hi][to];while(hi-lo>1){const mid=(lo+hi)>>1;if(curve[mid][from]<=value)lo=mid;else hi=mid}const a=curve[lo],b=curve[hi],u=(value-a[from])/(b[from]-a[from]);return a[to]+(b[to]-a[to])*u}
function routeCurve(cfg,stops){const c=cfg.motionCurve;if(Array.isArray(c)&&c.length>=2&&c[0][0]===0&&c[c.length-1][0]===1&&Math.abs(c[0][1]-stops[0].time)<.01&&Math.abs(c[c.length-1][1]-stops[stops.length-1].time)<.01&&c.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&(!i||(p[0]>c[i-1][0]&&p[1]>c[i-1][1]))))return c;return [[0,stops[0].time],[1,stops[stops.length-1].time]]}
function mapping(p,stops,curve){let time=interp(clamp(p),curve,0,1);let i=0;while(i<stops.length-2&&time>stops[i+1].time)i++;const b=clamp((time-stops[i].time)/(stops[i+1].time-stops[i].time)),index=b>=.5?i+1:i;const exact=Math.abs(clamp(p)-interp(stops[index].time,curve,1,0))<1e-7;if(exact)time=stops[index].time;return{time,index,from:i,fraction:b,travelling:!exact}}
function install(track){
 const stage=$('.cinema-stage',track);if(!stage)return;
 const video=$('.walk-film',stage),copy=$('.cinema-copy',stage),viewport=$('.cinema-viewport',stage),poster=$('.walk-poster',stage),status=$('[data-film-status]',stage);
 if(!video||!copy||!viewport)return;let cfg;try{cfg=JSON.parse($('script[type="application/json"]',track).textContent)}catch{return}
 const stops=cfg.stops;if(!Array.isArray(stops)||stops.length<2||stops.some((s,i)=>!Number.isFinite(s.time)||(i&&s.time<stops[i-1].time)))return;
 const curve=routeCurve(cfg,stops),closingTime=Math.min(stops[stops.length-1].time,Math.max(stops[stops.length-2].time,Number(cfg.closingTime)||stops[stops.length-1].time));
 const strict=track.hasAttribute('data-world-journey');
 const portrait=!!cfg.mobileAtlas&&(motion==='portrait'||(touch&&matchMedia('(orientation: portrait)').matches));
 if(portrait)stage.dataset.portrait='true';
 const source=video.dataset.filmSrc||video.getAttribute('src'),credit='Photo-referenced illustration';
 const nav=$$('.chapter-nav button',stage),title=$('.step-title',stage),intro=$('.step-intro',stage),tip=$('.step-tip',stage),action=$('.step-action',stage),initial=$('[data-home-initial]',stage),secondary=$('[data-home-secondary]',stage),bar=$('.cinema-progress i',stage);
 let reduced=reducedPreference.matches,progress=0,displayProgress=0,lastDraw=0,directJump=false,jumpLock=null,idx=-1,active=false,started=false,mode=portrait||motion==='frames'?'frames':'video',ready=false,failed=false,raf=0,lastTarget=0,direction=1,desiredTime=stops[0].time,frameRenderer=null,metadataTimer=0,nativePainted=false;
 track.style.setProperty('--scene-count',stops.length);stage.dataset.renderer='poster';stage.dataset.progress='0';
 video.preload='none';video.muted=true;video.pause();
 let desktopHold=null,desktopHoldLoaded=false;
 function prepareDesktopHold(){if(!cfg.desktopLastHold||desktopHold)return;desktopHold=new Image();desktopHold.className='desktop-endpoint';desktopHold.alt='';desktopHold.setAttribute('aria-hidden','true');desktopHold.hidden=true;desktopHold.decoding='async';desktopHold.onload=()=>{desktopHoldLoaded=true;request()};desktopHold.src=cfg.desktopLastHold;viewport.insertBefore(desktopHold,video.nextSibling)}
 const focusInput=()=>copy.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||'');
 const focusOwned=()=>copy.contains(document.activeElement);
 let loadingTimer=0;
 const note=t=>{
  if(!status)return;
  if(t.startsWith('Loading scene')){
   if(!loadingTimer)loadingTimer=setTimeout(()=>{loadingTimer=0;if(status.textContent!==t)status.textContent=t},450);
   return;
  }
  if(loadingTimer){clearTimeout(loadingTimer);loadingTimer=0}
  if(status.textContent!==t)status.textContent=t;
 };
 function select(i){if(i===idx)return;idx=i;stage.dataset.scene=String(i);nav.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});const s=stops[i];if(title&&s.title)title.textContent=s.title;if(intro&&s.text)intro.textContent=s.text;if(tip)tip.textContent=s.tip||'';if(action){if(strict)action.hidden=!s.action;if(s.action){action.textContent=s.action;action.href=s.href}}if(initial)initial.hidden=i!==0;if(secondary)secondary.hidden=i===0;}
 function geometry(){const r=track.getBoundingClientRect(),sr=stage.getBoundingClientRect(),top=parseFloat(getComputedStyle(stage).top);return {r,top:Number.isFinite(top)?top:0,travel:Math.max(1,r.height-sr.height)}}
 function measure(){const g=geometry();const vh=window.visualViewport?.height||innerHeight;active=g.r.top<vh+50&&g.r.bottom>0;if(reduced||focusInput())return;let next=clamp((g.top-g.r.top)/g.travel);if(jumpLock){if(Math.abs(window.scrollY-jumpLock.y)<=2)next=jumpLock.p;else jumpLock=null}if(Math.abs(next-progress)>0.0001)direction=next>progress?1:-1;progress=next}
 function show(kind){clearTimeout(metadataTimer);ready=true;stage.classList.add('film-ready');stage.dataset.renderer=kind;note(credit)}
 function fallback(message='Film unavailable'){clearTimeout(metadataTimer);failed=true;ready=false;stage.dataset.renderer='film-fallback';note(message+' · '+credit);stage.classList.remove('film-ready','frames-ready');copy.classList.remove('camera-moving');video.hidden=true;if(poster)poster.hidden=false;if(frameRenderer)frameRenderer.canvas.hidden=true;if(nativeCanvas)nativeCanvas.hidden=true;stage.classList.remove('native-canvas-ready');if(strict){track.classList.add('world-film-unavailable');copy.classList.remove('world-pending');select(0)}request()}
 let nativeCanvas=null,nativeContext=null,nativeDrawnTime=-1,lastSeekAt=-Infinity;
 function ensureNativeCanvas(){
  if(nativeCanvas)return true;if(!video.videoWidth||!video.videoHeight)return false;
  nativeCanvas=document.createElement('canvas');nativeCanvas.className='film-frame-canvas desktop-film-canvas';
  nativeCanvas.width=video.videoWidth;nativeCanvas.height=video.videoHeight;nativeCanvas.setAttribute('aria-hidden','true');
  nativeContext=nativeCanvas.getContext('2d',{alpha:false});
  if(!nativeContext){nativeCanvas=null;return false}
  viewport.insertBefore(nativeCanvas,video);return true;
 }
 function paintNative(){
  if(!ready||failed||!video.duration||!Number.isFinite(video.duration))return false;
  const t=Math.max(.001,Math.min(desiredTime,video.duration-.001));
  // Keep the last decoded source frame on screen while the next seek is in flight.
  if(!video.seeking&&video.readyState>=2&&ensureNativeCanvas()&&(nativeDrawnTime<0||Math.abs(video.currentTime-nativeDrawnTime)>.018)){
   try{nativeContext.drawImage(video,0,0,nativeCanvas.width,nativeCanvas.height);nativeDrawnTime=video.currentTime;stage.dataset.presentedTime=nativeDrawnTime.toFixed(3);
    if(!nativePainted){nativePainted=true;stage.classList.add('native-canvas-ready');show('actual-video-scrub')}
   }catch{return false}
  }
  if(video.seeking)return false;
  if(Math.abs(video.currentTime-t)>.026){
   // Coalesce wheel events; don't start a seek until the previous decode has finished.
   if(performance.now()-lastSeekAt<42){request();return false}
   try{lastSeekAt=performance.now();video.currentTime=t}catch{return false}
   return false;
  }
  return nativePainted&&Math.abs(nativeDrawnTime-t)<.075;
 }
 function startNative(){if(!source){fallback();return}video.hidden=false;video.preload='metadata';video.src=source;video.muted=true;video.playsInline=true;const loaded=()=>{if(Number.isFinite(video.duration)&&video.duration>=1){ready=true;request()}else fallback()};video.addEventListener('loadedmetadata',loaded,{once:true});video.addEventListener('seeked',request);video.addEventListener('loadeddata',request);video.addEventListener('canplay',request);video.addEventListener('error',()=>fallback(),{once:true});metadataTimer=setTimeout(()=>{if(!nativePainted)fallback()},15000);if(video.readyState>=1)loaded();else try{video.load()}catch{fallback()}}
 async function startFrames(){
  if(!source){fallback();return}video.hidden=true;
  const atlasURL=new URL(portrait?cfg.mobileAtlas:source.replace(/\.mp4(?:\?.*)?$/i,'-frames/manifest.json'),location.href);
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
  // One optional endpoint image is small and can be requested on motion intent, in parallel with the tiny manifest.
  // The final hold always shares the authored portrait crop and exact source-frame index with its moving tile.
  const holdCache=new Map();let holdPending=null,holdSerial=0,manifest=null,neededHold=null,finalHoldURL=null;
  const holdFailures=new Map();
  const holdURL=file=>new URL(file,atlasURL).href;
  function trimHolds(){while(holdCache.size>2){const key=[...holdCache.keys()].find(k=>k!==finalHoldURL&&k!==neededHold)||[...holdCache.keys()].find(k=>k!==neededHold)||holdCache.keys().next().value;holdCache.delete(key)}}
  function requestHold(url){
   if(!url||holdCache.has(url)||holdPending!==null||(holdFailures.get(url)||0)>=2)return;
   const token=++holdSerial,im=new Image();holdPending=url;im.decoding='async';
   const finish=ok=>{if(token!==holdSerial)return;clearTimeout(timeout);holdPending=null;
    if(ok&&(!manifest||(im.naturalWidth===manifest.frameWidth&&im.naturalHeight===manifest.frameHeight))){holdCache.set(url,im);trimHolds()}else holdFailures.set(url,(holdFailures.get(url)||0)+1);request()};
   const timeout=setTimeout(()=>{im.onload=im.onerror=null;try{im.src=''}catch{}finish(false)},12000);
   im.onload=()=>finish(true);im.onerror=()=>finish(false);im.src=url;
  }
  if(portrait&&cfg.mobileLastHold){finalHoldURL=new URL(cfg.mobileLastHold,location.href).href;requestHold(finalHoldURL)}
  try{
   const r=await fetch(atlasURL,{signal:ctl.signal,credentials:'same-origin'});if(!r.ok)throw Error('atlas unavailable');
   const m=await r.json();
   if(![1,2].includes(m.version)||!Number.isInteger(m.frames)||m.frames<2||!Number.isFinite(m.fps)||m.fps<1||m.fps>30||!Number.isInteger(m.frameWidth)||!Number.isInteger(m.frameHeight)||m.frameWidth<1||m.frameHeight<1||m.frameWidth*m.frameHeight>2500000||!Array.isArray(m.sheets)||!Number.isInteger(m.columns)||!Number.isInteger(m.rows)||m.columns<1||m.rows<1||m.columns*m.rows>24)throw Error('invalid atlas');
   let expected=0;for(const sh of m.sheets){if(sh.first!==expected||!Number.isInteger(sh.count)||sh.count<1||sh.count>m.columns*m.rows||!/^frames-\d+\.webp$/.test(sh.file))throw Error('invalid sheet');expected+=sh.count}if(expected!==m.frames)throw Error('incomplete atlas');
   const authored=m.version===2;
   if(portrait&&(!authored||m.orientation!=='portrait'||m.frameWidth>=m.frameHeight||m.columns*m.rows>4))throw Error('invalid portrait atlas');
   if(authored){
    if(!Array.isArray(m.frameTimes)||m.frameTimes.length!==m.frames||m.frameTimes.some((t,i)=>!Number.isFinite(t)||t<0||(i&&t<=m.frameTimes[i-1]))||!Array.isArray(m.holds)||m.holds.length!==stops.length)throw Error('invalid authored frames');
    const seen=new Set();for(const h of m.holds){if(!Number.isInteger(h.stop)||h.stop<0||h.stop>=stops.length||seen.has(h.stop)||!Number.isInteger(h.frame)||h.frame<0||h.frame>=m.frames||!/^hold-\d+\.webp$/.test(h.file)||!Number.isFinite(h.time)||Math.abs(h.time-stops[h.stop].time)>.05||Math.abs(m.frameTimes[h.frame]-h.time)>.07)throw Error('invalid exact hold');seen.add(h.stop)}
    finalHoldURL=holdURL(m.holds.find(h=>h.stop===stops.length-1).file);
    // Reject an accidental manifest/preload mismatch instead of showing the wrong endpoint.
    if(cfg.mobileLastHold&&new URL(cfg.mobileLastHold,location.href).href!==finalHoldURL)throw Error('endpoint preload mismatch');
   }
   manifest=m;for(const [k,im] of holdCache)if(im.naturalWidth!==m.frameWidth||im.naturalHeight!==m.frameHeight)holdCache.delete(k);
   if(authored)requestHold(finalHoldURL);
   const canvas=document.createElement('canvas');canvas.className='film-frame-canvas';canvas.width=m.frameWidth;canvas.height=m.frameHeight;canvas.setAttribute('aria-hidden','true');viewport.insertBefore(canvas,video);
   const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('canvas unavailable');
   const sheets=new Map(),failures=new Map(),pending=new Map();let lastFrame=-1,lastKind='',need=-1,serial=0;
   const maxSheets=authored?4:3;
   function trim(center){while(sheets.size>maxSheets){const far=[...sheets.keys()].filter(k=>k!==center).sort((a,b)=>Math.abs(b-center)-Math.abs(a-center))[0];if(far===undefined)break;sheets.delete(far)}}
   function fetchSheet(i){
    if(i<0||i>=m.sheets.length||sheets.has(i)||pending.has(i)||pending.size>=2||(failures.get(i)||0)>=2)return;
    const token=++serial;const item=m.sheets[i],image=new Image();image.decoding='async';
    const complete=ok=>{if(pending.get(i)?.token!==token)return;clearTimeout(timeout);pending.delete(i);if(ok){sheets.set(i,image);trim(need)}else failures.set(i,(failures.get(i)||0)+1);request()};
    const timeout=setTimeout(()=>{image.onload=image.onerror=null;try{image.src=''}catch{}complete(false)},12000);
    pending.set(i,{token,image,timeout});
    image.onload=()=>complete(image.naturalWidth===m.frameWidth*m.columns&&image.naturalHeight===m.frameHeight*m.rows);image.onerror=()=>complete(false);image.src=new URL(item.file,atlasURL).href;
   }
   function sheetIndex(frame){return m.sheets.findIndex(sh=>frame>=sh.first&&frame<sh.first+sh.count)}
   function nearestFrame(time){
    if(!authored)return Math.max(0,Math.min(m.frames-1,Math.round(time*m.fps)));
    const a=m.frameTimes;if(time<=a[0])return 0;if(time>=a[a.length-1])return a.length-1;let lo=0,hi=a.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(a[mid]<=time)lo=mid;else hi=mid}
    return time-a[lo]<=a[hi]-time?lo:hi;
   }
   function reveal(n,kind){lastFrame=n;lastKind=kind;stage.dataset.frame=String(n);stage.dataset.frameKind=kind;stage.dataset.presentedTime=(authored?m.frameTimes[n]:n/m.fps).toFixed(3);stage.classList.add('frames-ready');if(!ready)show(portrait?'portrait-frame-scrub':'mobile-frame-scrub')}
   frameRenderer={canvas,paint(time,dir,exactStop){
    const hold=authored&&Number.isInteger(exactStop)?m.holds.find(h=>h.stop===exactStop):null,n=hold?hold.frame:nearestFrame(time),si=sheetIndex(n);if(si<0)return false;need=si;trim(si);for(const [k,job] of pending){if(Math.abs(k-si)>3){pending.delete(k);clearTimeout(job.timeout);job.image.onload=job.image.onerror=null;try{job.image.src=''}catch{}}}
    neededHold=hold?holdURL(hold.file):null;
    if(hold){const im=holdCache.get(neededHold);if(im){if(lastFrame!==n||lastKind!=='hold'){try{context.drawImage(im,0,0,m.frameWidth,m.frameHeight,0,0,m.frameWidth,m.frameHeight);reveal(n,'hold')}catch{return false}}note(credit);return true}requestHold(neededHold)}
    if(!sheets.has(si)){if((failures.get(si)||0)>=2){if(hold&&(holdFailures.get(neededHold)||0)<2){requestHold(neededHold);note('Loading scene · '+credit);return false}fallback('Scene unavailable');return false}fetchSheet(si);note('Loading scene · '+credit);return false}
    if(lastFrame!==n){const j=n-m.sheets[si].first,sx=(j%m.columns)*m.frameWidth,sy=Math.floor(j/m.columns)*m.frameHeight;try{context.drawImage(sheets.get(si),sx,sy,m.frameWidth,m.frameHeight,0,0,m.frameWidth,m.frameHeight);reveal(n,'frame')}catch{return false}}
    // If a hold later arrives, redraw the same actual decoded frame without changing geometry.
    // The next chunk alone is prefetched during motion; reverse immediately changes direction.
    const sh=m.sheets[si],j=n-sh.first;if(active&&!reduced&&!hold){fetchSheet(si+dir);if((dir>0&&j>=sh.count-2)||(dir<0&&j<=1))fetchSheet(si+2*dir)}
    note(credit);return lastFrame===n;
   }};request();
  }catch{fallback()}finally{clearTimeout(timer)}
 }
 function start(){if(started||failed)return;started=true;stage.dataset.renderer='film-loading';note('Loading scene · '+credit);if(mode==='frames')startFrames();else{prepareDesktopHold();startNative()}}
 function sceneAtTime(t,prior){if(t<=stops[0].time+.04)return 0;for(let n=0;n<stops.length-1;n++){if(t<=stops[n+1].time){const d=(t-stops[n].time)/Math.max(.001,stops[n+1].time-stops[n].time);return n+(d>=(prior===n?.59:prior===n+1?.41:.5)?1:0)}}return stops.length-1}
 function draw(now){raf=0;measure();if(focusInput())return;
  const dt=lastDraw?Math.min(50,Math.max(12,now-lastDraw)):16;lastDraw=now;
  const difference=progress-displayProgress;
  if(reduced||directJump||Math.abs(difference)<.00012){displayProgress=progress;directJump=false}
  else {displayProgress+=difference*(1-Math.exp(-dt/45));if(active)request()}
  const s=mapping(displayProgress,stops,curve);
  let i=s.index;
  // Prevent copy flicker when small reverse wheel movements sit on a transition boundary.
  if(!reduced&&s.travelling){if(idx===s.from)i=s.from+(s.fraction>=.59?1:0);else if(idx===s.from+1)i=s.from+(s.fraction>.41?1:0)}
  desiredTime=reduced?stops[i].time:s.time;
  // The scroll coordinate is the source of truth, even while a media request is pending.
  if(!strict)select(i);if(bar)bar.style.width=(displayProgress*100)+'%';stage.dataset.progress=String(displayProgress.toFixed(4));
  if(!started&&!failed&&active&&progress>.0005)start();
  if(!active&&!reduced){copy.classList.remove('camera-moving');return}
  let painted=false;
  if(!failed&&started){if(mode==='frames'&&frameRenderer)painted=frameRenderer.paint(desiredTime,direction,(reduced||!s.travelling)?i:null);else if(mode==='video')painted=paintNative()}
  if(started&&!failed&&!painted&&mode==='video'&&ready)note('Loading scene · '+credit);else if(painted)note(credit);
  if(strict){const atOpening=progress<.0005&&!started&&!failed;const presented=Number(stage.dataset.presentedTime);if(Number.isFinite(presented)&&!failed){select(presented>=closingTime?stops.length-1:Math.min(stops.length-2,sceneAtTime(presented,idx)))}else if(painted)select(i);if(atOpening||failed)select(0);copy.classList.toggle('world-pending',!atOpening&&!failed&&!painted&&idx<0);if(action)action.hidden=!(Number.isFinite(presented)&&presented>=closingTime&&idx===stops.length-1&&!failed);}
  if(desktopHold)desktopHold.hidden=!(desktopHoldLoaded&&painted&&Math.abs(s.time-stops[stops.length-1].time)<.025);
  copy.classList.toggle('camera-moving',!!(painted&&ready&&!reduced&&!focusOwned()&&s.travelling));
 }
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function jump(i){const p=interp(stops[i].time,curve,1,0);progress=p;displayProgress=p;directJump=true;if(!strict)select(i);if(bar)bar.style.width=(p*100)+'%';stage.dataset.progress=String(p.toFixed(4));active=true;
  if(reduced){if(i>0)start();request();return}
  const g=geometry(),destination=Math.max(0,window.scrollY+g.r.top-g.top+g.travel*p);jumpLock={p,y:destination};try{window.scrollTo({top:destination,behavior:'instant'})}catch{window.scrollTo(0,destination)}if(i>0)start();request()
 }
 nav.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));select(0);note(credit);
 if(reduced){track.classList.add('cinema-reduced');const toggle=document.createElement('button');toggle.type='button';toggle.className='cinema-motion-choice';toggle.textContent='Enable scroll film';toggle.addEventListener('click',()=>{reduced=false;track.classList.remove('cinema-reduced');track.classList.add('cinema-motion-on');toggle.remove();request()});$('.cinema-top',stage)?.append(toggle)}
 window.addEventListener('scroll',request,{passive:true});window.addEventListener('resize',request,{passive:true});window.addEventListener('pageshow',request);window.visualViewport?.addEventListener('resize',request,{passive:true});
 if('ResizeObserver' in window){const ro=new ResizeObserver(request);ro.observe(track);ro.observe(stage)}
 copy.addEventListener('focusout',request);request();
}
$$('[data-video-walk]').forEach(install);
})();
