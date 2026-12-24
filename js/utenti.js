"use strict";
/* Auto Dash · utenti, cifratura, preferenze */
/* ---------- cifratura e utenti ---------- */
const Auth={
 enc:new TextEncoder(),dec:new TextDecoder(),cur:null,
 users:()=>lsGet("ad.users",[]),
 B32:"0123456789ABCDEFGHJKMNPQRSTVWXYZ",
 /* giri di PBKDF2: 600000 per le chiavi nuove; quelle vecchie non hanno "it" e ne usano 150000 finché non si cambia la password */
 IT:600000,
 async kdf(secret,salt,it=150000){const m=await crypto.subtle.importKey("raw",Auth.enc.encode(secret),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:it,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])},
 async sealRaw(key,u8){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),ct:b64(new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,u8)))}},
 async openRaw(key,box){return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(box.iv)},key,unb64(box.ct)))},
 async seal(key,obj){return Auth.sealRaw(key,Auth.enc.encode(JSON.stringify(obj)))},
 async open(key,box){return JSON.parse(Auth.dec.decode(await Auth.openRaw(key,box)))},
 async dekKey(raw){return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])},
 newRecovery(){const by=crypto.getRandomValues(new Uint8Array(20));let bits=0,val=0,out="";for(const x of by){val=(val<<8)|x;bits+=8;while(bits>=5){out+=Auth.B32[(val>>>(bits-5))&31];bits-=5}}return out.match(/.{1,4}/g).join("-")},
 norm:s=>String(s||"").toUpperCase().replace(/[^0-9A-Z]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1"),
 async wrapFor(secret,raw){const salt=crypto.getRandomValues(new Uint8Array(16));const kek=await Auth.kdf(secret,salt,Auth.IT);return{it:Auth.IT,salt:b64(salt),box:await Auth.sealRaw(kek,raw)}},
 async unwrapWith(secret,w){const kek=await Auth.kdf(secret,unb64(w.salt),w.it||150000);return Auth.openRaw(kek,w.box)},
 async _persist(u){const us=Auth.users().map(x=>x.id===u.id?u:x);lsSet("ad.users",us)},
 async create(name,pw){
  name=name.trim();if(!name)throw new Error("Nome mancante");Auth.strong(pw);
  const us=Auth.users();if(us.some(u=>u.name.toLowerCase()===name.toLowerCase()))throw new Error("Nome già usato");
  const id="u"+T().toString(36),raw=crypto.getRandomValues(new Uint8Array(32)),dek=await Auth.dekKey(raw),rec=Auth.newRecovery();
  const u={id,name,v:2,pw:await Auth.wrapFor(pw,raw),rec:await Auth.wrapFor(Auth.norm(rec),raw)};
  const data=defaultPrefs();us.push(u);lsSet("ad.users",us);lsSet("ad.d."+id,await Auth.seal(dek,data));
  Auth.cur={id,name,dek,raw,guest:false,recovery:rec};Auth.remember();return data},
 async login(id,pw){
  const u=Auth.users().find(x=>x.id===id);if(!u)throw new Error("Utente non trovato");
  if(!u.v){ // formato v6 iniziale: chiave derivata direttamente dalla password -> migrazione
   const key=await Auth.kdf(pw,unb64(u.salt));try{await Auth.open(key,u.check)}catch(e){throw new Error("Password errata")}
   const box=lsGet("ad.d."+id,null);const data=box?await Auth.open(key,box):defaultPrefs();
   const raw=crypto.getRandomValues(new Uint8Array(32)),dek=await Auth.dekKey(raw),rec=Auth.newRecovery();
   const nu={id:u.id,name:u.name,v:2,pw:await Auth.wrapFor(pw,raw),rec:await Auth.wrapFor(Auth.norm(rec),raw)};
   lsSet("ad.d."+id,await Auth.seal(dek,data));await Auth._persist(nu);
   Auth.cur={id,name:u.name,dek,raw,guest:false,recovery:rec};Auth.remember();return data}
  let raw;try{raw=await Auth.unwrapWith(pw,u.pw)}catch(e){throw new Error("Password errata")}
  const dek=await Auth.dekKey(raw);const box=lsGet("ad.d."+id,null);const data=box?await Auth.open(dek,box):defaultPrefs();
  Auth.cur={id,name:u.name,dek,raw,guest:false};return data},
 guest(){Auth.cur={id:"guest",name:"Ospite",dek:null,guest:true};return Object.assign(defaultPrefs(),lsGet("ad.guest",{}))},
 strong(pw){if(String(pw).length<8)throw new Error("Password: almeno 8 caratteri")},
 /* i salvataggi si accodano: vince sempre l'ultimo, anche se la cifratura del precedente finisce dopo */
 _q:Promise.resolve(),
 save(){const c=Auth.cur;if(!c)return Promise.resolve();if(c.guest){lsSet("ad.guest",U);return Promise.resolve()}const snap=clone(U);
  return Auth._q=Auth._q.catch(()=>{}).then(async()=>{const box=await Auth.seal(c.dek,snap);if(Auth.users().some(u=>u.id===c.id))lsSet("ad.d."+c.id,box);Sync.soon()})},
 async changePw(old,nw){const u=Auth.users().find(x=>x.id===Auth.cur.id);let raw;try{raw=await Auth.unwrapWith(old,u.pw)}catch(e){throw new Error("Password attuale errata")}Auth.strong(nw);u.pw=await Auth.wrapFor(nw,raw);await Auth._persist(u);await Sync.secret(nw)},
 async recover(id,recKey,nw){
  const u=Auth.users().find(x=>x.id===id);if(!u||!u.v)throw new Error("Per questo utente non esiste una chiave di recupero");Auth.strong(nw);
  let raw;try{raw=await Auth.unwrapWith(Auth.norm(recKey),u.rec)}catch(e){throw new Error("Chiave di recupero non valida")}
  const rec=Auth.newRecovery();u.pw=await Auth.wrapFor(nw,raw);u.rec=await Auth.wrapFor(Auth.norm(rec),raw);await Auth._persist(u);
  const dek=await Auth.dekKey(raw);const box=lsGet("ad.d."+id,null);const data=box?await Auth.open(dek,box):defaultPrefs();
  Auth.cur={id,name:u.name,dek,raw,guest:false,recovery:rec};await Sync.load();await Sync.secret(nw,rec);return data},
 async newRecoveryKey(pw){const u=Auth.users().find(x=>x.id===Auth.cur.id);let raw;try{raw=await Auth.unwrapWith(pw,u.pw)}catch(e){throw new Error("Password errata")}const rec=Auth.newRecovery();u.rec=await Auth.wrapFor(Auth.norm(rec),raw);await Auth._persist(u);await Sync.secret(null,rec);return rec},
 remember(){if(Auth.cur&&!Auth.cur.guest&&Auth.cur.raw)lsSet("ad.remember",{id:Auth.cur.id,raw:b64(Auth.cur.raw)})},
 forget(){try{localStorage.removeItem("ad.remember")}catch(e){}},
 async resume(){const r=lsGet("ad.remember",null);if(!r)return null;const u=Auth.users().find(x=>x.id===r.id);if(!u||!u.v){Auth.forget();return null}
  try{const raw=unb64(r.raw),dek=await Auth.dekKey(raw),box=lsGet("ad.d."+r.id,null),data=box?await Auth.open(dek,box):defaultPrefs();Auth.cur={id:r.id,name:u.name,dek,raw,guest:false};return data}catch(e){Auth.forget();return null}},
 /* i dati dell'ospite passano al nuovo utente, cifrati; la copia in chiaro si cancella solo dopo */
 async adoptGuest(){const d=migratePrefs(lsGet("ad.guest",{})),me=Auth.cur;let old=lsGet("ad.t.guest",null);Auth.cur={id:"guest",guest:true};await Store.load();const list=await Store.full(Store.trips);Auth.cur=me;
  U=d;await Auth.save();if(await DB.open())await Store._put(list);else lsSet("ad.t."+me.id,await Auth.seal(me.dek,list));try{localStorage.removeItem("ad.guest")}catch(e){}await Store.wipe("guest");return d},
 async remove(id){lsSet("ad.users",Auth.users().filter(u=>u.id!==id));const r=lsGet("ad.remember",null);if(r&&r.id===id)Auth.forget();for(const k of["ad.d.","ad.y."])try{localStorage.removeItem(k+id)}catch(e){}await Store.wipe(id)},
};
function defaultPrefs(){return{vehicle:"dacia-bigster-hg150",theme:"auto",sound:true,alertsOn:true,lockMin:0,prices:{},lvl:{},trips:{},custom:[],kd:86,units:{},look:{},ui:{},vehMod:{},v:2}}
let U=defaultPrefs();
/* porta le preferenze delle versioni precedenti al formato attuale, senza perdere nulla */
function migratePrefs(p){const had=p&&p.v,o=Object.assign(defaultPrefs(),p);for(const k of["prices","lvl","units","look","ui","vehMod"])if(!o[k]||typeof o[k]!=="object")o[k]={};if(!Array.isArray(o.custom))o.custom=[];
 if(!had){if(o.tank&&Mod.factory(o.vehicle)){const old=U;U=o;for(const k in o.tank)if(FUELS[k]&&o.tank[k]>0)try{Mod.set(o.vehicle,"tank."+k,o.tank[k])}catch(e){}U=old}delete o.tank;o.v=2}return o}
const savePrefs=()=>Auth.save();
