"use strict";
/* Auto Dash · collegamento e avvio */
/* ---------- collegamento ---------- */
async function connect(all){
 if(Link.on){Link.stop();return}
 if(BRIDGE){setStatus("tocco ricevuto");try{await ELM.openBridge()}catch(e){setStatus("errore: "+e.message);toast("Ponte non raggiungibile: avvia tools/bridge.py",6000)}return}
 if(!("bluetooth" in navigator)){toast("Web Bluetooth non disponibile: apri la pagina in Bluefy",5000,{label:"Simulazione",fn:demo});return}
 setStatus("tocco ricevuto");
 try{await ELM.connect(all)}catch(e){const m=e===undefined?"scelta annullata o permesso negato":((e&&e.name?e.name+" · ":"")+(e&&e.message||e));setStatus("errore: "+m);toast("Collegamento non riuscito: "+m,6000,all?null:{label:"Mostra tutti",fn:()=>connect(true)})}}
function demo(){if(Link.on)Link.stop();Veh.trip=newTrip();Link.start("sim");setStatus("SIMULAZIONE · "+Veh.p.short)}

/* ---------- avvio ---------- */
function migrateV5(){if(lsGet("ad.mig",false))return;const L=lsGet("lvl",null),P=lsGet("prices",null),I=lsGet("hvinv",null);
 if(L){U.lvl=U.lvl||{};U.lvl["dacia-bigster-hg150"]=U.lvl["dacia-bigster-hg150"]||{};if(L[9])U.lvl["dacia-bigster-hg150"].benzina=L[9];if(L[12])U.lvl["dacia-bigster-hg150"].gpl=L[12]}
 if(P){U.prices=U.prices||{};if(P[9])U.prices.benzina=P[9];if(P[12])U.prices.gpl=P[12]}
 if(I!=null)U.hvInv=I;lsSet("ad.mig",true);savePrefs()}
async function afterLogin(){migrateV5();applyTheme();await Store.load();await Sync.load();await Store.unlock().catch(e=>dlog("viaggio: "+e.message));Veh.set(U.vehicle);Pages.id=null;Pages.build();$("#veh").textContent=Veh.p.short;try{if(Trip.timer)clearInterval(Trip.timer)}catch(e){}
 Trip.timer=setInterval(()=>{if(Edit.on&&Link.moving)Edit.done("Auto in movimento: modifiche salvate");Pages.render(false);Alerts.check();if(Trip.lvlDirty){Trip.lvlDirty=false;savePrefs()}if(Link.on&&Veh.trip.dist>=0.05&&T()-(Trip._as||0)>30000){Trip._as=T();Store.upsert(tripRecord(Veh.trip)).catch(e=>dlog("viaggio: "+e.message))}if(Link.on)$("#stat").textContent=Link.mode==="sim"?"SIM · "+fmt(Live.hz,0)+" Hz":"live · "+fmt(Perf.rate,0)+" req/s · "+fmt(Perf.lat,0)+" ms"},250);Sync.soon(300);
 if(location.hostname===OLD_HOST&&!Link.on&&!Auth.cur.recovery&&T()-lsGet("ad.newsite",0)>864e5){lsSet("ad.newsite",T());openSheet("Auto Dash ha un nuovo indirizzo",(b,close)=>b.append(h("p",null,"Da ora gli aggiornamenti arrivano solo su ",h("b",null,new URL(NEW_SITE).hostname),". Salva una copia dei tuoi dati, poi nel nuovo sito scegli «Ho una copia da ripristinare»."),h("div",{class:"row"},h("button",{class:"pri",onclick:()=>Backup.save().catch(e=>toast(e.message,6000))},"1. Salva la copia"),h("button",{onclick:()=>{location.href=NEW_SITE}},"2. Apri il nuovo sito"),h("button",{class:"ghost",onclick:close},"Più tardi"))))}}
