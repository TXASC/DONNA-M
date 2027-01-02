/* Home Check portfolio: a cover, tour checklist, three-home comparison, tax break and first-year calendar
   built from the address just checked. Everything stays in this page; nothing typed here is stored or sent. */
(()=>{'use strict';
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg',R=6378137,rad=Math.PI/180;
const CONTACT='Mallory Adams · Keller Williams Realty, Dallas Preston Road · 931.703.4746 · mallorya@kw.com';
const HOSTS=['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export','https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export'];
/* Cover photo size. 144 m across 1128 px is the closest view World_Imagery can serve (see property-map.js). */
const CW=1128,CH=1491,COVER_MIN_M=144;
const PAGES=[['cover','Cover'],['records','Property records'],['tour','Tour checklist'],['compare','Three homes'],['tax','Tax break'],['year','First year']];
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const svg=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
const usd=n=>'$'+Math.round(n).toLocaleString('en-US');
let home=null,facts=null,hs='unknown',rates=null,ratesFailed=false,seen=[],generation=0;

/* ---------- what the numbers mean ---------- */
function estimate(value,district,table){
 if(!table)return null;const d=district&&table.districts[district.geoid];if(!d)return null;
 const v=Number(value),known=value!=null&&value!==''&&Number.isFinite(v)&&v>0,cut=known?Math.min(v,table.exemption):table.exemption;
 return {name:d.n,rate:d.r,label:table.label,known,cut,saves:cut*d.r/100,before:known?v*d.r/100:null,after:known?(v-cut)*d.r/100:null,source:d.s};
}
const highRisk=f=>/Zone (A|V)/.test(f||'');
function checks(f,district){
 const y=Number(f.year)||0,age=y?new Date().getFullYear()-y:null;
 return [
  ['On the street','Park, turn off the car and listen for five minutes. Come back after dark.'],
  ['Outside','Look for cracks, stains and soil that slopes toward the house.'],
  ['Underneath',!y?'Ask what kind of foundation it has and what has been repaired.':y<1960?'Built in '+y+'. Ask whether it is pier and beam or slab, and when it was last leveled.':'Ask about foundation repairs, and whether any warranty transfers to you.'],
  ['In the walls',!y?'Ask the year it was built, and what wiring and pipe has been replaced.':y<1978?'Built before 1978. Ask for the lead paint disclosure, and what wiring and pipe was replaced.':age<=10?'Ask for the builder’s warranty and the plans.':'Ask what wiring and pipe has been replaced, and for the permits.'],
  ['Heat, air and roof',age!=null&&age<=10?'Ask for the service records on the roof, air conditioner and water heater.':'Find the dates on the air conditioner and water heater. Ask when the roof was replaced.'],
  ['Kitchen and baths','Run the water, flush everything, and open the cabinet under every sink.'],
  ['On paper',highRisk(f.flood)?'FEMA maps a high-risk flood zone at this address. Get a flood insurance quote before you offer.':'Get an insurance quote before you offer. Ask about past claims and any water inside.'],
  ['Schools',district?'Confirm the assigned campuses with '+district.name+', in writing.':'Confirm the assigned campuses with the school district, in writing.']
 ];
}
const YEAR=[
 [1,'January 31','Last day to pay property tax without penalty'],
 [3,'March','Service the air conditioner before the heat'],
 [4,'April 30','File your homestead exemption, if this is your main home'],
 [5,'May 15','Protest the county’s new value, or 30 days after your notice if that is later'],
 [8,'August','Keep the soil around the foundation evenly damp through the dry weeks'],
 [10,'October','Tax bills arrive. Check that the exemption is on yours'],
 [11,'November','Cover outdoor pipes and check the furnace']
];
/* Start with the month the report is printed, so the first line is the next thing to do. */
const calendar=(month=new Date().getMonth()+1)=>[...YEAR.filter(r=>r[0]>=month),...YEAR.filter(r=>r[0]<month)];

/* ---------- state ---------- */
async function loadRates(){
 if(rates)return;try{const r=await fetch('../assets/residential-data/school-tax-rates.json',{credentials:'omit'});if(!r.ok)throw Error();rates=await r.json();ratesFailed=false}catch{ratesFailed=true}
 screen();
}
function start(h){generation++;home=h;facts=null;hs='unknown';void loadRates();screen()}
function reset(){generation++;home=null;facts=null;hs='unknown';const s=$('#portfolio-section');if(s)s.hidden=true}
function homestead(v){hs=v;if(home)screen()}
function records({value}={}){
 if(!home)return;const text=id=>{const t=$('#'+id)?.textContent?.trim()||'';return /^(—|Checking…|Not verified|Not recorded|County site|Unavailable|No mapped result)$/.test(t)?'':t};
 facts={value:value??null,appraised:text('live-appraisal'),year:text('live-year'),flood:text('live-flood')};
 const row={address:home.address,...facts};seen=[row,...seen.filter(s=>s.address!==row.address)].slice(0,3);
 screen();
}
const saving=()=>home?estimate(facts?.value??null,home.district,rates):null;

/* ---------- on the page ---------- */
function screen(){
 const s=$('#portfolio-section');if(!s||!home)return;s.hidden=false;
 const e=saving(),big=$('#portfolio-tax'),note=$('#portfolio-tax-note');
 if(e){big.textContent=usd(e.saves);note.textContent='a year in '+e.name+' school tax'+(hs==='on file'?'. A homestead exemption is already on file.':', if this is your main home and you file.')}
 else{big.textContent=facts?'$140,000':'…';note.textContent=!facts?'Checking records':'exempt from school tax when this is your main home. '+(ratesFailed?'Tax rates did not load.':home.district?'We don’t have a rate for '+home.district.name+'.':'We could not confirm the school district.')}
 const list=$('#portfolio-seen');list.replaceChildren(...seen.map(h=>el('li',h.address.split(',')[0])));
 $('#portfolio-seen-note').textContent=seen.length>=3?'Your last three checks.':'Check another address to add it.';
 const b=$('#portfolio-print');b.disabled=!facts||!window.ResidentialBrief?.isReady?.();
}

/* ---------- on paper ---------- */
function sheet(key,title){
 const a=el('section',null,'pf-sheet pf-'+key);if(title)a.append(el('h2',title,'pf-title'));return a;
}
const footer=(a,n)=>{const f=el('footer',null,'pf-foot');f.append(el('span',CONTACT),el('span',home.address.split(',')[0]+' · '+n));a.append(f);return a};
const fine=t=>el('p',t,'pf-fine');

function coverView(parcel){
 const cos=Math.cos(home.lat*rad);let x=R*home.lon*rad,y=R*Math.log(Math.tan(Math.PI/4+home.lat*rad/2)),w=Math.max(COVER_MIN_M/cos,190/cos);
 if(parcel){const p=parcel.rings.flat(),xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);x=(a+b)/2;y=(c+d)/2;w=Math.max(COVER_MIN_M/cos,(b-a)*1.5,(d-c)*2.3*CW/CH)}
 const h=w*CH/CW;y-=h*.1;return {xmin:x-w/2,ymin:y-h/2,xmax:x+w/2,ymax:y+h/2};
}
function loadPhoto(v){
 const one=host=>new Promise((ok,no)=>{const i=new Image(),t=setTimeout(()=>{i.onload=i.onerror=null;i.removeAttribute('src');no(Error('slow'))},11000);i.referrerPolicy='no-referrer';i.alt='North-up aerial of the property';i.onload=()=>{clearTimeout(t);i.naturalWidth===CW&&i.naturalHeight===CH?ok(i):no(Error('size'))};i.onerror=()=>{clearTimeout(t);no(Error('failed'))};i.src=host+'?'+new URLSearchParams({bbox:[v.xmin,v.ymin,v.xmax,v.ymax].join(','),bboxSR:'3857',imageSR:'3857',size:CW+','+CH,format:'jpg',transparent:'false',f:'image'})});
 /* Ask the second host after 3 seconds rather than waiting for the first to give up. */
 return Promise.any([one(HOSTS[0]),new Promise(r=>setTimeout(r,3000)).then(()=>one(HOSTS[1]))]).catch(()=>null);
}
async function cover(n,chosen){
 const a=sheet('cover'),parcel=window.ResidentialBrief?.parcel?.()||null,v=coverView(parcel),photo=await loadPhoto(v);
 const art=el('div',null,'pf-cover-art');if(photo)art.append(photo);else a.classList.add('no-photo');
 /* Cover photo failed: use the aerial already on the page, in its own shape, before giving up on a picture. */
 const shown=$('#print-aerial'),reuse=!photo&&shown&&!shown.hidden&&shown.querySelector('img');
 if(reuse){const band=el('div',null,'pf-cover-band');band.append(...[...shown.children].map(n=>n.cloneNode(true)));a.append(band)}
 if(!photo&&!reuse)$('#portfolio-status').textContent='The aerial is unavailable, so this prints without a photo.';
 const o=svg('svg',{viewBox:`0 0 ${CW} ${CH}`,preserveAspectRatio:'xMidYMid slice','aria-hidden':'true'});
 if(photo){const defs=svg('defs',{}),g=svg('linearGradient',{id:'pf-scrim',x1:0,y1:0,x2:0,y2:1});for(const [at,op] of [[0,.66],[.2,0],[.5,0],[.76,.86],[1,.94]])g.append(svg('stop',{offset:at,'stop-color':'#0d140e','stop-opacity':op}));defs.append(g);o.append(defs,svg('rect',{width:CW,height:CH,fill:'url(#pf-scrim)'}))}
 if(parcel&&!reuse){const d=parcel.rings.map(r=>r.map((q,i)=>(i?'L':'M')+((q[0]-v.xmin)/(v.xmax-v.xmin)*CW).toFixed(1)+' '+((v.ymax-q[1])/(v.ymax-v.ymin)*CH).toFixed(1)).join(' ')+' Z').join(' ');if(photo)o.append(svg('path',{d,fill:'none',stroke:'#19262b','stroke-width':9,'stroke-linejoin':'round'}));o.append(svg('path',{d,fill:'none',stroke:photo?'#ffd598':'#6b5016','stroke-width':5,'stroke-linejoin':'round'}))}
 art.append(o);a.append(art);
 const top=el('p',null,'pf-cover-top');top.append(el('span','Mallory Adams'),el('span',new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})));
 const low=el('div',null,'pf-cover-low'),[street,...rest]=home.address.split(', ');low.append(el('h1',street),el('p',rest.join(', '),'pf-cover-city'));
 const who=$('#portfolio-name').value.trim(),pre=el('p',null,'pf-for');pre.append(el('span','Prepared for'),el('span',who,who?'pf-name':'pf-name pf-blank'));low.append(pre);
 const at=k=>chosen.indexOf(k)+1,groups=[['Buying it',['records','tour','compare']],['Owning it',['tax','year']]].map(([t,k])=>[t,k.map(at).filter(Boolean)]).filter(g=>g[1].length);
 if(groups.length){const guide=el('div',null,'pf-guide');for(const [t,p] of groups){const d=el('p');d.append(el('strong',t),el('span',(p.length>1?'Pages ':'Page ')+(p.length>1?p.slice(0,-1).join(', ')+' and '+p.at(-1):p[0])));guide.append(d)}low.append(guide)}
 low.append(el('p','Mallory Adams, Keller Williams Realty, Dallas Preston Road. '+(photo||reuse?'Imagery © Esri, Maxar, Earthstar Geographics. ':'The aerial did not load. ')+(parcel?'Lot line: '+parcel.source+' appraisal mapping, not a survey.':'No verified lot line.'),'pf-cover-fine'));
 a.append(top,low);return a;
}
function tour(n){
 const a=sheet('tour','Take this on the tour'),g=el('div',null,'pf-checks');
 for(const [t,b] of checks(facts,home.district)){const c=el('div');const h=el('h3',t);h.prepend(el('i',null,'pf-box'));c.append(h,el('p',b),el('div',null,'pf-write'));g.append(c)}
 a.append(g,el('h3','Ask Mallory about','pf-sub'),...Array.from({length:4},()=>el('div',null,'pf-write')),fine('Year built and flood zone come from public records. The flood zone is for the address point only. None of this replaces an inspection.'));return footer(a,n);
}
function compare(n){
 const a=sheet('compare','Three homes, side by side'),t=el('table'),homes=[...seen];while(homes.length<3)homes.push(null);
 const row=(label,cells,cls)=>{const r=el('tr',null,cls);const h=el('th',label);h.scope='row';r.append(h,...cells.map(c=>el('td',c||'')));t.append(r)};
 row('Address',homes.map(h=>h?.address.split(',')[0]),'pf-known');row('County value',homes.map(h=>h?.appraised),'pf-known');row('Year built',homes.map(h=>h?.year),'pf-known');row('Flood zone',homes.map(h=>h?.flood),'pf-known');
 for(const l of ['Asking price','First feeling','Light','Noise','Parking','Storage','Repairs I saw','What I’d change','Could we live here?'])row(l,['','','']);
 a.append(t,fine('Filled in from homes checked on this visit. Blank means no public record was found, or it’s yours to write in. County value is for taxes and is not market value.'));return footer(a,n);
}
function tax(n){
 const a=sheet('tax','Your homestead tax break'),e=saving();
 if(e){
  a.append(el('p',usd(e.saves),'pf-big'),el('p',hs==='on file'?'a year in school tax. County records show a homestead exemption on file. If you buy this home, you file your own.':'a year in school tax, if this is your main home and you file.','pf-lead'));
  const t=el('table'),row=(l,v)=>{const r=el('tr'),h=el('th',l);h.scope='row';r.append(h,el('td',v));t.append(r)};
  if(e.known)row('County value, '+(facts.appraised?$('#live-appraisal-context')?.textContent.split(' · ')[0]:'latest'),usd(facts.value));
  row('School exemption',usd(e.cut));row(e.name+' rate, '+e.label,'$'+String(+e.rate.toFixed(6))+' per $100');
  if(e.known){row('School tax without it',usd(e.before));row('School tax with it',usd(e.after))}a.append(t);
 }else{
  a.append(el('p','$140,000','pf-big'),el('p','of your home’s value is exempt from school tax when it is your main home and you file.','pf-lead'),el('p','To see it in dollars, multiply your school district’s tax rate per $100 by $1,400. A rate of $1.00 saves $1,400 a year.','pf-body'));
 }
 a.append(el('h3',hs==='on file'?'When you buy it':hs==='none shown'?'None shown on the county record':'Check the county record','pf-sub'));
 const ol=el('ol');for(const s of ['Live in the home as your main residence.','Get a Texas driver’s license or ID showing this address.','File Form 50-114 with the appraisal district. It’s free.','Lived here in past years without it? Ask about filing late.'])ol.append(el('li',s));a.append(ol);
 a.append(fine((e?(e.known?'Estimate on the county’s appraised value. ':'Estimate for a home valued at $140,000 or more; no county value was found. ')+'Rate published by '+({collin:'Collin CAD',dallas:'the Dallas County Tax Office',denton:'the Denton County Tax Office',tarrant:'the Tarrant County Tax Office'})[e.source]+'. ':'')+'School tax only. City, county and college taxes are extra, and some offer their own exemptions. Owners 65 or older, or disabled, may qualify for more. District located by the U.S. Census Bureau; confirm it on your tax bill. Not tax advice.'));
 return footer(a,n);
}
function year(n){
 const a=sheet('year','Your first year here'),t=el('table');
 for(const [,when,what] of calendar()){const r=el('tr'),h=el('th',when);h.scope='row';if(/\d/.test(when))h.className='pf-date';r.append(h,el('td',what),el('td',null,'pf-tick'));t.append(r)}
 const r=el('tr'),h=el('th','A year from now');h.scope='row';r.append(h,el('td','Run this report again. The county’s value will have changed'),el('td',null,'pf-tick'));t.append(r);
 a.append(t,el('h3','Call Mallory before you','pf-sub'),el('p','remodel, protest your value, hire a contractor, refinance or sell.','pf-lead'),fine('These are the usual deadlines. They move when a date falls on a weekend or holiday, so confirm them each year with your appraisal district and tax office.'));
 return footer(a,n);
}
async function compose(){
 const mine=generation,picked=[...document.querySelectorAll('#portfolio-pages input:checked')].map(i=>i.value),front=$('#portfolio-front'),back=$('#portfolio-back');
 if(!home||!facts||!picked.length)return false;const make={tour,compare,tax,year},rest=[];
 const first=picked.includes('cover')?await cover(1,picked):null;if(mine!==generation)return false;
 for(const k of picked)if(make[k])rest.push(make[k](picked.indexOf(k)+1));
 front.replaceChildren(...(first?[first]:[]));back.replaceChildren(...rest);
 document.body.classList.toggle('pf-no-records',!picked.includes('records'));
 return picked;
}
async function print(){
 const b=$('#portfolio-print'),s=$('#portfolio-status');if(b.disabled)return;
 if(!document.querySelector('#portfolio-pages input:checked')){s.textContent='Choose at least one page.';return}
 b.disabled=true;s.textContent='Preparing pages…';
 try{const ok=await window.ResidentialBrief.print(compose);if(!ok)s.textContent='Try that again.';else if(s.textContent==='Preparing pages…')s.textContent=''}catch{s.textContent='Try that again.'}finally{b.disabled=!facts}
}
document.addEventListener('DOMContentLoaded',()=>{$('#portfolio-print')?.addEventListener('click',print)});
window.addEventListener('afterprint',()=>document.body.classList.remove('portfolio-print','pf-no-records'));
window.HomePortfolio={start,reset,records,homestead,refresh:screen,saving,estimate,checks,calendar,compose,PAGES};
})();
