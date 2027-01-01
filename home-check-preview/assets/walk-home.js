(()=>{"use strict";
const main=document.querySelector(".walk-main");if(!main)return;
const $=id=>document.getElementById(id),buttons=[...main.querySelectorAll("[data-save]")],pins=[...main.querySelectorAll("[data-reveal]")],counts=[...main.querySelectorAll("[data-count]")],key="malloryWalkQuestions-v1";
const questions=new Map();
for(const b of buttons){const id=b.dataset.save,ask=$("ask-"+id),look=$("look-"+id),heading=look?.querySelector("summary");if(ask&&look&&heading)questions.set(id,{id,text:ask.textContent.trim(),label:heading.textContent.trim()})}
let storage=true,selected=new Set();
try{const raw=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(raw))selected=new Set(raw.filter(x=>typeof x==="string"&&questions.has(x)))}catch{storage=false}
function persist(){if(!storage)return;try{localStorage.setItem(key,JSON.stringify([...selected]))}catch{storage=false}}
function announce(message){$("walk-notice").textContent=message}
function update(){
 for(const b of buttons){const saved=selected.has(b.dataset.save);b.setAttribute("aria-pressed",String(saved));b.innerHTML=saved?'<span aria-hidden="true">✓</span> Question saved':'<span aria-hidden="true">+</span> Save question'}
 for(const count of counts)count.textContent=String(selected.size);
 $("walk-summary-count").textContent=selected.size===0?"No questions saved.":selected.size===1?"1 question saved.":selected.size+" questions saved.";
 $("walk-empty").hidden=selected.size>0;$("walk-print").disabled=selected.size===0;$("walk-clear").disabled=selected.size===0;$("walk-storage-note").textContent=storage?"On this device.":"This session only.";
 const list=$("walk-saved-list");list.textContent="";
 for(const id of selected){const q=questions.get(id);if(!q)continue;const li=document.createElement("li"),content=document.createElement("div"),label=document.createElement("span"),text=document.createElement("span"),remove=document.createElement("button");label.className="walk-list-area";label.textContent=q.label;text.className="walk-list-question";text.textContent=q.text;content.append(label,text);li.append(content);remove.className="walk-remove";remove.type="button";remove.textContent="Remove";remove.setAttribute("aria-label","Remove question about "+q.label);remove.addEventListener("click",()=>{selected.delete(id);persist();update();announce("Question removed.");if(selected.size===0)$("walk-empty").setAttribute("tabindex","-1");const next=list.querySelector("button");if(next)next.focus();else $("walk-empty").focus()});li.append(remove);list.append(li)}
}
function syncPin(id){const look=$("look-"+id),pin=pins.find(p=>p.dataset.reveal===id);if(pin&&look){pin.setAttribute("aria-expanded",String(look.open));pin.classList.toggle("is-active",look.open)}}
// One selected observation per room. The visible topics duplicate the spatial pins,
// making every question reachable even behind a narrow portrait crop.
const motion=matchMedia("(prefers-reduced-motion: reduce)"),scenes=[...main.querySelectorAll(".walk-scene")],sceneModels=[];
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let raf=0;
function scheduleCamera(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;drawCameras()})}
function drawCameras(){
 for(const model of sceneModels){
  const {scene,stage,photo,frame}=model;
  const bounds=scene.getBoundingClientRect(), r=stage.getBoundingClientRect();
  const w=frame.clientWidth,h=frame.clientHeight;if(!w||!h)continue;
  const portrait=w/h<1.1, aspect=2;
  const baseW=Math.max(w,h*aspect),baseH=baseW/aspect;
  if(model.lastW!==baseW||model.lastH!==baseH){photo.style.width=baseW+"px";photo.style.height=baseH+"px";model.lastW=baseW;model.lastH=baseH}
  const travel=Math.max(1,scene.offsetHeight-stage.offsetHeight);
  const progress=motion.matches?0:clamp((r.top-bounds.top)/travel,0,1);
  const zoom=motion.matches?1:1.015+0.085*progress;
  const pin=model.pins.find(p=>p.dataset.reveal===model.active);
  const coord=(name,defaultVal)=>{const n=parseFloat(pin?.style.getPropertyValue(name));return Number.isFinite(n)?n/100:defaultVal};
  // Keep a selected feature visible above the mobile copy and toward the
  // clear side of the desktop composition. Limit translation to the image bounds.
  const x=clamp(w*(portrait?.50:.69)-coord("--x",.5)*baseW*zoom,w-baseW*zoom,0);
  const y=clamp(h*(portrait?.30:.39)-coord("--y",.5)*baseH*zoom,h-baseH*zoom,0);
  photo.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0) scale("+zoom.toFixed(4)+")";
 }
}
function activate(model,id,gesture=false){
 const target=model.looks.find(d=>d.id==="look-"+id);if(!target)return;
 model.active=id;
 for(const d of model.looks){d.open=d===target;d.querySelector(".walk-look-body")?.classList.remove("show-observation")}
 for(const button of model.topicButtons)button.setAttribute("aria-pressed",String(button.dataset.topic===id));
 for(const pin of model.pins)syncPin(pin.dataset.reveal);
 for(const more of model.moreButtons){more.setAttribute("aria-expanded","false");more.textContent="What to notice"}
 if(gesture&&!motion.matches){model.stage.classList.add("walk-camera-ease");clearTimeout(model.timer);model.timer=setTimeout(()=>model.stage.classList.remove("walk-camera-ease"),420)}
 scheduleCamera()
}
for(const scene of scenes){
 const stage=scene.querySelector(".walk-scene-inner"),photo=scene.querySelector(".walk-photo"),frame=scene.querySelector(".walk-photo-frame"),obs=scene.querySelector(".walk-observations"),looks=[...scene.querySelectorAll(".walk-look")];
 const model={scene,stage,photo,frame,looks,pins:[...scene.querySelectorAll("[data-reveal]")],topicButtons:[],moreButtons:[],active:""};
 const topics=document.createElement("div");topics.className="walk-topic-nav";topics.setAttribute("role","group");topics.setAttribute("aria-label","Choose what to notice");
 for(const d of looks){
  const id=d.id.slice(5),summary=d.querySelector("summary"),button=document.createElement("button");
  button.type="button";button.className="walk-topic";button.dataset.topic=id;button.textContent=summary.textContent.trim();button.setAttribute("aria-controls",d.id);button.setAttribute("aria-pressed","false");topics.append(button);model.topicButtons.push(button);
  button.addEventListener("click",()=>activate(model,id,true));
  const body=d.querySelector(".walk-look-body"),more=document.createElement("button");more.type="button";more.className="walk-more";more.textContent="What to notice";more.setAttribute("aria-expanded","false");
  const observation=body.querySelector("p");observation.id="observation-"+id;more.setAttribute("aria-controls",observation.id);body.querySelector(".walk-save").after(more);model.moreButtons.push(more);
  more.addEventListener("click",()=>{const on=body.classList.toggle("show-observation");more.setAttribute("aria-expanded",String(on));more.textContent=on?"Hide details":"What to notice"});
 }
 obs.prepend(topics);
 for(const pin of model.pins){
  const id=pin.dataset.reveal,look=$("look-"+id);if(!look)continue;
  pin.setAttribute("aria-controls",look.id);pin.tabIndex=-1;
  pin.addEventListener("click",e=>{e.preventDefault();activate(model,id,true);model.topicButtons.find(b=>b.dataset.topic===id)?.focus({preventScroll:true})});
 }
 sceneModels.push(model);activate(model,looks.find(d=>d.open)?.id.slice(5)||looks[0].id.slice(5));
}
main.classList.add("walk-immersive");
window.addEventListener("scroll",scheduleCamera,{passive:true});window.addEventListener("resize",scheduleCamera,{passive:true});
window.visualViewport?.addEventListener("resize",scheduleCamera,{passive:true});
motion.addEventListener?.("change",scheduleCamera);
if("ResizeObserver" in window){const observer=new ResizeObserver(scheduleCamera);for(const m of sceneModels)observer.observe(m.stage)}
scheduleCamera();

for(const b of buttons)b.addEventListener("click",()=>{const id=b.dataset.save;if(!questions.has(id))return;if(selected.has(id)){selected.delete(id);announce("Question removed.")}else{selected.add(id);announce("Question saved.")}persist();update()});
$("walk-clear").addEventListener("click",()=>{selected.clear();persist();update();announce("Questions cleared.");$("walk-empty").setAttribute("tabindex","-1");$("walk-empty").focus()});
$("walk-print").addEventListener("click",()=>{if(selected.size)window.print()});
main.classList.add("walk-js");update()
})();