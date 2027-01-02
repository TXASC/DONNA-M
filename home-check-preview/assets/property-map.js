/* Home Check property portrait: exact north-up Web Mercator imagery and optional FEMA polygons.
   No listing imagery, terrain tilt, house-shaped markers, or false parcel outlines. */
(()=>{'use strict';
const q=s=>document.querySelector(s),W=960,H=600,R=6378137,rad=Math.PI/180;
/* World_Imagery answers HTTP 500 ("bytes") when an export needs detail finer than its level 20 tiles:
   about 120 m of ground across 960 px in North Texas. Never ask for a narrower view than this. */
const MIN_GROUND_M=126;
const widths=[240,420,760,1380],MAP='https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export',ALT_MAP='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export',FEMA='https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query',NS='http://www.w3.org/2000/svg';
const xy=(lon,lat)=>[R*lon*rad,R*Math.log(Math.tan(Math.PI/4+lat*rad/2))];
function extent(lon,lat,index){
 const [x,y]=xy(lon,lat),dx=widths[index]/Math.cos(lat*rad),dy=dx*H/W;
 return {xmin:x-dx/2,ymin:y-dy/2,xmax:x+dx/2,ymax:y+dy/2,spatialReference:{wkid:3857}};
}
function mapURL(e,endpoint=MAP){return endpoint+'?'+new URLSearchParams({bbox:[e.xmin,e.ymin,e.xmax,e.ymax].join(','),bboxSR:'3857',imageSR:'3857',size:W+','+H,format:'jpg',transparent:'false',f:'image'})}
function points(r,e){
 if(!Array.isArray(r)||r.length<4||!r.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))return '';
 return r.map((p,i)=>(i?'L':'M')+((p[0]-e.xmin)/(e.xmax-e.xmin)*W).toFixed(2)+' '+((e.ymax-p[1])/(e.ymax-e.ymin)*H).toFixed(2)).join(' ')+' Z';
}
function init(){
 const scene=q('#hc-scene'),frame=q('#property-map-frame'),reticle=q('#map-reticle'),scale=q('#map-scale'),loading=q('#map-loading'),layer=q('#map-flood-toggle'),status=q('#map-layer-status'),geometry=q('#property-flood-geometry'),out=q('#map-zoom-out'),into=q('#map-zoom-in'),template=q('#property-aerial-template'),retry=q('#map-retry');
 if(!scene||!frame||!layer||!geometry||!template||!retry)return null;
 let aerial=null,position=null,index=1,generation=0,layerGeneration=0,layerAbort=null,imageRequests=new Set(),hedgeTimer=null,attemptGeneration=0,floodOn=false,ready=false,view=null,parcelRings=null,parcelSource=null;
 const parcelGroup=q('#property-parcel-geometry'),parcelLabel=q('#parcel-map-label');
 function parcelView(){
  if(!parcelRings)return extent(position[0],position[1],index);
  const ps=parcelRings.flat(),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const floor=MIN_GROUND_M/Math.cos(position[1]*rad),base=Math.max(floor,(maxX-minX)*1.35,(maxY-minY)*W/H*1.35),dx=Math.max(floor,widths[index]/420*base),dy=dx*H/W,x=(minX+maxX)/2,y=(minY+maxY)/2;
  return {xmin:x-dx/2,ymin:y-dy/2,xmax:x+dx/2,ymax:y+dy/2,spatialReference:{wkid:3857}};
 }
 function drawParcel(){
  if(!parcelGroup)return;parcelGroup.replaceChildren();if(!parcelRings||!view)return;
  const d=parcelRings.map(r=>points(r,view)).join(' ');if(!d)return;
  for(const [stroke,width,fill] of [['#19262b','7','none'],['#ffd598','3.5','#ffd59820']]){const path=document.createElementNS(NS,'path');path.setAttribute('d',d);path.setAttribute('fill',fill);path.setAttribute('fill-rule','evenodd');path.setAttribute('stroke',stroke);path.setAttribute('stroke-width',width);path.setAttribute('stroke-linejoin','round');parcelGroup.append(path)}
 }
 const mapNote=()=>parcelRings?'CAD parcel · '+parcelSource:'Approximate address · no boundary';
 const stopImage=(winner=null)=>{attemptGeneration++;clearTimeout(hedgeTimer);for(const req of imageRequests){clearTimeout(req.timer);req.image.onload=null;req.image.onerror=null;if(req.image!==winner){req.image.removeAttribute('src');req.image.remove()}}imageRequests.clear()};
 const clearAerial=()=>{if(aerial){aerial.remove();aerial=null}};
 const cancelLayer=()=>{layerGeneration++;if(layerAbort){layerAbort.abort();layerAbort=null}geometry.replaceChildren()};
 function setState(next,msg){frame.dataset.state=next;loading.hidden=next==='ready';loading.textContent=msg||'';reticle.hidden=true;scale.hidden=next!=='ready';layer.disabled=next!=='ready';retry.hidden=next!=='unavailable'}
 function controls(){out.disabled=index===widths.length-1;into.disabled=index===0||(!!parcelRings&&(view.xmax-view.xmin)*Math.cos(position[1]*rad)<=MIN_GROUND_M+.5);scale.querySelector('span').style.width='100%';const ground=(view.xmax-view.xmin)*Math.cos(position[1]*rad);scale.style.width=(30.48/ground*100)+'%'}
 function reset(){generation++;stopImage();cancelLayer();position=null;view=null;parcelRings=null;parcelSource=null;parcelGroup?.replaceChildren();if(parcelLabel)parcelLabel.textContent='Looking up parcel';ready=false;floodOn=false;layer.setAttribute('aria-pressed','false');layer.disabled=true;clearAerial();setState('waiting','Preparing aerial…');status.textContent=mapNote();scene.hidden=true}
 async function flood(){
  cancelLayer();if(!floodOn||!view||!ready)return;
  const mine=layerGeneration,search=generation,box=view,ctrl=new AbortController();layerAbort=ctrl;
  status.textContent='Loading flood overlay…';
  const timer=setTimeout(()=>ctrl.abort(),10000);
  try{
   const params={where:'1=1',geometry:JSON.stringify(box),geometryType:'esriGeometryEnvelope',inSR:'3857',outSR:'3857',spatialRel:'esriSpatialRelIntersects',outFields:'FLD_ZONE,SFHA_TF',returnGeometry:'true',maxAllowableOffset:'0.6',geometryPrecision:'3',resultRecordCount:'100',f:'json'};
   const r=await fetch(FEMA+'?'+new URLSearchParams(params),{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
   if(!r.ok)throw Error('source unavailable');const j=await r.json();
   if(mine!==layerGeneration||search!==generation)return;
   if(j.error||j.exceededTransferLimit||!Array.isArray(j.features)||![3857,102100,102113].includes(j.spatialReference?.latestWkid||j.spatialReference?.wkid))throw Error('incomplete');
   let drawn=0;
   for(const f of j.features){
    if(String(f.attributes?.SFHA_TF).toUpperCase()!=='T')continue;
    const d=(f.geometry?.rings||[]).map(r=>points(r,box)).filter(Boolean).join(' ');if(!d)continue;
    const path=document.createElementNS(NS,'path');path.setAttribute('d',d);path.setAttribute('fill','url(#flood-hatch)');path.setAttribute('fill-rule','evenodd');path.setAttribute('stroke','#d1f8ff');path.setAttribute('stroke-width','2');geometry.append(path);drawn++;
   }
   status.textContent=drawn?'Hatched: FEMA high-risk areas':j.features.length?'No high-risk shapes returned. Verify coverage.':'No flood geometry returned. Verify coverage.';
  }catch(e){if(mine===layerGeneration&&search===generation){geometry.replaceChildren();status.textContent='Flood overlay unavailable.'}}
  finally{clearTimeout(timer)}
 }
 function show(){
  if(!position)return;const mine=++generation;stopImage();cancelLayer();clearAerial();ready=false;view=parcelView();drawParcel();const box=view;
  scene.hidden=false;controls();setState('loading','Loading aerial…');status.textContent=mapNote();
  // Export requests can take more than 6 seconds on a healthy source. Keep the first request alive,
  // hedge once against the equivalent Esri hostname, and accept only a correctly sized response.
  const token=attemptGeneration;let launched=0,failed=0;
  function attempt(endpoint){
   if(mine!==generation||token!==attemptGeneration||ready||launched>=2)return;
   launched++;
   // Create in the active document, attach while hidden, then request the image.
   // Cloning directly inside an inert template can leave ownerDocument=about:blank and never load.
   const image=document.createElement('img');image.alt='North-up aerial imagery around the matched address';image.width=W;image.height=H;image.referrerPolicy='no-referrer';image.decoding='async';image.hidden=true;image.className='pending-aerial';
   const req={image,timer:null};imageRequests.add(req);template.after(image);
   const current=()=>mine===generation&&token===attemptGeneration&&!ready&&imageRequests.has(req);
   const fail=()=>{if(!current())return;clearTimeout(req.timer);imageRequests.delete(req);image.onload=null;image.onerror=null;image.removeAttribute('src');image.remove();failed++;
    if(launched===1){clearTimeout(hedgeTimer);setState('loading','Loading aerial…');status.textContent='Trying imagery mirror.';attempt(ALT_MAP)}
    else if(failed===2){setState('unavailable','Aerial unavailable');status.textContent='Open map or retry.';ready=false}
   };
   image.onload=()=>{if(!current())return;if(image.naturalWidth!==W||image.naturalHeight!==H){fail();return}
    stopImage(image);image.id='property-aerial';image.hidden=false;image.classList.remove('pending-aerial');aerial=image;ready=true;setState('ready');status.textContent=mapNote();if(floodOn)void flood()};
   image.onerror=fail;req.timer=setTimeout(fail,22000);image.src=mapURL(box,endpoint);
  }
  attempt(MAP);hedgeTimer=setTimeout(()=>{if(mine===generation&&token===attemptGeneration&&!ready&&launched===1){setState('loading','Loading aerial…');status.textContent='Imagery taking longer.';attempt(ALT_MAP)}},6500);
 }
 function setParcel(rings,source){
  if(!position||!Array.isArray(rings)||!rings.length||rings.length>50||rings.some(r=>!Array.isArray(r)||r.length<4||r.length>15000||!r.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]))return false;
  const all=rings.flat();if(all.length>20000)return false;const [x,y]=xy(...position);if(!all.some(p=>Math.hypot(p[0]-x,p[1]-y)<1500))return false;
  parcelRings=rings;parcelSource=source;index=1;if(parcelLabel)parcelLabel.textContent=source;show();return true;
 }
 function noParcel(msg){if(parcelLabel&&!parcelRings)parcelLabel.textContent=msg||'Parcel not verified'}
 function snapshot(){return parcelRings?{rings:parcelRings,source:parcelSource}:null}
 function start(lon,lat){reset();if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>85)return;position=[lon,lat];index=1;show()}
 retry.addEventListener('click',()=>{if(position&&!ready&&frame.dataset.state==='unavailable')show()});
 out.addEventListener('click',()=>{if(index<widths.length-1){index++;show()}});
 into.addEventListener('click',()=>{if(index>0){index--;show()}});
 layer.addEventListener('click',()=>{if(!ready)return;floodOn=!floodOn;layer.setAttribute('aria-pressed',String(floodOn));if(floodOn)void flood();else{cancelLayer();status.textContent=mapNote()}});
 return {start,reset,setParcel,noParcel,snapshot};
}
window.HomePropertyMap={init,extent,mapURL,points,MIN_GROUND_M};
})();