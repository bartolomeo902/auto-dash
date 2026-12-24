"use strict";
/* Auto Dash · pagine, disposizione dei widget e disegno
   Una disposizione è una lista di pagine; ogni pagina ha una lista di widget {k:tipo,s:dimensione,o:opzioni}.
   Di fabbrica si calcola da factoryPages(); quella dell'utente sta in U.ui[idAuto]={pages:[...],home} solo se l'ha cambiata.
   Dimensioni: S 1 colonna · M 2 colonne · L 2 colonne e 2 righe · X tutta la larghezza. */
const PICO={drive:'<path d="M4 17a8.5 8.5 0 1 1 16 0M12 16l4-6"/>',energy:IC.bolt,temp:IC.therm,engine:IC.engine,dyn:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v18M3 12h18"/>',trip:'<path d="M5 20c0-9 14-5 14-15"/><circle cx="5" cy="20" r="1.8"/><circle cx="19" cy="5" r="1.8"/>',hist:IC.clock,
 fuel:IC.pump,flame:IC.flame,battery:IC.battery,gear:IC.gear,star:'<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200L3 9.500l6.300-.8z"/>',list:'<path d="M4 6h16M4 12h16M4 18h10"/>',grid:'<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',more:'<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>'};
/* le due condizioni con la barra a sinistra, uguali a quelle del CSS */
const media=q=>!!(window.matchMedia&&window.matchMedia(q).matches);
const WIDE="(min-width:900px) and (min-height:561px) and (orientation:landscape)",SHORT="(orientation:landscape) and (max-height:560px)";
/* n nome · c categoria · s dimensioni ammesse (la prima è quella consigliata) */
const META={speed:{n:"Velocità",c:"Guida",s:["L","M","X"]},dato:{n:"Widget personale",c:"Tuoi",s:["S","M","L","X"]},
 pedals:{n:"Pedali",c:"Guida",s:["M","X"]},driveState:{n:"Velocità, modo e marcia",c:"Guida",s:["M","X"]},modeGear:{n:"Modo guida e marcia",c:"Guida",s:["S","M"]},pedal:{n:"Pedale acceleratore",c:"Guida",s:["S","M"]},clioDash:{n:"Riepilogo completo",c:"Guida",s:["X"]},
 driveEnergy:{n:"Energia residua e autonomia",c:"Energia",s:["X","M"]},fuels:{n:"Carburante",c:"Energia",s:["M","X"]},hybrid:{n:"Carica batteria ibrida",c:"Energia",s:["M","S"]},consumi:{n:"Consumi termico ed elettrico",c:"Energia",s:["M","X"]},battHybrid:{n:"Batteria ibrida",c:"Energia",s:["M","X"]},batt12:{n:"Batteria 12V",c:"Energia",s:["M","X"]},fuelInst:{n:"Consumo istantaneo",c:"Energia",s:["M","X"]},v48:{n:"Tensione batteria ibrida",c:"Energia",s:["S","M"]},rail:{n:"Pressione rail",c:"Energia",s:["S","M"]},
 tempsPrimary:{n:"Temperature principali",c:"Temperature",s:["X","M"]},tempsSecondary:{n:"Altre temperature",c:"Temperature",s:["X","M"]},
 driveIce:{n:"Motore termico",c:"Motori",s:["S","M"]},driveEm:{n:"Motore elettrico posteriore",c:"Motori",s:["S","M"]},engines:{n:"Motori e flussi di energia",c:"Motori",s:["X"]},dct:{n:"Cambio",c:"Motori",s:["M","X"]},engineCard:{n:"Farfalla e portata",c:"Motori",s:["M","X"]},engineState:{n:"Stato del motore",c:"Motori",s:["S","M"]},
 drivetrain:{n:"Trasmissione, freni e ABS",c:"Dinamica",s:["X"]},gmeter:{n:"Accelerazioni",c:"Dinamica",s:["M","X"]},incl:{n:"Pendenze",c:"Dinamica",s:["X","M"]},flags:{n:"ESC, HDC, freno a mano",c:"Dinamica",s:["M","X"]},awd:{n:"Richiesta 4x4",c:"Dinamica",s:["M","X"]},altChart:{n:"Altitudine",c:"Dinamica",s:["M","X"]},
 trip:{n:"Viaggio in corso",c:"Viaggio",s:["X"]},prices:{n:"Prezzi e serbatoi",c:"Viaggio",s:["X","M"]},history:{n:"Storico viaggi",c:"Viaggio",s:["X"]},diag:{n:"Diagnostica",c:"Viaggio",s:["X","M"]}};
