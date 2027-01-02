/* Aerial regression: no export may ask for more detail than World_Imagery holds.
   The stub answers the way the live service does: HTTP 500 under about 120 m per 960 px. No network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(process.argv[2]||path.join(__dirname,'../assets/property-map.js'),'utf8');
const LAT=33.194376,LON=-96.613413,COS=Math.cos(LAT*Math.PI/180),asked=[],nodes={};
class E{constructor(t){this.tag=t;this.kids=[];this.attrs={};this.style={};this.dataset={};this.on={};this.hidden=false;this.classList={remove(){}}}
 append(...k){this.kids.push(...k)}after(){}remove(){}replaceChildren(...k){this.kids=k}setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,f){this.on[k]=f}querySelector(){return new E('span')}
 set src(u){const q=new URL(u).searchParams,b=q.get('bbox').split(',').map(Number),[w,h]=q.get('size').split(',').map(Number),m=(b[2]-b[0])*COS;asked.push(m);
  queueMicrotask(()=>{if(m/w<.1248)this.onerror?.();else{this.naturalWidth=w;this.naturalHeight=h;this.onload?.()}})}}
const $=s=>nodes[s]??=new E(s),win={};
vm.runInNewContext(src,{window:win,document:{querySelector:$,createElement:t=>new E(t),createElementNS:(n,t)=>new E(t)},URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},AbortController,fetch:()=>Promise.reject(),console});
const R=6378137,X=R*LON*Math.PI/180,Y=R*Math.log(Math.tan(Math.PI/4+LAT*Math.PI/360));
const lot=(w,d)=>{const a=w/2/COS,b=d/2/COS;return[[[X-a,Y-b],[X+a,Y-b],[X+a,Y+b],[X-a,Y+b],[X-a,Y-b]]]};
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{const map=win.HomePropertyMap.init();
 for(const [name,w,d] of [['townhome',8,30],['suburban lot',20,37],['half acre',60,35],['two acres',90,90],['ten acres',200,200]]){
  asked.length=0;map.start(LON,LAT);assert(map.setParcel(lot(w,d),'Test CAD'));await tick();
  assert.equal($('#property-map-frame').dataset.state,'ready',name+' aerial must load');
  for(let i=0;i<4&&!$('#map-zoom-in').disabled;i++){$('#map-zoom-in').on.click();await tick();assert.equal($('#property-map-frame').dataset.state,'ready',name+' zoomed in')}
  for(let i=0;i<4&&!$('#map-zoom-out').disabled;i++){$('#map-zoom-out').on.click();await tick();assert.equal($('#property-map-frame').dataset.state,'ready',name+' zoomed out')}
  assert(Math.min(...asked)>=120,name+' asked for '+Math.min(...asked).toFixed(1)+' m');
 }
 console.log('PASS: aerial loads for five lot sizes at every zoom step; narrowest request '+Math.min(...asked).toFixed(0)+' m or wider.');
})().catch(e=>{console.error('FAIL:',e.message);process.exit(1)});
