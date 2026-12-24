"use strict";
/* Auto Dash · pagine e disegno */
const PAGE_DEF=[
 {id:"drive",title:"Guida",icon:'<circle cx="12" cy="12" r="9"/><path d="M12 12l4-4M7 16h10"/>',widgets:["driveIce","driveEm","driveEnergy","pedals","driveState"]},
 {id:"energy",title:"Energia",icon:IC.bolt,widgets:["battHybrid","batt12","fuelInst","rail"]},
 {id:"temp",title:"Temp.",icon:IC.therm,widgets:["tempsPrimary","tempsSecondary"]},
 {id:"engine",title:"Motori",icon:IC.engine,widgets:["engines","dct","engineCard"]},
 {id:"dyn",title:"Dinamica",icon:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v18M3 12h18"/>',widgets:["drivetrain","gmeter","incl","flags","awd","gps","altChart"]},
 {id:"trip",title:"Viaggio",icon:'<path d="M4 19l5-14 4 8 3-4 4 10z"/>',widgets:["trip","prices","diag"]},
 {id:"hist",title:"Storico",icon:IC.clock,widgets:["history"]},
];

/* ---------- pagine ---------- */
const USES={batt12:["soc12"],driveIce:["rpm","speed","tqact","tqreq","tqref","frate","maf","ftype"],driveEm:["rpm_e","hv"],driveEnergy:["level","ftype","soc"],pedals:["pedal","brkp","brksw"],fuelInst:["speed","frate"],engineState:["speed"],consumi:["speed","rpm","ftype","level"],fuels:["ftype"],engines:["speed","rpm","frate","maf","hv","load","ftype","level","soc","rpm_e","rpm_s"],drivetrain:["speed","awd","alat","alon","mode","tp_fl","tp_fr","tp_rl","tp_rr","ws_fl","ws_fr","ws_rl","ws_rr","steer","brkp","brksw"],incl:["speed","alat","alon"],trip:["speed","rpm","frate","maf","hv","ftype","level","soc"],battHybrid:["hv"]};
const Pages={cur:0,built:[],
 build(){
  const root=$("#pages"),tabs=$("#tabs");root.replaceChildren();tabs.replaceChildren();Pages.built=[];
  PAGE_DEF.forEach((p,idx)=>{
   const el=h("section",{class:"page",id:"pg_"+p.id,"aria-label":p.title});const ws=((Veh.p.pages&&Veh.p.pages[p.id])||p.widgets).map(n=>{const w=W[n]();w.name=n;w.page=p.id;if(USES[n])w.uses=USES[n];el.append(w.root);return w});
   root.append(el);const btn=h("button",{"aria-label":p.title,onclick:()=>Pages.show(idx)},svg(24,24,p.icon),p.title);tabs.append(btn);Pages.built.push({def:p,el,ws,btn})});
  Pages.refreshVisibility();Pages.show(Math.min(Pages.cur,PAGE_DEF.length-1))},
 refreshVisibility(){
  for(const pg of Pages.built){let vis=0;for(const w of pg.ws){const show=w.always||w.need.some(i=>Veh.has(i));w.root.classList.toggle("hidden",!show);if(show)vis++}pg.btn.classList.toggle("hidden",!vis&&pg.def.id!=="trip")}},
 renderSoon(){if(Pages._pend)return;Pages._pend=true;const run=()=>{Pages._pend=false;Pages._lt=T();try{Pages.render(false)}catch(e){}};const wait=Math.max(0,34-(T()-(Pages._lt||0)));if(wait>0)setTimeout(()=>requestAnimationFrame(run),wait);else requestAnimationFrame(run)},
 show(i){Pages.cur=i;Pages.built.forEach((p,k)=>{p.el.classList.toggle("on",k===i);p.btn.classList.toggle("on",k===i)});Pages.render(true)},
 render(force){
  const pg=Pages.built[Pages.cur];if(!pg)return;try{derive()}catch(e){}const live=Link.on;
  for(const w of pg.ws){if(w.root.classList.contains("hidden"))continue;
   const now=T();const touched=force||w.always||w.need.some(i=>Live.dirty.has(i))||!w._t||now-w._t>1000;if(!touched)continue;w._t=now;
   try{w.update()}catch(e){dlog("widget "+w.name+": "+e.message)}
   const stale=live&&Link.mode==="ble"&&w.need.length&&w.need.every(i=>Live.age(i)>8000&&Live.t[i]!==undefined);w.root.classList&&w.root.classList.toggle("stale",!!stale)}
  Live.dirty.clear()}};
