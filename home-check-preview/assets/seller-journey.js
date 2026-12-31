/* Seller planning: tab-local scenario only; no defaults, network calls, persistence or valuation. */
(function(){
"use strict";
const FIELDS=[
 {id:"price", label:"Sale price", group:"price", exact:"Expected price", low:"Lower sale price", high:"Higher sale price", guide:"Price review", help:"Use a pricing review or a range you are comfortable testing."},
 {id:"payoff", label:"Loan payoff", group:"payoff", exact:"Total payoff", low:"Lower payoff", high:"Higher payoff", none:"No payoff due", guide:"Payoff statement", help:"Include mortgages and other liens you expect to settle."},
 {id:"brokerage", label:"Brokerage", group:"costs", exact:"Negotiated amount", low:"Lower amount", high:"Higher amount", none:"None", guide:"Your agreement", help:"Find the negotiated brokerage amount. There is no assumed commission."},
 {id:"closing", label:"Closing costs", group:"costs", exact:"Estimated costs", low:"Lower costs", high:"Higher costs", none:"None", guide:"Title estimate", help:"Ask for a seller closing estimate, including applicable title, escrow and tax prorations."},
 {id:"credits", label:"Buyer credits", group:"costs", exact:"Expected credits", low:"Lower credits", high:"Higher credits", none:"None", guide:"Offer terms", help:"Use credits or concessions you expect to pay. Enter none only if you have decided to test a sale without them."},
 {id:"repairs", label:"Repairs", group:"costs", exact:"Repair budget", low:"Lower budget", high:"Higher budget", none:"None", guide:"Contractor quote", help:"Include agreed or planned repairs. Do not count any amount already entered as a buyer credit."},
 {id:"other", label:"Other charges", group:"costs", exact:"Other charges", low:"Lower charges", high:"Higher charges", none:"None", guide:"Other estimates", help:"Add relevant seller-paid expenses not already entered, such as HOA charges. Do not double count items in closing costs."}
];
const STEPS=["price","payoff","costs","review"];
const MAX=10000000000; // cents, $100M per field
function parseAmount(raw,allowZero=true){
 const value=String(raw??"").trim().replace(/^\$\s*/,"");
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value))return null;
 const [units,fraction=""]=value.replace(/,/g,"").split(".");
 const cents=Number(units)*100+Number((fraction+"00").slice(0,2));
 return Number.isSafeInteger(cents)&&cents<=MAX&&(allowZero?cents>=0:cents>0)?cents:null;
}
function interval(field,value){
 if(value.mode==="none"&&field.id!=="price")return {lo:0,hi:0};
 const validZero=field.id!=="price";
 if(value.mode==="amount"){
  const a=parseAmount(value.amount,validZero);
  return a===null?null:{lo:a,hi:a};
 }
 if(value.mode==="range"){
  const lo=parseAmount(value.low,validZero),hi=parseAmount(value.high,validZero);
  return lo===null||hi===null||hi<lo?null:{lo,hi};
 }
 return null;
}
function summarize(plan){
 const values={};
 for(const f of FIELDS)values[f.id]=interval(f,plan.fields[f.id]);
 const pending=FIELDS.filter(f=>values[f.id]===null);
 const costs=FIELDS.filter(f=>f.group==="costs");
 let totalCosts=null;
 if(costs.every(f=>values[f.id]!==null)){
  totalCosts=costs.reduce((s,f)=>({lo:s.lo+values[f.id].lo,hi:s.hi+values[f.id].hi}),{lo:0,hi:0});
 }
 const result=values.price&&values.payoff&&totalCosts?{lo:values.price.lo-values.payoff.hi-totalCosts.hi,hi:values.price.hi-values.payoff.lo-totalCosts.lo}:null;
 return {values,pending,totalCosts,result};
}
function newPlan(){
 return {timing:"",fields:Object.fromEntries(FIELDS.map(f=>[f.id,{mode:"unknown",amount:"",low:"",high:""}]))};
}
function examplePlan(){
 const p=newPlan();p.timing="exploring";
 Object.assign(p.fields.price,{mode:"range",low:"420000",high:"460000"});
 Object.assign(p.fields.payoff,{mode:"amount",amount:"220000"});
 Object.assign(p.fields.brokerage,{mode:"range",low:"15000",high:"18000"});
 Object.assign(p.fields.closing,{mode:"range",low:"4000",high:"7000"});
 Object.assign(p.fields.credits,{mode:"range",low:"0",high:"5000"});
 Object.assign(p.fields.repairs,{mode:"range",low:"2000",high:"4000"});
 Object.assign(p.fields.other,{mode:"none"});
 return p;
}
function currency(cents){
 return (cents<0?"−":"")+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:Math.abs(cents)%100?2:0,maximumFractionDigits:2}).format(Math.abs(cents)/100);
}
function rangeText(v){return v?(v.lo===v.hi?currency(v.lo):currency(v.lo)+" – "+currency(v.hi)):"Open";}
function fieldStatus(field,value,computed){
 if(computed===null)return "Open";
 if(value.mode==="none")return field.id==="payoff"?"No payoff":"No cost";
 return value.mode==="range"?"Range entered":"Amount entered";
}
// Exposed only to the isolated test harness; browser initialization remains local.
if(typeof document==="undefined"){
 globalThis.sellerMath={FIELDS,parseAmount,interval,summarize,newPlan,examplePlan,currency,rangeText};return;
}
const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>Array.from(r.querySelectorAll(q));
const root=$(".seller");if(!root)return;
let draft=newPlan(),sample=examplePlan(),mode="personal",step="price";
const getPlan=()=>mode==="example"?sample:draft;
const editors={};
function modeOption(id,key,label){return '<label class="seller-option"><input type="radio" name="seller-'+id+'-mode" value="'+key+'" data-kind="mode"><span>'+label+'</span></label>';}
function inputField(id,key,label){
 return '<div class="seller-input"><label for="seller-'+id+'-'+key+'">'+label+'</label><div class="seller-currency"><span aria-hidden="true">$</span><input id="seller-'+id+'-'+key+'" data-kind="'+key+'" type="text" inputmode="decimal" autocomplete="off" maxlength="18" aria-describedby="seller-'+id+'-error" placeholder="Enter amount"></div></div>';
}
function editorMarkup(f){
 const rangeLabel=f.id==="price"?"Price range":"Estimated range";
 return '<div class="seller-editor" data-field="'+f.id+'">'+
 '<fieldset class="seller-options"><legend class="seller-sr">'+f.label+' knowledge</legend>'+
 modeOption(f.id,"unknown","Not sure")+modeOption(f.id,"amount","Know amount")+modeOption(f.id,"range",rangeLabel)+(f.none?modeOption(f.id,"none",f.none):"")+'</fieldset>'+
 '<div class="seller-guidance" data-input-area="unknown"><span class="seller-guide-icon" aria-hidden="true">↗</span><div><strong>'+f.guide+'</strong><span>Still to confirm</span></div></div>'+
 '<div data-input-area="amount" class="seller-input-row" hidden>'+inputField(f.id,"amount",f.exact)+'</div>'+
 '<div data-input-area="range" class="seller-input-row seller-input-pair" hidden>'+inputField(f.id,"low",f.low)+inputField(f.id,"high",f.high)+'</div>'+
 '<p class="seller-field-note" data-input-area="none" hidden>Explicit $0 entered.</p>'+
 '<p class="seller-error" id="seller-'+f.id+'-error" aria-live="polite" hidden></p></div>';
}
for(const f of FIELDS.filter(f=>f.group!=="costs")){
 const host=$('[data-editor="'+f.id+'"]');host.innerHTML=editorMarkup(f);editors[f.id]=$('[data-field="'+f.id+'"]',host);
}
const costList=$("#seller-cost-list");
for(const [i,f] of FIELDS.filter(f=>f.group==="costs").entries()){
 const row=document.createElement("details");row.className="seller-cost";row.dataset.cost=f.id;row.open=i===0;
 row.innerHTML='<summary><span>'+f.label+'</span><span class="seller-cost-summary" id="seller-cost-'+f.id+'-summary">Open</span><span class="seller-chevron" aria-hidden="true"></span></summary><div class="seller-cost-body">'+editorMarkup(f)+'<details class="seller-help"><summary>'+f.guide+'</summary><p>'+f.help+'</p></details></div>';
 costList.appendChild(row);editors[f.id]=$('[data-field="'+f.id+'"]',row);
}
function errorFor(f,v,force){
 if(v.mode==="amount"){
  if(!v.amount.trim())return force?"Amount needed":"";
  return parseAmount(v.amount,f.id!=="price")===null?"Enter valid amount":"";
 }
 if(v.mode==="range"){
  if(!v.low.trim()||!v.high.trim())return force?"Both amounts needed":"";
  const low=parseAmount(v.low,f.id!=="price"),high=parseAmount(v.high,f.id!=="price");
  if(low===null||high===null)return "Enter valid amounts";
  if(low>high)return "Reverse the range";
 }
 return "";
}
function showError(f,force=false){
 const editor=editors[f.id],v=getPlan().fields[f.id],error=errorFor(f,v,force),out=$(".seller-error",editor);
 out.textContent=error;out.hidden=!error;
 $$('input[type="text"]',editor).forEach(input=>{
  const visible=(v.mode==="amount"&&input.dataset.kind==="amount")||(v.mode==="range"&&["low","high"].includes(input.dataset.kind));
  input.setAttribute("aria-invalid",String(Boolean(error&&visible)));
 });
 return error;
}
function updateEditor(f,syncValues=false){
 const v=getPlan().fields[f.id],editor=editors[f.id];
 for(const radio of $$('input[type="radio"]',editor))radio.checked=radio.value===v.mode;
 for(const el of $$("[data-input-area]",editor))el.hidden=el.dataset.inputArea!==v.mode;
 if(syncValues)for(const el of $$('input[type="text"]',editor))el.value=v[el.dataset.kind];
 showError(f,false);
}
for(const f of FIELDS){
 let editor=editors[f.id];
 editor.addEventListener("change",e=>{
  if(e.target.dataset.kind!=="mode")return;
  getPlan().fields[f.id].mode=e.target.value;updateEditor(f);renderSummary();
 });
 editor.addEventListener("input",e=>{
  if(!["amount","low","high"].includes(e.target.dataset.kind))return;
  getPlan().fields[f.id][e.target.dataset.kind]=e.target.value;showError(f,false);renderSummary();
 });
}
function updateTiming(){
 for(const radio of $$('#seller-timing-choices input'))radio.checked=radio.value===getPlan().timing;
 const choices={exploring:["See open questions","review"],soon:["Confirm payoff date","payoff"],flexible:["Compare price ranges","price"]};
 const action=$("#seller-timing-action"),choice=choices[getPlan().timing];action.hidden=!choice;
 if(choice){action.textContent=choice[0];action.dataset.destination=choice[1];}
}
$("#seller-timing-choices").addEventListener("change",e=>{if(e.target.matches("input")){getPlan().timing=e.target.value;updateTiming();}});
$("#seller-timing-action").addEventListener("click",e=>{const destination=e.currentTarget.dataset.destination;navigate(destination);if(destination==="payoff"){const help=$('[data-panel="payoff"] .seller-help');if(help)help.open=true;}});
function setText(selector,value){$(selector).textContent=value;}
function setChip(selector,done){const el=$(selector);el.textContent=done?"Ready":"Open";el.classList.toggle("is-ready",Boolean(done));}
function buttonToField(f){navigate(f.group);if(f.group==="costs"){const panel=$('[data-cost="'+f.id+'"]');panel.open=true;panel.summary?.focus?.();const summary=$("summary",panel);if(summary)summary.focus();}}
function renderSummary(){
 const plan=getPlan(),sum=summarize(plan);
 setText("#seller-ledger-price",rangeText(sum.values.price));setText("#seller-ledger-payoff",rangeText(sum.values.payoff));setText("#seller-ledger-costs",rangeText(sum.totalCosts));
 for(const f of FIELDS.filter(f=>f.group==="costs")){
  const el=$("#seller-cost-"+f.id+"-summary");
  el.textContent=rangeText(sum.values[f.id]);el.classList.toggle("seller-done",Boolean(sum.values[f.id]));
 }
 setChip("#seller-price-state",sum.values.price);setChip("#seller-payoff-state",sum.values.payoff);setChip("#seller-costs-state",sum.totalCosts);setChip("#seller-review-state",sum.result);
 for(const key of STEPS){
  const ready=key==="price"?!!sum.values.price:key==="payoff"?!!sum.values.payoff:key==="costs"?!!sum.totalCosts:!!sum.result;
  const btn=$('[data-step="'+key+'"]');btn.classList.toggle("is-complete",ready);$('[data-step-status="'+key+'"]').textContent=ready?"Ready":"Open";
 }
 let net=$("#seller-net");net.classList.toggle("seller-net-negative",!!sum.result&&sum.result.lo<0);
 if(sum.result){
  net.textContent=rangeText(sum.result);
  setText("#seller-net-sub",sum.result.hi<0?"Cash needed.":sum.result.lo<0?"Possible cash needed.":mode==="example"?"Fictional scenario.":"Estimated proceeds.");
 }else{
  net.textContent="Not ready yet";setText("#seller-net-sub","Open questions remain.");
 }
 const next=sum.pending[0];$("#seller-ledger-next").hidden=!next;
 if(next){
  const b=$("#seller-next-needed");b.dataset.field=next.id;b.textContent=next.label+" →";
 }
 renderReview(sum);
}
function appendText(parent,tag,cls,content){const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=content;parent.appendChild(el);return el;}
function renderReview(sum){
 const open=$("#seller-review-open"),ready=$("#seller-review-ready");
 open.hidden=!!sum.result;ready.hidden=!sum.result;
 if(!sum.result){
  open.replaceChildren();
  appendText(open,"p","seller-review-intro","Still to confirm");
  const list=document.createElement("ul");list.className="seller-open-list";
  for(const f of sum.pending){
   const li=document.createElement("li"),b=document.createElement("button");b.type="button";b.className="seller-open-row";b.dataset.openField=f.id;
   appendText(b,"span","seller-open-name",f.label);
   appendText(b,"span","seller-open-source",f.guide);
   appendText(b,"span","seller-open-arrow","→");li.appendChild(b);list.appendChild(li);
  }
  open.appendChild(list);
  return;
 }
 const s=$("#seller-scenarios");s.replaceChildren();
 const lower={price:sum.values.price.lo,payoff:sum.values.payoff.hi,costs:sum.totalCosts.hi,net:sum.result.lo,label:"Lower proceeds"};
 const upper={price:sum.values.price.hi,payoff:sum.values.payoff.lo,costs:sum.totalCosts.lo,net:sum.result.hi,label:"Higher proceeds"};
 const pairs=[lower,upper];if(sum.result.lo===sum.result.hi&&lower.price===upper.price&&lower.payoff===upper.payoff&&lower.costs===upper.costs){lower.label="Your scenario";pairs.pop();}
 const scale=Math.max(...pairs.map(v=>Math.max(v.price,v.payoff+v.costs)),1);
 for(const pair of pairs){
  const card=document.createElement("section");card.className="seller-scenario";
  const title=appendText(card,"div","seller-scenario-heading","");appendText(title,"h3","",pair.label);appendText(title,"strong",pair.net<0?"seller-loss":"",currency(pair.net));
  const bar=document.createElement("div");bar.className="seller-scenario-bar";bar.setAttribute("aria-hidden","true");
  const data=[{kind:"payoff",value:pair.payoff},{kind:"costs",value:pair.costs},{kind:"net",value:Math.max(pair.net,0)}];
  for(const item of data){const seg=document.createElement("span");seg.className="seller-seg seller-seg-"+item.kind;seg.style.width=(100*item.value/scale)+"%";bar.appendChild(seg);}
  const tick=document.createElement("i");tick.className="seller-sale-marker";tick.style.left=(100*pair.price/scale)+"%";bar.appendChild(tick);card.appendChild(bar);
  const legend=document.createElement("dl");legend.className="seller-scenario-legend";
  for(const [label,value,cls] of [["Sale price",pair.price,"sale"],["Payoff",pair.payoff,"payoff"],["Costs",pair.costs,"costs"],[pair.net<0?"Cash needed":"Proceeds",Math.abs(pair.net),pair.net<0?"loss":"net"]]){
   const v=document.createElement("div");appendText(v,"dt","seller-key-"+cls,label);appendText(v,"dd","",currency(value));legend.appendChild(v);
  }
  card.appendChild(legend);s.appendChild(card);
 }
 const recap=$("#seller-recap");recap.replaceChildren();
 const details=document.createElement("details");details.className="seller-help seller-detail-recap";appendText(details,"summary","","View entered costs");const dl=document.createElement("dl");dl.className="seller-recap-lines";
 for(const f of FIELDS.filter(f=>f.group==="costs")){const line=document.createElement("div");appendText(line,"dt","",f.label);appendText(line,"dd","",rangeText(sum.values[f.id]));dl.appendChild(line);}
 details.appendChild(dl);recap.appendChild(details);
 setText("#seller-net-note",sum.result.hi<0?"Cash needed.":sum.result.lo<0?"May need cash.":mode==="example"?"Fictional figures.":"Planning estimate.");
}
$("#seller-review-open").addEventListener("click",e=>{let b=e.target.closest("[data-open-field]");if(b)buttonToField(FIELDS.find(f=>f.id===b.dataset.openField));});
$("#seller-next-needed").addEventListener("click",e=>{const f=FIELDS.find(x=>x.id===e.currentTarget.dataset.field);if(f)buttonToField(f);});
function navigate(to,focus=true){
 if(!STEPS.includes(to))return;
 step=to;
 for(const panel of $$("[data-panel]",root))panel.hidden=panel.dataset.panel!==step;
 for(const b of $$("[data-step]",root)){
  if(b.dataset.step===step)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");
 }
 $("#seller-back").hidden=step==="price";$("#seller-next").hidden=step==="review";
 setText("#seller-next",step==="costs"?"Review plan":"Continue");
 if(focus){
  const h=$('[data-panel="'+step+'"] h2');if(h)h.focus({preventScroll:true});
  if(window.matchMedia("(max-width: 780px)").matches)$("#seller-panels").scrollIntoView({block:"start",behavior:"instant"});
 }
 renderSummary();
}
for(const b of $$("[data-step]",root))b.addEventListener("click",()=>navigate(b.dataset.step));
$("#seller-back").addEventListener("click",()=>navigate(STEPS[STEPS.indexOf(step)-1]));
$("#seller-next").addEventListener("click",()=>{
 const group=FIELDS.filter(f=>f.group===step),bad=group.find(f=>Boolean(showError(f,true)));
 if(bad){
  if(step==="costs")$('[data-cost="'+bad.id+'"]').open=true;
  const editor=editors[bad.id],err=$(".seller-error",editor);
  const first=$('input[aria-invalid="true"]',editor);if(first)first.focus();
  setText("#seller-live",err.textContent);return;
 }
 navigate(STEPS[STEPS.indexOf(step)+1]);
});
function switchMode(target){
 if(mode===target)return;
 mode=target;
 $("#seller-personal").setAttribute("aria-pressed",String(mode==="personal"));
 $("#seller-example").setAttribute("aria-pressed",String(mode==="example"));
 setText("#seller-mode-label",mode==="example"?"Fictional example":"Your figures");
 root.classList.toggle("seller-example",mode==="example");
 for(const f of FIELDS)updateEditor(f,true);updateTiming();
 navigate(mode==="example"?"review":"price",false);
 setText("#seller-live",mode==="example"?"Fictional example loaded.":"Your figures restored.");
}
$("#seller-personal").addEventListener("click",()=>switchMode("personal"));
$("#seller-example").addEventListener("click",()=>switchMode("example"));
const resetDialog=$("#seller-reset-dialog");
$("#seller-reset").addEventListener("click",()=>{if(resetDialog.showModal)resetDialog.showModal();});
$("#seller-reset-cancel").addEventListener("click",()=>resetDialog.close());
$("#seller-reset-confirm").addEventListener("click",()=>{
 if(mode==="example")sample=examplePlan();else draft=newPlan();
 resetDialog.close();for(const f of FIELDS)updateEditor(f,true);updateTiming();navigate(mode==="example"?"review":"price",false);setText("#seller-live","Plan reset.");
});
$("#seller-print").addEventListener("click",()=>window.print());
for(const f of FIELDS)updateEditor(f,true);updateTiming();navigate("price",false);
})();