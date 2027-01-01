document.addEventListener('DOMContentLoaded',function(){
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
const L=window.Lights,F=window.Flyover;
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
const fileLinks={'48113':['Dallas CAD','https://www.dallascad.org/SearchAddr.aspx'],'48085':['Collin CAD','https://collincad.org/'],'48121':['Denton CAD','https://www.dentoncad.com/']};
const FORM='https://comptroller.texas.gov/forms/50-114.pdf';
const norm=s=>String(s??'').toUpperCase().trim().replace(/\s+/g,' ');
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(v));
const text=(id,t)=>{$('#'+id).textContent=t;};
const nonnegative=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
let generation=0, controller=null;
/* ---------- the scene: fly to the home while the records arrive ---------- */
const scene=$('#hc-scene');let flat=false,view=null,mark=null,house=null,at=null;
if(scene&&L){house=L.porch($('.fly-porch',scene),['Your street','County record','Flood map'])}
async function curtain(){
 if(!scene)return;scene.hidden=false;scene.classList.remove('landed','still','flat');scene.scrollIntoView({behavior:L.calm?'auto':'smooth',block:'start'});house.reset();house.say('Finding your street');at=null;
 scene._turn=(scene._turn||0)+1;scene.querySelectorAll('.fly-photo').forEach(o=>o.remove());if(flat||F.calm)return;
 if(view){F.dusk(view.map);mark?.remove();mark=null;return}
 try{view=await F.make($('.fly-map',scene),{interactive:true,lost:()=>{view=null;mark=null;flat=true;if(at)arrive(...at)}});if(at)arrive(...at)}catch{flat=true;if(at)arrive(...at)}
}
function arrive(lon,lat,label){
 at=[lon,lat,label];
 if(flat||F.calm){F.descend(scene,lon,lat,.0016).then(all=>{if(!all||at?.[0]!==lon)return;if(F.calm&&!flat&&!scene.querySelector('.fly-play'))F.offer(scene,()=>{void curtain();[0,1,2].forEach(i=>house.lit(i));house.say('Flying to '+label);arrive(lon,lat,label)});house.say('Here it is');scene.classList.add('landed','flat')}).catch(()=>{});return}
 if(!view)return;
 F.fly(view.map,{center:[lon,lat],zoom:17.3,pitch:50,bearing:-20},4200);
 const here=()=>{if(at?.[0]!==lon)return;F.bright(view.map,1500);house.say('Here it is');mark=F.pin(view.gl,view.map,[lon,lat],label,'on','div');scene.classList.add('landed')};
 view.map.once('moveend',here);
}
function offstage(){if(scene)scene.hidden=true}
input.addEventListener('focus',()=>F?.load().catch(()=>{}),{once:true});
/* ---------- the verdict: say what it means and what to do next ---------- */
const verdict=$('#verdict');let current=null;
const el=(t,txt,cls)=>{const n=document.createElement(t);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const btn=(txt,fn,alt)=>{const b=el('button',txt,'btn'+(alt?' alt':''));b.type='button';b.addEventListener('click',fn);return b};
const out=(txt,href,alt)=>{const a=el('a',txt,'btn'+(alt?' alt':''));a.href=href;if(/^http/.test(href)){a.target='_blank';a.rel='noopener'}return a};
function say(kind,title,...kids){if(!verdict)return;verdict.hidden=false;verdict.className='verdict '+kind;verdict.replaceChildren(el('h3',title),...kids.filter(Boolean))}
function row(...b){const d=el('div',null,'choices');d.append(...b);return d}
function carry(hs){if(!current)return;current.hs=hs;L?.home.set({address:current.address,county:current.county,homestead:hs})}
function onFile(){carry('on file');say('good','Your homestead exemption is on file.',el('p','The county has you down for the school tax break. Nothing to file. If you moved in recently, check that it is in your name and not left over from the last owner.'));L?.fireflies(verdict)}
function missing(){
 carry('none shown');
 say('','No homestead exemption on record.',el('p','That only matters if this is where you live. Rentals and second homes do not get one.'),el('p','Do you live here?'),row(btn('Yes, this is my home',owed),btn('No, I don’t live here',notOwed,true)));
}
function notOwed(){say('good','Then nothing is missing.',el('p','A homestead exemption is only for the home you live in, so a blank here is normal.'),el('p','Thinking about selling it or moving into it? Either one changes the math.'),row(out('See what you’d keep if you sold','../sell/'),out('Ask Mallory about this home','../connect/?intent=property',true)))}
function owed(){
 const v=Number(current?.value),cut=Math.min(140000,v>0?v:140000),yr=Math.round(cut*.01/10)*10,f=fileLinks[current?.fips]||['your appraisal district',directory];
 const ol=el('ol');['Get a Texas driver’s license or ID that shows this address.','Fill out Form 50-114, or file online with '+f[0]+'.','Lived here in past years too? Ask for those. Late applications are accepted for up to two years after that year’s taxes became delinquent.'].forEach(t=>ol.append(el('li',t)));
 say('','You may be paying more than you need to.',el('p','Texas takes up to $140,000 off the value your school district can tax when you live in the home.'),el('p','About '+money(yr)+' a year','big'),el('p','That is '+money(cut)+' at an example school rate of $1.00 per $100. Your rate will differ, and the county decides who qualifies.','fine'),ol,el('p','Filing is free. You never need to pay a company to do this.'),row(out('File with '+f[0],f[1]),out('Get the form (PDF)',FORM,true),out('Ask Mallory for a hand','../connect/?intent=property',true)));
 verdict.scrollIntoView({behavior:L?.calm?'auto':'smooth',block:'nearest'});
}
function askDallas(m){
 const c=m.addressComponents||{},num=(m.matchedAddress.match(/^\s*(\d+)/)||[])[1]||'',street=c.streetName||'';
 const chips=el('div',null,'copychips');[['Address number',num],['Street name',street]].forEach(([k,v])=>{if(!v)return;const b=el('button');b.type='button';b.append(el('small',k+', tap to copy'),document.createTextNode(v));b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(v);b.firstChild.textContent='Copied'}catch{b.firstChild.textContent='Press and hold to copy'}});chips.append(b)});
 say('','Dallas County makes you look this one up yourself. It takes about a minute.',el('p','Open the county search, paste these two boxes, and leave off “Road” or “Drive.” On your home’s page, look for Homestead under exemptions.'),chips,row(out('Open the Dallas County search',fileLinks['48113'][1])),el('p','What did it show?'),row(btn('Homestead is listed',onFile,true),btn('No homestead',missing,true)));
}
function askCounty(name,link,why){say('',why,el('p','Search your address with the appraisal district and look for Homestead under exemptions.'),row(out('Open '+name,link)),el('p','What did it show?'),row(btn('Homestead is listed',onFile,true),btn('No homestead',missing,true)))}

