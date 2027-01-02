/* Portfolio figures and wording rules. No network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const at=p=>path.join(__dirname,'..',p),win={addEventListener(){}};
vm.runInNewContext(fs.readFileSync(at('assets/home-portfolio.js'),'utf8'),{window:win,document:{querySelector:()=>null,addEventListener(){}},Date,fetch:()=>Promise.reject()});
const P=win.HomePortfolio,T=JSON.parse(fs.readFileSync(at('assets/residential-data/school-tax-rates.json'),'utf8'));
const mck={geoid:'4829850',name:'McKinney ISD'};
assert.equal(Object.keys(T.districts).length,67);for(const [k,d] of Object.entries(T.districts)){assert.match(k,/^48\d{5}$/);assert(d.r>.7&&d.r<1.4,d.n);assert(T.sources[d.s])}
let e=P.estimate('569705',mck,T);assert.equal(Math.round(e.saves),1449);assert.equal(Math.round(e.before),5895);assert.equal(Math.round(e.after),4446);
e=P.estimate('90000',mck,T);assert.equal(e.cut,90000);assert.equal(e.after,0);
for(const v of [null,undefined,'','0','abc']){e=P.estimate(v,mck,T);assert.equal(e.known,false);assert.equal(e.before,null);assert.equal(Math.round(e.saves),1449)}
assert.equal(P.estimate('500000',{geoid:'4810740',name:'Boles ISD'},T),null,'never borrow another district’s rate');assert.equal(P.estimate('500000',null,T),null);assert.equal(P.estimate('500000',mck,null),null);
const say=(f,d=mck)=>P.checks(f,d).map(c=>c.join(': ')).join('\n');
assert.match(say({year:'1890'}),/lead paint/);assert.match(say({year:'1890'}),/Built in 1890/);assert.doesNotMatch(say({year:'1984'}),/lead paint/);assert.doesNotMatch(say({year:''}),/lead paint|Built in/);
assert.match(say({flood:'Zone AE'}),/high-risk/);assert.match(say({flood:'Zone X / Zone AE'}),/high-risk/);assert.doesNotMatch(say({flood:'Zone X'}),/high-risk/);assert.doesNotMatch(say({flood:''}),/high-risk/);
assert.match(say({}),/assigned campuses with McKinney ISD/);assert.match(say({},null),/with the school district/);
for(let m=1;m<=12;m++){const c=P.calendar(m);assert.equal(c.length,7);assert.equal(new Set(c.map(r=>r[1])).size,7)}assert.equal(P.calendar(1)[0][1],'January 31');assert.equal(P.calendar(9)[0][1],'October');assert.equal(P.calendar(12)[0][1],'January 31');
console.log('PASS: 67 official district rates, savings math, no borrowed rates, missing values, age and flood wording, calendar order.');
