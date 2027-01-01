/* True camera footage. Desktop seeks the original MP4. Touch/mobile decodes actual
   source frames from bounded WebP atlases; it does not depend on iOS video autoplay or seek. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(max-width: 700px), (pointer: coarse)').matches || new URLSearchParams(location.search).get('motion')==='frames';
function map(p,stops){
 const x=clamp(p)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(x)),u=x-i;
 // Give each landing a natural reading pause; move continuously between.
 const blend=ease((u-.12)/.76);
 return {time:stops[i].time+(stops[i+1].time-stops[i].time)*blend,index:blend>=.5?i+1:i,travelling:blend>.004&&blend<.996};
}
function install(track){
 const stage=$('.cinema-stage',track),video=$('.walk-film',stage),copy=$('.cinema-copy',stage);
 let cfg;try{cfg=JSON.parse($('script[type="application/json"]',track).textContent)}catch{return}
 const stops=cfg.stops;
 if(!stage||!video||!copy||!Array.isArray(stops)||stops.length<2)return;
 const nav=$$('.chapter-nav button',stage),title=$('.step-title',stage),intro=$('.step-intro',stage),action=$('.step-action',stage),initial=$('[data-home-initial]',stage),secondary=$('[data-home-secondary]',stage),status=$('[data-film-status]',stage),poster=$('.walk-poster',stage);
 const viewport=$('.cinema-viewport',stage),source=video.getAttribute('src');
 const credit=/highlands-walk\.mp4/.test(source||'')?'HeyGen film proof':'Illustrative film';
 let reduced=prefersReduced;
 let target=0,progress=0,raf=0,ready=false,failed=false,active=false,idx=-1,desiredTime=0,lastSeek=0,mode=touch?'frames-loading':'video';
 let frameRenderer=null,metadataTimer=null,lastFrame=-1;
 track.style.setProperty('--scene-count',stops.length);
 stage.dataset.renderer='film-loading';
 const inputFocused=()=>copy.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||'');
 const focusOwned=()=>copy.contains(document.activeElement);
 function note(text){if(status&&status.textContent!==text)status.textContent=text}
 function select(i){
  if(i===idx)return;idx=i;stage.dataset.scene=String(i);
  nav.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  const s=stops[i];if(title&&s.title)title.textContent=s.title;if(intro&&s.text)intro.textContent=s.text;
  if(action&&s.action){action.textContent=s.action;action.href=s.href}
  if(initial)initial.hidden=i!==0;if(secondary)secondary.hidden=i===0;
 }
 function navHeight(){const top=parseFloat(getComputedStyle(stage).top);return Number.isFinite(top)?top:0}
 function measure(){
  const r=track.getBoundingClientRect();
  active=r.top<(window.visualViewport?.height||innerHeight)+100&&r.bottom>0;
  if(reduced||inputFocused())return;
  target=clamp((navHeight()-r.top)/Math.max(1,track.offsetHeight-stage.offsetHeight));
 }
 function showReady(kind){
  clearTimeout(metadataTimer);ready=true;stage.classList.add('film-ready');stage.dataset.renderer=kind;note(credit);measure();request();
 }
 function fallback(){
  clearTimeout(metadataTimer);failed=true;ready=false;stage.dataset.renderer='film-fallback';note('Film unavailable');
  stage.classList.remove('film-ready','frames-ready');copy.classList.remove('camera-moving');
  if(video)video.hidden=true;if(poster)poster.hidden=false;if(frameRenderer)frameRenderer.canvas.hidden=true;
  select(0);track.classList.add('film-unavailable');nav.forEach(b=>b.disabled=true);
 }
 function seekVideo(){
  if(!ready||failed||video.seeking)return false;
  const t=Math.min(Math.max(.001,desiredTime),Math.max(.001,video.duration-.045));
  if(Math.abs(video.currentTime-t)>.025){try{video.currentTime=t;lastSeek=performance.now()}catch{return false}}
  return !video.seeking&&Math.abs(video.currentTime-t)<.16;
 }
 function draw(){
  raf=0;if(failed||(!active&&!reduced))return;if(inputFocused())return;
  progress=(reduced||mode==='frames'||mode==='frames-loading')?target:progress+(target-progress)*.25;
  if(Math.abs(progress-target)<.001)progress=target;
  const s=map(progress,stops);
  desiredTime=reduced?stops[Math.round(target*(stops.length-1))].time:s.time;
  let painted=false;
  if(mode==='frames'&&frameRenderer){painted=frameRenderer.paint(desiredTime);if(painted)note(credit)}
  else if(mode==='video')painted=seekVideo();
  // On weak connections or unavailable seeks don't remove all ways to navigate.
  const moving=ready&&painted&&!reduced&&!focusOwned()&&s.travelling;
  copy.classList.toggle('camera-moving',moving);
  if(!s.travelling||reduced||!ready)select(s.index);
  const bar=$('.cinema-progress i',stage);if(bar)bar.style.width=(progress*100)+'%';
  if(mode==='video'&&(Math.abs(progress-target)>.001||(!painted&&ready&&performance.now()-lastSeek<1700)))request();
 }
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function jump(i){
  const p=i/(stops.length-1);
  // Always select the chapter, even if an embedded mobile browser delays scroll.
  target=progress=p;select(i);active=true;request();
  if(reduced)return;
  const destination=Math.max(0,window.scrollY+track.getBoundingClientRect().top-navHeight()+(track.offsetHeight-stage.offsetHeight)*p);
  if(touch){window.scrollTo(0,destination)}else{window.scrollTo({top:destination,behavior:'smooth'})}
 }
 function startNative(){
  mode='video';video.hidden=false;
  if(video.getAttribute('src')!==source)video.src=source;
  video.preload='auto';video.muted=true;video.playsInline=true;
  const metadata=()=>{clearTimeout(metadataTimer);if(!Number.isFinite(video.duration)||video.duration<1){fallback();return}showReady('actual-video-scrub')};
  video.addEventListener('loadedmetadata',metadata,{once:true});video.addEventListener('seeked',request);
  video.addEventListener('error',fallback,{once:true});
  if(video.readyState>=1)metadata();else {metadataTimer=setTimeout(()=>{if(!ready)fallback()},18000);try{video.load()}catch{}}
 }
 async function startFrames(){
  // Preserve byte-identical full frames, including source attribution. CSS performs ordinary responsive cropping.
  if(!source||!viewport){startNative();return}
  video.removeAttribute('src');video.preload='none';video.hidden=true;try{video.load()}catch{}
  const atlasURL=new URL(source.replace(/\.mp4(?:\?.*)?$/i,'-frames/manifest.json'),location.href);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  try{
   const r=await fetch(atlasURL,{signal:controller.signal,credentials:'same-origin'});if(!r.ok)throw Error('atlas unavailable');
   const m=await r.json();if(m.version!==1||!Number.isInteger(m.frames)||m.frames<2||!Number.isFinite(m.fps)||m.fps<1||m.fps>30||!m.frameWidth||!m.frameHeight||m.frameWidth*m.frameHeight>2500000||!Array.isArray(m.sheets)||!m.columns||!m.rows||m.columns*m.rows>24)throw Error('invalid atlas');
   let expected=0;for(const sh of m.sheets){if(sh.first!==expected||!Number.isInteger(sh.count)||sh.count<1||sh.count>m.columns*m.rows||!/^frames-\d+\.webp$/.test(sh.file))throw Error('invalid sheet');expected+=sh.count}
   if(expected!==m.frames)throw Error('incomplete atlas');
   const canvas=document.createElement('canvas');canvas.className='film-frame-canvas';canvas.width=m.frameWidth;canvas.height=m.frameHeight;canvas.setAttribute('aria-hidden','true');viewport.insertBefore(canvas,video);
   const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('canvas unavailable');
   const sheets=new Map(),wanted=new Set(),failedSheets=new Set();let failedLoads=0;
   // Only keep up to 4 decoded neighboring sheets (memory-safe on iOS).
   function trim(current){for(const k of sheets.keys())if(Math.abs(k-current)>2&&!wanted.has(k))sheets.delete(k);while(sheets.size>4){const far=[...sheets.keys()].filter(k=>k!==current).sort((a,b)=>Math.abs(b-current)-Math.abs(a-current))[0];if(far===undefined)break;sheets.delete(far)}}
   function fetchSheet(i){
    if(i<0||i>=m.sheets.length||sheets.has(i)||wanted.has(i)||failedSheets.has(i)||wanted.size>=3)return;
    const item=m.sheets[i];wanted.add(i);const image=new Image();image.decoding='async';
    image.onload=()=>{wanted.delete(i);if(mode!=='frames')return;if(image.naturalWidth!==m.frameWidth*m.columns||image.naturalHeight!==m.frameHeight*m.rows){failedSheets.add(i);failedLoads++;note('Scene unavailable');if(lastFrame<0&&i===0)fallback();return}sheets.set(i,image);request()};
    image.onerror=()=>{wanted.delete(i);failedSheets.add(i);failedLoads++;note('Scene unavailable');if(lastFrame<0&&(i===0||failedLoads>=4))fallback();else request()};
    image.src=new URL(item.file,atlasURL).href;
   }
   mode='frames';frameRenderer={canvas,paint(time){
    const n=Math.max(0,Math.min(m.frames-1,Math.round(time*m.fps)));
    const si=Math.floor(n/(m.columns*m.rows)),sheet=m.sheets[si];
    trim(si);fetchSheet(si);fetchSheet(si+1);fetchSheet(si-1);
    if(!sheets.has(si)){if(ready)note('Loading scene');return false}
    if(lastFrame===n)return true;
    const j=n-sheet.first, sx=(j%m.columns)*m.frameWidth,sy=Math.floor(j/m.columns)*m.frameHeight;
    context.drawImage(sheets.get(si),sx,sy,m.frameWidth,m.frameHeight,0,0,m.frameWidth,m.frameHeight);
    lastFrame=n;stage.dataset.frame=String(n);stage.classList.add('frames-ready');
    if(!ready)showReady('mobile-frame-scrub');return true;
   }};
   metadataTimer=setTimeout(()=>{if(!ready&&!failed)fallback()},18000);fetchSheet(0);fetchSheet(1);request();
  }catch{if(!failed){mode='video';startNative()}}finally{clearTimeout(timeout)}
 }
 nav.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));select(0);note('Loading film');video.muted=true;video.pause();
 if(reduced){active=true;track.classList.add('cinema-reduced');const toggle=document.createElement('button');toggle.type='button';toggle.className='cinema-motion-choice';toggle.textContent='Enable scroll film';toggle.addEventListener('click',()=>{reduced=false;track.classList.remove('cinema-reduced');track.classList.add('cinema-motion-on');toggle.remove();target=progress=0;measure();request()});$('.cinema-top',stage)?.append(toggle)}
 const remeasure=()=>{measure();if(active||reduced)request()};
 window.addEventListener('scroll',remeasure,{passive:true});document.addEventListener('scroll',remeasure,{passive:true,capture:true});
 window.addEventListener('resize',remeasure,{passive:true});window.addEventListener('pageshow',remeasure);window.visualViewport?.addEventListener('resize',remeasure,{passive:true});
 copy.addEventListener('focusout',()=>{requestAnimationFrame(remeasure)});
 measure();if(touch)startFrames();else startNative();request();
}
$$('[data-video-walk]').forEach(install);
})();
