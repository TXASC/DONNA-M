(function(){
'use strict';
const $=s=>document.querySelector(s), key='homecheck:one-time-address:v1', isSample=s=>/^(12 example lane|example home)$/i.test(s.trim());
const home=$('#home-entry');
if(home){
 const input=$('#home-address');
 home.addEventListener('submit',e=>{
  e.preventDefault(); const q=input.value.trim();
  if(!q){input.focus();return;}
  if(isSample(q)){location.href=home.dataset.target+'#sample';return;}
  try{sessionStorage.setItem(key,q);location.href=home.dataset.target+'#search';}
  catch{ // No address in URL or browsing history.
   const n=$('#home-search-status');n.hidden=false;n.textContent='Open Home Check';n.href=home.dataset.target+'#search';
  }
 });
}
const form=$('#lookup-form');if(!form)return;
const input=$('#lookup-address'), sample=$('#sample-result'), idle=$('#unknown-result'), live=$('#live-result'), status=$('#lookup-status'), go=$('#lookup-go'), choose=$('#address-candidates');
const countyLinks={
 '48113':['Dallas CAD','https://www.dallascad.org/'],
 '48085':['Collin CAD','https://esearch.collincad.org/'],
 '48121':['Denton CAD','https://www.dentoncad.com/'],
 '48439':['Tarrant CAD','https://comptroller.texas.gov/taxes/property-tax/county-directory/tarrant.php'],
 '48397':['Rockwall CAD','https://comptroller.texas.gov/taxes/property-tax/county-directory/rockwall.php'],
 '48257':['Kaufman CAD','https://comptroller.texas.gov/taxes/property-tax/county-directory/kaufman.php']
};
const directory='https://comptroller.texas.gov/taxes/property-tax/county-directory/';
const norm=s=>String(s??'').toUpperCase().trim().replace(/\s+/g,' ');
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(v));
const text=(id,t)=>{$('#'+id).textContent=t;};
const nonnegative=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
let generation=0, controller=null;
function fresh(){
 generation++;if(controller)controller.abort();controller=new AbortController();choose.replaceChildren();choose.hidden=true;sample.hidden=true;idle.hidden=true;live.hidden=true;go.disabled=false;form.removeAttribute('aria-busy');return generation;
}
function busy(yes){go.disabled=yes;form.setAttribute('aria-busy',String(yes));go.textContent=yes?'Searching…':'Check address';}
function showSample(){fresh();busy(false);input.value='12 Example Lane';sample.hidden=false;status.textContent='Fictional sample ready';}
function fail(msg){busy(false);idle.hidden=false;status.textContent=msg;}
function geocode(q,signal){
 // Census documents JSONP for browser requests; isolate the remote script to its own short-lived sandboxed frame.
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe'), token='hc_'+crypto.randomUUID().replaceAll('-','');
  frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('title','Address lookup');
  const params=new URLSearchParams({address:q,benchmark:'Public_AR_Current',vintage:'Current_Current',layers:'Counties',format:'jsonp',callback:'result'});
  const url='https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?'+params;
  let timer;const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',message);signal.removeEventListener('abort',abort);frame.remove();};
  const abort=()=>{cleanup();reject(new Error('cancelled'));};
  const message=e=>{if(e.source!==frame.contentWindow||e.data?.token!==token)return;cleanup();if(e.data.error)reject(new Error('lookup unavailable'));else resolve(e.data.data);};
  window.addEventListener('message',message);signal.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{cleanup();reject(new Error('timeout'));},18000);
  // URL is encoded and not inserted as unescaped markup. Sandbox has an opaque origin and cannot read parent storage or DOM.
  frame.srcdoc='<meta name="referrer" content="no-referrer"><script>function result(d){parent.postMessage({token:'+JSON.stringify(token)+',data:d},"*")}<\/script><script src="'+url.replaceAll('&','&amp;').replaceAll('"','&quot;')+'" onerror="parent.postMessage({token:\''+token+'\',error:true},\'*\')"><\/script>';
  document.body.append(frame);
 });
}
async function getJSON(url,params,signal){
 const local=new AbortController(),cancel=()=>local.abort();
 signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
 const timer=setTimeout(cancel,14000);
 try{const r=await fetch(url+'?'+new URLSearchParams(params),{signal:local.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.error)throw Error('source unavailable');return j;}
 finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}
function valid(m){return m&&m.addressComponents?.state==='TX'&&Number.isFinite(m.coordinates?.x)&&Number.isFinite(m.coordinates?.y)&&m.coordinates.x>=-107&&m.coordinates.x<=-93&&m.coordinates.y>=25&&m.coordinates.y<=37&&m.geographies?.Counties?.length===1&&String(m.geographies.Counties[0].GEOID).startsWith('48');}
async function search(q){
 const id=fresh();if(isSample(q)){showSample();return;}
 if(q.length<6||!/^\d/.test(q)){fail('Enter street, city, Texas');input.focus();return;}
 busy(true);status.textContent='Finding your address…';
 try{
  let result=await geocode(q,controller.signal);if(id!==generation)return;
  let matches=result?.result?.addressMatches;if(!Array.isArray(matches))throw Error('unexpected response');
  let tx=matches.filter(valid);busy(false);
  if(!tx.length){fail(matches.length?'Texas addresses only':'No address match. Add city or ZIP.');return;}
  const seen=new Set();tx=tx.filter(m=>{const k=m.matchedAddress+'|'+m.coordinates.x+'|'+m.coordinates.y;if(seen.has(k))return false;seen.add(k);return true;});
  if(tx.length===1){render(tx[0],id);return;}
  status.textContent='Choose your address';choose.hidden=false;
  for(const m of tx){const b=document.createElement('button');b.type='button';b.className='address-option';b.textContent=m.matchedAddress;b.addEventListener('click',()=>{if(id===generation){choose.hidden=true;render(m,id);}});choose.append(b);}
 }catch(e){if(id===generation)fail('Search unavailable. Try again.');}
}
function parcelDefaults(county){
 text('parcel-state',county==='48085'||county==='48121'?'Checking records…':'County lookup');
 text('live-appraisal','Not verified');text('live-homestead','Not verified');text('live-year','—');
 text('live-appraisal-context','County source');text('live-homestead-context','Confirm with CAD');
 $('#parcel-extra').hidden=true;
}
function safeStreet(m){return norm(m.matchedAddress.split(',')[0]);}
function safeMatch(m,street,city,zip){return norm(street)===safeStreet(m)&&norm(city)===norm(m.addressComponents.city)&&String(zip??'').slice(0,5)===String(m.addressComponents.zip??'').slice(0,5);}
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
async function parcel(m,id,county,signal){
 if(!['48085','48121'].includes(county))return;
 try{
  const street=safeStreet(m),city=norm(m.addressComponents.city);
  let rows, source, verified;
  if(county==='48085'){
   source='Collin CAD · certified 2026';
   const data=await getJSON('https://data.texas.gov/resource/5tkr-3759.json',{'$select':'propid,propyear,proptype,situsconcatshort,situscity,situszip,exempthmstdflag,propstatus,currvalyear,currvalappraised,prevvalyear,prevvalappraised,imprvyearbuilt,datadate','$where':'upper(situsconcatshort) = '+quote(street)+' AND upper(situscity) = '+quote(city)+' AND proptype = '+quote('Real'),'$limit':21},signal);
   if(!Array.isArray(data))throw Error('invalid');
   rows=data.filter(r=>r.propstatus==='Certified'&&safeMatch(m,r.situsconcatshort,r.situscity,r.situszip));
   if(data.length>=21)rows=[];
   if(rows.length===1){const r=rows[0];verified={id:r.propid,year:r.currvalyear,value:r.currvalappraised,built:r.imprvyearbuilt,hs:r.exempthmstdflag===true?'Flag recorded':r.exempthmstdflag===false?'No flag recorded':'Not verified',prev:r.prevvalappraised,prevYear:r.prevvalyear,date:r.datadate?.slice(0,10),source:'Collin CAD · '+r.propstatus};}
  }else{
   source='Denton CAD · appraisal layer';
   const data=await getJSON('https://geo.dentoncad.com/arcgis/rest/services/LandRecords/Parcels_Appraisal/MapServer/1/query',{where:'UPPER(situs_street_address) = '+quote(street)+' AND UPPER(situsCity) = '+quote(city),outFields:'pid,pYear,situs_street_address,situsCity,situsZip,ownerAppraisedValue,exemptions,imprvActualYearBuilt,property_url,confidential',returnGeometry:'false',f:'json',resultRecordCount:'21'},signal);
   if(!Array.isArray(data.features))throw Error('invalid');
   rows=data.features.map(f=>f.attributes).filter(r=>r&&r.confidential===0&&safeMatch(m,r.situs_street_address,r.situsCity,r.situsZip));
   if(data.exceededTransferLimit||data.features.length>=21)rows=[];
   if(rows.length===1){const r=rows[0];verified={id:r.pid,year:r.pYear,value:r.ownerAppraisedValue,built:r.imprvActualYearBuilt,hs:'Check source',source,link:r.property_url};}
  }
  if(id!==generation)return;
  if(!verified){text('parcel-state',rows.length>1?'Multiple records':'No exact record');return;}
  const v=verified; text('parcel-state','Record matched');text('live-appraisal',nonnegative(v.value)?money(v.value):'Not recorded');text('live-appraisal-context',(v.year||'Year unknown')+' · '+v.source);
  text('live-homestead',v.hs);text('live-homestead-context',v.year?'Tax year '+v.year:'Confirm with CAD');
  text('live-year',Number(v.built)>1800&&Number(v.built)<=new Date().getFullYear()?String(v.built):'Not recorded');
  text('live-account',String(v.id??'—'));text('live-record-date',v.date||'Live source query');
  text('live-prior',nonnegative(v.prev)&&v.prevYear?money(v.prev)+' · '+v.prevYear:'Not supplied');
  $('#parcel-extra').hidden=false;
  // Only known official domain and a numeric ID can produce a deep property link.
  if(county==='48121'&&/^\d+$/.test(String(v.id))&&v.link==='https://denton.prodigycad.com/property-detail/'+v.id){$('#county-record').href=v.link;$('#county-record').textContent='Open CAD record';}
 }catch(e){if(id===generation)text('parcel-state','Record unavailable');}
}
async function flood(m,id,signal){
 try{
  const j=await getJSON('https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query',{where:'1=1',geometry:m.coordinates.x+','+m.coordinates.y,geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'FLD_ZONE,ZONE_SUBTY,SFHA_TF',returnGeometry:'false',f:'json'},signal);
  if(id!==generation)return;
  if(!Array.isArray(j.features))throw Error('invalid');
  const zones=[...new Set(j.features.map(f=>f.attributes?.FLD_ZONE).filter(Boolean))];
  text('live-flood',zones.length?zones.map(z=>'Zone '+z).join(' / '):'No mapped result');text('flood-context',zones.length?'Approximate address point':'Confirm map coverage');
 }catch(e){if(id===generation){text('live-flood','Unavailable');text('flood-context','Retry or FEMA');}}
}
function render(m,id){
 if(id!==generation)return;
 const county=m.geographies.Counties[0], links=countyLinks[county.GEOID]||['County directory',directory];
 status.textContent='Address matched';live.hidden=false;
 text('live-address',m.matchedAddress);text('live-county',county.NAME);text('live-flood','Checking map…');text('flood-context','FEMA · approximate point');
 $('#county-record').href=links[1];$('#county-record').textContent=links[0]+' record';
 $('#map-record').href='https://www.openstreetmap.org/?mlat='+m.coordinates.y+'&mlon='+m.coordinates.x+'#map=17/'+m.coordinates.y+'/'+m.coordinates.x;
 parcelDefaults(county.GEOID);const signal=controller.signal;
 void flood(m,id,signal);void parcel(m,id,county.GEOID,signal);
}
form.addEventListener('submit',e=>{e.preventDefault();void search(input.value.trim());});
input.addEventListener('input',()=>{if(!live.hidden||!sample.hidden||go.disabled||!choose.hidden){fresh();busy(false);idle.hidden=false;status.textContent='Ready to search';}});
$('#load-sample').addEventListener('click',showSample);
let pending='';try{pending=sessionStorage.getItem(key)||'';sessionStorage.removeItem(key);}catch{}
if(location.hash==='#sample')showSample();else if(pending){input.value=pending;void search(pending);}else if(location.hash==='#search')input.focus();
})();