const wd=(k,s,o)=>({k,s:s||META[k].s[0],...(o?{o}:{})});
const dato=(sig,s,o)=>wd("dato",s||"S",{sig:[].concat(sig),...o});
const energyTiles=()=>[...Veh.fuels.map(f=>dato("@lv_"+f.key,"S",{sub:"@km_"+f.key})),...(Veh.p.hybrid?[dato("soc","S",{sub:"@hvP"})]:[])];
function factoryPages(){const hy=!!Veh.p.hybrid,own=Veh.p.pages||{},P=(id,title,w)=>({id,title,icon:id,w:Array.isArray(own[id])?own[id].filter(k=>Object.prototype.hasOwnProperty.call(META,k)&&k!=="dato").map(k=>wd(k)):w});return[
 P("drive","Guida",[wd("speed"),dato("@kml","S",{sub:"@kmlAvg"}),...energyTiles(),...(hy?[]:[dato("v12")]),dato(["cool","oil","amb"],"M"),wd("driveIce"),...(hy?[wd("driveEm")]:[]),wd("pedals")]),
 P("energy","Energia",[...(hy?[wd("battHybrid")]:[]),wd("batt12"),wd("fuelInst"),wd("driveEnergy"),wd("rail")]),
 P("temp","Temp.",[wd("tempsPrimary"),wd("tempsSecondary")]),P("engine","Motori",[wd("engines"),wd("dct"),wd("engineCard")]),
 P("dyn","Dinamica",[wd("drivetrain"),wd("gmeter"),wd("awd"),wd("incl"),wd("flags"),wd("altChart"),dato("@gps")]),
 P("trip","Viaggio",[wd("trip"),wd("prices"),wd("diag")]),P("hist","Storico",[wd("history")])]}

const Layout={
 /* controllo di una disposizione salvata o importata: scarta ciò che non si può mostrare, senza errori */
 cleanW(w){if(!w||!Object.prototype.hasOwnProperty.call(META,w.k))return null;const m=META[w.k],r={k:w.k,s:m.s.includes(w.s)?w.s:m.s[0]};
  if(w.o&&typeof w.o==="object"){const o={},i=w.o;if(Array.isArray(i.sig))o.sig=i.sig.filter(x=>/^@?[a-z][a-z0-9_]{0,40}$/i.test(x)).slice(0,6);if(typeof i.sub==="string"&&/^@?[a-z][a-z0-9_]{0,40}$/i.test(i.sub))o.sub=i.sub;if(typeof i.title==="string"&&i.title.trim())o.title=i.title.trim().slice(0,40);if(VIEWS[i.view])o.view=i.view;if(TINTS[i.color]||isHex(i.color))o.color=i.color;if(i.clear)o.clear=true;for(const k of["min","max","lo","hi","dec"])if(typeof i[k]==="number"&&isFinite(i[k]))o[k]=i[k];if(Object.keys(o).length)r.o=o}
  return r.k==="dato"&&!(r.o&&r.o.sig&&r.o.sig.length)?null:r},
 clean(l){if(!l||!Array.isArray(l.pages))return null;const ids=new Set(),pages=[];for(const p of l.pages.slice(0,20)){if(!p||!/^[a-z0-9_-]{1,24}$/i.test(p.id||"")||ids.has(p.id))continue;ids.add(p.id);pages.push({id:p.id,title:String(p.title||"Pagina").slice(0,16),icon:PICO[p.icon]?p.icon:"grid",...(p.hidden?{hidden:true}:{}),w:(Array.isArray(p.w)?p.w:[]).slice(0,60).map(Layout.cleanW).filter(Boolean)})}
  if(!pages.length)return null;if(pages.every(p=>p.hidden))delete pages[0].hidden;return{pages,home:pages.some(p=>p.id===l.home&&!p.hidden)?l.home:pages.find(p=>!p.hidden).id}},
 factory(){const pages=factoryPages();return{pages,home:pages[0].id}},
 get(){const l=U.ui&&Layout.clean(U.ui[Veh.p.id]);return l||Layout.factory()},
 mine:()=>!!(U.ui&&U.ui[Veh.p.id]),
 set(l){const c=Layout.clean(l);if(!c)throw new Error("Disposizione non valida");U.ui=U.ui||{};if(same(c,Layout.clean(Layout.factory())))delete U.ui[Veh.p.id];else U.ui[Veh.p.id]=c;return savePrefs()},
 reset(){if(U.ui)delete U.ui[Veh.p.id];return savePrefs()},
 newPage(l,title,icon){let n=1;while(l.pages.some(p=>p.id==="p"+n))n++;const p={id:"p"+n,title:title||"Nuova",icon:icon||"star",w:[]};l.pages.push(p);return p},
 exportJSON:()=>JSON.stringify({autodash:"disposizione",v:1,auto:Veh.p.id,...Layout.get(),look:U.look||{}},null,1),
 importJSON(txt){const o=JSON.parse(txt);if(!o||o.autodash!=="disposizione")throw new Error("Il file non è una disposizione di Auto Dash");const c=Layout.clean(o);if(!c)throw new Error("Disposizione vuota o non valida");return c}};

