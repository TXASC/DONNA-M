/* Scene-led, depth-aware walkthrough. Scroll is natural; scene text belongs to the settled view. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const verse='attribute vec2 pos;varying vec2 uv;void main(){uv=(pos+1.0)*.5;gl_Position=vec4(pos,0.,1.);}';
const frag=`precision mediump float;
varying vec2 uv;
uniform sampler2D aImage;uniform sampler2D aDepth;uniform sampler2D bImage;uniform sampler2D bDepth;
uniform vec2 cover,aShift,bShift;uniform float aZoom,bZoom,blend,threshold;
vec3 sampleScene(sampler2D tex,sampler2D dep,vec2 shift,float z){
 vec2 p=(uv-.5)*cover/z+.5;
 float d=texture2D(dep,clamp(p,.002,.998)).r;
 p+=shift*(.86+.28*d);
 return texture2D(tex,clamp(p,.002,.998)).rgb;
}
void main(){
 vec3 a=sampleScene(aImage,aDepth,aShift,aZoom),b=sampleScene(bImage,bDepth,bShift,bZoom);
 // The camera moves through a shaded doorway, so the threshold naturally occludes the view.
 float shadow=(.12+.32*threshold)*sin(3.14159265*blend);
 vec3 c=mix(a,b,blend)*(1.-shadow);
 c*=1.-.11*dot(uv-.5,uv-.5);
 gl_FragColor=vec4(c,1.);
}`;
function state(p,n,scenes){
 const x=clamp(p)*(n-1),i=Math.min(n-2,Math.floor(x)),u=x-i;
 // Every scene has a readable landing, then an approach and a short optical transition.
 const b=ease(.42,.78,u),motion=ease(.14,.82,u),next=ease(.72,1,u);
 const idx=b>=.5?i+1:i;
 const aFocus=scenes[i].focus||[.62,.50],bFocus=scenes[i+1].focus||[.60,.50];
 return {i,j:i+1,idx,aFocus,bFocus,blend:b,moving:b>.035&&b<.965,threshold:scenes[i+1].threshold?1:0,
 aZoom:1.035+.145*motion,bZoom:1.105-.07*next,
 aShift:[(aFocus[0]-.5)*.15*motion,(.5-aFocus[1])*.10*motion],
 bShift:[(bFocus[0]-.5)*.05*(1-next),(.5-bFocus[1])*.035*(1-next)]};
}
function image(src){return new Promise((res,rej)=>{const i=new Image();i.decoding='async';i.onload=()=>res(i);i.onerror=rej;i.src=src})}
function renderer(canvas,stage,images){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
 if(!gl)throw Error('WebGL unavailable');
 const shader=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,verse));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(p,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const u={};for(const k of ['aImage','aDepth','bImage','bDepth','cover','aShift','bShift','aZoom','bZoom','blend','threshold'])u[k]=gl.getUniformLocation(p,k);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 function texture(img){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return t}
 const frames=images.map(pair=>pair.map(texture));
 ['aImage','aDepth','bImage','bDepth'].forEach((k,i)=>gl.uniform1i(u[k],i));
 const ar=images[0][0].naturalWidth/images[0][0].naturalHeight;
 let w=0,h=0,cover=[1,1];
 function resize(){const b=stage.getBoundingClientRect(),r=Math.min(devicePixelRatio||1,1.5,1920/Math.max(1,b.width),1200/Math.max(1,b.height));const nw=Math.max(1,Math.round(b.width*r)),nh=Math.max(1,Math.round(b.height*r));if(nw===w&&nh===h)return;w=nw;h=nh;canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);cover=w/h>ar?[1,ar/(w/h)]:[(w/h)/ar,1];gl.uniform2f(u.cover,...cover)}
 return {draw(s){resize();[...frames[s.i],...frames[s.j]].forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t)});
 for(const k of ['a','b']){const sh=s[k+'Shift'],f=s[k+'Focus'];gl.uniform2f(u[k+'Shift'],sh[0]+(f[0]-.5)*(1-cover[0])*.92,sh[1]+(.5-f[1])*(1-cover[1])*.8);}for(const k of ['aZoom','bZoom','blend','threshold'])gl.uniform1f(u[k],s[k]);gl.drawArrays(gl.TRIANGLES,0,6)}};
}
function install(track){
 const stage=$('.cinema-stage',track),canvas=$('.cinema-canvas',track),copy=$('.cinema-copy',stage),cfg=JSON.parse($('script[type="application/json"]',track).textContent);
 const home=!!cfg.home;
 const scenes=cfg.scenes||[cfg.wide,cfg.street,cfg.detail].map((asset,i)=>({asset,depth:[cfg.wideDepth,cfg.streetDepth,cfg.detailDepth][i],...(cfg.steps[i]||{})}));
 if(scenes.length<2)return;
 track.style.setProperty('--scene-count',scenes.length);
 stage.dataset.scene='0';
 const buttons=$$('.chapter-nav button',track),posters=$$('.cinema-poster',stage),progress=$('.cinema-progress i',stage);
 const title=$('.step-title',stage),intro=$('.step-intro',stage),action=$('.step-action',stage),initial=$('[data-home-initial]',stage),secondary=$('[data-home-secondary]',stage);
 let p=0,target=0,last=-1,active=false,raf=0,gpu=null,pendingFocus=false;
 function setChapter(i){if(i===last)return;last=i;stage.dataset.scene=String(i);const scene=scenes[i];buttons.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
 if(title&&scene.title)title.textContent=scene.title;
 if(intro&&scene.text)intro.textContent=scene.text;
 if(action&&scene.action){action.textContent=scene.action;action.href=scene.url}
 if(home&&initial&&secondary){initial.hidden=i!==0;secondary.hidden=i===0}
 }
 function measure(){if(reduced)return;const box=track.getBoundingClientRect(),top=parseFloat(getComputedStyle(stage).top)||0;target=clamp((top-box.top)/Math.max(1,track.offsetHeight-stage.offsetHeight));active=box.top<innerHeight&&box.bottom>0}
 function fallback(s){posters.forEach((el,i)=>{el.style.opacity=i===s.i?String(1-s.blend):i===s.j?String(s.blend):'0';const f=scenes[i].focus||[.6,.5];el.style.objectPosition=(100*f[0])+'% '+(100*f[1])+'%';el.style.transform=reduced?'none':i===s.i?`scale(${s.aZoom}) translate(${-s.aShift[0]*100}%,${s.aShift[1]*100}%)`:i===s.j?`scale(${s.bZoom}) translate(${-s.bShift[0]*100}%,${s.bShift[1]*100}%)`:'none'})}
 function draw(){raf=0;if(!active&&!reduced)return;p=reduced?target:mix(p,target,.17);if(Math.abs(p-target)<.001)p=target;const s=state(p,scenes.length,scenes);
 if(gpu){try{gpu.draw(s)}catch{gpu=null;stage.classList.remove('ready');stage.dataset.renderer='image-fallback'}}
 if(!gpu)fallback(s);
 // Copy is removed while the camera crosses scenes; only the arriving backdrop carries its copy.
 if(!reduced&&!copy.contains(document.activeElement))copy.classList.toggle('camera-moving',s.moving);
 else copy.classList.remove('camera-moving');
 setChapter(s.idx);if(progress)progress.style.width=(p*100)+'%';
 if(!reduced&&Math.abs(p-target)>.0005)request();
 }
 function request(){if(!raf)raf=requestAnimationFrame(draw)}
 function jump(i){const v=i/(scenes.length-1);if(reduced){p=target=v;setChapter(i);request();return}const top=parseFloat(getComputedStyle(stage).top)||0;window.scrollTo({top:Math.max(0,scrollY+track.getBoundingClientRect().top-top+(track.offsetHeight-stage.offsetHeight)*v),behavior:'smooth'})}
 buttons.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));setChapter(0);
 if(reduced){track.classList.add('cinema-reduced');active=true;request();return}
 window.addEventListener('scroll',()=>{measure();if(active)request()},{passive:true});window.addEventListener('resize',()=>{measure();if(active)request()},{passive:true});
 if('IntersectionObserver' in window)new IntersectionObserver(e=>{active=e[0].isIntersecting;if(active){measure();request()}else if(raf){cancelAnimationFrame(raf);raf=0}}).observe(track);
 Promise.all(scenes.map(s=>Promise.all([image(s.asset),image(s.depth)]))).then(frames=>{try{gpu=renderer(canvas,stage,frames);gpu.draw(state(p,scenes.length,scenes));stage.classList.add('ready');stage.dataset.renderer='webgl-walkthrough'}catch{stage.dataset.renderer='image-fallback'}measure();request()}).catch(()=>{stage.dataset.renderer='image-fallback';request()});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null;stage.classList.remove('ready');stage.dataset.renderer='image-fallback';request()});
 measure();request();
}
$$('[data-cinema]').forEach(install);
})();
