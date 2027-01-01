/* Lights on: the shared signature of the site.
   2. Porch: a small house used wherever something is really loading. Each window is one real step.
   3. Windows: the neighborhoods you have explored, kept in this browser only. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- the porch: a house that lights up as things arrive ---------- */
function porch(root,steps){
 const n=steps.length,w=n>3?[24,46,68,90]:[30,56,82];
 root.classList.add('porch');
 root.innerHTML=`<svg viewBox="0 0 130 104" aria-hidden="true"><path class="ph-roof" d="M8 50L65 12L122 50Z"/><path class="ph-wall" d="M18 50H112V98H18Z"/><path class="ph-chimney" d="M92 30V14H102V37Z"/>${w.slice(0,n).map((x,i)=>`<g class="ph-win" data-i="${i}"><rect x="${x}" y="58" width="18" height="18" rx="1.5"/><path d="M${x+9} 58V76M${x} 67H${x+18}"/></g>`).join('')}<path class="ph-door" d="M58 98V81H72V98Z"/><path class="ph-ground" d="M2 98H128"/></svg><p class="ph-say" role="status"></p><ol class="ph-steps">${steps.map(s=>`<li>${s}</li>`).join('')}</ol>`;
 const wins=$$('.ph-win',root),items=$$('.ph-steps li',root),say=$('.ph-say',root);
 return {
  reset(){root.classList.remove('home');wins.forEach(e=>e.classList.remove('lit'));items.forEach(e=>e.removeAttribute('data-state'))},
  lit(i,ok=true){wins[i]?.classList.add(ok?'lit':'dim');items[i]?.setAttribute('data-state',ok?'done':'missed');if(wins.every(e=>e.classList.contains('lit')||e.classList.contains('dim')))root.classList.add('home')},
  say(t){if(say.textContent!==t)say.textContent=t}
 };
}
/* good news deserves a moment: fireflies from the thing that earned it */
function fireflies(el){
 if(calm||!el)return;const r=el.getBoundingClientRect(),box=document.createElement('div');box.className='fireflies';box.setAttribute('aria-hidden','true');
 for(let i=0;i<26;i++){const f=document.createElement('i');f.style.cssText=`left:${r.left+r.width*Math.random()}px;top:${r.top+r.height*.7}px;--x:${(Math.random()*220-110).toFixed(0)}px;--y:${(-80-Math.random()*220).toFixed(0)}px;--d:${(1.5+Math.random()*1.5).toFixed(2)}s;--w:${(Math.random()*.5).toFixed(2)}s`;box.append(f)}
 document.body.append(box);setTimeout(()=>box.remove(),3800);
}

/* ---------- windows you have lit ---------- */
const KEY='mallory-windows-v1';
const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x.filter(s=>/^[a-z-]{2,40}$/.test(s)):[]}catch{return []}};
let lit=new Set(read());
const Lights=window.Lights={porch,fireflies,calm,lit:()=>new Set(lit),light(slug){const fresh=!lit.has(slug);lit.add(slug);try{localStorage.setItem(KEY,JSON.stringify([...lit]))}catch{}paint();return fresh},clear(){lit=new Set();try{localStorage.removeItem(KEY)}catch{}paint()}};
function paint(){
 $$('[data-window]').forEach(a=>{const on=lit.has(a.dataset.window);a.classList.toggle('lit',on);const s=$('.sr',a);if(s)s.textContent=on?', explored':', not explored yet'});
 const total=$$('.block [data-window]').length||22,c=[...lit].length;
 $$('[data-window-count]').forEach(e=>e.textContent=c===0?'Every window is dark. Visit a neighborhood and answer its front porch question to light one.':c<total?`${c} of ${total} lit. ${c>=5?'You know more of North Texas than plenty of people who live here.':'Keep going.'}`:'Every window is lit. You have seen all of it.');
 $$('[data-window-prize]').forEach(e=>e.hidden=c<5);
 $$('[data-window-clear]').forEach(e=>e.hidden=c===0);
}
$$('[data-window-clear]').forEach(b=>b.addEventListener('click',()=>Lights.clear()));
paint();

/* ---------- the front porch question ---------- */
$$('[data-porch-question]').forEach(q=>{
 const slug=q.dataset.porchQuestion,right=q.dataset.right,out=$('.pq-answer',q),btns=$$('button[data-pick]',q);
 btns.forEach(b=>b.addEventListener('click',()=>{
  const ok=b.dataset.pick===right;btns.forEach(x=>{x.disabled=true;if(x.dataset.pick===right)x.classList.add('right')});if(!ok)b.classList.add('wrong');
  out.hidden=false;$('.pq-verdict',out).textContent=ok?'You got it.':'Good guess. Now you know.';
  const fresh=Lights.light(slug),w=$('.pq-window',q);w?.classList.add('lit');$('.pq-lit',out).textContent=fresh?`That lights window ${lit.size} of 22.`:'This window is already lit.';
  if(ok)fireflies(w||b);out.focus({preventScroll:true});
 }));
});

/* ---------- carry the home you checked, in this tab only ---------- */
const HOME='mallory:home';
Lights.home={get(){try{const h=JSON.parse(sessionStorage.getItem(HOME)||localStorage.getItem(HOME)||'null');return h&&typeof h.address==='string'&&h.address.length<140?h:null}catch{return null}},
 set(h){try{sessionStorage.setItem(HOME,JSON.stringify(h))}catch{}},keep(h){try{localStorage.setItem(HOME,JSON.stringify(h));return true}catch{return false}},
 drop(){try{sessionStorage.removeItem(HOME);localStorage.removeItem(HOME)}catch{}}};
$$('[data-home-carry]').forEach(e=>{const h=Lights.home.get();if(!h)return;e.hidden=false;const t=$('[data-home-address]',e);if(t)t.textContent=h.address;$('[data-home-drop]',e)?.addEventListener('click',()=>{Lights.home.drop();e.hidden=true})});
})();
