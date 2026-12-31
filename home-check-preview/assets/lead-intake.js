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
const areas={highlands:"The Highlands"},safeArea=Object.prototype.hasOwnProperty.call(areas,query.get("area"))?areas[query.get("area")]:null;
let intent="general",method="email",area=safeArea;
const intentButtons=[...form.querySelectorAll("[data-intent]")],methodButtons=[...form.querySelectorAll("[data-method]")],contact=get("lead-contact");
function renderArea(){get("lead-area-row").hidden=!(intent==="neighborhood"&&area);get("lead-area").textContent=area||""}
function selectIntent(value){intent=allowed(value)?value:"general";const x=intents[intent];get("lead-heading").textContent=x.heading;get("lead-description").textContent=x.desc;get("lead-next").setAttribute("href",x.next);get("lead-next").textContent=x.label+" →";for(const b of intentButtons)b.setAttribute("aria-pressed",String(b.dataset.intent===intent));renderArea()}
function selectMethod(value,clear=true){method=value==="phone"?"phone":"email";for(const b of methodButtons)b.setAttribute("aria-pressed",String(b.dataset.method===method));contact.type=method==="phone"?"tel":"email";contact.placeholder=method==="phone"?"(214) 555-0100":"taylor@example.com";get("lead-contact-label").textContent=method==="phone"?"Phone number":"Email address";if(clear)contact.value="";contact.setCustomValidity("");get("lead-status").textContent=""}
function erase(){form.reset();get("lead-name").value="";get("lead-note").value="";contact.value="";contact.setCustomValidity("");get("lead-status").textContent=""}
function restart(){erase();get("lead-result").hidden=true;form.hidden=false;get("lead-fields").disabled=false;selectIntent(initial);selectMethod("email");get("lead-name").focus()}
for(const b of intentButtons)b.addEventListener("click",()=>selectIntent(b.dataset.intent));
for(const b of methodButtons)b.addEventListener("click",()=>{if(b.dataset.method!==method)selectMethod(b.dataset.method)});
get("lead-area-clear").addEventListener("click",()=>{area=null;renderArea()});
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
window.addEventListener("pageshow",event=>{if(event.persisted)restart()});
selectIntent(initial);selectMethod("email",false);get("lead-fields").disabled=false;
})();