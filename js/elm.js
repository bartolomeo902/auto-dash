"use strict";
/* Auto Dash · adattatore ELM327 */
/* ---------- ELM327 su Bluetooth LE ---------- */
const SVC="000018f0-0000-1000-8000-00805f9b34fb",RXC="00002af0-0000-1000-8000-00805f9b34fb",TXC="00002af1-0000-1000-8000-00805f9b34fb";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Ponte locale (tools/bridge.py): se la pagina è aperta con ?bridge=ws://127.0.0.1:8777/ws la dash parla con il ponte invece che col Bluetooth */
const BRIDGE=(b=>b&&/^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(b)?b:null)(new URLSearchParams(location.search).get("bridge"));
const ELM={dev:null,tx:null,buf:"",wait:null,cur:null,ws:null,wsId:0,wsPend:new Map(),curE:null,
 async openBridge(){setStatus("collego il ponte...");ELM.wsStop=false;
  await new Promise((res,rej)=>{const w=new WebSocket(BRIDGE);ELM.ws=w;w.onopen=res;w.onerror=()=>rej(new Error("ponte non raggiungibile"));
   w.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch(e){return}if(m.id!=null&&ELM.wsPend.has(m.id)){const f=ELM.wsPend.get(m.id);ELM.wsPend.delete(m.id);f(m)}};
   w.onclose=()=>{ELM.ws=null;for(const f of ELM.wsPend.values())f({r:"",err:true});ELM.wsPend.clear();if(Link.on&&!ELM.wsStop){Link.on=false;$("#dot").classList.remove("on");setStatus("ponte scollegato, riprovo...");setTimeout(()=>{if(!ELM.wsStop&&!Link.on)ELM.openBridge().catch(()=>{})},2500)}}});
  ELM.dev={name:"ponte"};ELM.cur=null;Perf.cfg={...Perf.SAFE};Link.start("ble");setStatus("collegato (ponte)");startGps();wake()},
 onData(ev){ELM.buf+=new TextDecoder().decode(ev.target.value.buffer);if(ELM.late&&!ELM.wait&&ELM.buf.includes(">")){ELM.late=false;ELM.buf="";return}if(ELM.buf.includes(">")&&ELM.wait){const w=ELM.wait;ELM.wait=null;w(ELM.buf)}},
 async raw(c,to=3000){if(!Safe.ok(c)){dlog("comando non consentito: "+String(c).slice(0,40));throw new Error("comando non consentito: l'app legge soltanto")}const t0=performance.now();
  if(ELM.ws){if(/^AT/i.test(c)&&!/^AT(RV|DP|I)$/i.test(c))return"OK";const id=++ELM.wsId,E=ELM.curE||{};
   const m=await new Promise(res=>{ELM.wsPend.set(id,res);setTimeout(()=>{if(ELM.wsPend.delete(id))res({r:"",err:true})},to+2500);try{ELM.ws.send(JSON.stringify({id,h:E.h||null,p:E.p||(Veh.p&&Veh.p.proto)||"0",c,t:to/1000}))}catch(e){ELM.wsPend.delete(id);res({r:"",err:true})}});
   const o=(m.r||"").replace(/\r/g,"\n").trim();if(Rec.on)Rec.add({k:"x",c:c,h:ELM.cur,r:o,ms:Math.round(performance.now()-t0)});return o}
  if(ELM.late){/* la risposta scaduta può ancora arrivare: la si lascia finire, altrimenti finirebbe nel comando dopo */const t1=performance.now();while(ELM.late&&performance.now()-t1<400)await sleep(15);ELM.late=false}
  ELM.buf="";const p=new Promise(res=>{ELM.wait=res;setTimeout(()=>{if(ELM.wait===res){ELM.wait=null;ELM.late=true;res(ELM.buf)}},to)});await ELM.tx.writeValueWithoutResponse(new TextEncoder().encode(c+"\r"));const out=(await p).replace(/\r/g,"\n").replace(/>/g,"").trim();if(Rec.on)Rec.add({k:"x",c:c,h:ELM.cur,r:out,ms:Math.round(performance.now()-t0)});return out},
  async reinit(){if(ELM.ws)return;for(const c of["ATE0","ATL0","ATH1","ATS0","ATSP"+(Veh.p.proto||"0")])await ELM.raw(c,3000);await Perf.apply(Perf.cfg);ELM.cur=null},
  async setEcu(e){if(ELM.ws){ELM.curE={h:e.h||null,p:e.p||(Veh.p&&Veh.p.proto)||"0"};ELM.cur=e.h||"-";return}const want=e.p||(Veh.p&&Veh.p.proto)||"0";if(ELM.proto!==undefined&&ELM.proto!==want){await ELM.raw("ATSP"+want,5000);ELM.proto=want;ELM.cur=null}const k=e.h||"-";if(ELM.cur!==k){if(e.h){const r=await ELM.raw("ATSH"+e.h);if(!r.includes("OK"))throw new Error("ATSH "+r)}
   /* fc: centraline a 11 bit che rispondono a richiesta+6A (VW): senza questi comandi le risposte lunghe si fermano al primo frame */
   if(e.fc){for(const c of["ATFCSH"+e.h,"ATFCSD300000","ATFCSM1"])await ELM.raw(c);ELM.fc=true}else if(ELM.fc){await ELM.raw("ATFCSM0");ELM.fc=false}
   ELM.cur=k}},
 parse(r,ecu,cmd){
  const lines=[];
  for(const l of r.split("\n")){const t=l.trim().replace(/ /g,"");if(!/^[0-9A-F]+$/.test(t))continue;
   if(ecu.r==="*"){const m=t.match(/^(?:7E[8-F]|18DAF1[0-9A-F]{2})([0-9A-F]+)$/);if(m)lines.push(m[1])}
   else if(t.startsWith(ecu.r))lines.push(t.slice(ecu.r.length))}
  if(!lines.length)return null;let hex;
  ELM.lastMF=lines[0][0]==="1";if(lines[0][0]==="0"){const n=parseInt(lines[0][1],16);hex=lines[0].slice(2,2+2*n)}
  else if(lines[0][0]==="1"){const n=parseInt(lines[0].slice(1,4),16);hex=lines[0].slice(4);for(let i=1;i<lines.length;i++)if(lines[i][0]==="2")hex+=lines[i].slice(2);hex=hex.slice(0,2*n)}
  else return null;
  const b=[];for(let i=0;i+1<hex.length;i+=2)b.push(parseInt(hex.slice(i,i+2),16));
  if(!b.length||b[0]===0x7F)return null;const sid=parseInt(cmd.slice(0,2),16);if(b[0]!==sid+0x40)return null;
  const il=sid===1?1:2;const got=b.slice(1,1+il).map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();if(got!==cmd.slice(2,2+2*il).toUpperCase())return null;
  return b.slice(1+il)},
 async connect(all){
  setStatus("ricerca adattatore...");
  ELM.dev=await navigator.bluetooth.requestDevice(all?{acceptAllDevices:true,optionalServices:[SVC]}:{filters:[{namePrefix:"IOS-Vlink"},{namePrefix:"V-LINK"},{services:[SVC]}],optionalServices:[SVC]});
  dlog("scelto: "+ELM.dev.name);
  ELM.dev.removeEventListener&&ELM.dev.removeEventListener("gattserverdisconnected",ELM.onDrop);ELM.dev.addEventListener("gattserverdisconnected",ELM.onDrop);
  await ELM.open()},
 onDrop(){if(!Link.on||Link.mode!=="ble")return;Link.on=false;$("#dot").classList.remove("on");ELM.retry=0;ELM.again()},
 /* attese crescenti: 2, 4, 8... fino a 30 secondi. «Scollega» le ferma */
 again(){clearTimeout(ELM.rt);const s=Math.min(30,2*2**(ELM.retry||0));ELM.retry=(ELM.retry||0)+1;ELM.trying=true;setStatus("scollegato, riprovo tra "+s+" s");ELM.rt=setTimeout(()=>ELM.reconnect(),s*1000)},
 giveUp(){clearTimeout(ELM.rt);ELM.trying=false;ELM.retry=0},
 async open(){
  dlog("GATT...");const srv=await ELM.dev.gatt.connect();const s=await srv.getPrimaryService(SVC);
  const rx=await s.getCharacteristic(RXC);ELM.tx=await s.getCharacteristic(TXC);
  await rx.startNotifications();rx.addEventListener("characteristicvaluechanged",ELM.onData);
  setStatus("inizializzo...");ELM.cur=null;ELM.proto=undefined;ELM.fc=false;ELM.late=false;ELM.wait=null;
  for(const c of["ATZ","ATE0","ATL0","ATH1","ATS0","ATSP"+(Veh.p.proto||"0"),"ATST20"])await ELM.raw(c,5000);
  ELM.proto=Veh.p.proto||"0";
  try{await Perf.tune(false)}catch(e){dlog("tuning: "+e.message);await Perf.apply(Perf.SAFE).catch(()=>{})}
  Link.start("ble");setStatus("collegato");startGps();wake()},
 async reconnect(){if(Link.on||!ELM.dev||!ELM.trying)return;try{await ELM.open();if(!ELM.trying){Link.stop();return}ELM.giveUp()}catch(e){if(ELM.trying)ELM.again()}}};
