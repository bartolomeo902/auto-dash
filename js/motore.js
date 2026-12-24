"use strict";
/* Auto Dash · veicolo attivo, dati, scheduler, calcoli di viaggio */
/* ---------- veicolo attivo ---------- */
const Veh={p:null,S:{},ecus:{},
 all(){return[...PROFILES.map(p=>Mod.safe(p)),...(U.custom||[]).filter(p=>{try{checkProfile(p);return true}catch(e){dlog("profilo scartato: "+e.message);return false}}).map(clone)]},
 set(id){
  const l=Veh.all(),p=l.find(x=>x.id===id)||l[0];p.sensors=p.sensors.filter(s=>!s.off);p.alerts=(p.alerts||[]).filter(a=>!a.off);Veh.p=p;Veh.ecus=p.ecus;
  Veh.S={};for(const s of p.sensors){try{s.fn=s.cmd?Formula.compile(s.f):()=>null}catch(e){s.fn=()=>null;dlog("formula non valida "+s.id)}s.fail=0;s.dead=false;s.mult=1;s.last=undefined;s.skip=0;s.tLast=undefined;s.tPrev=undefined;s.ok=false;s.mf=false;s.hz=0;s.ms=0;Veh.S[s.id]=s}
  Veh.fuels=(p.fuels||["benzina"]).map(k=>({...FUELS[k],key:k,price:(U.prices&&U.prices[k])||FUELS[k].price}));
  Veh.trip=newTrip();Veh.win=[];U.vehicle=p.id;Hist.clear();Live.reset();Sign.reset();
  try{$("#veh").textContent=p.short}catch(e){}Incl.load()},
 has(id){const s=Veh.S[id];return !!s&&!s.dead&&!Veh.blocked(s)},
 blocked(s){return !!s.exp&&(U.exp===false||(!!s.sw&&!U.expSw))},
 inv(){return !!(U.hvInvV&&U.hvInvV[Veh.p.id])},
 setInv(x){U.hvInvV=U.hvInvV||{};U.hvInvV[Veh.p.id]=!!x;savePrefs()},
 fuelOf(code){return Veh.fuels.find(f=>f.codes.includes(code))||Veh.fuels[0]},
 lvl(){return(U.lvl&&U.lvl[Veh.p.id])||(U.lvl[Veh.p.id]={})},
 prices(){return Object.fromEntries(Veh.fuels.map(f=>[f.key,f.price]))}};
const newTrip=()=>({id:"t"+T().toString(36)+Math.floor(Math.random()*46656).toString(36),start:T(),dist:0,time:0,evTime:0,movTime:0,lit:{},km:{},energyOut:0,energyIn:0,eIce:0,eEm:0,iceT:0,vmax:0,altMin:null,altMax:null,kmEv:0,asc:0,desc:0,_aRef:null,sim:false,ser:{t:[],v:[],p:[],f:[],s:[],a:[]},_s:0});

/* ---------- dati live, storico, qualità ---------- */
const Live={v:{},t:{},n:0,hz:0,lat:0,_c:0,_t0:T(),dirty:new Set(),
 reset(){Live.v={};Live.t={};Live.n=0;Live._c=0;Live._t0=T();Live.dirty.clear()},
 put(id,val){Live.v[id]=val;Live.t[id]=T();Live.dirty.add(id);Hist.add(id,val);if(typeof Pages!=="undefined"&&Pages.renderSoon)Pages.renderSoon()},
 get:id=>Live.v[id],age:id=>Live.t[id]?T()-Live.t[id]:Infinity,
 cycle(){Live._c++;const dt=(T()-Live._t0)/1000;if(dt>=3){Live.hz=Live._c/dt;Live._c=0;Live._t0=T()}}};
const Hist={m:new Map(),N:120,clear(){Hist.m.clear()},
 add(id,v){if(typeof v!=="number")return;let a=Hist.m.get(id);if(!a)Hist.m.set(id,a=[]);a.push(v);if(a.length>Hist.N)a.shift()},
 get:id=>Hist.m.get(id)||[]};

