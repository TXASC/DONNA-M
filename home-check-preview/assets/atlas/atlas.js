(()=>{'use strict';
const root=document.querySelector('[data-atlas]')||document.querySelector('[data-area-guide]');
if(!root)return;
const key='mallory-review-places-v1', esc=e=>String(e);
function read(){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x.filter(v=>typeof v==='string'&&/^[a-z0-9-]{1,80}$/.test(v)):[]}catch(_){return []}}
let saved=new Set(read()),cantPersist=false;
function write(){try{localStorage.setItem(key,JSON.stringify([...saved]))}catch(_){cantPersist=true}}
const buttons=[...root.querySelectorAll('[data-save]')];
const mark=()=>buttons.forEach(b=>{const on=saved.has(b.dataset.save);b.setAttribute('aria-pressed',String(on));b.setAttribute('title',on?'Remove saved area':'Save area');const label=b.querySelector('[data-save-label]');if(label)label.textContent=on?'Saved':'Save area';b.setAttribute('aria-label',(on?'Remove ':'Save ')+(b.dataset.name||'area')+(on?' from saved areas':' for later'))});
function announce(s){const el=root.querySelector('[data-announce]');if(el)el.textContent=s}
let sectionFilter='all',onlySaved=false;
const list=root.querySelector('[data-atlas-list]'),search=root.querySelector('[data-atlas-search]'),filters=[...root.querySelectorAll('[data-filter]')],savedFilter=root.querySelector('[data-filter-saved]'),empty=root.querySelector('[data-atlas-empty]');
function normalize(s){return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim()}
function update(){
 if(!list)return;
 const q=normalize(search.value),terms=q.split(/\s+/).filter(Boolean);let visible=0;
 list.querySelectorAll('[data-group]').forEach(g=>{
  let any=false;g.querySelectorAll('[data-place]').forEach(row=>{const hay=normalize(row.dataset.search+' '+row.textContent);const yes=(sectionFilter==='all'||g.dataset.group===sectionFilter)&&(!onlySaved||saved.has(row.dataset.place))&&terms.every(t=>hay.includes(t));row.hidden=!yes;if(yes){any=true;visible++}});g.hidden=!any
 });
 filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===sectionFilter)));
 savedFilter.setAttribute('aria-pressed',String(onlySaved));
 empty.hidden=visible>0;
 if(!visible)empty.firstElementChild.textContent=onlySaved?'No saved areas match.':'No areas match that search.';
 announce(visible?'Showing matching areas.':'No matching areas.');
}
buttons.forEach(b=>{b.hidden=false;b.addEventListener('click',()=>{const id=b.dataset.save,on=saved.has(id);if(on)saved.delete(id);else saved.add(id);write();mark();update();announce((on?'Removed ':'Saved ')+(b.dataset.name||'area')+(cantPersist?' for this session only.':'.'))})});
mark();
if(list){const controls=root.querySelector('[data-atlas-controls]');controls.hidden=false;search.addEventListener('input',update);
 filters.forEach(b=>b.addEventListener('click',()=>{sectionFilter=b.dataset.filter;onlySaved=false;update()}));
 savedFilter.addEventListener('click',()=>{onlySaved=!onlySaved;sectionFilter='all';update()});
 root.querySelector('[data-atlas-reset]').addEventListener('click',()=>{sectionFilter='all';onlySaved=false;search.value='';update();search.focus()});update()}
window.addEventListener('storage',e=>{if(e.key===key){saved=new Set(read());mark();update()}});
})();
(()=>{const scene=document.querySelector('[data-guide-scene]');if(!scene||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let frame=0;function update(){frame=0;const r=scene.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const p=Math.min(1,Math.max(0,(68-r.top)/(r.height||1)));scene.style.setProperty('--scene-scale',String(1.025+.075*p));}function schedule(){if(!frame)frame=requestAnimationFrame(update)}addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});schedule()})();