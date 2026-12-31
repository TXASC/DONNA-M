(function(){
"use strict";
const $=(q,root=document)=>root.querySelector(q), $$=(q,root=document)=>[...root.querySelectorAll(q)];
document.documentElement.classList.add('js');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=$('#menu-toggle'), nav=$('#navlinks');
if(menu&&nav){menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));nav.classList.toggle('open',!open)});nav.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');nav.classList.remove('open')});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){menu.setAttribute('aria-expanded','false');nav.classList.remove('open');menu.focus()}})}
if(!reduced&&'IntersectionObserver' in window){const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.04});$$('.reveal').forEach(el=>obs.observe(el));}else $$('.reveal').forEach(el=>el.classList.add('visible'));
$$('[data-print]').forEach(b=>b.addEventListener('click',()=>window.print()));
const homeForm=$('#home-entry');if(homeForm){homeForm.addEventListener('submit',e=>{e.preventDefault();const val=$('#home-address').value.trim().toLowerCase();if(!val)return;const demo=val==='12 example lane' || val==='example home';window.location.href=homeForm.dataset.target+(demo?'#sample':'#search')})}
const lookup=$('#lookup-form');
if(lookup){
 const input=$('#lookup-address'), sample=$('#sample-result'), unknown=$('#unknown-result'), status=$('#lookup-status');
 function show(isSample){sample.hidden=!isSample;unknown.hidden=isSample;status.textContent=isSample?'Sample report ready. All values are fictional.':'Live address lookup is not enabled in this review. Use the official county source below.';if(!reduced) sample.hidden?unknown.scrollIntoView({behavior:'smooth',block:'nearest'}):sample.scrollIntoView({behavior:'smooth',block:'nearest'});}
 lookup.addEventListener('submit',e=>{e.preventDefault();if(!input.value.trim()){status.textContent='Enter the fictional sample address or use the sample button.';input.focus();return}show(['12 example lane','example home'].includes(input.value.trim().toLowerCase()));input.value='';});
 $('#load-sample').addEventListener('click',()=>{input.value='';show(true)});
 if(location.hash==='#sample')show(true);
}
function cents(v){if(v===''||v==null)return null;const x=String(v).trim();if(!/^\d+(?:\.\d{1,2})?$/.test(x))return null;const n=Number(x);return Number.isFinite(n)&&n<=100000000?Math.round(n*100):null}
function calc(price,items){if(price===null||price<=0||items.some(x=>x===null))return null;return price-items.reduce((a,b)=>a+b,0)}
const money=(n)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100===0?0:2,maximumFractionDigits:2}).format(n/100);
const net=$('#net-form');
if(net){
 const ids=['price','payoff','fee','closing','concessions','other'];const fields=ids.map(id=>$('#'+id));const output=$('#net-value'), lab=$('#net-status'), breakdown=$('#net-breakdown');
 function update(){const vals=fields.map(f=>cents(f.value));const [p,...items]=vals;const delta=cents($('#spread').value);const low=p!==null&&delta!==null?p-delta:null, high=p!==null&&delta!==null?p+delta:null;const current=calc(p,items);output.textContent=current===null?'—':money(current);output.classList.toggle('negative',current!==null&&current<0);lab.textContent=current===null?'Enter every amount, including explicit zeroes.':'Illustrative net after entered expenses';$('#scenario-low').textContent=calc(low,items)===null?'—':money(calc(low,items));$('#scenario-mid').textContent=current===null?'—':money(current);$('#scenario-high').textContent=calc(high,items)===null?'—':money(calc(high,items));breakdown.textContent=current===null?'No result until all required inputs are entered.':'Total entered expenses: '+money(items.reduce((a,b)=>a+b,0));breakdown.classList.toggle('status',current===null);}
 net.addEventListener('submit',e=>{e.preventDefault();update()});net.addEventListener('input',update);
 $('#net-example').addEventListener('click',()=>{['400000','250000','12000','5000','3000','1000'].forEach((v,i)=>fields[i].value=v);$('#spread').value='25000';update()});$('#net-reset').addEventListener('click',()=>{net.reset();update()});update();
}
const checks=$$('.checklist input');if(checks.length){const fill=$('#check-progress'), label=$('#check-label');function updateProgress(){const n=checks.filter(c=>c.checked).length;fill.style.width=100*n/checks.length+'%';label.textContent=n+' of '+checks.length+' complete';fill.parentElement.setAttribute('aria-valuenow',String(n));}checks.forEach(c=>c.addEventListener('change',updateProgress));updateProgress();const reset=$('#clear-checklist');if(reset)reset.addEventListener('click',()=>{checks.forEach(c=>c.checked=false);updateProgress()})}
const finder=$('#aid-form');if(finder){finder.addEventListener('submit',e=>{e.preventDefault();const a=$('#aid-answer');a.hidden=false;const area=$('#aid-area').value;const first=$('#aid-first').value;a.textContent=(first==='yes'?'Start with both first-time and repeat-buyer program resources. ':'Start with programs open to eligible repeat or first-time buyers. ')+(area==='unsure'?'Confirm the city and county with the program. ':'Check the current program rules for '+area+'. ')+'The links below are official eligibility resources, not a qualification result.';a.focus()})}
$$('[data-scene]').forEach(wrapper=>{
 const scene=$('.scene',wrapper), data=JSON.parse($('script[type="application/json"]',wrapper).textContent);const detail=$('.scene-detail',wrapper);const activators=$$('[data-topic]',wrapper);
 function select(index){const i=Number(index),item=data[i];if(!item)return;scene.dataset.focus=String(i+1);activators.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.topic)===i)));if($('[data-scene-count]',detail))$('[data-scene-count]',detail).textContent='';$('[data-scene-heading]',detail).textContent=item.title;$('[data-scene-copy]',detail).textContent=item.text;const a=$('[data-scene-link]',detail);a.href=item.url;a.textContent=item.action}
 activators.forEach(b=>b.addEventListener('click',()=>select(b.dataset.topic)));select(0);
});
$$('[data-demo-dialog]').forEach(b=>b.addEventListener('click',()=>{const d=$('#demo-dialog');if(d?.showModal){d.showModal()}else alert('Design review only. No message is sent or information collected.')}));
const close=$('#dialog-close');if(close)close.addEventListener('click',()=>$('#demo-dialog').close());
})();
