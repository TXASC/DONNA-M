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
for(const p of pins){const id=p.dataset.reveal,look=$("look-"+id);if(!look)continue;p.setAttribute("aria-controls",look.id);p.addEventListener("click",e=>{e.preventDefault();look.open=true;syncPin(id);const summary=look.querySelector("summary");if(summary){summary.focus();summary.scrollIntoView({block:"nearest",behavior:"auto"})}});look.addEventListener("toggle",()=>syncPin(id));syncPin(id)}
for(const b of buttons)b.addEventListener("click",()=>{const id=b.dataset.save;if(!questions.has(id))return;if(selected.has(id)){selected.delete(id);announce("Question removed.")}else{selected.add(id);announce("Question saved.")}persist();update()});
$("walk-clear").addEventListener("click",()=>{selected.clear();persist();update();announce("Questions cleared.");$("walk-empty").setAttribute("tabindex","-1");$("walk-empty").focus()});
$("walk-print").addEventListener("click",()=>{if(selected.size)window.print()});
main.classList.add("walk-js");update()
})();