/* Load the Highlands' existing map only as visitors approach it. Keep all
   original data-stop buttons wired, even after a quick skip. */
(()=>{'use strict';
const target=document.querySelector('#aerial-tour[data-fly]');
if(!target)return;
const src=new URL('flyover.js?v=20270104',document.currentScript.src).href;
let loading=null,done=false,pending=null,observer;
function start(){if(loading)return loading;
 observer?.disconnect();
 loading=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=()=>{done=true;resolve();if(pending){const b=pending;pending=null;b.click()}};s.onerror=()=>{loading=null;reject(Error('Aerial tour unavailable'))};document.head.append(s)});loading.catch(()=>{});return loading;}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-stop],[data-fly-all]');if(!b||done)return;e.preventDefault();pending=b;start()},true);
if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting))start()},{rootMargin:'700px 0px'});observer.observe(target)}else start();
})();
