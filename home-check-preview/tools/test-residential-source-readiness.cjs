/* Throttled source/state regression for the residential brief, no network or real addresses. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const briefSource=fs.readFileSync(process.argv[2]||path.join(__dirname,'../assets/residential-brief.js'),'utf8');
const sample=[{id:'057905217',n:'WILLIAM B TRAVIS VANGUARD ACAD OF ACADEMICALLY TAG',d:'DALLAS ISD',t:'Middle School',g:'04 - 08',r:'A',s:99,x:-96.80132,y:32.80154},{id:'057905361',n:'DOWNTOWN MONTESSORI AT IDA B WELLS ACADEMY',d:'DALLAS ISD',t:'Elementary',g:'PK - 07',r:'A',s:90,x:-96.79515,y:32.78171}];
class E {constructor(tag='div') {this.tag=tag;this.children=[];this.attrs={};this.style={setProperty(){}};this.dataset={};this.classList={add(){},remove(){}};this.hidden=false;}set textContent(v){this.children=[];this.txt=String(v)}get textContent(){return (this.txt||'')+this.children.map(n=>n.textContent).join(' ')}append(...c){this.children.push(...c)}prepend(c){this.children.unshift(c)}replaceChildren(...c){this.children=c;this.txt=''}setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}hasAttribute(k){return k in this.attrs}toggleAttribute(k,on){if(on)this.attrs[k]='';else delete this.attrs[k];return on}querySelector(s){return s==='.print-button-label'?this.label||null:null}addEventListener(k,v){this[k]=v}}
const e={};function $ (sel){if(!e[sel]) e[sel]=new E();return e[sel]}
const doc={querySelector:$,createElement:t=>new E(t),createElementNS:(ns,t)=>new E(t),body:new E('body'),addEventListener(k,fn){if(k==='DOMContentLoaded')fn()}};
$('#print-brief').label=new E('span');$('#property-map-frame').dataset.state='unavailable';
for(const x of ['live-appraisal','live-homestead','live-year','live-flood','live-appraisal-context','live-homestead-context','flood-context'])$('#'+x).textContent='Fixture';
let prints=0,jobs=[];
const window={print(){prints++},addEventListener(){}};
function fetch(url,{signal}){return new Promise((resolve,reject)=>jobs.push({url,resolve:v=>resolve({ok:true,json:async()=>v}),reject,signal}))}
const ctx={window,document:doc,AbortController,fetch,setTimeout,clearTimeout,Date,Response,DecompressionStream};vm.runInNewContext(briefSource,ctx);
const model=window.ResidentialBrief,loc={address:'Public landmark fixture',county:'Dallas County',lon:-96.81,lat:32.79};
const manifest={coverage:[-98,32,-95,34],gridDegrees:.25,tiles:{}};
const schools={coverage:[-98,32,-95,34],records:sample};
const settle=()=>new Promise(r=>setImmediate(r));
const resolve=(batch,school)=>{for(const j of batch){if(j.url.endsWith('schools.json')){if(school instanceof Error)j.reject(school);else j.resolve(school)}else j.resolve(manifest)}};
async function clickPrint(){await $('#print-brief').click()}
(async()=>{
 let p=model.start(loc),batch=jobs.splice(0);assert.equal($('#print-brief').disabled,true);assert.match($('#print-brief').label.textContent,/Preparing brief/);
 model.recordsComplete();assert.equal($('#print-brief').disabled,true);await clickPrint();assert.equal(prints,0);
 resolve(batch,schools);await p;assert.equal($('#print-brief').disabled,false);assert.match($('#nearby-list').textContent,/Nearby campuses/);assert.match($('#nearby-list').textContent,/Grades PK - 07/);assert.match($('#nearby-list').textContent,/Application required/);assert.match($('#nearby-list').textContent,/Check assigned schools/);assert.match($('#nearby-list').textContent,/TEA 2026 A/);assert(!$('#nearby-list').textContent.includes('Public schools'));
 await clickPrint();assert.equal(prints,1);assert.equal($('#print-county').textContent,'Dallas County');assert.match($('#print-nearby').textContent,/Nearby campuses/);assert.match($('#print-nearby').textContent,/Grades 04 - 08/);assert.match($('#print-nearby').textContent,/Application required/);assert.match($('#print-parcel-source').textContent,/Aerial unavailable/);$('#property-map-frame').dataset.state='loading';const waiting=clickPrint();await new Promise(r=>setTimeout(r,400));assert.equal(prints,1,'must not print while the aerial is loading');$('#property-map-frame').dataset.state='unavailable';await waiting;assert.equal(prints,2);prints=1;assert(!$('#print-nearby').textContent.includes('School data unavailable'));
 p=model.start(loc);batch=jobs.splice(0);resolve(batch,schools);await p;assert.equal($('#print-brief').disabled,true);await clickPrint();assert.equal(prints,1);model.recordsComplete();assert.equal($('#print-brief').disabled,false);
 p=model.start(loc);batch=jobs.splice(0);model.recordsComplete();resolve(batch,new Error('school network failure'));await p;assert.equal($('#print-brief').disabled,false);assert.match($('#nearby-list').textContent,/Campus source unavailable/);await clickPrint();assert.match($('#print-nearby').textContent,/Campus source unavailable/);
 let old=model.start(loc),oldBatch=jobs.splice(0),newer=model.start({...loc,address:'Second fixture'}),newBatch=jobs.splice(0);resolve(oldBatch,schools);await old;assert.equal($('#print-brief').disabled,true);model.recordsComplete();resolve(newBatch,{coverage:[0,0,1,1],records:sample});await newer;assert.equal($('#print-brief').disabled,false);assert.match($('#nearby-list').textContent,/outside campus dataset/);await clickPrint();assert.equal($('#print-address').textContent,'Second fixture');
 console.log('PASS: delayed schools and delayed records, direct early-print guard, application campus labels, grade/district and TEA year, county normalization, waits for a loading aerial, failure and stale generation, outside coverage, print content.');
})().catch(e=>{console.error(e);process.exitCode=1});
