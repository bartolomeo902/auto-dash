"use strict";
/* Auto Dash · sincronizzazione facoltativa tra dispositivi (server in worker/index.js)
   Preferenze e viaggi partono già cifrati con la chiave dell'utente; al server vanno impronte e scatole chiuse.
   Lo stato sta in "ad.y.<utente>", cifrato: {tok,name,seq,base,pseq,sent,del,put}
   base = preferenze come le conosce il server: serve a unire le modifiche fatte su due telefoni, voce per voce. */
const Sync={st:null,uid:null,busy:null,err:"",at:0,LOCAL:["perf"],
 available:()=>!!window.__SYNC||(location.protocol==="https:"&&!location.hostname.endsWith("github.io")),
 on:()=>!!(Sync.st&&Auth.cur&&Auth.cur.id===Sync.uid),
 hex:b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""),
 sha:async s=>Sync.hex(await crypto.subtle.digest("SHA-256",Auth.enc.encode(s))),
 norm:n=>String(n||"").normalize("NFKC").trim().toLowerCase(),
 nameId:n=>Sync.sha("autodash-nome|"+Sync.norm(n)),
 /* chiave d'accesso: diversa dalla chiave che apre i dati, da cui il server non può risalire né all'una né all'altra */
 async access(secret,name){const m=await crypto.subtle.importKey("raw",Auth.enc.encode(secret),"PBKDF2",false,["deriveBits"]),salt=await crypto.subtle.digest("SHA-256",Auth.enc.encode("autodash-accesso|"+Sync.norm(name)));return Sync.hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:Auth.IT,hash:"SHA-256"},m,256))},
 async call(method,path,data,tok){let r;try{r=await fetch("api/"+path,{method,headers:{"content-type":"application/json",...(tok?{authorization:"Bearer "+tok}:{})},body:data?JSON.stringify(data):undefined})}catch(e){throw Object.assign(new Error("Server non raggiungibile"),{net:true})}
  let o={};try{o=await r.json()}catch(e){}if(!r.ok)throw Object.assign(new Error(o.error||"Errore del server ("+r.status+")"),{status:r.status});return o},
 k:async(t,id)=>(await Sync.sha("autodash-voce|"+b64(Auth.cur.raw)+"|"+t+"|"+id)).slice(0,32),
 box:async o=>{const b=await Auth.seal(Auth.cur.dek,o);return b.iv+"."+b.ct},
 unbox:s=>{const[iv,ct]=s.split(".");return Auth.open(Auth.cur.dek,{iv,ct})},
 async load(){Sync.st=null;Sync.uid=null;Sync.err="";if(!Auth.cur||Auth.cur.guest)return;const id=Auth.cur.id,b=lsGet("ad.y."+id,null);if(b)try{Sync.st=await Auth.open(Auth.cur.dek,b);Sync.uid=id}catch(e){dlog("sincronizzazione: stato non leggibile")}},
 async keep(){if(Sync.on()){const id=Sync.uid;lsSet("ad.y."+id,await Auth.seal(Auth.cur.dek,Sync.st))}},
 userRec:()=>{const u=Auth.users().find(x=>x.id===Auth.cur.id),w=x=>({it:x.it||150000,salt:x.salt,box:x.box});return{pw:w(u.pw),rec:w(u.rec)}},
 /* prima attivazione da questo dispositivo: restituisce la nuova chiave di recupero */
 async enable(name,pw,invite){if(!Sync.norm(name))throw new Error("Nome mancante");if(!await DB.open())throw new Error("Questo browser non ha l'archivio necessario");Auth.strong(pw);const u=Auth.users().find(x=>x.id===Auth.cur.id),was=clone(u),rec=await Auth.newRecoveryKey(pw);
  try{const r=await Sync.call("POST","account",{name:await Sync.nameId(name),auth:await Sync.access(pw,name),authRec:await Sync.access(Auth.norm(rec),name),rec:Sync.userRec(),invite});
   Sync.uid=Auth.cur.id;Sync.st={tok:r.token,name,seq:0,base:null,pseq:null,sent:{},del:[]};await Sync.keep()}catch(e){await Auth._persist(was);throw e}return rec},
 /* accesso da un dispositivo nuovo, con la password oppure con la chiave di recupero (in quel caso serve una password nuova) */
 async join(name,secret,newPw){const rec=!!newPw;if(rec)Auth.strong(newPw);if(!await DB.open())throw new Error("Questo browser non ha l'archivio necessario");const sec=rec?Auth.norm(secret):secret,r=await Sync.call("POST","login",{name:await Sync.nameId(name),auth:await Sync.access(sec,name),kind:rec?"rec":"pw"});
  const us=Auth.users(),b=name.trim().slice(0,40);let nm=b,n=2;while(us.some(x=>x.name.toLowerCase()===nm.toLowerCase()))nm=b+" ("+(n++)+")";const id="u"+T().toString(36);lsSet("ad.users",[...us,{id,name:nm,v:2,pw:r.rec.pw,rec:r.rec.rec}]);
  const st={tok:r.token,name,seq:0,base:defaultPrefs(),pseq:null,sent:{},del:[]};let d;if(rec){d=await Auth.recover(id,secret,newPw);st.put={auth:await Sync.access(newPw,name),authRec:await Sync.access(Auth.norm(Auth.cur.recovery),name)}}else d=await Auth.login(id,secret);
  Auth.remember();U=d;Sync.uid=id;Sync.st=st;await Sync.keep();await Store.load();await Sync.run();return U},
 /* password cambiata su un altro dispositivo */
 async rejoin(pw){const s=Sync.st,r=await Sync.call("POST","login",{name:await Sync.nameId(s.name),auth:await Sync.access(pw,s.name),kind:"pw"});const u=Auth.users().find(x=>x.id===Auth.cur.id);u.pw=r.rec.pw;u.rec=r.rec.rec;await Auth._persist(u);s.tok=r.token;delete s.put;await Sync.keep();return Sync.run()},
 /* password o chiave di recupero cambiate qui: si invia appena c'è rete */
 async secret(pw,rec){if(!Sync.on())return;const p=Sync.st.put||{};if(pw)p.auth=await Sync.access(pw,Sync.st.name);if(rec)p.authRec=await Sync.access(Auth.norm(rec),Sync.st.name);Sync.st.put=p;await Sync.keep();Sync.soon()},
 async off(erase){const s=Sync.st;clearTimeout(Sync.t);if(Sync.busy)await Sync.busy.catch(()=>{});if(erase)await Sync.call("DELETE","account",null,s.tok);else await Sync.call("POST","logout",null,s.tok).catch(()=>{});try{localStorage.removeItem("ad.y."+Sync.uid)}catch(e){}Sync.st=null;Sync.uid=null},
 soon(ms=4000){if(!Sync.on())return;clearTimeout(Sync.t);Sync.t=setTimeout(()=>Sync.run().catch(()=>{}),ms)},
 deleted(ids){if(!Sync.on())return;for(const i of ids)if(Sync.st.sent[i]){delete Sync.st.sent[i];Sync.st.del.push(i)}Sync.keep();Sync.soon()},
 prefs:o=>{const c=clone(o);for(const k of Sync.LOCAL)delete c[k];return c},
 /* unione a tre: vince chi ha cambiato; se hanno cambiato entrambi si scende di un livello, poi vince questo dispositivo */
 /* confronto che ignora l'ordine delle chiavi */
 eq:(a,b)=>{const c=o=>JSON.stringify(o??null,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([x],[y])=>x<y?-1:1)):v);return c(a)===c(b)},
 merge(b,l,r,depth=2){const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);if(Sync.eq(l,b))return r;if(Sync.eq(r,b)||Sync.eq(l,r))return l;if(depth&&obj(l)&&obj(r)){const o={};for(const k of new Set([...Object.keys(l),...Object.keys(r)])){const v=Sync.merge(obj(b)?b[k]:undefined,l[k],r[k],depth-1);if(v!==undefined)o[k]=v}return o}return l},
 /* non si lavora mentre si modifica la schermata o si è collegati all'auto vera: si riprende dopo */
 run(){if(!Sync.on()||Edit.on||(Link.on&&Link.mode==="ble"))return Promise.resolve();if(Sync.busy)return Sync.busy;
  return Sync.busy=Sync._run().then(()=>{Sync.err="";Sync.at=T()},e=>{Sync.err=e.status===401?"accesso":e.message;if(e.status!==401&&!e.net)dlog("sincronizzazione: "+e.message);throw e}).finally(()=>{Sync.busy=null;if(Sync.draw)Sync.draw()})},
 async _run(){const s=Sync.st,uid=Sync.uid,live=()=>{if(Sync.st!==s||!Auth.cur||Auth.cur.id!==uid)throw new Error("utente cambiato")};let redraw=false;
  if(s.put){await Sync.call("PUT","account",{...s.put,rec:Sync.userRec()},s.tok);live();delete s.put;await Sync.keep()}
  for(let turn=0;turn<4;turn++){const pk=await Sync.k("p","");let more=true;
   while(more){const r=await Sync.call("POST","pull",{since:s.seq},s.tok);live();let ids=null;
    for(const it of r.items){if(it.k===pk){const rem=(await Sync.unbox(it.box)).u;live();const m=migratePrefs({...Sync.merge(s.base,Sync.prefs(U),rem),...Object.fromEntries(Sync.LOCAL.filter(k=>k in U).map(k=>[k,U[k]]))});if(!Sync.eq(m,U)){U=m;await Auth.save();redraw=true}s.base=rem;s.pseq=it.seq}
     else if(it.del){if(!ids){ids=new Map();for(const t of Store.trips)ids.set(await Sync.k("t",t.id),t.id)}const id=ids.get(it.k);if(id){delete s.sent[id];await Store.remove([id],true);redraw=true}}
     else{const o=await Sync.unbox(it.box);live();if(o.t==="t"&&o.r&&o.r.id){if(!s.del.includes(o.r.id)){await Store.upsert(o.r,true);s.sent[o.r.id]=Sync.fp(o.r);redraw=true}}else if(o.t==="s"&&o.id)await DB.put([["s|"+uid+"|"+o.id,await Store.enc(o.ser)]])}
     s.seq=Math.max(s.seq,it.seq)}
    more=r.more&&r.items.length>0;await Sync.keep()}
   const out=[],p=Sync.prefs(U);if(!Sync.eq(p,s.base))out.push({k:pk,make:()=>Sync.box({u:p}),base:s.pseq??0,done:q=>{s.base=p;s.pseq=q}});
   for(const id of s.del){out.push({k:await Sync.k("t",id),del:1},{k:await Sync.k("s",id),del:1,done:()=>{s.del=s.del.filter(x=>x!==id)}})}
   const cur=Link.on&&Veh.trip?Veh.trip.id:null;for(const t of Store.trips){if(t.sim||t.id===cur||s.sent[t.id]===Sync.fp(t))continue;const f=Sync.fp(t);out.push({k:await Sync.k("s",t.id),make:async()=>Sync.box({t:"s",id:t.id,ser:await Store.ser(t)})},{k:await Sync.k("t",t.id),make:()=>{const{ser,...r}=t;return Sync.box({t:"t",r})},done:()=>{s.sent[t.id]=f}})}
   if(!out.length)break;let clash=false;
   while(out.length){const batch=[];let size=0;while(out.length&&batch.length<20){const x=out[0],box=x.make?(x._b=x._b||await x.make()):undefined;if(batch.length&&size+(box||"").length>1200000)break;size+=(box||"").length;batch.push({...x,box});out.shift()}
    const r=await Sync.call("POST","push",{items:batch.map(x=>({k:x.k,...(x.del?{del:1}:{box:x.box}),...(x.base!==undefined?{base:x.base}:{})}))},s.tok);live();
    batch.forEach((x,i)=>{if(r.conflict.includes(x.k))clash=true;else if(x.done)x.done(r.seqs[i])});if(r.from===s.seq&&!r.conflict.length)s.seq=r.seq;await Sync.keep()}
   if(!clash)break}
  if(redraw&&!Edit.on){applyTheme();if(!Link.on)Veh.set(U.vehicle);Pages.build()}},
 fp:t=>[t.end,t.dist,t.cost].join("|")};

