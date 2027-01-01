(()=>{'use strict';
// The hero retains the original scroll-scrub movie. These chapters use an actual frame only where it matches the story.
const root=document.querySelector('.day-journey');if(!root)return;
const links=[...root.querySelectorAll('.journey-nav a')], chapters=[...root.querySelectorAll('.journey-chapter[id]')];
const activate=id=>links.forEach(a=>a.getAttribute('href')==='#'+id?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
function pick(){const line=window.innerHeight*.4;let chosen=chapters[0];for(const ch of chapters){if(ch.getBoundingClientRect().top<=line)chosen=ch}if(chosen)activate(chosen.id)}
let pending=false;function tick(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;pick()})}}
window.addEventListener('scroll',tick,{passive:true});window.addEventListener('resize',tick,{passive:true});pick();
// Sprite stills are decoded and cropped from the real scroll-atlas (640x360, 3x3 sheets), not zoomed or retimed.
function loadFrame(el){const c=el.querySelector('canvas'),src=el.dataset.sheet,offset=Number(el.dataset.cell);if(!c||!src||!Number.isInteger(offset)||offset<0||offset>8)return;const img=new Image();img.decoding='async';img.onload=()=>{if(img.width<1920||img.height<1080)return;try{c.getContext('2d').drawImage(img,(offset%3)*640,Math.floor(offset/3)*360,640,360,0,0,640,360);c.hidden=false;el.querySelector('img')?.setAttribute('hidden','')}catch{/* poster remains usable */}};img.src=src}
const frames=[...root.querySelectorAll('[data-sheet]')];if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);loadFrame(e.target)}}),{rootMargin:'240px 0px'});frames.forEach(el=>io.observe(el))}
// Existing map buttons retain their data-stop handlers. Native anchor navigation works before lazy map initializes.
root.querySelectorAll('.journey-map').forEach(link=>link.addEventListener('click',()=>{const id=link.dataset.stop;const stage=document.querySelector('#aerial-tour');if(id==null||!stage)return;const target=stage.querySelector('[data-stop="'+id+'"]');if(!target)return;if(stage.classList.contains('landed'))return;let n=0;const replay=()=>{if(stage.classList.contains('landed')||n++>18){target.click();return}setTimeout(replay,300)};setTimeout(replay,350)}));
})();
