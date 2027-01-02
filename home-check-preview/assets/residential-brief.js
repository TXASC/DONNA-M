/* Home Check residential brief: browser-only distance calculations, sourced public records. */
(()=>{'use strict';
const $=s=>document.querySelector(s), NS='http://www.w3.org/2000/svg',base='../assets/residential-data/',rad=Math.PI/180,mi=3958.7613;
const categories=[['nature','Nature','#337763'],['food','Food & coffee','#a85b34'],['worship','Places of worship','#6c597e'],['entertainment','Entertainment','#9a6330'],['essentials','Daily essentials','#386679']];
/* Dataset codes that are not place names a visitor would recognize. */
const UNREADABLE=new Set(['APCPLAY']);
const dist=(x,y,a,b)=>{const d=(b-y)*rad,l=(a-x)*rad,h=Math.sin(d/2)**2+Math.cos(y*rad)*Math.cos(b*rad)*Math.sin(l/2)**2;return 2*mi*Math.asin(Math.min(1,Math.sqrt(h)))};
const title=s=>s===s.toUpperCase()?s.toLowerCase().replace(/\b[a-z]/g,v=>v.toUpperCase()).replace(/\bIsd\b/g,'ISD').replace(/\bMc([a-z])/g,(m,c)=>'Mc'+c.toUpperCase()):s;
const within=(x,y,c)=>x>=c[0]&&y>=c[1]&&x<=c[2]&&y<=c[3];
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const svg=(tag,a)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);return e};
let locationData=null,parcel=null,groups=[],schoolRows=[],generation=0,controller=null,ready=false,nearbySettled=false,recordsSettled=false,schoolState='pending';
const schoolLocator='https://tea.texas.gov/families-and-students/school-district-locator/school-district-locator';
const applicationCampuses={
 '057905217':'https://travis.dallasisd.org/how-to-apply/overview',
 '057905361':'https://downtownmontessori.dallasisd.org/how-to-apply/how-to-apply'
};
const campusDetails=r=>[r.t,r.grades?'Grades '+r.grades:null,title(r.district)].filter(Boolean).join(' · ');
const schoolMessage=()=>schoolState==='pending'?'Checking campus records…':schoolState==='outside'?'Address outside campus dataset':schoolState==='unavailable'?'Campus source unavailable':'No mapped campus within 8 mi';
function syncPrint(){const b=$('#print-brief');if(b){b.disabled=!locationData||!nearbySettled||!recordsSettled;b.setAttribute('aria-busy',String(!!locationData&&b.disabled));b.title=b.disabled?'Checking property and nearby sources':'Open printable property brief';const label=b.querySelector('.print-button-label');if(label)label.textContent=locationData&&b.disabled?'Preparing brief…':'Save property brief'}window.HomePortfolio?.refresh?.()}
function recordsComplete(){if(!locationData)return;recordsSettled=true;syncPrint()}
const distanceLabel=d=>d<.05?'<0.1 mi':d.toFixed(1)+' mi';
const nearest=(rows,x,y,max=8)=>rows.map(r=>({...r,d:dist(x,y,r.x,r.y)})).filter(r=>r.d<=max).sort((a,b)=>a.d-b.d||a.n.localeCompare(b.n));
function reset(){generation++;controller?.abort();controller=null;locationData=null;parcel=null;groups=[];schoolRows=[];ready=false;nearbySettled=false;recordsSettled=false;schoolState='pending';$('#nearby-list')?.replaceChildren();$('#nearby-plot')?.replaceChildren();if($('#nearby-status'))$('#nearby-status').textContent='Looking nearby…';syncPrint()}
async function json(url,signal,gz=false){const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Source unavailable');if(gz){if(!globalThis.DecompressionStream)throw Error('Browser needs an update');return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()}return r.json()}
function tiles(x,y,manifest){const r=8,dy=r/69,dx=r/(69*Math.cos(y*rad)),n=1/manifest.gridDegrees,keys=[];for(let a=Math.floor((x-dx)*n);a<=Math.floor((x+dx)*n);a++)for(let b=Math.floor((y-dy)*n);b<=Math.floor((y+dy)*n);b++){const k=a+'_'+b;if(Object.hasOwn(manifest.tiles,k))keys.push(k)}return keys}
function render(){
 const list=$('#nearby-list');list.replaceChildren();
 for(const g of groups){const section=el('section',null,'nearby-category'),h=el('h3',g.label);h.style.setProperty('--category-color',g.color);section.append(h);if(!g.rows.length)section.append(el('p',g.error?'Source unavailable':'No mapped result within 8 mi','nearby-empty'));
 for(const r of g.rows){const row=el('div',null,'nearby-row'),link=el('a',title(r.n));link.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(r.n+' '+r.y+','+r.x);link.target='_blank';link.rel='noopener noreferrer';row.append(link,el('strong',distanceLabel(r.d)));section.append(row)}list.append(section)}
 const school=el('section',null,'nearby-category nearby-schools'),h=el('h3','Nearby campuses');h.style.setProperty('--category-color','#386679');school.append(h);school.append(el('p','Nearby does not mean assigned. Some campuses require applications.','nearby-empty'));
 if(!schoolRows.length)school.append(el('p',schoolMessage(),'nearby-empty'));
 for(const r of schoolRows){const row=el('div',null,'nearby-row school-row'),name=el('div');name.append(el('strong',title(r.n)),el('small',campusDetails(r)));if(applicationCampuses[r.id]){const apply=el('a','Application required','nearby-source-link');apply.href=applicationCampuses[r.id];apply.target='_blank';apply.rel='noopener';name.append(apply)}row.append(name,el('span',r.r?'TEA 2026 '+r.r+(r.s!=null?' · '+r.s:''):'Not rated','school-grade'),el('strong',distanceLabel(r.d)));school.append(row)}
 const a=el('a','TEA ratings & campus lookup ↗','nearby-source-link');a.href='https://txschools.gov/';a.target='_blank';a.rel='noopener';school.append(a);const assigned=el('a','Check assigned schools ↗','nearby-source-link');assigned.href=schoolLocator;assigned.target='_blank';assigned.rel='noopener';school.append(assigned);list.prepend(school);plot();
}
function plot(){
 const p=$('#nearby-plot');p.replaceChildren();const c=[170,150],radius=122,scale=radius/8,x=locationData.lon,y=locationData.lat;
 for(const val of [2,4,8]){p.append(svg('circle',{cx:c[0],cy:c[1],r:val*scale,fill:'none',stroke:'#a8a99e','stroke-dasharray':'3 5'}));const label=svg('text',{x:c[0]+5,y:c[1]-val*scale+12,fill:'#626b63','font-size':10});label.textContent=val+' mi';p.append(label)}
 p.append(svg('path',{d:'M170 20V280M40 150H300',stroke:'#c2bfb0','stroke-width':1}));
 for(const g of groups)for(const r of g.rows.slice(0,2)){const px=c[0]+(r.x-x)*69*Math.cos(y*rad)*scale,py=c[1]-(r.y-y)*69*scale;const dot=svg('circle',{cx:px,cy:py,r:5,fill:g.color,stroke:'#fff','stroke-width':1.5});const t=svg('title',{});t.textContent=r.n+' · '+distanceLabel(r.d);dot.append(t);p.append(dot)}
 for(const r of schoolRows){const px=c[0]+(r.x-x)*69*Math.cos(y*rad)*scale,py=c[1]-(r.y-y)*69*scale;const sq=svg('rect',{x:px-4,y:py-4,width:8,height:8,fill:'#386679',stroke:'#fff','stroke-width':1});const t=svg('title',{});t.textContent=r.n;sq.append(t);p.append(sq)}
 p.append(svg('path',{d:'M161 149l9-8 9 8v10h-18z',fill:'#182e35',stroke:'#fff','stroke-width':1.5}));const n=svg('text',{x:170,y:13,'text-anchor':'middle','font-size':12,fill:'#182e35'});n.textContent='N';p.append(n)
}
async function start(m){reset();if(!$('#nearby-list'))return;locationData=m;const my=++generation;controller=new AbortController();const signal=controller.signal;syncPrint();const timeout=setTimeout(()=>controller.abort(),16000);
 try{
  const [manifest,schools]=await Promise.allSettled([json(base+'index.json',signal),json(base+'schools.json',signal)]);
  if(my!==generation)return;const x=m.lon,y=m.lat;
  schoolState=schools.status==='fulfilled'&&Array.isArray(schools.value.records)?(within(x,y,schools.value.coverage)?'loaded':'outside'):'unavailable';
  if(schoolState==='loaded'){
   const ns=nearest(schools.value.records.filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y)).map(r=>({id:r.id,n:r.n,district:r.d,t:r.t,grades:r.g,r:r.r,s:r.s,x:r.x,y:r.y})),x,y);
   for(const type of ['Elementary','Middle','High School','Elem/Secondary']){const found=ns.find(r=>r.t===type||r.t===type+' School');if(found)schoolRows.push(found)}
  }
  if(manifest.status==='fulfilled'&&within(x,y,manifest.value.coverage)){
   const keys=tiles(x,y,manifest.value),result=await Promise.allSettled(keys.map(k=>json(base+k+'.json.gz',signal,true)));if(my!==generation)return;const raw=result.flatMap(a=>a.status==='fulfilled'?a.value:[]);const rows=raw.filter(r=>Array.isArray(r)&&Number.isFinite(r[2])&&Number.isFinite(r[3])).map(r=>({n:r[0],kind:r[1],x:r[2],y:r[3]}));const marginY=8/69,marginX=8/(69*Math.cos(y*rad)),partial=result.some(a=>a.status==='rejected')||!within(x-marginX,y-marginY,manifest.value.coverage)||!within(x+marginX,y+marginY,manifest.value.coverage);
   groups=categories.map(([k,label,color])=>({k,label,color,rows:nearest(rows.filter(r=>r.kind===k&&!UNREADABLE.has(r.n)),x,y).slice(0,3),error:partial}));
   $('#nearby-status').textContent=partial?'Partial destination coverage':'Within 8 miles';ready=!partial;
  }else{$('#nearby-status').textContent='Outside coverage or unavailable';groups=categories.map(([k,label,color])=>({k,label,color,rows:[],error:true}))}
  render();
 }catch{if(my===generation){if(schoolState==='pending')schoolState='unavailable';$('#nearby-status').textContent='Nearby sources unavailable';groups=categories.map(([k,label,color])=>({k,label,color,rows:[],error:true}));render()}}
 finally{clearTimeout(timeout);if(my===generation){nearbySettled=true;syncPrint()}}
}
function setParcel(p){parcel=p}
/* #print-parcel is an SVG: assigning .hidden on SVG elements does nothing, so set the attribute. */
/* The print buttons turn on once records and nearby places are in, which can be before the aerial arrives.
   Wait for the photo to load or fail so a sheet never prints with an aerial still on its way. */
