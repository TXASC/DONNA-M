/*
  Scroll camera: original location-specific frames + authored depth maps.
  WebGL renders a small depth-aware camera drift rather than zooming an HTML image.
  No network except same-origin assets, no video/audio, no third-party dependencies.
*/
(()=>{'use strict';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{let z=clamp((x-a)/(b-a));return z*z*(3-2*z)};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,r)=>r.querySelector(s),$$=(s,r)=>[...r.querySelectorAll(s)];
const vertex=`
attribute vec2 aPos;
varying vec2 vUV;
void main(){vUV=(aPos+1.0)*0.5;gl_Position=vec4(aPos,0.,1.);}
`;
const fragment=`
precision mediump float;
varying vec2 vUV;
uniform sampler2D uWide; uniform sampler2D uStreet;
uniform sampler2D uWideDepth; uniform sampler2D uStreetDepth; uniform sampler2D uDetail; uniform sampler2D uDetailDepth;
uniform vec2 uCover;
uniform vec2 uWideShift; uniform vec2 uStreetShift;
uniform float uWideZoom; uniform float uStreetZoom;
uniform float uMix; uniform float uLight; uniform float uDetailMix; uniform vec2 uDetailShift; uniform float uDetailZoom;
vec3 shot(sampler2D img,sampler2D dep,vec2 shift,float zoom){
 vec2 local=(vUV-0.5)*uCover/zoom+0.5;
 float d=texture2D(dep,clamp(local,0.001,0.999)).r;
 vec2 uv=local+shift*(0.92+0.20*d);
 float d2=texture2D(dep,clamp(uv,0.002,0.998)).r;
 uv=local+shift*(0.92+0.20*mix(d,d2,0.45));
 return texture2D(img,clamp(uv,0.002,0.998)).rgb;
}
void main(){
 vec3 a=shot(uWide,uWideDepth,uWideShift,uWideZoom);
 vec3 b=shot(uStreet,uStreetDepth,uStreetShift,uStreetZoom);
 vec3 c=shot(uDetail,uDetailDepth,uDetailShift,uDetailZoom);
 vec3 color=mix(mix(a,b,uMix),c,uDetailMix);
 color*=1.0-0.10*max(sin(3.14159*uMix),sin(3.14159*uDetailMix));
 float vignette=1.0-0.12*dot(vUV-0.5,vUV-0.5);
 float glow=pow(clamp(1.0-distance(vUV,vec2(0.84,0.88))*1.15,0.0,1.0),3.0);
 color=color*vignette+vec3(0.10,0.065,0.025)*glow*uLight;
 gl_FragColor=vec4(color,1.0);
}`;
function frameState(p,ambient=0,focus=[.6,.55]){
 const mix=smooth(.19,.43,p),wideMove=smooth(0,.47,p),streetMove=smooth(.3,1,p),detail=smooth(.62,1,p);
 const zoomWide=1.035+wideMove*.23,zoomStreet=1.06+streetMove*.09;
 // Values in source-frame UV. Keep within the excess available around the viewport.
 const wideShift=[lerp(-.014,.025,wideMove)+ambient*.002,lerp(.012,-.026,wideMove)];
 const streetShift=[lerp(-.021,.006,streetMove),lerp(.018,-.007,streetMove)];
 return {mix,zoomWide,zoomStreet,wideShift,streetShift,detailMix:smooth(.64,.81,p),zoomDetail:1.045+detail*.10,detailShift:[-.012+.028*detail,.008-.012*detail],light:1+ambient*.2};
}
function createRenderer(canvas,stage,assets){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power',preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL unavailable');
 function compile(type,src){const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader}
 const pg=gl.createProgram();gl.attachShader(pg,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(pg,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const attr=gl.getAttribLocation(pg,'aPos');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
 const uniforms={};['uWide','uStreet','uWideDepth','uStreetDepth','uCover','uWideShift','uStreetShift','uWideZoom','uStreetZoom','uMix','uLight','uDetail','uDetailDepth','uDetailMix','uDetailShift','uDetailZoom'].forEach(k=>uniforms[k]=gl.getUniformLocation(pg,k));
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 assets.forEach((im,i)=>{gl.activeTexture(gl.TEXTURE0+i);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.uniform1i(uniforms[['uWide','uStreet','uWideDepth','uStreetDepth','uDetail','uDetailDepth'][i]],i)});
 let cw=0,ch=0,cover=[1,1];const ar=assets[0].naturalWidth/assets[0].naturalHeight;
 function resize(){const box=stage.getBoundingClientRect(),r=Math.min(devicePixelRatio||1,1.75,1920/Math.max(1,box.width),1200/Math.max(1,box.height));const w=Math.max(1,Math.round(box.width*r)),h=Math.max(1,Math.round(box.height*r));if(w===cw&&h===ch)return;cw=w;ch=h;canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);const screen=w/h;cover=screen>ar?[1,ar/screen]:[screen/ar,1];gl.uniform2f(uniforms.uCover,...cover)}
 function render(state){resize();gl.uniform2f(uniforms.uWideShift,...state.wideShift);gl.uniform2f(uniforms.uStreetShift,...state.streetShift);gl.uniform1f(uniforms.uWideZoom,state.zoomWide);gl.uniform1f(uniforms.uStreetZoom,state.zoomStreet);gl.uniform1f(uniforms.uMix,state.mix);gl.uniform1f(uniforms.uDetailMix,state.detailMix);gl.uniform2f(uniforms.uDetailShift,...state.detailShift);gl.uniform1f(uniforms.uDetailZoom,state.zoomDetail);gl.uniform1f(uniforms.uLight,state.light);gl.drawArrays(gl.TRIANGLES,0,6)}
 return {render,cover:()=>cover};
}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.decoding='async';img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
function install(track){
 const stage=$('.cinema-stage',track),canvas=$('.cinema-canvas',track),poster=$('.cinema-poster:not(.alt):not(.detail)',track),altPoster=$('.cinema-poster.alt',track),detailPoster=$('.cinema-poster.detail',track);
 const cfg=JSON.parse($('script[type="application/json"]',track).textContent),home=!!cfg.home;
 const chapters=$$('.chapter-nav button',track),progress=$('.cinema-progress i',track),index=$('.cinema-index b',track),pin=$('.cinema-pin',track),pinText=$('.cinema-pin span',track);
 const title=$('.step-title',track),intro=$('.step-intro',track),kicker=$('.step-kicker',track),action=$('.step-action',track);
 let renderer=null,lastP=0,target=0,lastIdx=-1,active=false,raf=0,loadError=false,lockTo=undefined,copyTimer=0,opening=performance.now();
 const focus=cfg.focus||[.6,.55];
 // Reduced motion: no scroll-pinned or ambient movement; chapter buttons show the relevant still.
 if(reduced)track.classList.add('cinema-reduced');
 function chapterAt(p){return p<.31?0:p<.68?1:2}
 function select(i){
  if(i===lastIdx)return;
  lastIdx=i;chapters.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  if(index)index.textContent=String(i+1).padStart(2,'0');
  if(home)return;
  const step=cfg.steps[i];if(!step)return;
  // Change one coherent chapter. No card pile or duplicated controls.
  const apply=()=>{kicker.textContent=step.label;title.textContent=step.title;intro.textContent=step.text;action.textContent=step.action;action.href=step.url;action.setAttribute('aria-label',step.action);$('.cinema-copy',stage).classList.remove('switching');if(pinText)pinText.textContent=step.pin||''};
  clearTimeout(copyTimer);if(reduced){apply();return}$('.cinema-copy',stage).classList.add('switching');copyTimer=setTimeout(apply,115);
 }
 function measure(){if(reduced)return;const rect=track.getBoundingClientRect(),total=Math.max(1,track.offsetHeight-stage.offsetHeight),top=parseFloat(getComputedStyle(stage).top)||0;target=clamp((top-rect.top)/total);if(!active&&rect.top<innerHeight&&rect.bottom>0)active=true}
 function projected(point,state){
  if(!renderer)return null;const [cx,cy]=renderer.cover();const shift=state.streetShift;
  const x=((point[0]-.5-shift[0]) *state.zoomStreet/cx)+.5;
  const y=((point[1]-.5+shift[1]) *state.zoomStreet/cy)+.5;
  return [x,y];
 }
 function draw(t){
  raf=0;if(!active&&!reduced)return;
  lastP=reduced?target:lerp(lastP,target,.145);
  if(Math.abs(lastP-target)<.001)lastP=target;
  const ambient=reduced?0:Math.sin((t-opening)/5700)*.35;
  const state=frameState(lastP,ambient,focus);
  if(renderer){try{renderer.render(state)}catch(e){renderer=null;stage.classList.remove('ready');loadError=true;}}
  if(!renderer){
   if(altPoster){
    poster.style.opacity=String((1-state.mix)*(1-state.detailMix));altPoster.style.opacity=String(state.mix*(1-state.detailMix));detailPoster.style.opacity=String(state.detailMix);
    if(!reduced){
      poster.style.transform='scale('+state.zoomWide+') translate('+(-state.wideShift[0]*100)+'%,'+(state.wideShift[1]*100)+'%)';
      altPoster.style.transform='scale('+state.zoomStreet+') translate('+(-state.streetShift[0]*100)+'%,'+(state.streetShift[1]*100)+'%)';detailPoster.style.transform='scale('+state.zoomDetail+') translate('+(-state.detailShift[0]*100)+'%,'+(state.detailShift[1]*100)+'%)';
    }
   }else{const next=state.mix>.5?cfg.street:cfg.wide;if(poster.getAttribute('src')!==next)poster.src=next;}

  }
  const idx=home?Math.min(2,chapterAt(lastP)):chapterAt(lastP);
  select(idx);if(progress)progress.style.width=(lastP*100)+'%';
  if(pin&&cfg.steps&&!home&&!reduced){
   const step=cfg.steps[idx],p=projected(step.pinXY||focus,state);
   const show=idx===1&&state.mix>.86&&state.detailMix<.1&&p&&p[0]>.15&&p[0]<.86&&p[1]>.12&&p[1]<.8&&innerWidth>700;
   pin.classList.toggle('show',!!show);
   if(show){pin.style.left=(p[0]*100)+'%';pin.style.top=(p[1]*100)+'%'}
  }
  // Render at most once per animation frame, only when visible; ambient drift is limited.
  if(active&&!reduced&&(Math.abs(lastP-target)>.0005 || t-opening<7000))raf=requestAnimationFrame(draw);
 }
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function jump(i){if(reduced){target=[0,.53,1][i]||0;lastP=target;select(i);request();return}const p=[0,.51,.94][i]||0,top=parseFloat(getComputedStyle(stage).top)||0;const targetY=scrollY+track.getBoundingClientRect().top-top+(track.offsetHeight-stage.offsetHeight)*p;window.scrollTo({top:Math.max(0,targetY),behavior:'smooth'});}
 chapters.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));
 select(0);
 window.addEventListener('scroll',()=>{measure();request()},{passive:true});window.addEventListener('resize',()=>{measure();request()},{passive:true});
 if('IntersectionObserver' in window){const io=new IntersectionObserver(e=>{active=e[0].isIntersecting;if(active){measure();request()}else if(raf){cancelAnimationFrame(raf);raf=0}},{threshold:0});io.observe(track)}else{active=true;}
 Promise.all([cfg.wide,cfg.street,cfg.wideDepth,cfg.streetDepth,cfg.detail,cfg.detailDepth].map(loadImage)).then(images=>{
  if(reduced)return;
  try{renderer=createRenderer(canvas,stage,images);renderer.render(frameState(0,0,focus));stage.classList.add('ready');stage.dataset.renderer='webgl-depth';measure();request();}
  catch(e){stage.dataset.renderer='image-fallback';stage.classList.add('cinema-fallback');loadError=true;measure();request()}
 }).catch(()=>{stage.dataset.renderer='image-fallback';stage.classList.add('cinema-fallback');loadError=true;measure();request()});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;stage.classList.remove('ready');stage.dataset.renderer='image-fallback';request()});
 measure();request();
}
$$('[data-cinema]',document).forEach(install);
if(!reduced) {
 // Real data changes activate the instrument itself, rather than flashing the entire page.
 const output=$('#net-value',document),sheet=$('.paper.result',document);
 if(output&&sheet){new MutationObserver(()=>{sheet.classList.remove('changed');void sheet.offsetWidth;sheet.classList.add('changed')}).observe(output,{subtree:true,characterData:true,childList:true})}
}
})();
(()=>{'use strict';
const root=document.querySelector('[data-gallery]');if(!root)return;const data=JSON.parse(root.querySelector('script[type="application/json"]').textContent);
const buttons=[...root.querySelectorAll('[data-gallery-index]')],first=root.querySelector('.district-image:not(.next)'),second=root.querySelector('.district-image.next');
const title=root.querySelector('[data-gallery-title]'),copy=root.querySelector('[data-gallery-copy]'),count=root.querySelector('[data-gallery-counter]'),link=root.querySelector('[data-gallery-link]');
let curr=0,token=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function select(i){const item=data[i];if(!item||i===curr)return;const request=++token;const img=new Image();img.onload=()=>{if(request!==token)return;curr=i;root.classList.add('replacing');second.src=img.src;second.classList.add('visible');first.classList.add('fade');buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
setTimeout(()=>{if(request!==token)return;title.textContent=item.name+'.';copy.textContent=item.text;count.textContent=String(i+1).padStart(2,'0')+' / 03';link.href=item.href;root.classList.remove('replacing')},reduced?0:100);
setTimeout(()=>{if(request!==token)return;first.src=img.src;first.alt=item.name+'-inspired original aerial rendering';first.classList.remove('fade');second.classList.remove('visible')},reduced?0:820);
};img.src='../assets/'+item.image+'-overview.webp'}
buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
})();
