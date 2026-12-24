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
async function afterLogin(){migrateV5();applyTheme();await Store.load();Veh.set(U.vehicle);Pages.build();$("#veh").textContent=Veh.p.short;try{if(Trip.timer)clearInterval(Trip.timer)}catch(e){}
 Trip.timer=setInterval(()=>{Pages.render(false);Alerts.check();if(Trip.lvlDirty){Trip.lvlDirty=false;savePrefs()}if(Link.on&&Veh.trip.dist>=0.05&&T()-(Trip._as||0)>30000){Trip._as=T();Store.upsert(tripRecord(Veh.trip))}if(Link.on)$("#stat").textContent=Link.mode==="sim"?"SIM · "+fmt(Live.hz,0)+" Hz":"live · "+fmt(Perf.rate,0)+" req/s · "+fmt(Perf.lat,0)+" ms"},250)}
$("#btnConn").onclick=()=>connect(false);
$("#btnDemo").onclick=()=>demo();
$("#btnMenu").onclick=openDrawer;
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#sheet").classList.contains("hidden"))Nav.back();else closeDrawer()}});
window.addEventListener("popstate",()=>Nav.pop());
swipeBack($("#drawer"),closeDrawer,{dir:1,min:70});
swipeBack($("#sheet"),()=>Nav.back(),{dir:1,min:90,target:()=>$("#sheet .in")||$("#sheet")});
(function(){let x0=null,y0=0;document.addEventListener("touchstart",e=>{x0=null;if(e.touches.length===1&&e.touches[0].clientX>window.innerWidth-22&&!Nav.open()){x0=e.touches[0].clientX;y0=e.touches[0].clientY}},{passive:true});document.addEventListener("touchmove",e=>{if(x0==null)return;const dx=e.touches[0].clientX-x0,dy=e.touches[0].clientY-y0;if(dx<-50&&Math.abs(dx)>Math.abs(dy)*1.5){x0=null;openDrawer()}},{passive:true})})();
$("#veh").onclick=openVehicles;
document.addEventListener("visibilitychange",()=>{if(document.hidden)Trip._hid=T();else if(U.lockMin&&Trip._hid&&T()-Trip._hid>U.lockMin*60000&&Auth.cur&&!Auth.cur.guest){Auth.forget();Auth.cur=null;openUserSheet(true)}});
let tx0=null;let tx0s=0;document.addEventListener("touchstart",e=>{tx0=e.touches[0].clientX;tx0s=tx0},{passive:true});
document.addEventListener("touchend",e=>{if(tx0==null)return;const dx=e.changedTouches[0].clientX-tx0;tx0=null;if(Math.abs(dx)>90&&!Nav.open()&&tx0s<window.innerWidth-22){const i=Pages.cur+(dx<0?1:-1);if(i>=0&&i<PAGE_DEF.length)Pages.show(i)}},{passive:true});
if("serviceWorker" in navigator&&location.protocol==="https:"){navigator.serviceWorker.register("sw.js").catch(()=>{})}

async function boot(){
 Rec.init();
 const users=Auth.users();
 if(!users.length&&lsGet("ad.skipwelcome",false)){U=Auth.guest();await afterLogin();return}
 const back=await Auth.resume();if(back){U=Object.assign(defaultPrefs(),back);await afterLogin();return}
 U=defaultPrefs();Veh.set(U.vehicle);Pages.build();applyTheme();await openUserSheet(true)}
if(!window.__NOBOOT)boot();
