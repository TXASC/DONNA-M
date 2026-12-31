/* Scrub an actual continuous walking-camera shot using natural page scroll.
   Scene text appears at camera landings; no scaling or synthetic image interpolation. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function map(p,stops){
 const x=clamp(p)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(x)),u=x-i;
 // A short stationary window at either end lets someone read the arrived view.
 const blend=ease((u-.15)/.70),t=stops[i].time+(stops[i+1].time-stops[i].time)*blend;
 return {time:t,index:blend>=.5?i+1:i,travelling:blend>.004&&blend<.996};
}
function install(track){
 const stage=$('.cinema-stage',track),video=$('.walk-film',stage),copy=$('.cinema-copy',stage),cfg=JSON.parse($('script[type="application/json"]',track).textContent),stops=cfg.stops;
 const nav=$$('.chapter-nav button',stage),title=$('.step-title',stage),intro=$('.step-intro',stage),action=$('.step-action',stage),initial=$('[data-home-initial]',stage),secondary=$('[data-home-secondary]',stage);
 if(!video||!stops||stops.length<2)return;
 stage.dataset.renderer='film-loading';
 track.style.setProperty('--scene-count',stops.length);
 let target=0,progress=0,raf=0,ready=false,failed=false,active=false,idx=-1,desiredTime=0,lastSeek=0;
 const status=$('[data-film-status]',stage); const focusOwned=()=>copy.contains(document.activeElement);if(status)status.textContent='Loading film';
 function select(i){if(i===idx)return;idx=i;stage.dataset.scene=String(i);nav.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});const s=stops[i];if(title&&s.title)title.textContent=s.title;if(intro&&s.text)intro.textContent=s.text;if(action&&s.action){action.textContent=s.action;action.href=s.href}if(initial)initial.hidden=i!==0;if(secondary)secondary.hidden=i===0}
 function measure(){if(reduced)return;const r=track.getBoundingClientRect(),top=parseFloat(getComputedStyle(stage).top)||0;target=clamp((top-r.top)/Math.max(1,track.offsetHeight-stage.offsetHeight));active=r.top<innerHeight&&r.bottom>0}
 function seek(){
   if(!ready||failed||video.seeking)return;
   const t=Math.min(Math.max(.001,desiredTime),Math.max(.001,video.duration-.045));
   if(Math.abs(video.currentTime-t)>.018){try{video.currentTime=t;lastSeek=performance.now()}catch{fallback()}}
 }
 function fallback(){failed=true;stage.dataset.renderer='film-fallback';if(status)status.textContent='Film unavailable';stage.classList.remove('film-ready');copy.classList.remove('camera-moving');if(video)video.hidden=true;const first=$('.walk-poster',stage);if(first)first.hidden=false;select(0);target=0;progress=0;track.classList.add('film-unavailable');nav.forEach(b=>b.disabled=true)}
 function draw(){
  raf=0;if(failed||(!active&&!reduced))return;
  progress=reduced?target:progress+(target-progress)*.23;
  if(Math.abs(progress-target)<.001)progress=target;
  const s=map(progress,stops);
  desiredTime=reduced?stops[Math.round(target*(stops.length-1))].time:s.time;
  seek();
  const settling=ready&&(video.seeking||Math.abs(video.currentTime-desiredTime)>.16);
  copy.classList.toggle('camera-moving',!reduced&&!focusOwned()&&(s.travelling||settling));
  if(!s.travelling||reduced)select(s.index);
  const bar=$('.cinema-progress i',stage);if(bar)bar.style.width=(progress*100)+'%';
  if(Math.abs(progress-target)>.001||(settling&&performance.now()-lastSeek<2100))request();
 }
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function jump(i){const p=i/(stops.length-1);if(reduced){target=progress=p;select(i);request();return}const top=parseFloat(getComputedStyle(stage).top)||0;window.scrollTo({top:Math.max(0,scrollY+track.getBoundingClientRect().top-top+(track.offsetHeight-stage.offsetHeight)*p),behavior:'smooth'})}
 nav.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));
 select(0);video.muted=true;video.pause();
 video.addEventListener('loadedmetadata',()=>{if(!Number.isFinite(video.duration)||video.duration<1){fallback();return}ready=true;stage.classList.add('film-ready');stage.dataset.renderer='actual-video-scrub';if(status)status.textContent='Illustrative film';measure();request()});
 video.addEventListener('seeked',()=>{seek();request()});video.addEventListener('error',fallback);
 if(video.readyState>=1){ready=true;stage.classList.add('film-ready');stage.dataset.renderer='actual-video-scrub';if(status)status.textContent='Illustrative film'}
 if(reduced){active=true;track.classList.add('cinema-reduced');request();return}
 window.addEventListener('scroll',()=>{measure();if(active)request()},{passive:true});window.addEventListener('resize',()=>{measure();if(active)request()},{passive:true});
 if('IntersectionObserver' in window)new IntersectionObserver(e=>{active=e[0].isIntersecting;if(active){measure();request()}else if(raf){cancelAnimationFrame(raf);raf=0}},{threshold:0}).observe(track);
 measure();request();
}
$$('[data-video-walk]').forEach(install);
})();
