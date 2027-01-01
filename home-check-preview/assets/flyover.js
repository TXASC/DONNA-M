/* Flyover: starts high over North Texas and comes down to one place, the way Site Screen does.
   The map library loads only on pages that use it. If it cannot run, the page keeps a still aerial. */
(()=>{'use strict';
const here=new URL('.',document.currentScript.src).href;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ESRI='https://services.arcgisonline.com/ArcGIS/rest/services/';
const START={center:[-96.95,32.97],zoom:8.1};
let lib=null;
function load(){
 if(lib)return lib;
 lib=new Promise((ok,no)=>{const c=document.createElement('link');c.rel='stylesheet';c.href=here+'vendor/maplibre-gl.css';document.head.append(c);
  const s=document.createElement('script');s.src=here+'vendor/maplibre-gl.js';s.onload=()=>window.maplibregl?ok(window.maplibregl):no(Error('map'));s.onerror=()=>no(Error('map'));document.head.append(s)});
 lib.catch(()=>{});return lib;
}
const style=()=>({version:8,sources:{sat:{type:'raster',tiles:[ESRI+'World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics'},roads:{type:'raster',tiles:[ESRI+'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19}},
 layers:[{id:'bg',type:'background',paint:{'background-color':'#15261f'}},{id:'sat',type:'raster',source:'sat',paint:{'raster-saturation':-.75,'raster-brightness-max':.62,'raster-contrast':.05}},{id:'roads',type:'raster',source:'roads',minzoom:13,paint:{'raster-opacity':.0}}]});
async function make(el,{credit='top-left',...opts}={}){
 const gl=await load();
 const map=new gl.Map({container:el,style:style(),...START,...opts,attributionControl:false,cooperativeGestures:true,maxPitch:60,fadeDuration:200});
 map.addControl(new gl.AttributionControl({compact:false}),credit);
 map.addControl(new gl.NavigationControl({showCompass:false}),'top-right');
 await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('slow')),14000);map.once('load',()=>{clearTimeout(t);ok()});});
 return {gl,map};
}
/* dusk to full color, like the lights coming up on a stage */
function bright(map,ms=1800){const t={duration:ms};['raster-saturation','raster-brightness-max','raster-contrast'].forEach(k=>map.setPaintProperty('sat',k+'-transition',t));map.setPaintProperty('sat','raster-saturation',.06);map.setPaintProperty('sat','raster-brightness-max',1);map.setPaintProperty('roads','raster-opacity-transition',t);map.setPaintProperty('roads','raster-opacity',.85)}
function dusk(map){map.setPaintProperty('sat','raster-saturation',-.75);map.setPaintProperty('sat','raster-brightness-max',.62);map.setPaintProperty('roads','raster-opacity',0)}
function fly(map,to,ms){if(calm){map.jumpTo(to);return}map.flyTo({...to,duration:ms,curve:1.5,essential:false})}
function pin(gl,map,at,label,cls='',tag='button'){const e=document.createElement(tag);e.className='pin '+cls;if(tag==='button')e.type='button';e.innerHTML='<i></i><span></span>';$('span',e).textContent=label;new gl.Marker({element:e,anchor:'bottom'}).setLngLat(at).addTo(map);return e}
/* No 3D on this device: tour with real aerial photos instead, one dissolve at a time. */
function photo(stage,lon,lat,span){
 const w=Math.min(1600,Math.max(600,Math.round(stage.clientWidth*1.25))),h=Math.round(w*Math.max(.56,stage.clientHeight/stage.clientWidth)),k=Math.cos(lat*Math.PI/180),dx=span/k,dy=span*h/w;
 const im=new Image();im.className='fly-photo';im.alt='';im.src=ESRI+`World_Imagery/MapServer/export?bbox=${lon-dx},${lat-dy},${lon+dx},${lat+dy}&bboxSR=4326&imageSR=3857&size=${w},${h}&format=jpg&f=image`;
 return new Promise((ok,no)=>{im.onload=()=>{const old=$$('.fly-photo',stage);stage.prepend(im);void im.offsetWidth;im.classList.add('in');setTimeout(()=>old.forEach(o=>o.remove()),1400);if(!$('.fly-credit',stage)){const c=document.createElement('span');c.className='fly-credit';c.textContent='Imagery © Esri, Maxar, Earthstar Geographics';stage.append(c)}ok()};im.onerror=no});
}
window.Flyover={photo,load,make,bright,dusk,fly,pin,START};

/* ---------- neighborhood pages ---------- */
$$('[data-fly]').forEach(async stage=>{
 const cfg=JSON.parse($('script[type="application/json"]',stage).textContent),el=$('.fly-map',stage),p=window.Lights.porch($('.fly-porch',stage),['The map','The view','The streets']);
 const tabs=$$('[data-stop]'),note=$('.fly-note',stage);let map,gl,pins=[],flat=false;
 p.say(`Turning on the lights in ${cfg.short}`);
 function show(i){const s=cfg.stops[i];tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.stop===String(i))));pins.forEach((e,n)=>e.classList.toggle('on',n===i));if(!s)return;$('strong',note).textContent=s.name;$('span',note).textContent=s.note;note.hidden=false}
 function go(i){const s=cfg.stops[i];if(!s)return;show(i);if(flat)photo(stage,s.lon,s.lat+.0008,.0036).catch(()=>{});if(map)fly(map,{padding:low(),center:[s.lon,s.lat],zoom:s.z||16.4,pitch:52,bearing:(i*55-35)%180},3200)}
 tabs.forEach(t=>t.addEventListener('click',()=>{const i=Number(t.dataset.stop);if(!stage.contains(t))stage.scrollIntoView({behavior:calm?'auto':'smooth',block:'start'});go(i)}));
 $('[data-fly-all]',stage)?.addEventListener('click',()=>{show(-1);note.hidden=true;if(flat)photo(stage,cfg.lon,cfg.lat,.013).catch(()=>{});if(map)fly(map,home,2600)});
 const low=()=>({top:60,bottom:Math.round(stage.clientHeight*.42),left:0,right:0});
 const home={padding:low(),center:[cfg.lon,cfg.lat],zoom:cfg.z,pitch:42,bearing:-14};
 try{
  load().then(()=>p.lit(0));
  ({gl,map}=await make(el));p.lit(1);stage.classList.add('flying');
  fly(map,home,5200);
  const land=()=>{p.lit(2);p.say('Lights on');bright(map);stage.classList.add('landed');pins=cfg.stops.map((s,i)=>{const e=pin(gl,map,[s.lon,s.lat],s.name);e.addEventListener('click',()=>go(i));return e})};
  if(calm)land();else map.once('moveend',land);
 }catch{
  flat=true;stage.classList.add('flat');p.lit(0);p.lit(1);
  try{await photo(stage,cfg.lon,cfg.lat,.013);p.lit(2);stage.classList.add('landed')}catch{stage.classList.add('still');p.say('')}
 }
});

