(()=>{'use strict';
const $=s=>document.querySelector(s), way=$('.experience-waypoints'), menu=$('#menu-toggle'), nav=$('#navlinks');
function closeMenu(){if(menu&&nav){menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}}
if(way){
 const summary=way.querySelector('summary');
 way.addEventListener('toggle',()=>{if(way.open)closeMenu()});
 menu?.addEventListener('click',()=>{if(menu.getAttribute('aria-expanded')==='true')way.open=false});
 way.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{way.open=false}));
 document.addEventListener('pointerdown',e=>{if(way.open&&!way.contains(e.target))way.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&way.open){way.open=false;summary.focus()}});
}
window.addEventListener('pageshow',()=>{if(way)way.open=false;closeMenu()});
const log=$('[data-experience-log]'), logButton=$('#open-log');
if(log&&logButton)log.addEventListener('click',e=>{e.preventDefault();logButton.click()});
// Saved places are deliberately non-personal, browser-local, and only carried
// when a visitor expressly chooses "Discuss saved areas". No network calls.
const names=Object.freeze({addison:'Addison Circle',aubrey:'Aubrey','bishop-arts':'Bishop Arts & North Oak Cliff',celina:'Celina',coppell:'Old Town Coppell','deep-ellum':'Deep Ellum',deerfield:'Deerfield','downtown-dallas':'Downtown Dallas & Arts District','downtown-plano':'Historic Downtown Plano','flower-mound':'Flower Mound',highlands:'The Highlands','knox-henderson':'Knox & Henderson','lakewood-white-rock':'Lakewood & White Rock Lake','lower-greenville':'Lower Greenville',mckinney:'Historic Downtown McKinney','oak-lawn':'Oak Lawn & Turtle Creek','preston-hollow':'Preston Hollow',prosper:'Prosper','rail-district':'Frisco Rail District',richardson:'Richardson CORE District',rockwall:'Rockwall & Lake Ray Hubbard',uptown:'Uptown & West Village',"legacy-west":"Legacy West","grandscape":"Grandscape","the-star":"The Star","shops-at-legacy":"The Shops at Legacy East","grapevine":"Historic Grapevine","las-colinas":"Las Colinas"});
const storageKey='mallory-review-places-v1';
function readSaved(){try{const value=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(value)?[...new Set(value.filter(x=>typeof x==='string'&&Object.prototype.hasOwnProperty.call(names,x)))]:[]}catch{return []}}
const savedLink=$('[data-discuss-saved]');
if(savedLink){const refresh=()=>{savedLink.hidden=readSaved().length===0};refresh();document.addEventListener('click',()=>setTimeout(refresh,0),true);window.addEventListener('storage',e=>{if(e.key===storageKey)refresh()});window.addEventListener('pageshow',refresh)}
const list=$('[data-lead-shortlist]'),params=new URLSearchParams(location.search);
if(list&&params.get('saved')==='1'&&params.get('intent')==='neighborhood'){
 let saved=readSaved();const ul=list.querySelector('[data-lead-areas]');
 const render=()=>{const intent=$('[data-intent][aria-pressed="true"]')?.dataset.intent;list.hidden=intent!=='neighborhood'||!saved.length;ul.replaceChildren(...saved.map(s=>{const li=document.createElement('li');li.textContent=names[s];return li}))};
 document.querySelectorAll('[data-intent]').forEach(b=>b.addEventListener('click',()=>queueMicrotask(render)));
 list.querySelector('[data-lead-clear]').addEventListener('click',()=>{saved=[];render()});
 window.addEventListener('pageshow',render);render();
}
})();
