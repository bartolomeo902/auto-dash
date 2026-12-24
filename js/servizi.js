"use strict";
/* Auto Dash · pendenze, segno corrente, log, terminale, navigazione, avvisi */
/* ---------- avvisi ---------- */
/* Pendenze: dall'ESP (calibrato con GPS: ~96 unità/g longitudinale, ~22,7 unità/g laterale) oppure dai sensori del telefono */
const Incl={pitch:null,roll:null,rawP:null,rawR:null,maxP:0,maxR:0,zP:0,zR:0,src:"auto",phone:{b:null,g:null,on:false},spLast:null,aL:0,
 load(){const s=(U.incl&&U.incl[Veh.p.id])||{};Incl.zP=s.zP||0;Incl.zR=s.zR||0;Incl.src=s.src||"auto";Incl.rawP=Incl.rawR=null;Incl.maxP=Incl.maxR=0},
 save(){U.incl=U.incl||{};U.incl[Veh.p.id]={zP:Incl.zP,zR:Incl.zR,src:Incl.src};savePrefs()},
 tick(dt){
  const v=Live.v,sp=v.speed;let a=0;if(sp!=null){if(Incl.spLast!=null&&dt>0.05)a=(sp-Incl.spLast)/3.6/Math.max(dt,.3)/9.81;Incl.spLast=sp}Incl.aL=Incl.aL*.6+a*.4;
  const esp=Veh.p.esp;let rp=null,rr=null;
  if(esp&&(Incl.src==="auto"||Incl.src==="esp")){if(v.alon!=null)rp=Math.asin(clamp(v.alon/esp.lon.k-Incl.aL,-1,1))*57.2958;if(v.alat!=null&&(sp||0)<15)rr=Math.asin(clamp(v.alat/esp.lat.k,-1,1))*57.2958}
  if(Incl.phone.on&&Incl.phone.b!=null&&(Incl.src==="phone"||(Incl.src==="auto"&&rp==null))){rp=Incl.phone.b-90;rr=Incl.phone.g}
  if(rp!=null)Incl.rawP=Incl.rawP==null?rp:Incl.rawP*.7+rp*.3;
  if(rr!=null)Incl.rawR=Incl.rawR==null?rr:Incl.rawR*.7+rr*.3;
  Incl.pitch=Incl.rawP==null?null:Incl.rawP-Incl.zP;Incl.roll=Incl.rawR==null?null:Incl.rawR-Incl.zR;
  if(Incl.pitch!=null)Incl.maxP=Math.max(Incl.maxP,Math.abs(Incl.pitch));if(Incl.roll!=null)Incl.maxR=Math.max(Incl.maxR,Math.abs(Incl.roll))},
 zero(){if(Incl.rawP!=null)Incl.zP=Incl.rawP;if(Incl.rawR!=null)Incl.zR=Incl.rawR;Incl.maxP=Incl.maxR=0;Incl.save()},
 async phoneOn(){try{if(typeof DeviceOrientationEvent!=="undefined"&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=="granted")throw new Error("permesso negato")}
   window.addEventListener("deviceorientation",e=>{Incl.phone.b=e.beta;Incl.phone.g=e.gamma;Incl.phone.on=e.beta!=null},true);Incl.src="phone";Incl.save();toast("Sensori del telefono attivi: tieni il telefono fisso e premi Azzera su terreno piano")}catch(e){toast("Sensori del telefono non disponibili: "+(e.message||e),5000)}}};
/* Segno della corrente batteria: si ricava da solo (in decelerazione a pedale rilasciato la batteria si carica) */
const Sign={n1:0,s1:0,n2:0,s2:0,reset(){Sign.n1=Sign.s1=Sign.n2=Sign.s2=0},
 learn(P,spd,pedal){const a=Incl.aL;
  if(spd>20&&a<-0.04&&(pedal==null||pedal<17)){Sign.n1++;Sign.s1+=P}else if(spd>10&&a>0.04&&pedal!=null&&pedal>22){Sign.n2++;Sign.s2+=P}
  if(Sign.n1>=15&&Sign.n2>=15){const m1=Sign.s1/Sign.n1,m2=Sign.s2/Sign.n2;let inv=null;if(m1>.3&&m2<-.3)inv=true;else if(m1<-.3&&m2>.3)inv=false;
   if(inv!=null&&inv!==Veh.inv()){Veh.setInv(inv);dlog("segno della corrente corretto automaticamente")}Sign.reset()}}};
