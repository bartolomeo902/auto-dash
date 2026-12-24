"use strict";
/* Auto Dash · utenti, cifratura, preferenze */
/* ---------- cifratura e utenti ---------- */
const Auth={
 enc:new TextEncoder(),dec:new TextDecoder(),cur:null,
 users:()=>lsGet("ad.users",[]),
 B32:"0123456789ABCDEFGHJKMNPQRSTVWXYZ",
 async kdf(secret,salt){const m=await crypto.subtle.importKey("raw",Auth.enc.encode(secret),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:150000,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])},
 async sealRaw(key,u8){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),ct:b64(new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,u8)))}},
 async openRaw(key,box){return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(box.iv)},key,unb64(box.ct)))},
 async seal(key,obj){return Auth.sealRaw(key,Auth.enc.encode(JSON.stringify(obj)))},
 async open(key,box){return JSON.parse(Auth.dec.decode(await Auth.openRaw(key,box)))},
 async dekKey(raw){return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])},
 newRecovery(){const by=crypto.getRandomValues(new Uint8Array(20));let bits=0,val=0,out="";for(const x of by){val=(val<<8)|x;bits+=8;while(bits>=5){out+=Auth.B32[(val>>>(bits-5))&31];bits-=5}}return out.match(/.{1,4}/g).join("-")},
 norm:s=>String(s||"").toUpperCase().replace(/[^0-9A-Z]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1"),
 async wrapFor(secret,raw){const salt=crypto.getRandomValues(new Uint8Array(16));const kek=await Auth.kdf(secret,salt);return{salt:b64(salt),box:await Auth.sealRaw(kek,raw)}},
 async unwrapWith(secret,w){const kek=await Auth.kdf(secret,unb64(w.salt));return Auth.openRaw(kek,w.box)},
 async _persist(u){const us=Auth.users().map(x=>x.id===u.id?u:x);lsSet("ad.users",us)},
 async create(name,pw){
  name=name.trim();if(!name)throw new Error("Nome mancante");if(pw.length<4)throw new Error("Password: almeno 4 caratteri");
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
 async save(){if(!Auth.cur)return;if(Auth.cur.guest){lsSet("ad.guest",U);return}lsSet("ad.d."+Auth.cur.id,await Auth.seal(Auth.cur.dek,U))},
 async changePw(old,nw){const u=Auth.users().find(x=>x.id===Auth.cur.id);let raw;try{raw=await Auth.unwrapWith(old,u.pw)}catch(e){throw new Error("Password attuale errata")}if(nw.length<4)throw new Error("Password: almeno 4 caratteri");u.pw=await Auth.wrapFor(nw,raw);await Auth._persist(u)},
 async recover(id,recKey,nw){
  const u=Auth.users().find(x=>x.id===id);if(!u||!u.v)throw new Error("Per questo utente non esiste una chiave di recupero");if(nw.length<4)throw new Error("Password: almeno 4 caratteri");
  let raw;try{raw=await Auth.unwrapWith(Auth.norm(recKey),u.rec)}catch(e){throw new Error("Chiave di recupero non valida")}
  const rec=Auth.newRecovery();u.pw=await Auth.wrapFor(nw,raw);u.rec=await Auth.wrapFor(Auth.norm(rec),raw);await Auth._persist(u);
  const dek=await Auth.dekKey(raw);const box=lsGet("ad.d."+id,null);const data=box?await Auth.open(dek,box):defaultPrefs();
  Auth.cur={id,name:u.name,dek,raw,guest:false,recovery:rec};return data},
 async newRecoveryKey(pw){const u=Auth.users().find(x=>x.id===Auth.cur.id);let raw;try{raw=await Auth.unwrapWith(pw,u.pw)}catch(e){throw new Error("Password errata")}const rec=Auth.newRecovery();u.rec=await Auth.wrapFor(Auth.norm(rec),raw);await Auth._persist(u);return rec},
 remember(){if(Auth.cur&&!Auth.cur.guest&&Auth.cur.raw)lsSet("ad.remember",{id:Auth.cur.id,raw:b64(Auth.cur.raw)})},
 forget(){try{localStorage.removeItem("ad.remember")}catch(e){}},
 async resume(){const r=lsGet("ad.remember",null);if(!r)return null;const u=Auth.users().find(x=>x.id===r.id);if(!u||!u.v){Auth.forget();return null}
  try{const raw=unb64(r.raw),dek=await Auth.dekKey(raw),box=lsGet("ad.d."+r.id,null),data=box?await Auth.open(dek,box):defaultPrefs();Auth.cur={id:r.id,name:u.name,dek,raw,guest:false};return data}catch(e){Auth.forget();return null}},
 remove(id){lsSet("ad.users",Auth.users().filter(u=>u.id!==id));try{localStorage.removeItem("ad.d."+id)}catch(e){}},
};
function defaultPrefs(){return{vehicle:"dacia-bigster-hg150",theme:"auto",sound:true,alertsOn:true,lockMin:0,prices:{},lvl:{},trips:{},custom:[],kd:86}}
let U=defaultPrefs();
const savePrefs=()=>Auth.save();
