(()=>{"use strict";
const get=id=>document.getElementById(id),form=get("lead-preview-form");
if(!form)return;
const intents={
general:{heading:"Let’s talk.",desc:"Start where you are.",next:"../",label:"Continue exploring"},
buy:{heading:"Find your next home.",desc:"Prepare your next move.",next:"../buy/",label:"Open buying guide"},
sell:{heading:"Let’s plan your sale.",desc:"Make informed decisions.",next:"../sell/",label:"Open selling plan"},
own:{heading:"Make home simpler.",desc:"Know what matters.",next:"../my-home/",label:"Open My Home"},
property:{heading:"Look a little closer.",desc:"Understand your property.",next:"../home-check/",label:"Open Home Check"},
neighborhood:{heading:"Find your kind of place.",desc:"Explore North Texas.",next:"../neighborhoods/",label:"Explore neighborhoods"}
};
const query=new URLSearchParams(location.search),allowed=request=>Object.prototype.hasOwnProperty.call(intents,request),initial=allowed(query.get("intent"))?query.get("intent"):"general";
const areas={"victory-park":"Victory Park","addison":"Addison Circle","aubrey":"Aubrey","bishop-arts":"Bishop Arts & North Oak Cliff","celina":"Celina","coppell":"Old Town Coppell","deep-ellum":"Deep Ellum","downtown-dallas":"Downtown Dallas & Arts District","downtown-plano":"Historic Downtown Plano","flower-mound":"Flower Mound","highlands":"The Highlands","knox-henderson":"Knox & Henderson","lakewood-white-rock":"Lakewood & White Rock Lake","lower-greenville":"Lower Greenville","mckinney":"Historic Downtown McKinney","oak-lawn":"Oak Lawn & Turtle Creek","preston-hollow":"Preston Hollow","prosper":"Prosper","rail-district":"Frisco Rail District","richardson":"Richardson CORE District","rockwall":"Rockwall & Lake Ray Hubbard","uptown":"Uptown & West Village","deerfield":"Deerfield","legacy-west":"Legacy West","grandscape":"Grandscape","the-star":"The Star","shops-at-legacy":"The Shops at Legacy East","grapevine":"Historic Grapevine","las-colinas":"Las Colinas"},safeAreaSlug=Object.prototype.hasOwnProperty.call(areas,query.get("area"))?query.get("area"):null;
let intent="general",method="email",areaSlug=safeAreaSlug,visit=query.get("visit")==="1"&&initial==="neighborhood"&&Boolean(areaSlug);
let selectedProperty=null;
const intentButtons=[...form.querySelectorAll("[data-intent]")],methodButtons=[...form.querySelectorAll("[data-method]")],contact=get("lead-contact");
function renderVisit(){const row=get("lead-visit-row"),ul=get("lead-visit-stops");if(!row||!ul)return;const catalogue=window.MalloryVisitData||{},active=visit&&intent==="neighborhood"&&areaSlug&&Object.prototype.hasOwnProperty.call(catalogue,areaSlug);row.hidden=!active;ul.replaceChildren();if(!active)return;const admitted=new Set((query.get("extra")||"").split(",").filter(x=>/^\d{1,2}$/.test(x)).map(Number));for(const s of catalogue[areaSlug].stops.filter(s=>!s.optional||admitted.has(s.index))){const li=document.createElement("li");li.textContent=s.time+" · "+s.name;ul.append(li)}get("lead-visit-link").href="../plan-a-visit/?"+new URLSearchParams({area:areaSlug,extra:[...admitted].filter(i=>catalogue[areaSlug].stops.some(s=>s.optional&&s.index===i)).join(",")})}
function renderArea(){const active=intent==="neighborhood"&&areaSlug;get("lead-area-row").hidden=!active;get("lead-area").textContent=active?areas[areaSlug]:"";if(intent==="neighborhood"){get("lead-next").setAttribute("href",active?(areaSlug==="victory-park"?"../neighborhoods/victory-park-walk-preview/":"../neighborhoods/"+areaSlug+"/"):"../neighborhoods/");get("lead-next").textContent=active?"Return to "+areas[areaSlug]+" →":"Explore neighborhoods →";get("lead-heading").textContent=areaSlug==="victory-park"?"Tour Victory Park":intents.neighborhood.heading;get("lead-description").textContent=areaSlug==="victory-park"?"Tell Mallory how to reach you.":intents.neighborhood.desc}}
function checkedAddress(){if(intent!=="property")return null;try{const h=window.Lights?.home?.get();return h&&typeof h.address==="string"&&h.address.trim().length>0&&h.address.length<140?h.address.trim():null}catch{return null}}
function renderProperty(){const offer=get("lead-property-offer"),row=get("lead-property-row"),address=get("lead-property-address");if(!offer||!row||!address)return;if(intent!=="property")selectedProperty=null;address.textContent=selectedProperty||"";row.hidden=!selectedProperty;offer.hidden=intent!=="property"||Boolean(selectedProperty)||!checkedAddress()}
function selectIntent(value){intent=allowed(value)?value:"general";const x=intents[intent];get("lead-heading").textContent=x.heading;get("lead-description").textContent=x.desc;get("lead-next").setAttribute("href",x.next);get("lead-next").textContent=x.label+" →";for(const b of intentButtons)b.setAttribute("aria-pressed",String(b.dataset.intent===intent));renderArea();renderVisit();renderProperty()}
function selectMethod(value,clear=true){method=value==="phone"?"phone":"email";for(const b of methodButtons)b.setAttribute("aria-pressed",String(b.dataset.method===method));contact.type=method==="phone"?"tel":"email";contact.placeholder=method==="phone"?"(214) 555-0100":"taylor@example.com";get("lead-contact-label").textContent=method==="phone"?"Phone number":"Email address";if(clear)contact.value="";contact.setCustomValidity("");get("lead-status").textContent=""}
function erase(){selectedProperty=null;renderProperty();form.reset();get("lead-name").value="";get("lead-note").value="";contact.value="";contact.setCustomValidity("");get("lead-status").textContent=""}
function restart(){erase();get("lead-result").hidden=true;form.hidden=false;get("lead-fields").disabled=false;selectIntent(initial);selectMethod("email");get("lead-name").focus()}
for(const b of intentButtons)b.addEventListener("click",()=>selectIntent(b.dataset.intent));
for(const b of methodButtons)b.addEventListener("click",()=>{if(b.dataset.method!==method)selectMethod(b.dataset.method)});
get("lead-property-include")?.addEventListener("click",()=>{selectedProperty=checkedAddress();renderProperty()});
get("lead-property-remove")?.addEventListener("click",()=>{selectedProperty=null;renderProperty()});
document.addEventListener("DOMContentLoaded",renderProperty);
get("lead-area-clear").addEventListener("click",()=>{areaSlug=null;visit=false;renderArea();renderVisit()});
get("lead-visit-clear")?.addEventListener("click",()=>{visit=false;renderVisit()});
get("lead-sample").addEventListener("click",()=>{get("lead-name").value="Taylor Example";contact.value=method==="phone"?"(214) 555-0100":"taylor@example.com";contact.setCustomValidity("");get("lead-note").value="I’m interested in learning what comes next.";get("lead-status").textContent="Sample details added."});
contact.addEventListener("input",()=>{contact.setCustomValidity("");get("lead-status").textContent=""});
form.addEventListener("submit",e=>{
e.preventDefault();
const name=get("lead-name"),value=contact.value.trim();
name.value=name.value.trim();contact.value=value;
contact.setCustomValidity(method==="phone"&&value&&!/^[+()\d .-]+$/.test(value)||method==="phone"&&value&&value.replace(/\D/g,"").length<10?"Enter a fictional ten-digit phone number.":"");
if(!form.reportValidity()){get("lead-status").textContent="Complete the required fields using fictional details.";return}
erase();form.hidden=true;get("lead-result").hidden=false;get("lead-result").focus()
});
get("lead-restart").addEventListener("click",restart);
window.addEventListener("pagehide",erase);
window.addEventListener("pageshow",event=>{if(event.persisted)restart();else renderProperty()});
selectIntent(initial);selectMethod("email",false);get("lead-fields").disabled=false;
})();