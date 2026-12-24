"use strict";
/* Auto Dash · archivio dei viaggi e copia di sicurezza
   I viaggi stanno in IndexedDB, uno per record, cifrati con la chiave dell'utente: "t|utente|viaggio" = riepilogo,
   "s|utente|viaggio" = serie per i grafici (letta solo quando serve). Senza IndexedDB si usa localStorage come prima. */
const DB={db:null,
 async open(){if(DB.db||typeof indexedDB==="undefined")return DB.db;
  try{DB.db=await new Promise((ok,no)=>{const r=indexedDB.open("autodash",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error("archivio occupato"))});DB.db.onversionchange=()=>{DB.db.close();DB.db=null}}catch(e){DB.db=null;dlog("IndexedDB: "+(e&&e.message||e))}return DB.db},
 tx(mode,fn){return new Promise((ok,no)=>{const t=DB.db.transaction("kv",mode),r=fn(t.objectStore("kv"));t.oncomplete=()=>ok(r&&"result"in r?r.result:undefined);t.onerror=t.onabort=()=>no(t.error||new Error("archivio non disponibile"))})},
 span:p=>IDBKeyRange.bound(p,p+"\uffff"),
 put:list=>DB.tx("readwrite",s=>{for(const[k,v]of list)s.put(v,k)}),
 get:k=>DB.tx("readonly",s=>s.get(k)),
 all:async p=>{const[k,v]=await Promise.all([DB.tx("readonly",s=>s.getAllKeys(DB.span(p))),DB.tx("readonly",s=>s.getAll(DB.span(p)))]);return k.map((x,i)=>[x,v[i]])},
 del:keys=>DB.tx("readwrite",s=>{for(const k of keys)s.delete(k)}),
 wipe:p=>DB.tx("readwrite",s=>s.delete(DB.span(p)))};
const EMPTY_SER=()=>({t:[],v:[],p:[],f:[],s:[],a:[]});
const Store={trips:[],
 uid:()=>Auth.cur?Auth.cur.id:"guest",key:()=>"ad.t."+Store.uid(),
 enc:o=>Auth.cur&&!Auth.cur.guest?Auth.seal(Auth.cur.dek,o):Promise.resolve(o),
 dec:b=>b&&b.ct&&Auth.cur&&!Auth.cur.guest?Auth.open(Auth.cur.dek,b):Promise.resolve(b),
 async load(){Store.trips=[];const old=lsGet(Store.key(),null);let list=[];
  if(old){try{list=await Store.dec(old)}catch(e){dlog("storico non leggibile")}if(!Array.isArray(list))list=[]}
  if(await DB.open()){try{if(list.length)await Store._put(list);if(old){localStorage.removeItem(Store.key())}
    let bad=0;const u=Store.uid();for(const[,b]of await DB.all("t|"+u+"|"))try{Store.trips.push(await Store.dec(b))}catch(e){bad++}if(bad)dlog(bad+" viaggi non leggibili")}
   catch(e){dlog("archivio: "+e.message);if(!Store.trips.length)Store.trips=list}}
  else Store.trips=list;Store._sort()},
 _sort(){Store.trips.sort((a,b)=>b.start-a.start)},
 async _put(list){const u=Store.uid(),o=[];for(const t of list){const{ser,...r}=t;o.push(["t|"+u+"|"+t.id,await Store.enc(r)]);if(ser)o.push(["s|"+u+"|"+t.id,await Store.enc(ser)])}await DB.put(o)},
 async persist(){if(!lsSet(Store.key(),await Store.enc(Store.trips)))throw new Error("memoria piena")},
 /* blocco automatico durante un viaggio: senza la chiave non si può cifrare e in chiaro non si scrive. Il viaggio resta in memoria
    e si salva quando rientra lo stesso utente; se entra un altro si scarta */
 lock:null,
 async unlock(){const k=Store.lock;Store.lock=null;if(!k||k.uid!==Store.uid())return;if(Link.on&&Veh.trip.dist>=.05)k.recs.set(Veh.trip.id,tripRecord(Veh.trip));for(const r of k.recs.values())await Store.upsert(r)},
 async upsert(rec,quiet){if(!Auth.cur){if(Store.lock)Store.lock.recs.set(rec.id,rec);return}const i=Store.trips.findIndex(x=>x.id===rec.id);if(DB.db){await Store._put([rec]);const{ser,...r}=rec;if(i>=0)Store.trips[i]=r;else Store.trips.unshift(r)}else if(i>=0)Store.trips[i]=rec;else Store.trips.unshift(rec);Store._sort();if(!DB.db)await Store.persist();if(!quiet)Sync.soon()},
 async remove(ids,quiet){if(!quiet)Sync.deleted(ids);const s=new Set(ids),u=Store.uid();if(DB.db)await DB.del(ids.flatMap(i=>["t|"+u+"|"+i,"s|"+u+"|"+i]));Store.trips=Store.trips.filter(t=>!s.has(t.id));if(!DB.db)await Store.persist()},
 async ser(t){if(t.ser)return t.ser;if(!DB.db)return EMPTY_SER();try{return await Store.dec(await DB.get("s|"+Store.uid()+"|"+t.id))||EMPTY_SER()}catch(e){return EMPTY_SER()}},
 async full(list){const o=[];for(const t of list)o.push({...t,ser:await Store.ser(t)});return o},
 async wipe(uid){try{localStorage.removeItem("ad.t."+uid)}catch(e){}if(await DB.open()){await DB.wipe("t|"+uid+"|");await DB.wipe("s|"+uid+"|")}},
 range(from,to,veh,sim){return Store.trips.filter(t=>(from==null||t.start>=from)&&(to==null||t.start<=to)&&(!veh||t.veh===veh)&&(sim||!t.sim))}};