/* ---------- finestre ---------- */
function openSync(){openSheet("Sincronizzazione",(b,close)=>{const err=h("div",{class:"sub err",role:"alert"}),act=(l,fn,cls)=>{const x=h("button",{class:cls||"",onclick:async()=>{err.textContent="";x.disabled=true;try{await fn()}catch(e){err.textContent=e.message}x.disabled=false}},l);return x};
 if(Auth.cur.guest){addTo(b,h("p",null,"Per sincronizzare serve un utente con password: i dati partono cifrati."),h("button",{class:"pri",onclick:()=>{close();logout()}},"Crea un utente"));return}
 if(!Sync.on()){const nm=h("input",{value:Auth.cur.name,maxlength:40,autocomplete:"username","aria-label":"Nome per la sincronizzazione"}),pw=h("input",{type:"password",autocomplete:"current-password","aria-label":"Password"}),iv=h("input",{autocapitalize:"off",autocorrect:"off","aria-label":"Codice di invito"});
  addTo(b,h("p",{class:"sub"},"Ritrovi schermate, profili e viaggi su tutti i tuoi dispositivi. Tutto parte già cifrato: chi gestisce il server non può leggerlo, e senza password o chiave di recupero nessuno può recuperarlo."),h("label",null,"Nome per la sincronizzazione"),nm,h("label",null,"La tua password"),pw,h("label",null,"Codice di invito"),iv,err,
   act("Attiva",async()=>{const k=await Sync.enable(nm.value,pw.value,iv.value);close();await showRecovery(k,"Sincronizzazione attiva. Questa chiave sostituisce la precedente. ");Sync.run().catch(()=>{})},"pri wide"));return}
 const line=h("p",{class:"sub"}),pw=h("input",{type:"password",autocomplete:"current-password","aria-label":"Password"}),re=h("div",null,h("label",null,"Password attuale"),pw,act("Accedi di nuovo",()=>Sync.rejoin(pw.value),"pri wide"));
 const draw=()=>{if(!line.isConnected){if(Sync.draw===draw)Sync.draw=null;return}const out=Sync.err==="accesso";re.classList.toggle("hidden",!out);line.textContent=Sync.busy?"Sincronizzo...":out?"La password è cambiata su un altro dispositivo, oppure l'accesso è scaduto.":Sync.err?"Ultimo tentativo non riuscito: "+Sync.err:Sync.at?"Aggiornata alle "+fTime(Sync.at):"Attiva"};
 addTo(b,h("p",null,"Attiva come «",h("b",null,Sync.st.name),"»."),line,re,err,h("div",{class:"row",style:"margin-top:14px"},act("Sincronizza ora",async()=>{const p=Sync.run();draw();await p}),act("Disattiva qui",async()=>{if(!confirm("I dati restano su questo dispositivo e sul server. Disattivare qui?"))return;await Sync.off();Nav.back()}),act("Elimina dal server",async()=>{if(!confirm("Eliminare dal server account, preferenze e viaggi? Su questo dispositivo restano."))return;await Sync.off(true);toast("Dati eliminati dal server");Nav.back()},"danger")));Sync.draw=draw;setTimeout(draw)})}