/* ---------- collegamento: Bluetooth o simulatore ---------- */
/* ---------- prestazioni: scheduler a priorità, tuning ELM327, metriche ---------- */
const Perf={lat:0,rate:0,ok:0,fail:0,req:0,_c:0,_t0:T(),win:[],SAFE:{st:"20",at:"1",cnt:false},cfg:{st:"20",at:"1",cnt:false},report:null,
 CANDS:[{st:"20",at:"1",cnt:false},{st:"20",at:"2",cnt:true},{st:"10",at:"2",cnt:true},{st:"08",at:"2",cnt:true},{st:"08",at:"2",cnt:false}],
 note(ms,ok){Perf.req++;ok?Perf.ok++:Perf.fail++;Perf.lat=Perf.lat?Perf.lat*.9+ms*.1:ms;Perf._c++;const d=T()-Perf._t0;if(d>=1000){Perf.rate=Perf._c*1000/d;Perf._c=0;Perf._t0=T()}Perf.win.push(ok?1:0);if(Perf.win.length>50)Perf.win.shift()},
 failRate(){return Perf.win.length>=30?1-Perf.win.reduce((a,b)=>a+b,0)/Perf.win.length:0},
  async apply(c){Perf.cfg={...c};if(ELM.ws)return;await ELM.raw("ATAT"+c.at,2000);await ELM.raw("ATST"+c.st,2000);ELM.cur=null},
 async guard(){Perf.win=[];await Perf.apply(Perf.SAFE);U.perf=U.perf||{};if(ELM.dev)U.perf[ELM.dev.name||"adapter"]=Perf.SAFE;savePrefs();toast("Troppi errori: torno alla modalità sicura")},
 async tune(force){
  if(ELM.ws){await Perf.apply(Perf.SAFE);return Perf.SAFE}
  const key=(ELM.dev&&ELM.dev.name)||"adapter";U.perf=U.perf||{};
  if(!force&&U.perf[key]){await Perf.apply(U.perf[key]);dlog("ELM: configurazione salvata "+JSON.stringify(U.perf[key]));return U.perf[key]}
  const s=Veh.S.speed&&Veh.S.speed.cmd?Veh.S.speed:Object.values(Veh.S).find(x=>x.cmd),e=s&&Veh.ecus[s.ecu];
  if(!e){await Perf.apply(Perf.SAFE);return Perf.SAFE}
  setStatus("ottimizzo la velocità...");const res=[];
  for(const c of Perf.CANDS){await Perf.apply(c);await ELM.setEcu(e);const ts=[];let ok=0;const N=14;
   for(let i=0;i<N;i++){const t0=performance.now();let d=null;try{const r=await ELM.raw(s.cmd+(c.cnt?"1":""),1500);d=ELM.parse(r,e,s.cmd)}catch(x){}const dt=performance.now()-t0;if(d&&d.length){ok++;ts.push(dt)}}
   ts.sort((x,y)=>x-y);res.push({c,ok:ok/N,med:ts.length?ts[Math.floor(ts.length/2)]:null})}
  const good=res.filter(r=>r.ok>=.9&&r.med!=null).sort((x,y)=>x.med-y.med);const best=good.length?good[0].c:Perf.SAFE;
  await Perf.apply(best);U.perf[key]=best;savePrefs();Perf.report=res;dlog("ELM: scelta "+JSON.stringify(best)+" · "+res.map(r=>(r.c.cnt?"cnt":"std")+r.c.st+":"+(r.med==null?"–":Math.round(r.med)+"ms")+"/"+Math.round(r.ok*100)+"%").join(" "));return best}};
const PERIOD={1:150,2:350,3:600,4:900,5:1200,6:1500,9:2000,10:2500,15:4000,19:5000,20:5000,30:8000,40:10000};
const periodOf=s=>PERIOD[s.every]||Math.min(15000,(s.every||1)*300);
const CORE=new Set(["speed","rpm","frate","maf","hv","ftype","level","soc"]);
const isAlert=id=>!!(Veh.p&&Veh.p.alerts&&Veh.p.alerts.some(a=>a.id===id));
const Sched={vis:new Set(),visT:0,
 visible(){if(T()-Sched.visT>400){Sched.visT=T();const set=new Set();const pg=Pages.built[Pages.cur];if(pg)for(const w of pg.ws){(w.need||[]).forEach(i=>set.add(i));(w.uses||[]).forEach(i=>set.add(i))}Sched.vis=set}return Sched.vis},
 period(s){const vis=Sched.visible();let p=periodOf(s);if(!vis.has(s.id)){if(CORE.has(s.id))p=Math.max(p*1.5,s.id==="speed"?300:500);else if(isAlert(s.id))p=Math.max(p*3,3000);else p=Math.min(15000,p*6)}return p*(s.mult||1)},
 pick(){const now=performance.now(),cur=ELM.cur;let best=null,bs=-1;for(const s of Object.values(Veh.S)){if(!s.cmd||Veh.blocked(s))continue;const e=Veh.ecus[s.ecu];if(!e)continue;const per=s.dead?30000:Sched.period(s);let sc=s.tLast===undefined?1e9:(now-s.tLast)/per;if(!s.dead&&(e.h||"-")===cur)sc*=1.25;if(sc>bs){bs=sc;best=s}}return best}};