$("#btnConn").onclick=()=>connect(false);
$("#btnDemo").onclick=()=>demo();
$("#btnMenu").onclick=openDrawer;
/* tastiera: frecce o numeri per cambiare pagina, quando non si sta scrivendo e non c'è nulla di aperto */
document.addEventListener("keydown",e=>{if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||Edit.on||Nav.open()||e.target.closest&&e.target.closest("input,select,textarea"))return;
 if(e.key==="ArrowRight")Pages.step(1);else if(e.key==="ArrowLeft")Pages.step(-1);else if(/^[1-9]$/.test(e.key)){const i=Pages.order()[+e.key-1];if(i!==undefined)Pages.show(i)}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#sheet").classList.contains("hidden"))Nav.back();else if($("#drawer").classList.contains("open"))closeDrawer();else if(Edit.on)Edit.cancel()}});
window.addEventListener("popstate",()=>Nav.pop());
swipeBack($("#drawer"),closeDrawer,{dir:1,min:70});
swipeBack($("#sheet"),()=>Nav.back(),{dir:1,min:90,target:()=>$("#sheet .in")||$("#sheet")});
(function(){let x0=null,y0=0;document.addEventListener("touchstart",e=>{x0=null;if(e.touches.length===1&&e.touches[0].clientX>window.innerWidth-22&&!Nav.open()){x0=e.touches[0].clientX;y0=e.touches[0].clientY}},{passive:true});document.addEventListener("touchmove",e=>{if(x0==null)return;const dx=e.touches[0].clientX-x0,dy=e.touches[0].clientY-y0;if(dx<-50&&Math.abs(dx)>Math.abs(dy)*1.5){x0=null;openDrawer()}},{passive:true})})();
$("#veh").onclick=openVehicles;
document.addEventListener("visibilitychange",()=>{if(document.hidden){Trip._hid=T();if(Link.on&&Veh.trip.dist>=.05)Store.upsert(tripRecord(Veh.trip)).catch(()=>{});return}if(Link.on)wake();else Sync.soon(800);if(U.lockMin&&Trip._hid&&T()-Trip._hid>U.lockMin*60000&&Auth.cur&&!Auth.cur.guest){Store.lock={uid:Auth.cur.id,recs:new Map()};Auth.forget();Auth.cur=null;openUserSheet(true)}});
let tx0=null,tx0s=0,ty0=0;document.addEventListener("touchstart",e=>{tx0=e.touches.length===1?e.touches[0].clientX:null;tx0s=tx0;ty0=e.touches[0].clientY},{passive:true});
document.addEventListener("touchend",e=>{if(tx0==null)return;const dx=e.changedTouches[0].clientX-tx0;tx0=null;const dy=e.changedTouches[0].clientY-ty0;if(Math.abs(dx)>90&&Math.abs(dx)>Math.abs(dy)*1.8&&!Edit.on&&!Nav.open()&&tx0s<window.innerWidth-22)Pages.step(dx<0?1:-1)},{passive:true});
/* pressione lunga su una pagina = modifica */
(function(){let t=0,x=0,y=0;const off=()=>{clearTimeout(t);t=0};$("#pages").addEventListener("pointerdown",e=>{off();if(Edit.on||e.target.closest("button,input,select,textarea,.item"))return;x=e.clientX;y=e.clientY;t=setTimeout(()=>{t=0;if(!Nav.open())Edit.start()},700)});for(const n of["pointerup","pointercancel","scroll"])$("#pages").addEventListener(n,off,true);$("#pages").addEventListener("pointermove",e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>10)off()});$("#pages").addEventListener("contextmenu",e=>{if(!e.target.closest("input,textarea"))e.preventDefault()})})();
let rsT=0;window.addEventListener("resize",()=>{clearTimeout(rsT);rsT=setTimeout(()=>{if(Pages.built.length)Pages.nav()},120)});
if(window.matchMedia)for(const q of["(prefers-color-scheme: light)",...SOLID_MEDIA]){const m=window.matchMedia(q);if(m.addEventListener)m.addEventListener("change",()=>applyTheme())}
/* aggiornamenti: l'app parte sempre dalla copia salvata; la versione nuova si attiva quando lo dice l'utente o alla prossima apertura */
if("serviceWorker" in navigator&&location.protocol==="https:"){const had=!!navigator.serviceWorker.controller;let re=false;
 navigator.serviceWorker.register("sw.js").then(r=>{const ask=w=>{if(!w||!had)return;const show=()=>{if(w.state!=="installed")return;if(Link.on)return;toast("È pronta una versione nuova",15000,{label:"Aggiorna",fn:()=>{re=true;w.postMessage("aggiorna")}})};show();w.addEventListener("statechange",show)};ask(r.waiting);r.addEventListener("updatefound",()=>ask(r.installing))}).catch(()=>{});
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(re){re=false;location.reload()}})}

window.addEventListener("online",()=>Sync.soon(800));
async function boot(){
 Rec.init();
 const users=Auth.users();
 if(!users.length&&lsGet("ad.skipwelcome",false)){U=migratePrefs(Auth.guest());await afterLogin();return}
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 const back=await Auth.resume();if(back){U=migratePrefs(back);await afterLogin();return}
 U=defaultPrefs();Veh.set(U.vehicle);Pages.build();applyTheme();await openUserSheet(true)}
if(!window.__NOBOOT)boot();