/* accesso da un dispositivo nuovo; done(dati) viene chiamato con le preferenze */
function openJoin(done){openSheet("Accedi da un altro dispositivo",b=>{let rec=false;const nm=h("input",{autocomplete:"username","aria-label":"Nome per la sincronizzazione"}),pw=h("input",{type:"password",autocomplete:"current-password","aria-label":"Password"}),key=h("input",{autocapitalize:"characters",autocorrect:"off","aria-label":"Chiave di recupero",placeholder:"XXXX-XXXX-..."}),np=h("input",{type:"password",autocomplete:"new-password","aria-label":"Nuova password"}),err=h("div",{class:"sub err",role:"alert"}),box=h("div"),alt=h("button",{class:"ghost",onclick:()=>{rec=!rec;draw()}});
 const draw=()=>{alt.textContent=rec?"Uso la password":"Password dimenticata?";box.replaceChildren(...(rec?[h("label",null,"Chiave di recupero"),key,h("label",null,"Nuova password (almeno 8 caratteri)"),np]:[h("label",null,"Password"),pw]))};
 const go=h("button",{class:"pri wide",onclick:async()=>{err.textContent="";go.disabled=true;try{const d=rec?await Sync.join(nm.value,key.value,np.value):await Sync.join(nm.value,pw.value);await done(d)}catch(e){err.textContent=e.message}go.disabled=false}},"Accedi");
 b.append(h("label",null,"Nome per la sincronizzazione"),nm,box,err,go,alt);draw();const s=$("#sheet"),x=s.querySelector('button[aria-label="chiudi"]');s._locked=true;if(x)x.remove()})}
