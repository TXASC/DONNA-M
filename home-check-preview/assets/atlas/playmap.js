(()=>{'use strict';
const root=document.querySelector('[data-play-atlas]');if(!root)return;
const q=(s,r=root)=>r.querySelector(s),qa=(s,r=root)=>[...r.querySelectorAll(s)];
let config;try{config=JSON.parse(q('[data-play-config]').textContent)}catch(_){return}
const points=config.points,views=new Map(config.views.map(v=>[v.id,v])),frame=q('[data-map-frame]');
const selectors={controls:'[data-play-controls]',list:'[data-play-list]',name:'[data-map-name]',type:'[data-map-type]',desc:'[data-map-description]',guide:'[data-map-guide]',drill:'[data-map-drill]',source:'[data-map-source]',save:'[data-map-save]',status:'[data-map-status]',enlarge:'[data-map-enlarge]'};
const el=Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,q(s)]));if(Object.values(el).some(x=>!x))return;
let currentView='dallas',currentPoint='downtown-dallas';const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function setHidden(node,yes){node.hidden=yes}
function rowSave(slug){if(!slug)return null;return [...document.querySelectorAll('[data-atlas-list] [data-save]')].find(b=>b.dataset.save===slug)||null}
function syncSave(){const p=points[currentPoint],button=rowSave(p?.guide);el.save.hidden=!button;if(button){const on=button.getAttribute('aria-pressed')==='true';el.save.setAttribute('aria-pressed',String(on));q('span',el.save).textContent=on?'Guide saved':'Save guide';el.save.setAttribute('aria-label',on?'Remove '+(button.dataset.name||'area')+' from saved guides':'Save '+(button.dataset.name||'area')+' guide')}}
function saveUrl(){try{const u=new URL(location.href);u.searchParams.set('map',currentView);u.searchParams.set('place',currentPoint);history.replaceState(history.state,'',u.href)}catch(_){}}
function show(id,options={}){const p=points[id],view=views.get(currentView);if(!p||!view.markers.includes(id))return;currentPoint=id;
 qa('[data-map-point]').forEach(b=>{const yes=b.dataset.mapPoint===id&&b.closest('[data-map-view]')?.dataset.mapView===currentView;b.classList.toggle('is-selected',yes);b.setAttribute('aria-pressed',String(yes))});
 qa('[data-map-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapChoice===id&&b.closest('[data-map-place-list]')?.dataset.mapPlaceList===currentView)));
 el.name.textContent=p.name;el.type.textContent=p.type;el.desc.textContent=p.desc;
 el.guide.href=p.guide+'/';el.guide.textContent=p.guideText||'Read the area guide';const ar=document.createElement('span');ar.setAttribute('aria-hidden','true');ar.textContent='→';el.guide.append(ar);
 el.source.href=p.source;
 el.drill.hidden=!p.drill;
 if(p.drill){el.drill.dataset.mapDrill=p.drill;el.drill.textContent=p.drill==='downtown'?'Zoom into downtown':'Zoom into Dallas';const ar=document.createElement('span');ar.setAttribute('aria-hidden','true');ar.textContent='↗';el.drill.append(ar)}
 syncSave();el.status.textContent=p.name+' selected. '+p.desc;
 if(options.url!==false)saveUrl();
 if(options.focus){el.name.focus({preventScroll:true});if(innerWidth<=760)el.name.scrollIntoView({block:'nearest',behavior:reduce?'instant':'smooth'})}
}
function setView(id,selected,focus=false,url=true){const v=views.get(id);if(!v)return;currentView=id;
 qa('[data-map-view]').forEach(node=>{const on=node.dataset.mapView===id;setHidden(node,!on);qa('[data-map-point]',node).forEach(b=>b.setAttribute('tabindex',on?'0':'-1'))});
 qa('[data-map-place-list]').forEach(n=>setHidden(n,n.dataset.mapPlaceList!==id));qa('[data-map-view-switch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapViewSwitch===id)));
 show(v.markers.includes(selected)?selected:v.default,{url,focus:false});
 if(frame.dataset.enlarged==='true')frame.scrollLeft=Math.max(0,(frame.scrollWidth-frame.clientWidth)/2);
 if(focus){const tab=qa('[data-map-view-switch]').find(b=>b.dataset.mapViewSwitch===id);tab?.focus({preventScroll:true})}
}
function choose(id,focus=false){const p=points[id];if(!p)return;if(p.drill){setView(p.drill,null,true);el.status.textContent=(views.get(p.drill)?.label||p.name)+' map opened.'}else show(id,{focus})}
qa('[data-map-view-switch]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.mapViewSwitch)));
qa('[data-map-choice]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.mapChoice,true)));
qa('[data-map-point]').forEach(b=>{b.addEventListener('click',()=>choose(b.dataset.mapPoint,true));b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(b.dataset.mapPoint,true)}})});
el.drill.addEventListener('click',()=>setView(el.drill.dataset.mapDrill,null,true));
el.save.addEventListener('click',()=>{const b=rowSave(points[currentPoint]?.guide);if(b){b.click();syncSave()}});
const list=document.querySelector('[data-atlas-list]');if(list&&'MutationObserver'in window)new MutationObserver(syncSave).observe(list,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
addEventListener('storage',()=>setTimeout(syncSave,0));
el.enlarge.addEventListener('click',()=>{const yes=frame.dataset.enlarged!=='true';frame.dataset.enlarged=String(yes);el.enlarge.setAttribute('aria-pressed',String(yes));el.enlarge.textContent=yes?'Fit map':'Enlarge map';if(yes)frame.scrollLeft=Math.max(0,(frame.scrollWidth-frame.clientWidth)/2);else frame.scrollLeft=0});
let wanted='dallas',place;try{const u=new URL(location.href);if(views.has(u.searchParams.get('map')))wanted=u.searchParams.get('map');place=u.searchParams.get('place')}catch(_){}
el.controls.hidden=false;el.list.hidden=false;setView(wanted,place,false,false);syncSave();
})();