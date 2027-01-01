(()=>{'use strict';
const root=document.querySelector('[data-play-atlas]');if(!root)return;
const q=(s,r=root)=>r.querySelector(s),qa=(s,r=root)=>[...r.querySelectorAll(s)];
let config;try{config=JSON.parse(q('[data-play-config]').textContent)}catch(_){return}
const points=config.points,views=new Map(config.views.map(v=>[v.id,v])),frame=q('[data-map-frame]');
const selectors={controls:'[data-play-controls]',list:'[data-play-list]',name:'[data-map-name]',type:'[data-map-type]',desc:'[data-map-description]',guide:'[data-map-guide]',drill:'[data-map-drill]',source:'[data-map-source]',save:'[data-map-save]',status:'[data-map-status]',enlarge:'[data-map-enlarge]',poster:'[data-map-poster]',noteModel:'[data-note-model]',category:'[data-map-category]',map:'[data-geo-map]',loading:'[data-geo-loading]',orientation:'[data-geo-orientation]',surface:'[data-map-surface]',mode:'[data-geo-mode-note]',day:'[data-map-day]'};
const el=Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,q(s)]));if(Object.values(el).some(x=>!x))return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentView='metro',currentPoint='mckinney',map=null,ready=false,markerSet=[],contextSet=[],overhead=reduce,aerialMode=false,layoutFrame=0,loadTimer=0;
const asset='../assets/atlas/geo/';
function rowSave(slug){if(!slug)return null;return [...document.querySelectorAll('[data-atlas-list] [data-save]')].find(b=>b.dataset.save===slug)||null}
function syncSave(){const p=points[currentPoint],button=rowSave(p?.guide);el.save.hidden=!button;if(button){const on=button.getAttribute('aria-pressed')==='true';el.save.setAttribute('aria-pressed',String(on));q('span',el.save).textContent=on?'Guide saved':'Save guide';el.save.setAttribute('aria-label',on?'Remove '+(button.dataset.name||'area')+' from saved guides':'Save '+(button.dataset.name||'area')+' guide')}}
function saveUrl(){try{const u=new URL(location.href);u.searchParams.set('map',currentView);u.searchParams.set('place',currentPoint);if(aerialMode)u.searchParams.set('surface','aerial');else u.searchParams.delete('surface');history.replaceState(history.state,'',u.href)}catch(_){}}
function arrow(parent){const a=document.createElement('span');a.setAttribute('aria-hidden','true');a.textContent='→';parent.append(a)}
function markCurrent(){
 for(const b of qa('[data-map-point]')){const yes=b.dataset.mapPoint===currentPoint&&b.closest('[data-map-view]')?.dataset.mapView===currentView;b.classList.toggle('is-selected',yes);b.setAttribute('aria-pressed',String(yes))}
 for(const b of qa('[data-map-choice]'))b.setAttribute('aria-pressed',String(b.dataset.mapChoice===currentPoint&&b.closest('[data-map-place-list]')?.dataset.mapPlaceList===currentView));
 for(const m of markerSet){const yes=m.id===currentPoint;m.button.classList.toggle('is-selected',yes);m.button.setAttribute('aria-pressed',String(yes));m.button.style.zIndex=yes?'20':(m.point.landmark!=null||m.point.model)?'10':'12'}
 if(ready&&map.getLayer('zones-selected'))map.setFilter('zones-selected',['==',['get','id'],currentPoint]);
 scheduleLayout()
}
function show(id,options={}){const p=points[id],view=views.get(currentView);if(!p||!view.markers.includes(id))return;currentPoint=id;markCurrent();
 el.name.textContent=p.name;el.type.textContent=p.type;el.desc.textContent=p.desc;el.category.textContent=config.categories[p.category];el.category.style.setProperty('--zone',p.color);el.day.replaceChildren(...(p.day||[]).map(stop=>{const li=document.createElement('li');li.textContent=stop;return li}));
 const localModel=p.guide==='downtown-dallas'&&id!=='downtown-dallas'&&id!=='dallas-cluster'&&p.landmark!=null;
 el.noteModel.hidden=!localModel;el.poster.hidden=localModel;el.poster.onerror=null;
 if(localModel){setModel(el.noteModel,p,id);el.noteModel.setAttribute('aria-label',p.detail+' illustration')}else {el.poster.onerror=()=>{if(currentPoint!==id||!p.model)return;el.poster.hidden=true;el.noteModel.hidden=false;setModel(el.noteModel,p,id);el.noteModel.setAttribute('aria-label',p.detail+' illustration')};if(el.poster.getAttribute('src')!==p.poster)el.poster.setAttribute('src',p.poster);else if(el.poster.complete&&!el.poster.naturalWidth&&p.model)el.poster.onerror()}
 el.guide.href=p.guide+'/';el.guide.textContent=p.guideText||'Spend a day';arrow(el.guide);
 el.source.href=p.source;el.drill.hidden=!p.drill;
 if(p.drill){el.drill.dataset.mapDrill=p.drill;el.drill.textContent=p.drill==='downtown'?'Explore downtown':p.drill==='corridor'?'Explore Plano & Frisco':'Explore Dallas';arrow(el.drill)}
 syncSave();el.status.textContent=p.name+' selected. '+p.desc;
 if(options.url!==false)saveUrl();
 if(options.camera&&ready)moveToPoint(p)
}
function activeZones(){return {type:'FeatureCollection',features:config.zones.features.filter(f=>views.get(currentView).markers.includes(f.properties.id))}}
function cameraForView(){
 const c=config.mapViews[currentView],w=frame.clientWidth||900;
 const adjust=Math.min(.12,Math.max(-1.22,Math.log2(w/930)));
 return {center:c.center,zoom:c.zoom+adjust,pitch:overhead?0:Math.max(26,c.pitch-(w<650?12:0)),bearing:overhead?0:c.bearing}
}
function surfaceVisible(id){return id==='regional'||id==='metro'||id==='dallas'&&(currentView==='dallas'||currentView==='downtown')||id==='downtown'&&currentView==='downtown'}
function refreshSurface(){
 if(!ready)return;
 for(const id of ['regional','metro','dallas','downtown']){
  map.setLayoutProperty(id+'-aerial','visibility',aerialMode&&surfaceVisible(id)?'visible':'none');
  map.setLayoutProperty(id+'-render','visibility',!aerialMode&&surfaceVisible(id)?'visible':'none')
 }
 map.setPaintProperty('roads-under','line-opacity',aerialMode?.69:.18);
 map.setPaintProperty('roads','line-opacity',aerialMode?.56:.28);
 el.surface.setAttribute('aria-pressed',String(aerialMode));el.surface.textContent=aerialMode?'Rendered':'Aerial';
 el.surface.setAttribute('aria-label',aerialMode?'Show illustrated map':'Show public aerial imagery');
}
function animateView(initial=false){if(!ready)return;
 const c=cameraForView();
 refreshSurface();
 map.setLayoutProperty('city-limits','visibility',currentView==='downtown'?'none':'visible');
 map.getSource('zones').setData(activeZones());
 makeMarkers();
 if(initial||reduce)map.jumpTo(c);else map.flyTo({...c,duration:1150,essential:false,curve:1.22});
 markCurrent();
}
function moveToPoint(p){if(!ready)return;const pt=map.project(p.coordinate),w=frame.clientWidth,h=frame.clientHeight;
 // The camera moves only enough to comfortably frame a chosen destination.
 const base=cameraForView();const zoom=Math.min(Math.max(map.getZoom(),p.guide==='legacy-west'||p.guide==='shops-at-legacy'?13.3:base.zoom+.18),p.guide==='legacy-west'||p.guide==='shops-at-legacy'?13.8:base.zoom+1.0);
 if(reduce)map.jumpTo({center:p.coordinate,zoom});else map.easeTo({center:p.coordinate,zoom,duration:750,padding:{top:25,bottom:45,left:0,right:0},essential:false})
}
function setView(id,selected,url=true){const v=views.get(id);if(!v)return;currentView=id;q('span',el.orientation).textContent=v.label;
 for(const n of qa('[data-map-view]')){const on=n.dataset.mapView===id;n.hidden=ready||!on;for(const b of qa('[data-map-point]',n))b.setAttribute('tabindex',on&&!ready?'0':'-1')}
 for(const n of qa('[data-map-place-list]'))n.hidden=n.dataset.mapPlaceList!==id;
 for(const b of qa('[data-map-view-switch]'))b.setAttribute('aria-pressed',String(b.dataset.mapViewSwitch===id));
 show(v.markers.includes(selected)?selected:v.default,{url,camera:false});
 if(ready)animateView();else if(frame.dataset.enlarged==='true')frame.scrollLeft=Math.max(0,(frame.scrollWidth-frame.clientWidth)/2)
}
function choose(id){const p=points[id];if(!p)return;if(p.drill){setView(p.drill);el.status.textContent=(views.get(p.drill)?.label||p.name)+' map opened.'}else show(id,{camera:true})}
function scheduleLayout(){if(!ready||layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layoutLabels()})}
function layoutLabels(){
 if(!map)return;
 const w=frame.clientWidth,h=frame.clientHeight,wide=w>660,icons=[],labels=[];
 const ranked=[...markerSet].sort((a,b)=>((b.id===currentPoint?100:0)+(b.point.landmark!=null||b.point.model?10:0))-((a.id===currentPoint?100:0)+(a.point.landmark!=null||a.point.model?10:0)));
 const overlap=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
 for(const m of ranked){
  const pt=map.project(m.point.coordinate),selected=m.id===currentPoint;
  m.pt=pt;m.inBounds=pt.x>20&&pt.x<w-20&&pt.y>35&&pt.y<h-18;
  const hasIcon=m.point.landmark!=null||!!m.point.model,iw=wide?(selected?148:112):(selected?106:78),ih=iw*(m.point.modelSheet==='downtown'?.88:.67);
  const box={l:pt.x-iw/2,r:pt.x+iw/2,t:pt.y-ih-7,b:pt.y+4};
  const canIcon=hasIcon&&m.inBounds&&(selected||!icons.some(b=>overlap(box,b)));
  m.button.classList.toggle('geo-icon-hidden',!canIcon);
  if(canIcon)icons.push(box)
 }
 for(const m of ranked){
  const pt=m.pt,selected=m.id===currentPoint,textW=Math.min(170,Math.max(62,m.point.label.length*(wide?7.2:6.2)+19));
  const candidates=[[0,25],[textW/2+14,0],[-textW/2-14,0],[textW/2+9,25],[-textW/2-9,25],[0,-26],[textW/2+16,-26],[-textW/2-16,-26],[0,46],[textW/2+25,46],[-textW/2-25,46],[0,-48],[0,-66],[textW/2+42,-42],[-textW/2-42,-42],[textW/2+48,45],[-textW/2-48,45],[textW/2+38,-72],[-textW/2-38,-72],[0,70]];
  let winner;
  for(const [x,y] of candidates){const b={l:pt.x+x-textW/2,r:pt.x+x+textW/2,t:pt.y+y-12,b:pt.y+y+12};if(b.l<4||b.r>w-4||b.t<3||b.b>h-3)continue;if(![...icons,...labels].some(o=>overlap(b,o))){winner={x,y,b};break}}
  if(!winner&&selected&&m.inBounds){const x=Math.min(w-textW/2-4,Math.max(textW/2+4,pt.x))-pt.x,y=Math.min(h-15,Math.max(15,pt.y+25))-pt.y;winner={x,y,b:{l:pt.x+x-textW/2,r:pt.x+x+textW/2,t:pt.y+y-12,b:pt.y+y+12}}}
  m.button.classList.toggle('geo-label-hidden',!winner);
  if(!winner)m.button.classList.remove('geo-leader-visible');if(winner){m.button.style.setProperty('--label-x',winner.x+'px');m.button.style.setProperty('--label-y',winner.y+'px');const d=Math.hypot(winner.x,winner.y);m.button.style.setProperty('--leader-width',Math.max(0,d-10)+'px');m.button.style.setProperty('--leader-angle',Math.atan2(winner.y,winner.x)+'rad');m.button.classList.toggle('geo-leader-visible',Math.abs(winner.x)>25||Math.abs(winner.y)>37);labels.push(winner.b)}
 }
}
function setModel(model,p,id){
 for(const cls of [...model.classList])if(cls.startsWith('geo-model-'))model.classList.remove(cls);model.classList.toggle('geo-destination-model',!!p.model);if(p.model)model.classList.add('geo-model-'+p.model);
 model.classList.toggle('geo-downtown-model',p.modelSheet==='downtown');model.classList.toggle('geo-bottom-cell',p.modelSheet==='downtown'&&p.landmark>=3);model.classList.toggle('geo-addison-model',id==='addison');
 if(!p.model)model.style.setProperty('--cell-x',(p.landmark%3)*50+'%');model.style.setProperty('--cell-y',Math.floor(p.landmark/3)*(p.modelSheet==='downtown'?100:50)+'%')
}
function makeMarkers(){
 for(const m of [...markerSet,...contextSet])m.marker.remove();markerSet=[];contextSet=[];
 const view=views.get(currentView);
 for(const id of view.markers){const point=points[id],button=document.createElement('button');button.type='button';button.className='geo-place-marker';button.dataset.geoPoint=id;button.setAttribute('aria-label',point.name);button.setAttribute('aria-pressed','false');button.style.setProperty('--zone',point.color);
  if(point.landmark!=null||point.model){const model=document.createElement('span');model.className='geo-maquette';model.setAttribute('aria-hidden','true');setModel(model,point,id);button.append(model)}
  const leader=document.createElement('span');leader.className='geo-leader';leader.setAttribute('aria-hidden','true');button.append(leader);const dot=document.createElement('span');dot.className='geo-pin';dot.setAttribute('aria-hidden','true');button.append(dot);
  const label=document.createElement('span');label.className='geo-label';label.textContent=point.label;button.append(label);
  button.addEventListener('click',e=>{e.stopPropagation();choose(id)});
  const marker=new maplibregl.Marker({element:button,anchor:'center',pitchAlignment:'viewport',rotationAlignment:'viewport'}).setLngLat(point.coordinate).addTo(map);
  // MapLibre supplies a generic label; restore the actual destination after insertion.
  button.setAttribute('aria-label',point.name);
  markerSet.push({id,button,marker,point})
 }
 for(const [label,coord] of config.contextLabels[currentView]||[]){const span=document.createElement('span');span.className='geo-context';span.textContent=label;span.setAttribute('aria-hidden','true');const marker=new maplibregl.Marker({element:span,anchor:'center',pitchAlignment:'viewport',rotationAlignment:'viewport'}).setLngLat(coord).addTo(map);contextSet.push({marker})}
 scheduleLayout()
}
function fallback(){clearTimeout(loadTimer);if(map){try{map.remove()}catch(_){}map=null}ready=false;frame.classList.remove('geo-ready');el.map.hidden=true;el.loading.hidden=true;el.orientation.hidden=true;el.mode.hidden=false;el.mode.textContent=aerialMode?'Aerial map':'Illustrated map';for(const n of qa('[data-map-view]')){const id=n.dataset.mapView;const im=q('image',n);const layer=config.aerial[id==='corridor'?'metro':id];if(im&&layer)im.setAttribute('href',asset+(aerialMode?layer.file:layer.renderFile))}el.enlarge.textContent='Enlarge map';el.enlarge.setAttribute('aria-pressed','false');setView(currentView,currentPoint,false)}
function initGeo(){
 if(!window.maplibregl){fallback();return}
 el.map.hidden=false;el.loading.hidden=false;
 const sources={roads:{type:'geojson',data:asset+'roads.geojson'},cities:{type:'geojson',data:asset+'places.geojson'},zones:{type:'geojson',data:activeZones()}};
 for(const id of ['regional','metro','dallas','downtown']){
 sources[id+'-image']={type:'image',url:asset+config.aerial[id].file,coordinates:config.aerial[id].corners};
 sources[id+'-render-image']={type:'image',url:asset+config.aerial[id].renderFile,coordinates:config.aerial[id].corners};
 }
 const layers=[{id:'background',type:'background',paint:{'background-color':'#172d24'}},
 ...['regional','metro','dallas','downtown'].map(id=>({id:id+'-render',type:'raster',source:id+'-render-image',layout:{visibility:!aerialMode&&surfaceVisible(id)?'visible':'none'},paint:{'raster-opacity':1,'raster-fade-duration':230}})),
 ...['regional','metro','dallas','downtown'].map(id=>({id:id+'-aerial',type:'raster',source:id+'-image',layout:{visibility:aerialMode&&surfaceVisible(id)?'visible':'none'},paint:{'raster-opacity':1,'raster-fade-duration':230}})),
 {id:'roads-under',type:'line',source:'roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#1a3028','line-width':['interpolate',['linear'],['zoom'],8,1.4,11,2.8,14,4.6],'line-opacity':aerialMode?.69:.18}},
 {id:'roads',type:'line',source:'roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#e2cfa5','line-width':['interpolate',['linear'],['zoom'],8,.45,11,1.05,14,1.8],'line-opacity':aerialMode?.56:.28}},
 {id:'city-limits',type:'line',source:'cities',layout:{visibility:currentView==='downtown'?'none':'visible'},paint:{'line-color':'#eee7c6','line-width':['interpolate',['linear'],['zoom'],8,.7,12,1.4],'line-opacity':.65,'line-dasharray':[3,2]}},
 {id:'zones',type:'fill',source:'zones',paint:{'fill-color':['get','color'],'fill-opacity':.36}},
 {id:'zones-line',type:'line',source:'zones',paint:{'line-color':['get','color'],'line-width':1.45,'line-opacity':.83}},
 {id:'zones-selected',type:'line',source:'zones',filter:['==',['get','id'],currentPoint],paint:{'line-color':'#ffe2a2','line-width':2.75,'line-opacity':.95}}];
 try{map=new maplibregl.Map({container:el.map,style:{version:8,sources,layers},...cameraForView(),minZoom:8.2,maxZoom:15.4,maxBounds:[[-98.85,31.7],[-94.95,34.4]],maxPitch:65,attributionControl:false,scrollZoom:false,cooperativeGestures:true,renderWorldCopies:false,fadeDuration:reduce?0:200,dragRotate:true,antialias:true});
 map.addControl(new maplibregl.NavigationControl({showZoom:true,showCompass:true,visualizePitch:true}),'bottom-right');
 map.on('load',()=>{if(!map)return;clearTimeout(loadTimer);ready=true;frame.classList.add('geo-ready');el.loading.hidden=true;el.orientation.hidden=false;el.mode.hidden=true;el.enlarge.textContent=overhead?'3D view':'Overhead';el.enlarge.setAttribute('aria-pressed',String(overhead));for(const n of qa('[data-map-view]')){n.hidden=true;for(const b of qa('[data-map-point]',n))b.tabIndex=-1}animateView(true);map.resize()});
 map.on('move',scheduleLayout);map.on('resize',scheduleLayout);
 map.on('click','zones',e=>{const id=e.features?.[0]?.properties?.id;if(id)choose(id)});
 map.on('mouseenter','zones',()=>{map.getCanvas().style.cursor='pointer'});map.on('mouseleave','zones',()=>{map.getCanvas().style.cursor=''});
 loadTimer=setTimeout(()=>{if(!ready)fallback()},15000);
 if('ResizeObserver'in window)new ResizeObserver(()=>{if(map){map.resize();scheduleLayout()}}).observe(frame);
 }catch(_){fallback()}
}
for(const b of qa('[data-map-view-switch]'))b.addEventListener('click',()=>setView(b.dataset.mapViewSwitch));
for(const b of qa('[data-map-choice]'))b.addEventListener('click',()=>choose(b.dataset.mapChoice));
for(const b of qa('[data-map-point]')){b.addEventListener('click',()=>choose(b.dataset.mapPoint));b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(b.dataset.mapPoint)}})}
el.drill.addEventListener('click',()=>setView(el.drill.dataset.mapDrill));
el.save.addEventListener('click',()=>{const b=rowSave(points[currentPoint]?.guide);if(b){b.click();syncSave()}});
const list=document.querySelector('[data-atlas-list]');if(list&&'MutationObserver'in window)new MutationObserver(syncSave).observe(list,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
addEventListener('storage',()=>setTimeout(syncSave,0));
el.enlarge.addEventListener('click',()=>{if(ready){overhead=!overhead;el.enlarge.setAttribute('aria-pressed',String(overhead));el.enlarge.textContent=overhead?'3D view':'Overhead';const v=cameraForView();if(reduce)map.jumpTo({pitch:v.pitch,bearing:v.bearing});else map.easeTo({pitch:v.pitch,bearing:v.bearing,duration:650,essential:false});return}
 const yes=frame.dataset.enlarged!=='true';frame.dataset.enlarged=String(yes);el.enlarge.setAttribute('aria-pressed',String(yes));el.enlarge.textContent=yes?'Fit map':'Enlarge map';frame.scrollLeft=yes?Math.max(0,(frame.scrollWidth-frame.clientWidth)/2):0});
el.surface.addEventListener('click',()=>{aerialMode=!aerialMode;if(!ready){fallback();saveUrl();return;}refreshSurface();saveUrl();el.status.textContent=aerialMode?'Source aerial imagery shown.':'Illustrated landscape shown.'});
q('[data-reset-camera]').addEventListener('click',()=>{if(ready)animateView()});
let wanted='metro',place,lightweight=false;try{const u=new URL(location.href);if(views.has(u.searchParams.get('map')))wanted=u.searchParams.get('map');place=u.searchParams.get('place');aerialMode=u.searchParams.get('surface')==='aerial';lightweight=u.searchParams.get('lightweight')==='1'}catch(_){}
el.controls.hidden=false;el.list.hidden=false;setView(wanted,place,false);syncSave();if(lightweight)fallback();else initGeo();
})();