const AERIAL_WAIT=15000;
async function aerialSettled(){const f=$('#property-map-frame'),end=Date.now()+AERIAL_WAIT,mine=generation;while(f&&/^(loading|waiting)$/.test(f.dataset.state||'')&&Date.now()<end&&mine===generation)await new Promise(r=>setTimeout(r,120))}
/* extra: optional step that builds the portfolio pages around this sheet before the print window opens. */
async function printSheet(extra){
 if(!locationData||!nearbySettled||!recordsSettled)return false;const asked=generation;await aerialSettled();if(asked!==generation)return false;const printGeneration=generation,printedParcel=parcel,printFlood=$('#map-flood-toggle')?.getAttribute('aria-pressed')==='true';$('#print-address').textContent=locationData.address;$('#print-county').textContent=String(locationData.county||'').replace(/\s+County$/i,'')+' County';$('#print-date').textContent=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 const facts=$('#print-facts');facts.replaceChildren();for(const [name,id,ctx] of [['Appraised value','live-appraisal','live-appraisal-context'],['Homestead','live-homestead','live-homestead-context'],['Year built','live-year',null],['FEMA point','live-flood','flood-context']]){const row=el('div');row.append(el('dt',name),el('dd',$( '#'+id).textContent));if(ctx)row.append(el('small',$('#'+ctx).textContent));facts.append(row)}
 const p=$('#print-parcel'),printAerial=$('#print-aerial'),image=$('#property-aerial'),overlay=$('#property-overlay'),mapFrame=$('#property-map-frame');p.replaceChildren();printAerial.replaceChildren();printAerial.hidden=true;p.toggleAttribute("hidden",false);$('#print-parcel-source').textContent=printedParcel?printedParcel.source+' · appraisal mapping':'Parcel outline not verified';if(mapFrame&&mapFrame.dataset.state!=='ready')$('#print-parcel-source').textContent+=' · Aerial unavailable';
 // Use exactly the currently loaded north-up image and geometry, never invent a listing photo or reshape the map.
 if(mapFrame?.dataset.state==='ready'&&image?.complete&&image.naturalWidth===960&&image.naturalHeight===600&&overlay){
  const pic=image.cloneNode(false);pic.removeAttribute('id');pic.className='';pic.alt='North-up public aerial';pic.hidden=false;
  const layer=overlay.cloneNode(true);const remap=new Map();for(const node of [layer,...layer.querySelectorAll('[id]')]){if(node.id){const old=node.id;node.id='print-'+old;remap.set(old,node.id)}}for(const node of layer.querySelectorAll('[fill]')){const fill=node.getAttribute('fill');if(fill.startsWith('url(#')){const id=fill.slice(5,-1);if(remap.has(id))node.setAttribute('fill','url(#'+remap.get(id)+')')}}
  printAerial.append(pic,layer);printAerial.hidden=false;
  try{await Promise.race([pic.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Aerial timeout')),2000))]);if(pic.complete&&pic.naturalWidth===960&&pic.naturalHeight===600){p.toggleAttribute("hidden",true);$('#print-parcel-source').textContent=(printedParcel?printedParcel.source+' · appraisal mapping':'Approximate address · no verified parcel')+' · North up · Imagery © Esri, Maxar, Earthstar Geographics'+(printFlood?' · FEMA overlay shown when available':'');}else throw Error('Invalid image');}catch{printAerial.hidden=true;printAerial.replaceChildren()}
 }
 if(!p.hasAttribute("hidden")&&printedParcel){const all=printedParcel.rings.flat(),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys),scale=Math.min(280/Math.max(1,b-a),170/Math.max(1,d-c)),path=printedParcel.rings.map(r=>r.map((q,i)=>(i?'L':'M')+(180+(q[0]-(a+b)/2)*scale).toFixed(2)+' '+(110-(q[1]-(c+d)/2)*scale).toFixed(2)).join(' ')+' Z').join(' ');p.append(svg('path',{d:path,fill:'#e3ece6',stroke:'#193d38','stroke-width':2,'fill-rule':'evenodd'}));const n=svg('text',{x:335,y:23,'text-anchor':'middle','font-size':12,fill:'#193d38'});n.textContent='N ↑';p.append(n)}else if(!p.hasAttribute("hidden")){const t=svg('text',{x:180,y:110,'text-anchor':'middle','font-size':13,fill:'#526268'});t.textContent='County confirmation required';p.append(t)}
 if(printGeneration!==generation){printAerial.replaceChildren();printAerial.hidden=true;p.toggleAttribute("hidden",false);return false;}const nearby=$('#print-nearby');nearby.replaceChildren();const school=el('div',null,'print-category');school.append(el('h3','Nearby campuses'),el('p','Nearby does not mean assigned. Confirm with your district.'));for(const r of schoolRows){const row=el('p',title(r.n)+' · '+campusDetails(r)+' · '+(r.r?'TEA 2026 '+r.r:'Not rated')+' · '+distanceLabel(r.d)+(applicationCampuses[r.id]?' · Application required':''));school.append(row)}if(!schoolRows.length)school.append(el('p',schoolMessage()));const assigned=el('a','Check assigned schools');assigned.href=schoolLocator;school.append(assigned);nearby.append(school);
 for(const g of groups){const c=el('div',null,'print-category');c.append(el('h3',g.label));for(const r of g.rows.slice(0,2))c.append(el('p',title(r.n)+' · '+distanceLabel(r.d)));if(!g.rows.length)c.append(el('p',g.error?'Source unavailable':'No result within 8 mi'));nearby.append(c)}
 if(!groups.length)nearby.append(el('p','Nearby lookup still loading.'));else if(!ready)nearby.append(el('p','Destination coverage partial or unavailable.'));
 if(typeof extra==='function'){const made=await extra();if(!made||printGeneration!==generation)return false;document.body.classList.add('portfolio-print')}
 document.body.classList.add('residential-print');window.print();return true;
}
document.addEventListener('DOMContentLoaded',()=>{$('#print-brief')?.addEventListener('click',()=>printSheet())});
window.addEventListener('afterprint',()=>document.body.classList.remove('residential-print'));
window.ResidentialBrief={print:printSheet,isReady:()=>!!locationData&&nearbySettled&&recordsSettled,parcel:()=>parcel,start,reset,setParcel,recordsComplete,dist,nearest,tiles};
})();