function fresh(){
 if(verdict)verdict.hidden=true;current=null;
 generation++;if(controller)controller.abort();controller=new AbortController();choose.replaceChildren();choose.hidden=true;sample.hidden=true;idle.hidden=true;live.hidden=true;go.disabled=false;form.removeAttribute('aria-busy');return generation;
}
function busy(yes){go.disabled=yes;form.setAttribute('aria-busy',String(yes));go.textContent=yes?'Searching…':'Check address';}
function showSample(){fresh();offstage();busy(false);input.value='12 Example Lane';sample.hidden=false;status.textContent='Fictional sample ready';}
function fail(msg){offstage();busy(false);idle.hidden=false;status.textContent=msg;}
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
 if(q.length<6||!/^\d/.test(q)){fail('Start with the house number, then street and city.');input.focus();return;}
 busy(true);status.textContent='Finding your address…';void curtain();
 try{
  let result=await geocode(q,controller.signal);if(id!==generation)return;
  let matches=result?.result?.addressMatches;if(!Array.isArray(matches))throw Error('unexpected response');
  let tx=matches.filter(valid);busy(false);
  if(!tx.length){fail(matches.length?'Texas addresses only':'No match. Check the spelling and add the city or ZIP.');return;}
  const seen=new Set();tx=tx.filter(m=>{const k=m.matchedAddress+'|'+m.coordinates.x+'|'+m.coordinates.y;if(seen.has(k))return false;seen.add(k);return true;});
  if(tx.length===1){render(tx[0],id);return;}
  offstage();status.textContent='Choose your address';choose.hidden=false;
  for(const m of tx){const b=document.createElement('button');b.type='button';b.className='address-option';b.textContent=m.matchedAddress;b.addEventListener('click',()=>{if(id===generation){choose.hidden=true;void curtain();render(m,id);}});choose.append(b);}
 }catch(e){if(id===generation)fail('The address service is not answering. Wait a minute and try again.');}
}
function parcelDefaults(county){
 text('parcel-state',county==='48085'||county==='48121'?'Checking records…':'County lookup');
 text('live-appraisal','Not verified');text('live-homestead','Not verified');text('live-year','—');
 text('live-appraisal-context','County source');text('live-homestead-context','Confirm with CAD');
 $('#parcel-extra').hidden=true;
}
function safeStreet(m){return norm(m.matchedAddress.split(',')[0]);}
/* Census shortens street words ("CO RD 592", "TRL"); counties may spell them out. Try both, match exactly. */
const neat=a=>a.split(',').map((x,i)=>{x=x.trim();return i===2?x:x.toLowerCase().replace(/(^|\s)([a-z])/g,(m,b,c)=>b+c.toUpperCase())}).join(', ').replace(/, ([A-Z]{2}), (\d{5})$/,', $1 $2');
const WORDS=[['COUNTY ROAD','CO RD','CR'],['FARM TO MARKET ROAD','FARM TO MARKET','FM RD','FM'],['STATE HIGHWAY','STATE HWY','ST HWY','SH'],['TRL','TRAIL'],['PKWY','PARKWAY'],['BLVD','BOULEVARD'],['AVE','AVENUE'],['CIR','CIRCLE'],['CT','COURT'],['DR','DRIVE'],['LN','LANE'],['PL','PLACE'],['RD','ROAD'],['ST','STREET'],['TER','TERRACE'],['XING','CROSSING'],['CV','COVE'],['PT','POINT'],['HOLW','HOLLOW'],['RDG','RIDGE'],['VW','VIEW'],['SQ','SQUARE'],['HWY','HIGHWAY'],['BND','BEND'],['LOOP','LP']];
function spellings(street){const s=norm(street),all=new Set([s]);WORDS.forEach((g,i)=>g.forEach(w=>{const re=i<3?new RegExp('(^\\d+ (?:[NSEW] )?)'+w+'(?= )'):new RegExp(' '+w+'(?=$| [NSEW]$)');if(re.test(s))g.forEach(v=>all.add(s.replace(re,(x,a)=>i<3?a+v:' '+v)))}));return [...all]}
function safeMatch(m,street,city,zip){return spellings(safeStreet(m)).includes(norm(street))&&norm(city)===norm(m.addressComponents.city)&&String(zip??'').slice(0,5)===String(m.addressComponents.zip??'').slice(0,5);}
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
async function parcel(m,id,county,signal){
 if(!['48085','48121'].includes(county)){house?.lit(1,false);if(county==='48113')askDallas(m);else{const c=countyLinks[county]||['your county’s appraisal district',directory];askCounty(c[0],c[1],'This county keeps its exemption records on its own site.')}return;}
 try{
  const names=spellings(safeStreet(m)).map(quote).join(','),city=norm(m.addressComponents.city);
  let rows, source, verified;
  if(county==='48085'){
   source='Collin CAD · certified 2026';
   const data=await getJSON('https://data.texas.gov/resource/5tkr-3759.json',{'$select':'propid,propyear,proptype,situsconcatshort,situscity,situszip,exempthmstdflag,propstatus,currvalyear,currvalappraised,prevvalyear,prevvalappraised,imprvyearbuilt,datadate','$where':'upper(situsconcatshort) in('+names+') AND upper(situscity) = '+quote(city)+' AND proptype = '+quote('Real'),'$limit':21},signal);
   if(!Array.isArray(data))throw Error('invalid');
   rows=data.filter(r=>r.propstatus==='Certified'&&safeMatch(m,r.situsconcatshort,r.situscity,r.situszip));
   if(data.length>=21)rows=[];
   if(rows.length===1){const r=rows[0];verified={id:r.propid,year:r.currvalyear,value:r.currvalappraised,built:r.imprvyearbuilt,hs:r.exempthmstdflag===true?'On file':r.exempthmstdflag===false?'None shown':'Not verified',prev:r.prevvalappraised,prevYear:r.prevvalyear,date:r.datadate?.slice(0,10),source:'Collin CAD · '+r.propstatus};}
  }else{
   source='Denton CAD · appraisal layer';
   const data=await getJSON('https://geo.dentoncad.com/arcgis/rest/services/LandRecords/Parcels_Appraisal/MapServer/1/query',{where:'UPPER(situs_street_address) IN ('+names+') AND UPPER(situsCity) = '+quote(city),outFields:'pid,pYear,situs_street_address,situsCity,situsZip,ownerAppraisedValue,imprvActualYearBuilt,property_url,confidential',returnGeometry:'false',f:'json',resultRecordCount:'21'},signal);
   if(!Array.isArray(data.features))throw Error('invalid');
   rows=data.features.map(f=>f.attributes).filter(r=>r&&r.confidential===0&&safeMatch(m,r.situs_street_address,r.situsCity,r.situsZip));
   if(data.exceededTransferLimit||data.features.length>=21)rows=[];
   if(rows.length===1&&/^\d+$/.test(String(rows[0].pid))){const r=rows[0];let hs='Not verified';
    /* Exemption codes can reveal age or disability. Ask the county only whether a homestead exists, and get back a count. */
    try{const c=await getJSON('https://geo.dentoncad.com/arcgis/rest/services/LandRecords/Parcels_Appraisal/MapServer/1/query',{where:'pid = '+r.pid+" AND exemptions LIKE '%HS%'",returnCountOnly:'true',f:'json'},signal);if(Number.isInteger(c.count))hs=c.count>0?'On file':'None shown'}catch{}
    verified={id:r.pid,year:r.pYear,value:r.ownerAppraisedValue,built:r.imprvActualYearBuilt,hs,source,link:r.property_url};}
  }
  if(id!==generation)return;
  if(!verified){house?.lit(1,false);const c=countyLinks[county];text('parcel-state',rows.length>1?'Several records':'No exact record');askCounty(c[0],c[1],rows.length>1?'More than one record shares this address.':'We found your street, but not an exact county record.');return;}
  const v=verified;house?.lit(1);current.value=v.value;if(v.hs==='On file')onFile();else if(v.hs==='None shown')missing();else askCounty(countyLinks[county][0],countyLinks[county][1],'The county record did not say either way.');text('parcel-state','County record found');text('live-appraisal',nonnegative(v.value)?money(v.value):'Not recorded');text('live-appraisal-context',(v.year||'Year unknown')+' · '+v.source);
  text('live-homestead',v.hs);text('live-homestead-context',v.year?'Tax year '+v.year:'Confirm with CAD');
  text('live-year',Number(v.built)>1800&&Number(v.built)<=new Date().getFullYear()?String(v.built):'Not recorded');
  text('live-account',String(v.id??'—'));text('live-record-date',v.date||'Live source query');
  text('live-prior',nonnegative(v.prev)&&v.prevYear?money(v.prev)+' · '+v.prevYear:'Not supplied');
  $('#parcel-extra').hidden=false;
  // Only known official domain and a numeric ID can produce a deep property link.
  if(county==='48121'&&/^\d+$/.test(String(v.id))&&v.link==='https://denton.prodigycad.com/property-detail/'+v.id){$('#county-record').href=v.link;$('#county-record').textContent='Open CAD record';}
 }catch(e){if(id===generation){house?.lit(1,false);text('parcel-state','County not answering');const c=countyLinks[county];askCounty(c[0],c[1],'The county’s records are not answering right now.')}}
}
const floodWords=z=>z.every(x=>x==='X')?'Outside FEMA’s high-risk area at this point':z.some(x=>/^(A|V)/.test(x))?'FEMA high-risk area. Ask about flood insurance':'See the FEMA map for what this means';
async function flood(m,id,signal){
 try{
  const j=await getJSON('https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query',{where:'1=1',geometry:m.coordinates.x+','+m.coordinates.y,geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'FLD_ZONE,ZONE_SUBTY,SFHA_TF',returnGeometry:'false',f:'json'},signal);
  if(id!==generation)return;
  if(!Array.isArray(j.features))throw Error('invalid');
  const zones=[...new Set(j.features.map(f=>f.attributes?.FLD_ZONE).filter(Boolean))];
  text('live-flood',zones.length?zones.map(z=>'Zone '+z).join(' / '):'No mapped result');text('flood-context',zones.length?floodWords(zones):'Confirm map coverage');house?.lit(2);
 }catch(e){if(id===generation){text('live-flood','Unavailable');text('flood-context','Try the FEMA map');house?.lit(2,false);}}
}
function render(m,id){
 if(id!==generation)return;
 const county=m.geographies.Counties[0], links=countyLinks[county.GEOID]||['County directory',directory];
 status.textContent='Found it.';live.hidden=false;const shown=neat(m.matchedAddress);current={address:shown,county:county.NAME,fips:county.GEOID};carry('unknown');
 house?.lit(0);house?.say('Flying to '+shown.split(',')[0]);arrive(m.coordinates.x,m.coordinates.y,shown.split(',')[0]);
 text('live-address',shown);text('live-county',county.NAME);text('live-flood','Checking map…');text('flood-context','FEMA · approximate point');
 $('#county-record').href=links[1];$('#county-record').textContent=links[0]+' record';
 $('#map-record').href='https://www.openstreetmap.org/?mlat='+m.coordinates.y+'&mlon='+m.coordinates.x+'#map=17/'+m.coordinates.y+'/'+m.coordinates.x;
 parcelDefaults(county.GEOID);const signal=controller.signal;
 void flood(m,id,signal);void parcel(m,id,county.GEOID,signal);
}
form.addEventListener('submit',e=>{e.preventDefault();void search(input.value.trim());});
input.addEventListener('input',()=>{if(!live.hidden||!sample.hidden||go.disabled||!choose.hidden){fresh();busy(false);idle.hidden=false;status.textContent='Ready to search';}});
$('#load-sample').addEventListener('click',showSample);
$('#keep-home')?.addEventListener('click',e=>{if(current&&L.home.keep({address:current.address,county:current.county,homestead:current.hs}))location.href='../my-home/'});
let pending='';try{pending=sessionStorage.getItem(key)||'';sessionStorage.removeItem(key);}catch{}
if(location.hash==='#sample')showSample();else if(pending){input.value=pending;void search(pending);}else if(location.hash==='#search')input.focus();
});
