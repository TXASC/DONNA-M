const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const base=path.resolve(__dirname,'..'),js=fs.readFileSync(path.join(base,'assets/victory-route.js'),'utf8');
const functions=js.slice(js.indexOf('function interp('),js.indexOf('function install('));const box={Math,Number,Array,result:null};vm.runInNewContext('const clamp=x=>Math.max(0,Math.min(1,x));'+functions+';result={interp,routeCurve,mapping}',box);
for(const file of ['downtown-dallas','victory-park-walk-preview']){
 const html=fs.readFileSync(path.join(base,'neighborhoods',file,'index.html'),'utf8'),cfg=JSON.parse(html.match(/<script type="application\/json">(.*?)<\/script>/s)[1]),stops=cfg.stops,c=box.result.routeCurve(cfg,stops);
 assert.equal(c.length,75);let last=-1;for(let n=0;n<=10000;n++){const t=box.result.mapping(n/10000,stops,c).time;assert(t>last,'non-advancing time at '+n);last=t}
 for(const stop of stops){const p=box.result.interp(stop.time,c,1,0),s=box.result.mapping(p,stops,c);assert(Math.abs(s.time-stop.time)<1e-7);assert.equal(s.travelling,false)}
 const widths=[[6.5,8],[14.5,16],[22.5,24],[30.5,32]].map(([a,b])=>(box.result.interp(b,c,1,0)-box.result.interp(a,c,1,0))*3100);
 assert(widths.every(w=>w<12),'still spends too much scroll on idle frames');
 assert(box.result.interp(cfg.closingTime,c,1,0)<.99);
 assert(stops.every(x=>x.text.split(/\s+/).length<=26&&x.tip.split(/\s+/).length<=12));
 assert(!/Billy Can Can|\bHERO\b|Joule hotel/.test(html));assert(html.includes('noindex'));
 console.log(file,JSON.stringify({strictlyAdvancingSamples:10001,stationaryWidthsPx:widths.map(x=>Math.round(x*10)/10),closingProgress:box.result.interp(cfg.closingTime,c,1,0)}));
}