/* ---------- disegno ---------- */
/* sensori letti più spesso quando il widget è visibile, oltre a quelli in need */
const USES={batt12:["soc12"],driveIce:["rpm","speed","tqact","tqreq","tqref","frate","maf","ftype"],driveEm:["rpm_e","hv"],driveEnergy:["level","ftype","soc"],pedals:["pedal","brkp","brksw"],fuelInst:["speed","frate"],engineState:["speed"],consumi:["speed","rpm","ftype","level"],fuels:["ftype"],engines:["speed","rpm","frate","maf","hv","load","ftype","level","soc","rpm_e","rpm_s"],drivetrain:["speed","awd","alat","alon","mode","tp_fl","tp_fr","tp_rl","tp_rr","ws_fl","ws_fr","ws_rl","ws_rr","steer","brkp","brksw"],incl:["speed","alat","alon"],trip:["speed","rpm","frate","maf","hv","ftype","level","soc"],battHybrid:["hv"],speed:["rpm","ftype","gear","gear_a","mode","hv"]};
const Pages={cur:0,built:[],lay:null,
 slot(def,page){const w=W[def.k](def.o||{},def.s);w.name=def.k;w.page=page.id;w.def=def;if(USES[def.k])w.uses=USES[def.k];w.slot=h("div",{class:"w s"+def.s,"data-k":def.k},w.root);w.slot._w=w;return w},
 build(keep){
  const root=$("#pages");Pages.lay=keep||Layout.get();root.replaceChildren();Pages.built=[];const id=Pages.id;
  Pages.lay.pages.forEach(p=>{const el=h("section",{class:"page",id:"pg_"+p.id,"aria-label":p.title,tabindex:"-1"}),ws=p.w.map(d=>Pages.slot(d,p));el.append(...ws.map(w=>w.slot));if(!ws.length)el.append(h("div",{class:"empty"},h("b",null,"Pagina vuota"),h("p",null,"Aggiungi i widget che vuoi vedere qui."),h("button",{class:"pri",onclick:()=>Edit.start()},"Modifica pagina")));
   root.append(el);Pages.built.push({def:p,el,ws,btn:h("button",{type:"button",onclick:()=>Pages.show(Pages.built.findIndex(b=>b.def===p))},svg(24,24,PICO[p.icon]),h("span",null,p.title))})});
  Pages.refreshVisibility();let i=Pages.built.findIndex(p=>p.def.id===(id||Pages.lay.home));if(i<0||!Pages.usable(i))i=Pages.order()[0]??0;Pages.show(i)},
 usable:i=>{const p=Pages.built[i];return!!p&&!p.def.hidden&&!p.none},
 order:()=>Pages.built.map((_,i)=>i).filter(Pages.usable),
 step(d){const o=Pages.order(),i=o.indexOf(Pages.cur)+d;if(o[i]!==undefined)Pages.show(o[i])},
 refreshVisibility(){for(const pg of Pages.built){let vis=0;for(const w of pg.ws){const show=w.always||w.need.some(i=>Veh.has(i));w.root.classList.toggle("hidden",!show);w.slot.classList.toggle("off",!show);if(show)vis++}pg.none=!vis&&pg.ws.length>0}Pages.nav()},
 /* barra: quante voci stanno comode (64 px l'una); le altre in «Altro». A lato sugli schermi larghi ci stanno tutte (la colonna scorre) */
 nav(){const o=Pages.order(),t=$("#tabs"),wide=media(WIDE),side=media(SHORT),room=side?Math.floor((window.innerHeight-16)/62):Math.floor(Math.min(window.innerWidth,760)/70),max=wide?Infinity:clamp(room||5,3,8),fit=o.length<=max?o:o.slice(0,max-1);
  const rest=o.filter(i=>!fit.includes(i)),here=rest.includes(Pages.cur);for(const p of Pages.built)p.btn.classList.toggle("hidden",!fit.includes(Pages.built.indexOf(p)));
  const more=h("button",{type:"button",class:here?"on":"","aria-haspopup":"dialog",onclick:()=>openSheet("Altre pagine",(b,close)=>b.append(...rest.map(i=>h("button",{class:"pick"+(i===Pages.cur?" sel":""),onclick:()=>{close();Pages.show(i)}},svg(24,24,PICO[Pages.built[i].def.icon]),Pages.built[i].def.title))))},svg(24,24,PICO.more),h("span",null,here?Pages.built[Pages.cur].def.title:"Altro"));
  t.replaceChildren(...fit.map(i=>Pages.built[i].btn),...(rest.length?[more]:[]),...(wide&&!Edit.on?[h("button",{type:"button",class:"edit-side",onclick:()=>Edit.start()},svg(24,24,EI.pen),h("span",null,"Modifica"))]:[]))},
 renderSoon(){if(Pages._pend)return;Pages._pend=true;const run=()=>{Pages._pend=false;Pages._lt=T();try{Pages.render(false)}catch(e){}};const wait=Math.max(0,34-(T()-(Pages._lt||0)));if(wait>0)setTimeout(()=>requestAnimationFrame(run),wait);else requestAnimationFrame(run)},
 show(i){const dir=Math.sign(i-Pages.cur);Pages.cur=i;Pages.id=Pages.built[i]&&Pages.built[i].def.id;Pages.built.forEach((p,k)=>{const on=k===i;p.el.classList.toggle("on",on);p.el.classList.remove("fromR","fromL");if(on&&dir&&!Link.moving)p.el.classList.add(dir>0?"fromR":"fromL");p.btn.classList.toggle("on",on);if(on)p.btn.setAttribute("aria-current","page");else p.btn.removeAttribute("aria-current")});Pages.nav();Sched.visT=0;Pages.render(true)},
 render(force){
  const pg=Pages.built[Pages.cur];if(!pg)return;try{derive()}catch(e){}const live=Link.on;
  for(const w of pg.ws){if(w.root.classList.contains("hidden"))continue;
   const now=T();const touched=force||w.always||w.need.some(i=>Live.dirty.has(i))||!w._t||now-w._t>1000;if(!touched)continue;w._t=now;
   try{w.update()}catch(e){dlog("widget "+w.name+": "+e.message)}
   const stale=live&&Link.mode==="ble"&&w.need.length&&w.need.every(i=>Live.age(i)>8000&&Live.t[i]!==undefined);w.root.classList&&w.root.classList.toggle("stale",!!stale)}
  Live.dirty.clear()}};