async function readSensor(s){
 const t0=performance.now();let d=null,used=s.ecu;
 try{
  const list=(s.dead||s.ok?[s.ecu]:[s.ecu,...((Veh.p.alt&&Veh.p.alt[s.id])||[])]);
  for(const k of list){const e=Veh.ecus[k];if(!e)continue;await ELM.setEcu(e);const cmd=s.cmd+(Perf.cfg.cnt&&!s.mf?"1":"");const r=await ELM.raw(cmd,2200);d=ELM.parse(r,e,s.cmd);if(d&&d.length){used=k;s.mf=!!ELM.lastMF;break}}
 }catch(e){if(!Link.on)return}
 const t1=performance.now();s.tPrev=s.tLast;s.tLast=t1;
 if(d&&d.length){if(used!==s.ecu){s.ecu=used;dlog(s.id+" risponde da "+used)}s.ok=true;if(s.dead){s.dead=false;Pages.refreshVisibility()}s.fail=0;s.ms=t1-t0;
  if(s.tPrev){const f=1000/(t1-s.tPrev);s.hz=s.hz?s.hz*.7+f*.3:f}
  ingest(s,s.fn(d,sg16));Perf.note(t1-t0,true)}
 else{s.fail=(s.fail||0)+1;Perf.note(t1-t0,false);if(s.fail>=4&&!s.dead){s.dead=true;dlog(s.id+": non supportato");Pages.refreshVisibility()}}}
const Link={on:false,mode:null,polling:false,paused:false,reading:false,
 /* auto vera in movimento: niente modifiche alla schermata, niente animazioni tra le pagine */
 get moving(){return Link.on&&Link.mode==="ble"&&(Live.v.speed||0)>3},
 async hold(fn){Link.paused=true;try{while(Link.reading)await new Promise(r=>setTimeout(r,20));return await fn()}finally{Link.paused=false}},
 start(mode){Link.on=true;Link.mode=mode;if(mode==="ble"&&U.advLog)Rec.start();Veh.trip.sim=(mode==="sim");$("#dot").classList.add("on");$("#btnConn").textContent="Scollega";$("#btnDemo").classList.add("hidden");if(mode==="ble")Link.poll();else Sim.start()},
 stop(){const was=Link.on||ELM.trying;ELM.giveUp();const pr=was?finishTrip():Promise.resolve();if(Rec.on)Rec.stop();Link.on=false;Link.mode=null;Sim.stop();$("#dot").classList.remove("on");$("#btnConn").textContent="Collega";$("#btnDemo").classList.remove("hidden");setStatus("non collegato");try{ELM.dev&&ELM.dev.gatt&&ELM.dev.gatt.connected&&ELM.dev.gatt.disconnect()}catch(e){}try{if(ELM.ws){ELM.wsStop=true;ELM.ws.close()}}catch(e){}return pr},
 async poll(){
  if(Link.polling)return;Link.polling=true;let lt=0;
  while(Link.on&&Link.mode==="ble"){
   if(Link.paused){await new Promise(r=>setTimeout(r,30));continue}
   const s=Sched.pick();if(!s){await new Promise(r=>setTimeout(r,50));continue}
   Link.reading=true;try{await readSensor(s)}finally{Link.reading=false}
   const now=performance.now();if(now-lt>=200){lt=now;tick()}
   if(Perf.cfg.cnt&&Perf.failRate()>.35)await Perf.guard()}
  Link.polling=false}};
