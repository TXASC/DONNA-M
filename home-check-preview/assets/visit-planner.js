(()=>{'use strict';
const d=window.MalloryVisitData||{},get=id=>document.getElementById(id),select=get('visit-area');if(!select)return;
const key='mallory-visit-plans-v1',areaKey='mallory-review-places-v1',has=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k),valid=(area)=>typeof area==='string'&&has(d,area),safeExtras=(area,value)=>valid(area)&&Array.isArray(value)?[...new Set(value.filter(x=>Number.isInteger(x)&&d[area].stops.some(s=>s.optional&&s.index===x)))]:[];
const params=new URLSearchParams(location.search);
const read=()=>{try{const x=JSON.parse(localStorage.getItem(key)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}};
const mk=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const a=(txt,url)=>{const e=mk('a',txt,'visit-link');e.href=url;e.target='_blank';e.rel='noopener noreferrer';return e};
const maps=s=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(s.map);
let area=null,extras=[],stored=false;const media=get('visit-media'),hero=media.closest('.visit-hero');
for(const [slug,x] of Object.entries(d).sort((a,b)=>a[1].name.localeCompare(b[1].name))){const o=mk('option',x.name);o.value=slug;select.append(o)}
const savedAreas=()=>{try{const value=JSON.parse(localStorage.getItem(areaKey)||'[]');return Array.isArray(value)?value.filter(valid):[]}catch{return []}};
function renderChoices(){const plans=read(),saved=[...new Set([...Object.keys(plans).filter(valid),...savedAreas()])],row=get('visit-saved'),list=get('visit-saved-list'),suggestions=get('visit-suggestions');
 const makeChoice=(slug)=>{const link=mk('a',d[slug].name+(has(plans,slug)?' · plan':''));link.href='?area='+encodeURIComponent(slug);if(slug===area)link.setAttribute('aria-current','page');return link};
 row.hidden=!saved.length;list.replaceChildren(...saved.map(makeChoice));suggestions.replaceChildren(...(!area&&!saved.length?['highlands','downtown-dallas','legacy-west'].filter(valid).map(makeChoice):[]));}
const setMedia=p=>{media.replaceChildren();media.hidden=!p;hero.classList.toggle('has-place',Boolean(p));if(!p)return;const image=mk('img');image.alt='';image.decoding='async';image.src='../assets/'+p.poster;image.addEventListener('error',()=>{if(media.contains(image)){media.hidden=true;hero.classList.remove('has-place')}},{once:true});media.append(image)};
const update=()=>{
const extraList=get('visit-selected-extras');extraList.replaceChildren();const selected=d[area].stops.filter(s=>s.optional&&extras.includes(s.index));if(selected.length){extraList.append(mk('h3','Extra stops'));for(const s of selected)extraList.append(mk('p',s.time+' — '+s.name))}
const q=new URLSearchParams({intent:'neighborhood',area,visit:'1'});if(extras.length)q.set('extra',extras.join(','));get('visit-talk').href='../connect/?'+q;
get('visit-save').textContent=stored?'Remove saved plan':'Save plan';get('visit-status').textContent=stored?'Saved for your next visit.':'Not saved yet.';renderChoices();
};
function show(slug){
if(!valid(slug)){area=null;extras=[];stored=false;select.value='';get('visit-body').hidden=true;get('visit-pick').hidden=false;get('visit-heading').textContent='Plan a visit';get('visit-intro').textContent='Spend a day getting to know a place.';setMedia(null);get('visit-empty-note').textContent=slug?'That area is unavailable. Choose another area.':'Choose a neighborhood above to see a practical day plan. No account needed.';get('visit-guide').href='../neighborhoods/#areas';get('visit-guide').textContent='Explore the atlas →';renderChoices();return}
area=slug;select.value=slug;const p=d[slug],saved=read();stored=has(saved,slug);extras=safeExtras(slug,saved[slug]);const current=new URLSearchParams(location.search);if(current.get('area')===slug&&current.has('extra')){extras=safeExtras(slug,current.get('extra').split(',').filter(x=>/^\d{1,2}$/.test(x)).map(Number));stored=stored&&JSON.stringify(extras)===JSON.stringify(safeExtras(slug,saved[slug]))}get('visit-heading').textContent=p.name;get('visit-intro').textContent='A self-guided day in '+p.city+'.';setMedia(p);get('visit-guide').href='../neighborhoods/'+area+'/';get('visit-guide').textContent='Back to guide →';get('visit-body').hidden=false;get('visit-pick').hidden=true;get('visit-route-title').textContent=p.title;
const list=get('visit-stops'),opt=get('visit-extra-list'),resources=get('visit-resources');list.replaceChildren();opt.replaceChildren();resources.replaceChildren();
for(const s of p.stops){const li=mk('li'),body=mk('div'),links=mk('div',undefined,'visit-stop-links');links.append(a('Open directions',maps(s)));if(s.source)links.append(a('Official details',s.source));
if(s.optional){const label=mk('label'),check=mk('input');check.type='checkbox';check.checked=extras.includes(s.index);label.append(check,mk('span',s.time+' · '+s.name));check.addEventListener('change',()=>{extras=check.checked?[...new Set([...extras,s.index])]:extras.filter(x=>x!==s.index);stored=false;history.replaceState(null,'','?'+new URLSearchParams({area,extra:extras.join(',')}));update()});li.append(label,mk('p',s.desc),links);opt.append(li)}
else {body.append(mk('h3',s.name),mk('p',s.desc),links);li.append(mk('span',s.time,'visit-time'),body);list.append(li)}
}
get('visit-extras').hidden=!p.stops.some(x=>x.optional);get('visit-extras').open=false;
for(const link of p.sources){const li=mk('li');const u=new URL(link);const title=u.hostname.replace(/^www\./,'')+' · '+decodeURIComponent(u.pathname.split('/').filter(Boolean).pop()||'Local information').replace(/[-_]/g,' ');li.append(a(title,link));resources.append(li)}
update();
}
select.addEventListener('change',()=>{const s=select.value;if(valid(s)){history.replaceState(null,'','?area='+encodeURIComponent(s))}else{history.replaceState(null,'',location.pathname)}show(s)});
get('visit-print').addEventListener('click',()=>window.print());
get('visit-save').addEventListener('click',()=>{if(!area)return;const old=read(),safe={};for(const s of Object.keys(d))if(has(old,s))safe[s]=safeExtras(s,old[s]);if(stored){delete safe[area]}else{safe[area]=safeExtras(area,extras)}try{localStorage.setItem(key,JSON.stringify(safe));stored=!stored;update()}catch{get('visit-status').textContent='Storage unavailable. Print or bookmark this plan.'}});
get('visit-compare').addEventListener('click',()=>{if(!area)return;try{const v=JSON.parse(localStorage.getItem(areaKey)||'[]'),all=Array.isArray(v)?v.filter(valid):[];localStorage.setItem(areaKey,JSON.stringify([...new Set([...all,area])]))}catch{}});
window.addEventListener('storage',e=>{if(e.key===key||e.key===areaKey||e.key===null)renderChoices()});window.addEventListener('pageshow',renderChoices);
show(params.get('area'));
})();