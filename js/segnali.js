"use strict";
/* Auto Dash · segnali: tutto ciò che un widget può mostrare
   Sensori dell'auto attiva più i valori calcolati (iniziano con "@"). Unità sempre in base. */
const tripF=f=>({km:Veh.trip.km[f]||0,li:Veh.trip.lit[f]||0});
const actFuel=()=>Live.ft||Veh.fuels[0];
const instKml=()=>{const fr=Live.fr,sp=V("speed");return fr>.2&&sp>2?Math.min(99,sp/fr):null};
const avgKml=()=>{const t=tripF(actFuel().key);return t.li>.05&&t.km>.2?t.km/t.li:null};
const tripCost=()=>Veh.fuels.reduce((a,f)=>a+tripF(f.key).li*f.price,0);
const CALC={
 "@kml":{l:"Consumo istantaneo",s:"Consumo",u:"km/l",d:1,min:0,max:30,n:["speed","frate|maf"],g:instKml,na:()=>engFlows().ev?"motore spento":(V("speed")||0)<=2?"da fermo":""},
 "@kmlAvg":{l:"Consumo medio del viaggio",s:"Media",u:"km/l",d:1,min:0,max:30,n:["speed","frate|maf"],g:avgKml},
 "@lh":{l:"Consumo orario",s:"Consumo orario",u:"L/h",d:1,min:0,max:20,n:["frate|maf"],g:()=>Live.fr??null},
 "@pice":{l:"Potenza del motore termico",s:"Potenza",u:"kW",d:0,min:0,max:110,n:["rpm","tqact"],g:()=>Dv().Pice},
 "@hvP":{l:"Potenza della batteria ibrida",s:"Batteria",u:"kW",d:1,min:-15,max:15,n:["hv"],g:()=>Live.hvP??null},
 "@kwh48":{l:"Energia nella batteria ibrida",s:"Energia",u:"kWh",d:2,min:0,max:1,n:["soc"],g:()=>V("soc")==null?null:V("soc")/100*cap48()},
 "@dist":{l:"Distanza del viaggio",s:"Distanza",u:"km",d:1,g:()=>Veh.trip.dist},
 "@time":{l:"Durata del viaggio",s:"Durata",txt:1,g:()=>fmtT(Veh.trip.time)},
 "@cost":{l:"Spesa del viaggio",s:"Spesa",u:"€",d:2,g:tripCost},
 "@cost100":{l:"Costo ogni 100",s:"Costo",u:"€/100 km",d:1,g:()=>Veh.trip.dist>.3?tripCost()/Veh.trip.dist*100:null},
 "@vavg":{l:"Velocità media in movimento",s:"Media",u:"km/h",d:0,g:()=>Veh.trip.movTime>5?Veh.trip.dist/(Veh.trip.movTime/3600):null},
 "@vmax":{l:"Velocità massima del viaggio",s:"Massima",u:"km/h",d:0,g:()=>Veh.trip.vmax},
 "@ev":{l:"Tempo in elettrico",s:"In EV",u:"%",d:0,min:0,max:100,hy:1,g:()=>Veh.trip.movTime>0?100*Veh.trip.evTime/Veh.trip.movTime:null},
 "@alt":{l:"Altitudine (GPS)",s:"Altitudine",u:"m",d:0,min:0,max:3000,g:()=>GPS.alt},
 "@gps":{l:"Velocità (GPS)",s:"GPS",u:"km/h",d:0,min:0,max:180,g:()=>GPS.spd},
 "@pitch":{l:"Pendenza della strada",s:"Pendenza",u:"°",d:0,min:-30,max:30,g:()=>Incl.pitch},
 "@roll":{l:"Inclinazione laterale",s:"Laterale",u:"°",d:0,min:-30,max:30,g:()=>Incl.roll},
 "@clock":{l:"Ora",s:"Ora",txt:1,g:()=>fTime(T())}};
const hasAny=n=>n.split("|").some(i=>Veh.has(i));
/* descrizione di un segnale: {id,label,short,unit,dec,min,max,need,txt,get()} oppure null se l'auto non lo prevede */
function sig(id){if(typeof id!=="string")return null;const c=Object.prototype.hasOwnProperty.call(CALC,id)?CALC[id]:null;
 if(c){if(c.hy&&!Veh.p.hybrid)return null;return{id,label:c.l,short:c.s,unit:c.u||"",dec:c.d||0,min:c.min,max:c.max,txt:!!c.txt,na:c.na,need:(c.n||[]).flatMap(x=>x.split("|")),ok:()=>(c.n||[]).every(hasAny),get:c.g}}
 const m=/^@(lv|lit|km)_(\w+)$/.exec(id);
 if(m){const f=Veh.fuels.find(x=>x.key===m[2]);if(!f)return null;const r=()=>fuelRes(f),b={id,need:["level","ftype"],ok:()=>Veh.has("level"),color:f.color,icon:f.icon,txt:false,min:0};
  return m[1]==="lv"?{...b,label:f.name+": livello",short:f.name,unit:"%",dec:0,max:100,get:()=>r().pct}:m[1]==="lit"?{...b,label:f.name+": quantità",short:f.name,unit:"L",dec:1,max:tankL(f),get:()=>r().lit}:{...b,label:f.name+": autonomia stimata",short:f.name,unit:"km",dec:0,max:1000,get:()=>r().km}}
 const s=Veh.S[id];if(!s||id==="hv")return null;const t=s.temp;
 return{id,label:s.label||id,short:id==="soc"?"Batteria 48V":s.label||id,unit:s.unit||"",dec:s.dec??0,min:s.min??(t?t.smin:undefined),max:s.max??(t?t.smax:undefined),lim:t&&t.lim,txt:!!s.enum,need:[id],ok:()=>Veh.has(id),exp:!!s.exp,color:id==="soc"||id==="v48"?"y":null,icon:id==="soc"||id==="v48"?"bolt":t?"therm":null,get:()=>{const v=V(id);return v==null?null:s.enum?s.enum[v]||"?"+v:v}}}
const sigList=()=>[...Object.keys(CALC),...Veh.fuels.flatMap(f=>["lv","lit","km"].map(k=>"@"+k+"_"+f.key)),...Object.keys(Veh.S)].map(sig).filter(Boolean);
/* valore di un segnale come testo, con l'unità dell'utente */
const sigText=g=>{const v=g.get();return v==null?"n/d":typeof v==="number"?q(v,g.unit,g.dec):String(v)};