function ingest(s,val){
 // poll adattivo: valori fermi vengono letti meno spesso
 if(typeof val==="number"&&typeof s.last==="number"){const stable=Math.abs(val-s.last)<=Math.max(.01,Math.abs(s.last)*.002);s.mult=stable?Math.min(5,s.mult*1.25):1}
 s.last=val;Live.put(s.id,val)}

/* ---------- calcoli di viaggio ---------- */
const Trip={last:performance.now(),
 tick(){
  const now=performance.now();let dt=(now-Trip.last)/1000;Trip.last=now;if(dt>3)dt=3;
  const v=Live.v,t=Veh.trip;const spd=v.speed||0;
  const ft=Veh.has("ftype")&&v.ftype!=null?Veh.fuelOf(v.ftype):Veh.fuels[0];
  if(v.level!=null&&ft){Veh.lvl()[ft.key]={v:v.level,t:T()};Trip.lvlDirty=true}
  const fr=v.frate!=null?v.frate:(v.maf!=null?v.maf/14.7/745*3600:null);Live.fr=fr;
  t.time+=dt;const mov=spd>2;if(mov){t.movTime+=dt;if(Veh.p.hybrid&&(v.rpm||0)<1)t.evTime+=dt}
  const km=spd*(Veh.p.spdK||1)*dt/3600;t.dist+=km;const lit=(fr||0)*dt/3600;
  const evNow=Veh.p.hybrid&&mov&&(v.rpm||0)<1;if(evNow)t.kmEv=(t.kmEv||0)+km;
  if(ft){if(!evNow)t.km[ft.key]=(t.km[ft.key]||0)+km;t.lit[ft.key]=(t.lit[ft.key]||0)+lit}
  const hv=v.hv;if(hv&&hv.V!=null){let P=hv.V*hv.I/1000;Sign.learn(P,spd,v.pedal);if(Veh.inv())P=-P;Live.hvP=P;if(P>0)t.energyOut+=P*dt/3600;else t.energyIn+=-P*dt/3600}
  t.vmax=Math.max(t.vmax,spd);const alt=GPS.alt;if(alt!=null){t.altMin=t.altMin==null?alt:Math.min(t.altMin,alt);t.altMax=t.altMax==null?alt:Math.max(t.altMax,alt);if(t._aRef==null)t._aRef=alt;else if(Math.abs(alt-t._aRef)>=3){if(alt>t._aRef)t.asc+=alt-t._aRef;else t.desc+=t._aRef-alt;t._aRef=alt}}
  t._s+=dt;if(t._s>=5&&t.ser.t.length<3000){t._s=0;const r=(x,d=0)=>x==null?null:+x.toFixed(d);t.ser.t.push(Math.round(t.time));t.ser.v.push(Math.round(spd));t.ser.p.push(r(Live.hvP,1));t.ser.f.push(r(fr,1));t.ser.s.push(r(v.soc,0));t.ser.a.push(r(alt,0))}
  {const dv=Dv();if(dv.Pice!=null)t.eIce+=dv.Pice*dt/3600;if(Veh.p.hybrid&&dv.F.Pe>0)t.eEm+=dv.F.Pe*dt/3600;if((v.rpm||0)>=1)t.iceT+=dt;if(Live.hvP!=null)Hist.add("hvP",Live.hvP);
   if(ft&&(t.km[ft.key]||0)>=3&&(t.lit[ft.key]||0)>=.3){U.kml=U.kml||{};const kv=t.km[ft.key]/t.lit[ft.key];if(Math.abs((U.kml[ft.key]||0)-kv)>.3){U.kml[ft.key]=kv;Trip.lvlDirty=true}}}
  Veh.win.push({t:now,km,l:lit,kwh:(hv&&hv.V!=null?Live.hvP*dt/3600:0)});while(Veh.win.length&&now-Veh.win[0].t>10000)Veh.win.shift();
  Incl.tick(dt);
  Live.ft=ft;
  if(Trip.rec)Trip.rows.push([T()/1000,...Object.keys(Veh.S).map(k=>{const x=Live.v[k];return typeof x==="object"&&x?JSON.stringify(x).replace(/,/g,";"):(x??"")})])},
 rec:false,rows:[]};
function tick(){Trip.tick();Rec.snap()}