/* Copia di sicurezza completa: per un utente con password i dati restano cifrati com'erano (serve la stessa password o la
   chiave di recupero per aprirli); per l'ospite sono in chiaro. Serve anche per passare a un altro telefono o indirizzo. */
const Backup={
 async make(){await Auth.save();const u=Store.uid(),g=Auth.cur.guest,o={autodash:"copia",v:1,app:VER,creato:new Date().toISOString(),ospite:g,nome:Auth.cur.name};
  if(g)o.dati=lsGet("ad.guest",{});else{o.utente=Auth.users().find(x=>x.id===u);o.dati=lsGet("ad.d."+u,null)}
  if(DB.db)o.viaggi=(await DB.all("t|"+u+"|")).map(([k,b])=>["t",k.split("|")[2],b]).concat((await DB.all("s|"+u+"|")).map(([k,b])=>["s",k.split("|")[2],b]));else o.vecchi=lsGet(Store.key(),null);return o},
 async save(){await shareFile("autodash_"+(Auth.cur.guest?"ospite":"copia")+"_"+dayKey(T())+".json",JSON.stringify(await Backup.make()),"application/json")},
 /* restituisce {id,name} dell'utente creato, oppure {guest:true} */
 async restore(txt){let o;try{o=JSON.parse(txt)}catch(e){throw new Error("Il file non è una copia di Auto Dash")}if(!o||o.autodash!=="copia")throw new Error("Il file non è una copia di Auto Dash");if(o.v!==1)throw new Error("Copia creata da una versione più recente: aggiorna l'app");
  let uid="guest";
  if(o.ospite){if(!o.dati||typeof o.dati!=="object")throw new Error("Copia incompleta");if(!lsSet("ad.guest",o.dati))throw new Error("Memoria piena")}
  else{const s=o.utente;if(!s||!s.pw||!s.rec||!s.pw.box||!o.dati||!o.dati.ct)throw new Error("Copia incompleta");const us=Auth.users();let name=String(s.name||"Utente").slice(0,40),n=2;const b=name;while(us.some(x=>x.name.toLowerCase()===name.toLowerCase()))name=b+" ("+(n++)+")";
   uid="u"+T().toString(36)+Math.floor(Math.random()*1296).toString(36);if(!lsSet("ad.d."+uid,o.dati)||!lsSet("ad.users",[...us,{id:uid,name,v:2,pw:s.pw,rec:s.rec}]))throw new Error("Memoria piena")}
  if(o.viaggi&&o.viaggi.length){if(!await DB.open())throw new Error("Archivio dei viaggi non disponibile su questo browser");await DB.put(o.viaggi.filter(x=>Array.isArray(x)&&/^[ts]$/.test(x[0])&&/^[\w-]{1,40}$/.test(x[1])).map(([k,i,b])=>[k+"|"+uid+"|"+i,b]))}
  if(o.vecchi)lsSet("ad.t."+uid,o.vecchi);return o.ospite?{guest:true}:{id:uid,name:Auth.users().find(x=>x.id===uid).name}}};
