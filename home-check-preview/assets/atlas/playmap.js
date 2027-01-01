(()=>{'use strict';
const root=document.querySelector('[data-play-atlas]');if(!root)return;
const q=(s,r=root)=>r.querySelector(s),qa=(s,r=root)=>[...r.querySelectorAll(s)];
let config;try{config=JSON.parse(q('[data-play-config]').textContent)}catch(_){return}
const points=config.points,views=new Map(config.views.map(v=>[v.id,v])),frame=q('[data-map-frame]');
const selectors={controls:'[data-play-controls]',list:'[data-play-list]',name:'[data-map-name]',type:'[data-map-type]',desc:'[data-map-description]',guide:'[data-map-guide]',drill:'[data-map-drill]',source:'[data-map-source]',save:'[data-map-save]',status:'[data-map-status]',enlarge:'[data-map-enlarge]',poster:'[data-map-poster]',noteModel:'[data-note-model]',category:'[data-map-category]',map:'[data-geo-map]',loading:'[data-geo-loading]',orientation:'[data-geo-orientation]',surface:'[data-map-surface]',mode:'[data-geo-mode-note]',day:'[data-map-day]',enable:'[data-map-enable]',static:'[data-static-map]',staticImage:'[data-static-image]',staticPoster:'[data-static-poster]',staticTrace:'[data-static-trace]',staticPins:'[data-static-pins]',staticCurrent:'[data-static-current]',reset:'[data-reset-camera]'};
const el=Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,q(s)]));if(Object.values(el).some(x=>!x))return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentView='metro',currentPoint='mckinney',map=null,ready=false,markerSet=[],contextSet=[],overhead=reduce,aerialMode=false,layoutFrame=0,loadTimer=0,stage='static',request=0,libraryLoad=null,libraryReady=false,staticMarkers=[],traceCache=new Map();
const asset='../assets/atlas/geo/';
function rowSave(slug){if(!slug)return null;return [...document.querySelectorAll('[data-atlas-list] [data-save]')].find(b=>b.dataset.save===slug)||null}
function syncSave(){const p=points[currentPoint],button=rowSave(p?.guide);el.save.hidden=!button;if(button){const on=button.getAttribute('aria-pressed')==='true';el.save.setAttribute('aria-pressed',String(on));q('span',el.save).textContent=on?'Guide saved':'Save guide';el.save.setAttribute('aria-label',on?'Remove '+(button.dataset.name||'area')+' from saved guides':'Save '+(button.dataset.name||'area')+' guide')}}
function saveUrl(){try{const u=new URL(location.href);u.searchParams.set('map',currentView);u.searchParams.set('place',currentPoint);if(aerialMode)u.searchParams.set('surface','aerial');else u.searchParams.delete('surface');history.replaceState(history.state,'',u.href)}catch(_){}}
function arrow(parent){const a=document.createElement('span');a.setAttribute('aria-hidden','true');a.textContent='→';parent.append(a)}
function markCurrent(){
 for(const m of staticMarkers){const yes=m.id===currentPoint;m.button.classList.toggle('is-selected',yes);m.button.setAttribute('aria-pressed',String(yes))}
 for(const b of qa('[data-map-choice]'))b.setAttribute('aria-pressed',String(b.dataset.mapChoice===currentPoint&&b.closest('[data-map-place-list]')?.dataset.mapPlaceList===currentView));
 for(const m of markerSet){const yes=m.id===currentPoint;m.button.classList.toggle('is-selected',yes);m.button.setAttribute('aria-pressed',String(yes));m.button.style.zIndex=yes?'20':(m.point.landmark!=null||m.point.model)?'10':'12'}
 if(ready&&map.getLayer('zones-selected'))map.setFilter('zones-selected',['==',['get','id'],currentPoint]);
 scheduleLayout()
}
function show(id,options={}){const p=points[id],view=views.get(currentView);if(!p||!view.markers.includes(id))return;currentPoint=id;el.staticCurrent.textContent=p.name;markCurrent();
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
function rasterLayer(id,kind){return id+'-'+kind}
function refreshSurface(){
 const kind=aerialMode?'aerial':'render';
 el.surface.setAttribute('aria-pressed',String(aerialMode));el.surface.textContent=aerialMode?'Rendered':'Aerial';
 el.surface.setAttribute('aria-label',aerialMode?'Show illustrated map':'Show public aerial imagery');
 if(stage!=='ready')refreshStatic();if(!ready)return;
 const active=currentView==='corridor'?'metro':currentView;
 for(const id of ['regional','metro','dallas','downtown'])for(const mode of ['aerial','render']){
  const layer=rasterLayer(id,mode);if(map.getLayer(layer))map.setLayoutProperty(layer,'visibility','none')
 }
 // Only the requested view and its regional background are fetched.
 for(const id of ['regional',active]){
  const layer=rasterLayer(id,kind),a=config.aerial[id];
  if(!map.getSource(layer))map.addSource(layer,{type:'image',url:asset+(aerialMode?a.file:a.renderFile),coordinates:a.corners});
  if(!map.getLayer(layer))map.addLayer({id:layer,type:'raster',source:layer,paint:{'raster-opacity':1,'raster-fade-duration':reduce?0:180}},'roads-under');
  else map.setLayoutProperty(layer,'visibility','visible');
 }
 // A previously loaded regional layer must always sit beneath the selected detail.
 map.moveLayer(rasterLayer('regional',kind),rasterLayer(active,kind));
 map.setPaintProperty('roads-under','line-opacity',aerialMode?.69:.18);
 map.setPaintProperty('roads','line-opacity',aerialMode?.56:.28);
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
 if(stage!=='ready')refreshStatic(true);
 for(const n of qa('[data-map-place-list]'))n.hidden=n.dataset.mapPlaceList!==id;
 for(const b of qa('[data-map-view-switch]'))b.setAttribute('aria-pressed',String(b.dataset.mapViewSwitch===id));
 show(v.markers.includes(selected)?selected:v.default,{url,camera:false});
 if(ready)animateView();else scheduleLayout()
}
function choose(id){const p=points[id];if(!p)return;if(p.drill){setView(p.drill);el.status.textContent=(views.get(p.drill)?.label||p.name)+' map opened.'}else show(id,{camera:true})}
function scheduleLayout(){if(layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layoutLabels()})}
const mercator=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
function sourceProjection(coord,id){
 const a=config.aerial[id].corners;
 return [(coord[0]-a[0][0])/(a[1][0]-a[0][0]),(mercator(a[0][1])-mercator(coord[1]))/(mercator(a[0][1])-mercator(a[3][1]))];
}
function staticProjection(coord){
 const id=currentView==='corridor'?'metro':currentView,raw=sourceProjection(coord,id);
 if(matchMedia('(max-width:760px)').matches){const crop=config.mobileCrops[currentView];return [(raw[0]-crop.x)/crop.width,(raw[1]-crop.y)/crop.height]}
 if(currentView!=='corridor')return raw;
 const nw=sourceProjection([-96.96,33.245],id),se=sourceProjection([-96.55,32.99],id);
 return [(raw[0]-nw[0])/(se[0]-nw[0]),(raw[1]-nw[1])/(se[1]-nw[1])];
}
const traceAttributes=['d','fill','fill-opacity','stroke','stroke-opacity','stroke-width','stroke-dasharray'];
function makeTrace(text){
 const source=new DOMParser().parseFromString(text,'image/svg+xml'),svg=source.documentElement;
 if(svg.localName!=='svg'||source.querySelector('parsererror'))throw new Error('Invalid map overlay');
 const box=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
 if(!box||box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)throw new Error('Invalid map extent');
 const ns='http://www.w3.org/2000/svg',out=document.createElementNS(ns,'svg');
 out.setAttribute('viewBox',box.join(' '));out.setAttribute('preserveAspectRatio','none');out.setAttribute('aria-hidden','true');out.setAttribute('focusable','false');out.setAttribute('fill','none');
 for(const old of svg.querySelectorAll('path')){
  const path=document.createElementNS(ns,'path');
  for(const attr of traceAttributes){const value=old.getAttribute(attr);if(value==null)continue;
   if((attr==='fill'||attr==='stroke')&&!/^(?:none|#[0-9a-f]{3,8})$/i.test(value))continue;
   path.setAttribute(attr,value)
  }
  out.append(path)
 }
 return out
}
function loadStaticTrace(url){
 if(el.staticTrace.dataset.src===url)return;
 el.staticTrace.dataset.src=url;el.staticTrace.replaceChildren();
 let work=traceCache.get(url);
 if(!work){work=fetch(url,{credentials:'same-origin'}).then(response=>{if(!response.ok)throw new Error('Map overlay unavailable');return response.text()});traceCache.set(url,work)}
 work.then(text=>{if(el.staticTrace.dataset.src!==url)return;el.staticTrace.replaceChildren(makeTrace(text))}).catch(()=>{
  traceCache.delete(url);if(el.staticTrace.dataset.src===url){delete el.staticTrace.dataset.src;el.mode.hidden=false;el.mode.textContent='Map lines unavailable. Places remain selectable.'}
 })
}
function refreshStatic(rebuild=false){
 const id=currentView;
 const small=matchMedia('(max-width:760px)').matches;
 const target=asset+id+(aerialMode?'-static-aerial':'-static-render')+(small?'-small':'')+'.webp',trace=asset+id+'-static-lines'+(small?'-small':'')+'.svg';
 el.static.setAttribute('aria-label',views.get(currentView).label+' neighborhood map');el.staticImage.style.backgroundImage='url("'+target+'")';
 if(el.staticPoster.getAttribute('src')!==target){
  el.staticImage.classList.add('is-loading');
  const done=()=>el.staticImage.classList.remove('is-loading');
  el.staticPoster.onload=done;el.staticPoster.onerror=()=>{done();el.mode.hidden=false;el.mode.textContent='Map image unavailable. Select from the list.'};
  el.staticPoster.setAttribute('src',target);
 }
 loadStaticTrace(trace);
 if(rebuild){staticMarkers=[];el.staticPins.replaceChildren();for(const pid of views.get(currentView).markers){const point=points[pid],button=makeButton(point,pid,false);el.staticPins.append(button);staticMarkers.push({id:pid,point,button})}}
 scheduleLayout()
}
function layoutLabels(){
 const live=ready&&stage==='ready',records=live?markerSet:staticMarkers;
 const w=frame.clientWidth,h=frame.clientHeight;if(!w||!h)return;
 const wide=w>660,icons=[],labels=[],hits=[];
 const score=m=>(m.id===currentPoint?10000:0)+(m.point.drill?30:0)+(m.point.landmark!=null||m.point.model?20:0);
 const ranked=[...records].sort((a,b)=>score(b)-score(a));
 const overlap=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
 const inBounds=b=>b.l>=2&&b.r<=w-2&&b.t>=2&&b.b<=h-2;
 // Account for actual hit areas, label boxes and map controls; all hidden points
 // remain operable from the complete accessible list below the map.
 const controls=q('[data-geo-orientation]').getBoundingClientRect(),bounds=frame.getBoundingClientRect();
 const occupied=[{l:controls.left-bounds.left-5,r:controls.right-bounds.left+5,t:controls.top-bounds.top-5,b:controls.bottom-bounds.top+5}];
 if(live)occupied.push({l:w-52,r:w,t:h-142,b:h});
 else {occupied.push({l:w-40,r:w,t:0,b:44});occupied.push({l:0,r:Math.min(w*.68,230),t:h-28,b:h})}
 for(const m of ranked){
  const pt=live?map.project(m.point.coordinate):(()=>{const p=staticProjection(m.point.coordinate);return{x:p[0]*w,y:p[1]*h}})();
  m.pt=pt;const selected=m.id===currentPoint,hit={l:pt.x-22,r:pt.x+22,t:pt.y-22,b:pt.y+22};
  const show=inBounds(hit)&&(!hits.some(b=>overlap(hit,b))&&!occupied.some(b=>overlap(hit,b))||selected);
  m.button.hidden=!show;m.button.tabIndex=show?0:-1;
  if(!live){m.button.style.left=pt.x+'px';m.button.style.top=pt.y+'px'}
  m.visible=show;if(show)hits.push(hit)
 }
 // 3D keeps the maquettes; mobile gives priority to the selected place rather
 // than covering neighbors or creating untappable targets.
 if(live)for(const m of ranked){const pt=m.pt,selected=m.id===currentPoint,hasIcon=m.point.landmark!=null||m.point.model;
  const iw=wide?(selected?148:112):(selected?98:70),ih=iw*(m.point.modelSheet==='downtown'?.88:.67);
  const box={l:pt.x-iw/2,r:pt.x+iw/2,t:pt.y-ih-9,b:pt.y-5};
  const others=hits.filter(b=>!(b.l===pt.x-22&&b.t===pt.y-22));
  const can=!!(hasIcon&&m.visible&&(wide||selected)&&inBounds(box)&&![...others,...icons,...occupied].some(b=>overlap(box,b)));
  m.button.classList.toggle('geo-icon-hidden',!can);if(can)icons.push(box)
 }
 for(const m of ranked){
  if(!m.visible)continue;
  const pt=m.pt,label=q('.geo-label',m.button),selected=m.id===currentPoint;
  const textW=Math.min(w-12,Math.max(58,label?.offsetWidth||m.point.label.length*(wide?7.2:6.4)+18)),textH=Math.max(24,label?.offsetHeight||25);
  const side=textW/2+26,dy=textH/2+27;
  const candidates=[[0,dy],[side,0],[-side,0],[side,dy],[-side,dy],[0,-dy],[side,-dy],[-side,-dy],[0,dy+25],[side+8,dy+25],[-side-8,dy+25],[0,-dy-25]];
  let winner;
  for(const [x,y]of candidates){const b={l:pt.x+x-textW/2,r:pt.x+x+textW/2,t:pt.y+y-textH/2,b:pt.y+y+textH/2};if(!inBounds(b))continue;if(![...hits,...labels,...icons,...occupied].some(o=>overlap(b,o))){winner={x,y,b};break}}
  // A selected place is also shown in the fixed selected-neighborhood rail.
  m.button.classList.toggle('geo-label-hidden',!winner);
  m.button.classList.toggle('geo-leader-visible',!!winner&&(Math.abs(winner.x)>26||Math.abs(winner.y)>37));
  if(winner){m.button.style.setProperty('--label-x',winner.x+'px');m.button.style.setProperty('--label-y',winner.y+'px');const d=Math.hypot(winner.x,winner.y);m.button.style.setProperty('--leader-width',Math.max(0,d-9)+'px');m.button.style.setProperty('--leader-angle',Math.atan2(winner.y,winner.x)+'rad');labels.push(winner.b)}
 }
}
function setModel(model,p,id){
 for(const cls of [...model.classList])if(cls.startsWith('geo-model-'))model.classList.remove(cls);model.classList.toggle('geo-destination-model',!!p.model);if(p.model)model.classList.add('geo-model-'+p.model);
 model.classList.toggle('geo-downtown-model',p.modelSheet==='downtown');model.classList.toggle('geo-bottom-cell',p.modelSheet==='downtown'&&p.landmark>=3);model.classList.toggle('geo-addison-model',id==='addison');
 if(!p.model)model.style.setProperty('--cell-x',(p.landmark%3)*50+'%');model.style.setProperty('--cell-y',Math.floor(p.landmark/3)*(p.modelSheet==='downtown'?100:50)+'%')
}
function makeButton(point,id,live){
 const button=document.createElement('button');button.type='button';button.className='geo-place-marker'+(live?'':' geo-static-marker');button.dataset.geoPoint=id;button.setAttribute('aria-label',point.name);button.setAttribute('aria-pressed','false');button.style.setProperty('--zone',point.color);
 if(live&&(point.landmark!=null||point.model)){const model=document.createElement('span');model.className='geo-maquette';model.setAttribute('aria-hidden','true');setModel(model,point,id);button.append(model)}
 const leader=document.createElement('span');leader.className='geo-leader';leader.setAttribute('aria-hidden','true');button.append(leader);
 const dot=document.createElement('span');dot.className='geo-pin';dot.setAttribute('aria-hidden','true');button.append(dot);
 const label=document.createElement('span');label.className='geo-label';label.textContent=point.label;button.append(label);
 button.addEventListener('click',e=>{e.stopPropagation();choose(id)});return button
}
function makeMarkers(){
 for(const m of [...markerSet,...contextSet])m.marker.remove();markerSet=[];contextSet=[];
 const view=views.get(currentView);
 for(const id of view.markers){const point=points[id],button=makeButton(point,id,true);
 const marker=new maplibregl.Marker({element:button,anchor:'center',pitchAlignment:'viewport',rotationAlignment:'viewport'}).setLngLat(point.coordinate).addTo(map);
 button.setAttribute('aria-label',point.name);markerSet.push({id,button,marker,point})}
 if(frame.clientWidth>660)for(const [label,coord] of config.contextLabels[currentView]||[]){const span=document.createElement('span');span.className='geo-context';span.textContent=label;span.setAttribute('aria-hidden','true');const marker=new maplibregl.Marker({element:span,anchor:'center',pitchAlignment:'viewport',rotationAlignment:'viewport'}).setLngLat(coord).addTo(map);contextSet.push({marker})}
 scheduleLayout()
}
function fallback(message=''){
 ++request;clearTimeout(loadTimer);if(map){try{map.remove()}catch(_){}map=null}ready=false;stage='static';markerSet=[];contextSet=[];frame.classList.remove('geo-ready');el.static.hidden=false;el.map.hidden=true;el.map.setAttribute('aria-hidden','true');el.loading.hidden=true;el.orientation.hidden=false;el.reset.hidden=true;el.mode.hidden=!message;el.mode.textContent=message;el.enlarge.hidden=true;el.enable.textContent='Explore in 3D';el.enable.setAttribute('aria-expanded','false');refreshSurface();setView(currentView,currentPoint,false)
}
function loadLibrary(){
 if(libraryReady&&window.maplibregl)return Promise.resolve();
 if(libraryLoad)return libraryLoad;
 libraryLoad=new Promise((resolve,reject)=>{
 let settled=false,timeout,cssReady=false,jsReady=!!window.maplibregl;const style=document.createElement('link'),script=document.createElement('script');
 const finish=err=>{if(settled)return;settled=true;clearTimeout(timeout);if(err){script.remove();style.remove();libraryLoad=null;reject(err)}else {libraryReady=true;resolve()}};
 style.rel='stylesheet';style.href=asset+'maplibre-gl.css';script.src=asset+'maplibre-gl.js';script.async=true;
 const complete=()=>{if(cssReady&&jsReady)finish()};style.onload=()=>{cssReady=true;complete()};style.onerror=()=>finish(new Error('Map style unavailable'));script.onload=()=>{if(!window.maplibregl){finish(new Error('Map library unavailable'));return}jsReady=true;complete()};script.onerror=()=>finish(new Error('Map library unavailable'));
 document.head.append(style);if(!jsReady)document.head.append(script);timeout=setTimeout(()=>finish(new Error('Map library timed out')),15000);
 });return libraryLoad
}
async function start3D(){
 const token=++request;stage='loading';el.enable.textContent='Cancel 3D';el.enable.setAttribute('aria-expanded','true');el.loading.hidden=false;el.loading.textContent='Preparing 3D';el.mode.hidden=true;
 try{await loadLibrary();if(token!==request)return;initGeo(token)}catch(_){if(token===request)fallback('3D unavailable. The atlas still works.')}
}
function initGeo(token){
 if(!window.maplibregl){fallback('3D unavailable. The atlas still works.');return}
 el.map.hidden=false;el.map.setAttribute('aria-hidden','true');el.loading.hidden=false;
 const sources={roads:{type:'geojson',data:asset+'roads.geojson'},cities:{type:'geojson',data:asset+'places.geojson'},zones:{type:'geojson',data:activeZones()}};
 const layers=[{id:'background',type:'background',paint:{'background-color':'#172d24'}},
 {id:'roads-under',type:'line',source:'roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#1a3028','line-width':['interpolate',['linear'],['zoom'],8,1.4,11,2.8,14,4.6],'line-opacity':aerialMode?.69:.18}},
 {id:'roads',type:'line',source:'roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#e2cfa5','line-width':['interpolate',['linear'],['zoom'],8,.45,11,1.05,14,1.8],'line-opacity':aerialMode?.56:.28}},
 {id:'city-limits',type:'line',source:'cities',layout:{visibility:currentView==='downtown'?'none':'visible'},paint:{'line-color':'#eee7c6','line-width':['interpolate',['linear'],['zoom'],8,.7,12,1.4],'line-opacity':.65,'line-dasharray':[3,2]}},
 {id:'zones',type:'fill',source:'zones',paint:{'fill-color':['get','color'],'fill-opacity':.36}},
 {id:'zones-line',type:'line',source:'zones',paint:{'line-color':['get','color'],'line-width':1.45,'line-opacity':.83}},
 {id:'zones-selected',type:'line',source:'zones',filter:['==',['get','id'],currentPoint],paint:{'line-color':'#ffe2a2','line-width':2.75,'line-opacity':.95}}];
 try{map=new maplibregl.Map({container:el.map,style:{version:8,sources,layers},...cameraForView(),minZoom:8.2,maxZoom:15.4,maxBounds:[[-98.85,31.7],[-94.95,34.4]],maxPitch:65,attributionControl:false,scrollZoom:false,cooperativeGestures:true,renderWorldCopies:false,fadeDuration:reduce?0:200,dragRotate:true,antialias:true});
 map.addControl(new maplibregl.NavigationControl({showZoom:true,showCompass:true,visualizePitch:true}),'bottom-right');
 map.on('load',()=>{if(!map||token!==request)return;ready=true;animateView(true);map.resize()});
 map.on('idle',()=>{if(!map||!ready||token!==request||stage!=='loading')return;
  const active=currentView==='corridor'?'metro':currentView,layer=rasterLayer(active,aerialMode?'aerial':'render');
  if(!map.isSourceLoaded(layer))return;
  // The map CSS loads asynchronously; never expose a collapsed canvas.
  const rect=el.map.getBoundingClientRect(),canvas=map.getCanvas();
  if(rect.width<100||rect.height<200||canvas.width===0||canvas.height===0||Math.abs(rect.height-frame.clientHeight)>2){map.resize();return}
  clearTimeout(loadTimer);stage='ready';frame.classList.add('geo-ready');el.static.hidden=true;el.map.setAttribute('aria-hidden','false');el.loading.hidden=true;el.orientation.hidden=false;el.reset.hidden=false;el.mode.hidden=true;el.enable.textContent='Back to atlas';el.enlarge.hidden=false;el.enlarge.textContent=overhead?'3D view':'Overhead';el.enlarge.setAttribute('aria-pressed',String(overhead));map.resize();scheduleLayout()
 });
 map.on('error',e=>{if(stage==='loading'&&e?.sourceId&&String(e.sourceId).match(/-(render|aerial)$/)&&token===request)fallback('3D unavailable. The atlas still works.')});
 map.on('move',scheduleLayout);map.on('resize',scheduleLayout);
 map.on('click','zones',e=>{const id=e.features?.[0]?.properties?.id;if(id)choose(id)});
 map.on('mouseenter','zones',()=>{map.getCanvas().style.cursor='pointer'});map.on('mouseleave','zones',()=>{map.getCanvas().style.cursor=''});
 loadTimer=setTimeout(()=>{if(stage==='loading'&&token===request)fallback('3D unavailable. The atlas still works.')},15000);
 }catch(_){if(token===request)fallback('3D unavailable. The atlas still works.')}
}
for(const b of qa('[data-map-view-switch]'))b.addEventListener('click',()=>setView(b.dataset.mapViewSwitch));
for(const b of qa('[data-map-choice]'))b.addEventListener('click',()=>choose(b.dataset.mapChoice));
el.enable.addEventListener('click',()=>{if(stage==='static')start3D();else fallback()});
el.drill.addEventListener('click',()=>setView(el.drill.dataset.mapDrill));
el.save.addEventListener('click',()=>{const b=rowSave(points[currentPoint]?.guide);if(b){b.click();syncSave()}});
const list=document.querySelector('[data-atlas-list]');if(list&&'MutationObserver'in window)new MutationObserver(syncSave).observe(list,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
addEventListener('storage',()=>setTimeout(syncSave,0));
el.enlarge.addEventListener('click',()=>{if(!ready)return;overhead=!overhead;el.enlarge.setAttribute('aria-pressed',String(overhead));el.enlarge.textContent=overhead?'3D view':'Overhead';const v=cameraForView();if(reduce)map.jumpTo({pitch:v.pitch,bearing:v.bearing});else map.easeTo({pitch:v.pitch,bearing:v.bearing,duration:650,essential:false})});
el.surface.addEventListener('click',()=>{aerialMode=!aerialMode;refreshSurface();saveUrl();el.status.textContent=aerialMode?'Source aerial imagery shown.':'Illustrated landscape shown.'});
el.reset.addEventListener('click',()=>{if(ready)animateView()});
if('ResizeObserver'in window)new ResizeObserver(()=>{if(map)map.resize();if(stage!=='ready')refreshStatic();scheduleLayout()}).observe(frame);else addEventListener('resize',scheduleLayout);
let wanted='metro',place,lightweight=false;try{const u=new URL(location.href);if(views.has(u.searchParams.get('map')))wanted=u.searchParams.get('map');place=u.searchParams.get('place');aerialMode=u.searchParams.get('surface')==='aerial';lightweight=u.searchParams.get('lightweight')==='1'}catch(_){}
el.controls.hidden=false;el.list.hidden=false;setView(wanted,place,false);syncSave();refreshSurface(); // WebGL is always opt-in, including deep links.
const thumbs=qa('[data-atlas-thumb]',document);const reveal=img=>{if(!img.dataset.src)return;img.src=img.dataset.src;img.addEventListener('load',()=>img.classList.add('is-loaded'),{once:true});if(img.complete&&img.naturalWidth)img.classList.add('is-loaded')};
if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{for(const item of entries)if(item.isIntersecting){observer.unobserve(item.target);reveal(item.target)}},{rootMargin:'180px'});thumbs.forEach(img=>observer.observe(img))}else thumbs.forEach(reveal);
})();