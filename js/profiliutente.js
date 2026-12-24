"use strict";
/* Auto Dash · modifiche personali ai profili auto
   Il profilo di fabbrica (PROFILES) non si tocca mai. Le modifiche di ogni utente stanno in U.vehMod[idAuto]:
   {f:{"tank.benzina":{v:42,was:50},"sensors.cool.f":{v:"...",was:"..."}},add:[sensori aggiunti]}
   v = valore dell'utente, was = valore di fabbrica quando l'ha cambiato. Quando il profilo di fabbrica si aggiorna:
   le voci non toccate prendono da sole il valore nuovo; quelle toccate restano dell'utente e, se was non è più
   il valore di fabbrica, compaiono come «cambiata anche di fabbrica» e l'utente sceglie. */
const clone=o=>JSON.parse(JSON.stringify(o));
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const Mod={
 factory:id=>PROFILES.find(p=>p.id===id)||null,
 of:id=>(U.vehMod&&U.vehMod[id])||null,
 _own(id){U.vehMod=U.vehMod||{};return U.vehMod[id]=U.vehMod[id]||{f:{},add:[]}},
 /* path: "nome", "tank.benzina", "sensors.<id>.<campo>", "alerts.<id>.<campo>" */
 _slot(p,path,make){const k=path.split(".");let o=p;for(let i=0;i<k.length-1;i++){const n=k[i];if(/^(__proto__|constructor|prototype)$/.test(n))return null;
   let x=Array.isArray(o)?o.find(e=>e.id===n):o[n];if(x==null){if(!make||Array.isArray(o))return null;x=o[n]={}}o=x}return[o,k[k.length-1]]},
 get(p,path){const s=Mod._slot(p,path);return s?s[0][s[1]]??null:null},
 apply(p,path,v){const s=Mod._slot(p,path,true);if(!s||/^(__proto__|constructor|prototype|id)$/.test(s[1]))return;if(v===null)delete s[0][s[1]];else s[0][s[1]]=v},
 resolve(fact){const p=clone(fact),m=Mod.of(fact.id);if(!m)return p;for(const[k,x]of Object.entries(m.f||{}))Mod.apply(p,k,clone(x.v??null));
  for(const s of m.add||[])if(!p.sensors.some(x=>x.id===s.id))p.sensors.push({...clone(s),mine:true});p.changed=Mod.count(fact.id);return p},
 /* come resolve, ma se le modifiche salvate non passano il controllo (file rovinato o manomesso) usa la fabbrica */
 safe(fact){const p=Mod.resolve(fact);if(p.changed)try{checkProfile(p)}catch(e){dlog("modifiche scartate per "+fact.id+": "+e.message);return clone(fact)}return p},
 count(id){const m=Mod.of(id);return m?Object.keys(m.f||{}).length+(m.add||[]).length:0},
 /* cambia una voce; valore uguale a quello di fabbrica = modifica tolta. Un profilo che non passa il controllo non si salva */
 set(id,path,v){if(path.split(".").some(k=>/^(__proto__|constructor|prototype)$/.test(k)))throw new Error("Voce non valida");const cu=(U.custom||[]).find(x=>x.id===id);if(cu){const t=clone(cu);Mod.apply(t,path,v);checkProfile(t);Mod.apply(cu,path,v);return}
  const fact=Mod.factory(id);if(!fact)throw new Error("Profilo non trovato");const was=Mod.get(fact,path),before=clone(U.vehMod||{}),m=Mod._own(id);
  const add=/^sensors\.([^.]+)\.(.+)$/.exec(path),mine=add&&m.add.find(s=>s.id===add[1]);
  if(mine){if(v===null)delete mine[add[2]];else mine[add[2]]=v}else if(same(was,v))delete m.f[path];else m.f[path]={v,was};
  try{checkProfile(Mod.resolve(fact))}catch(e){U.vehMod=before;throw e}Mod._tidy(id)},
 addSensor(id,s){const cu=(U.custom||[]).find(x=>x.id===id),p=cu||Mod.resolve(Mod.factory(id));if(p.sensors.some(x=>x.id===s.id))throw new Error("Esiste già un sensore con id "+s.id);
  checkProfile({...clone(p),sensors:[...p.sensors,s]});if(cu)cu.sensors.push(s);else Mod._own(id).add.push(s)},
 delSensor(id,sid){const cu=(U.custom||[]).find(x=>x.id===id);if(cu)cu.sensors=cu.sensors.filter(s=>s.id!==sid);else{const m=Mod._own(id);m.add=m.add.filter(s=>s.id!==sid);Mod._tidy(id)}},
 _tidy(id){const m=Mod.of(id);if(m&&!Object.keys(m.f).length&&!m.add.length)delete U.vehMod[id]},
 reset(id,path){if(!Mod.of(id))return;if(path)delete U.vehMod[id].f[path];else delete U.vehMod[id];if(path)Mod._tidy(id)},
 conflicts(id){const m=Mod.of(id),f=Mod.factory(id);return m&&f?Object.entries(m.f).filter(([k,x])=>!same(Mod.get(f,k),x.was)).map(([k,x])=>({path:k,mine:x.v,was:x.was,now:Mod.get(f,k)})):[]},
 keep(id,path){const m=Mod.of(id);if(m&&m.f[path])m.f[path].was=Mod.get(Mod.factory(id),path)},
 newId(base){const b="mia-"+String(base).replace(/^mia-/,"").replace(/-\d+$/,"").slice(0,36);let n=1,id=b;while([...PROFILES,...(U.custom||[])].some(p=>p.id===id))id=b+"-"+(++n);return id},
 clean(p){const o=clone({...p,changed:undefined});o.sensors=o.sensors.map(s=>{const r={};for(const k of["id","ecu","cmd","every","f","unit","dec","min","max","label","enum","temp","exp","sw","off"])if(s[k]!==undefined)r[k]=s[k];return r});return o},
 duplicate(id){const src=Veh.all().find(p=>p.id===id),p=Mod.clean(src);p.from=src.from||src.id;p.id=Mod.newId(p.from);p.name=(src.name+" (copia)").slice(0,60);p.verified=false;U.custom=[...(U.custom||[]),p];return p.id},
 exportJSON(id){const p=Mod.clean(Veh.all().find(x=>x.id===id));return JSON.stringify({autodash:"profilo",v:1,profile:p},null,1)},
 importJSON(txt){let p=JSON.parse(txt);if(p&&p.autodash==="profilo")p=p.profile;checkProfile(p);p=Mod.clean(p);p.verified=false;p.short=p.short||p.name;p.fuels=(p.fuels||["benzina"]).filter(f=>FUELS[f]);if(!p.fuels.length)p.fuels=["benzina"];p.proto=p.proto||"0";
  if([...PROFILES,...(U.custom||[])].some(x=>x.id===p.id)){p.from=p.from||(Mod.factory(p.id)?p.id:undefined);p.id=Mod.newId(p.id)}U.custom=[...(U.custom||[]),p];return p.id},
 remove(id){U.custom=(U.custom||[]).filter(p=>p.id!==id);if(U.ui)delete U.ui[id]}};
const baseId=()=>Veh.p?(Veh.p.from||Veh.p.id):"";