/* Logging avanzato: ogni scambio con l'adattatore e uno snapshot dei valori al secondo, salvati in IndexedDB */
const Rec={on:false,buf:[],n:0,db:null,mem:[],_s:0,
 async init(){try{Rec.db=await new Promise((res,rej)=>{const q=indexedDB.open("autodash-log",1);q.onupgradeneeded=()=>q.result.createObjectStore("l",{autoIncrement:true});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}catch(e){Rec.db=null}},
 add(o){if(!Rec.on)return;o.t=Date.now();Rec.buf.push(o);Rec.n++;if(Rec.buf.length>=150)Rec.flush()},
 async flush(){const b=Rec.buf;Rec.buf=[];if(!b.length)return;if(Rec.db){await new Promise(r=>{try{const tx=Rec.db.transaction("l","readwrite");const st=tx.objectStore("l");b.forEach(x=>st.add(x));tx.oncomplete=tx.onerror=tx.onabort=()=>r()}catch(e){Rec.mem.push(...b);r()}})}else Rec.mem.push(...b)},
 async all(){await Rec.flush();if(!Rec.db)return[...Rec.mem];return new Promise(r=>{try{const q=Rec.db.transaction("l").objectStore("l").getAll();q.onsuccess=()=>r(q.result.concat(Rec.mem));q.onerror=()=>r([...Rec.mem])}catch(e){r([...Rec.mem])}})},
 async count(){await Rec.flush();if(!Rec.db)return Rec.mem.length;return new Promise(r=>{try{const q=Rec.db.transaction("l").objectStore("l").count();q.onsuccess=()=>r(q.result+Rec.mem.length);q.onerror=()=>r(Rec.mem.length)}catch(e){r(Rec.mem.length)}})},
 async clear(){Rec.buf=[];Rec.mem=[];Rec.n=0;if(Rec.db)await new Promise(r=>{try{const tx=Rec.db.transaction("l","readwrite");tx.objectStore("l").clear();tx.oncomplete=tx.onerror=()=>r()}catch(e){r()}})},
 start(){if(Rec.on)return;Rec.on=true;Rec.add({k:"hdr",app:"Auto Dash "+VER,veh:Veh.p.id,ua:navigator.userAgent,perf:Perf.cfg,adapter:ELM.dev&&ELM.dev.name,sensors:Object.values(Veh.S).filter(s=>s.cmd).map(s=>[s.id,s.ecu,s.cmd])});dlog("logging avanzato attivo")},
 stop(){if(!Rec.on)return;Rec.add({k:"end"});Rec.flush();Rec.on=false},
 mark(label){const was=Rec.on;if(!was)Rec.on=true;Rec.add({k:"m",label:label||"evento"});if(!was){Rec.flush();Rec.on=false}toast("Evento segnato nel log")},
 snap(){if(!Rec.on)return;const n=T();if(n-Rec._s<1000)return;Rec._s=n;const v={};for(const k in Live.v){const x=Live.v[k];if(x!=null)v[k]=x}Rec.add({k:"v",v,gps:{alt:GPS.alt,spd:GPS.spd},hvP:Live.hvP,perf:{rate:+Perf.rate.toFixed(1),lat:Math.round(Perf.lat)}})},
 async exportFile(){const rows=await Rec.all();if(!rows.length){toast("Il log è vuoto");return}const st=new Date().toISOString().slice(0,16).replace(/[:T]/g,"-");await shareFile("autodash_log_"+st+".jsonl",rows.map(r=>JSON.stringify(r)).join("\n"),"application/x-ndjson")}};
const Term={log:[],hist:[],
 push(cls,t){Term.log.push([cls,t]);if(Term.log.length>400)Term.log.shift();Term.draw&&Term.draw()},
 async send(raw){let c=String(raw||"").trim();if(!c)return;Term.hist.unshift(c);Term.hist=[...new Set(Term.hist)].slice(0,20);Term.push("c","> "+c);
  const cc=c.replace(/ /g,"").toUpperCase();
  if(!Safe.ok(c)){Term.push("e","Bloccato: l'app legge soltanto. Si possono inviare i servizi 01 02 03 07 09 0A 19 21 22 e i comandi AT di impostazione.");return}
  if(!(Link.on&&Link.mode==="ble")){Term.push("e",Link.on?"Simulazione attiva: nessun adattatore.":"Non collegato all'auto (Bluetooth).");return}
  try{await Link.hold(async()=>{const t0=performance.now();const r=await ELM.raw(cc,6000);Term.push("i",r||"(nessuna risposta)");Term.push("i","["+Math.round(performance.now()-t0)+" ms]");
   if(/^AT/.test(cc)){if(/^AT(Z|D|WS|PC|SP|SH|CRA|CF|CM)/.test(cc))ELM.cur=null;if(/^AT(Z|D$|WS)/.test(cc)){Term.push("i","Reinizializzo l'adattatore...");await ELM.reinit()}}})}
  catch(e){Term.push("e","Errore: "+e.message)}}};
const Nav={origin:null,stack:[],cur:null,pushed:false,ignore:false,t:null,
 open(){return $("#drawer").classList.contains("open")||!$("#sheet").classList.contains("hidden")},
 sync(){clearTimeout(Nav.t);Nav.t=setTimeout(Nav._sync,80)},
 _sync(){if(Nav.ignore){Nav.t=setTimeout(Nav._sync,150);return}const o=Nav.open();
  if(o&&!Nav.pushed){try{history.pushState({ad:1},"")}catch(e){}Nav.pushed=true}
  else if(!o&&Nav.pushed){Nav.pushed=false;Nav.ignore=true;setTimeout(()=>{Nav.ignore=false},600);try{history.back()}catch(e){Nav.ignore=false}}},
 pop(){if(Nav.ignore){Nav.ignore=false;return}Nav.pushed=false;Nav.back();Nav.sync()},
 /* una finestra bloccata (accesso, chiave di recupero) non si chiude con Esc, gesto o tasto indietro: solo con i suoi pulsanti */
 back(){const s=$("#sheet");if(!s.classList.contains("hidden")&&s._locked&&!Nav.stack.length)return;
  if(!s.classList.contains("hidden")){if(Nav.stack.length){const pv=Nav.stack.pop();openSheet(pv.title,pv.build,{replace:true})}
   else if(Nav.origin==="drawer"){sheetHide();openDrawer()}else{Nav.dismiss()}}
  else if($("#drawer").classList.contains("open"))closeDrawer()},
 dismiss(){Nav.origin=null;Nav.stack=[];Nav.cur=null;sheetHide()},
 /* ridisegna la finestra aperta dov'era · toglie quella attuale dalla storia, per aprirne un'altra al suo posto */
 redraw(){if(Nav.cur)openSheet(Nav.cur.title,Nav.cur.build,{replace:true,keep:true})},replace(){Nav.cur=null}};
const Alerts={active:new Map(),audio:null,
 check(){
  const list=U.alertsOn===false?[]:Veh.p.alerts||[];const now=new Map();
  for(const a of list){const v=Live.v[a.id];if(typeof v!=="number"||Live.age(a.id)>15000)continue;if(a.hi!=null&&v>a.hi)now.set(a.id,{...a,v,kind:"r"});else if(a.lo!=null&&v<a.lo)now.set(a.id,{...a,v,kind:"o"})}
  const box=$("#alerts");let changed=now.size!==Alerts.active.size;for(const k of now.keys())if(!Alerts.active.has(k))changed=true;
  if(changed){box.replaceChildren(...[...now.values()].map(a=>h("div",{class:"alert"+(a.kind==="o"?" warn":""),role:"alert"},Alerts.text(a))));
   if(U.alertsOn&&U.sound&&[...now.keys()].some(k=>!Alerts.active.has(k)))Alerts.beep();
   Alerts.active=now}
  else [...now.values()].forEach((a,i)=>setTxt(box.children[i],Alerts.text(a)))},
 text:a=>`${a.label}: ${q(a.v,(Veh.S[a.id]||{}).unit||"",0)}`,
 beep(){try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;Alerts.audio=Alerts.audio||new A();const o=Alerts.audio.createOscillator(),g=Alerts.audio.createGain();o.connect(g);g.connect(Alerts.audio.destination);o.frequency.value=880;g.gain.value=.12;o.start();o.stop(Alerts.audio.currentTime+.25)}catch(e){}}};