/* ---------- all 22 on one map ---------- */
$$('[data-fly-all-areas]').forEach(async stage=>{
 const list=JSON.parse($('script[type="application/json"]',stage).textContent),p=window.Lights.porch($('.fly-porch',stage),['The map','The view','22 places']);p.say('Lighting up North Texas');
 try{load().then(()=>p.lit(0));const wide=innerWidth>800,{gl,map}=await make($('.fly-map',stage),{credit:wide?'bottom-right':'top-left'});p.lit(1);stage.classList.add('flying');
  const box=[[-97.2,32.70],[-96.36,33.37]];map.fitBounds(box,{padding:wide?{top:60,bottom:60,left:Math.min(560,innerWidth*.42),right:60}:{top:40,bottom:230,left:30,right:30},duration:calm?0:2600});bright(map,2400);
  const lit=window.Lights.lit();list.forEach(a=>{const e=pin(gl,map,[a.lon,a.lat],a.name,lit.has(a.slug)?'seen small':'small','a');e.href=a.slug+'/'});p.lit(2);p.say('Lights on');stage.classList.add('landed');
 }catch{stage.classList.add('still');p.say('');const t=$('.line',stage);if(t)t.textContent='Twenty-two places across North Texas. Pick one below and take a look from above.'}
});
})();
