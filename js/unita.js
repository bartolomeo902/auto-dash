"use strict";
/* Auto Dash · unità di misura e formati
   I dati (letti, calcolati e salvati) restano SEMPRE in unità base: km/h, km, °C, bar, L, kW, Nm, km/l, m.
   Qui si converte soltanto quello che si mostra o si digita. Chi scrive un widget usa:
   q(x,"km",1) testo · valHTML(x,"km/h") e nv(x,1,"kW") HTML · fmt(x,1) numero senza unità · cv(x,"°C") → [valore, etichetta] */
const MI=.621371192,GUS=.264172052,GUK=.219969157;
const UNITS={
 speed:{label:"Velocità",base:"km/h",opt:{"km/h":1,mph:MI}},
 dist:{label:"Distanza",base:"km",opt:{km:1,mi:MI}},
 cons:{label:"Consumo",base:"km/l",opt:{"km/l":1,"L/100 km":0,"mpg US":2.35214583,"mpg UK":2.82480936}},
 temp:{label:"Temperatura",base:"°C",opt:{"°C":1,"°F":1.8}},
 press:{label:"Pressione",base:"bar",opt:{bar:1,kPa:100,psi:14.5037738}},
 vol:{label:"Volume",base:"L",opt:{L:1,"gal US":GUS,"gal UK":GUK}},
 power:{label:"Potenza",base:"kW",opt:{kW:1,CV:1.35962162,hp:1.34102209}},
 torque:{label:"Coppia",base:"Nm",opt:{Nm:1,"kgf·m":.101971621,"lb·ft":.737562149}},
 alt:{label:"Altitudine",base:"m",opt:{m:1,ft:3.2808399}}};
const FORMATS={
 dec:{label:"Separatore decimale",opt:{",":"Virgola: 12,5",".":"Punto: 12.5"}},
 date:{label:"Data",opt:{dmy:"31/12/2026",mdy:"12/31/2026",ymd:"2026-12-31"}},
 time:{label:"Ora",opt:{h24:"18:30",h12:"6:30 PM"}},
 cur:{label:"Valuta (solo il simbolo, senza cambio)",opt:{"€":"€","$":"$","£":"£",CHF:"CHF"}}};
const UPRESET={metrico:{name:"Metrico",u:{}},usa:{name:"USA",u:{speed:"mph",dist:"mi",cons:"mpg US",temp:"°F",press:"psi",vol:"gal US",power:"hp",torque:"lb·ft",alt:"ft",dec:".",date:"mdy",time:"h12",cur:"$"}},
 uk:{name:"Regno Unito",u:{speed:"mph",dist:"mi",cons:"mpg UK",temp:"°C",press:"psi",vol:"L",power:"hp",torque:"lb·ft",alt:"ft",dec:".",date:"dmy",time:"h24",cur:"£"}}};
/* unità scelta per una grandezza: se manca o non esiste più si torna alla base */
const uOf=k=>{const v=U&&U.units&&U.units[k];if(UNITS[k])return Object.prototype.hasOwnProperty.call(UNITS[k].opt,v)?v:UNITS[k].base;const o=FORMATS[k].opt;return Object.prototype.hasOwnProperty.call(o,v)?v:Object.keys(o)[0]};
const uF=k=>UNITS[k].opt[uOf(k)];
const consFrom=kml=>{const u=uOf("cons");return u==="L/100 km"?(kml>0?100/kml:null):kml*UNITS.cons.opt[u]};
const lin=k=>[x=>x*uF(k),()=>uOf(k),x=>x/uF(k)];
/* etichetta usata nel codice → [conversione, etichetta mostrata, inversa] */
const CV={"km/h":lin("speed"),km:lin("dist"),bar:lin("press"),L:lin("vol"),kW:lin("power"),Nm:lin("torque"),m:lin("alt"),
 "°C":[x=>uOf("temp")==="°F"?x*1.8+32:x,()=>uOf("temp"),x=>uOf("temp")==="°F"?(x-32)/1.8:x],
 "L/h":[x=>x*uF("vol"),()=>uOf("vol")+"/h",x=>x/uF("vol")],
 "km/l":[consFrom,()=>uOf("cons"),null],"L/100km":[x=>x>0?consFrom(100/x):null,()=>uOf("cons"),null],
 "€":[x=>x,()=>uOf("cur"),x=>x],"€/L":[x=>x/uF("vol"),()=>uOf("cur")+"/"+uOf("vol"),x=>x*uF("vol")],
 "€/100 km":[x=>x/uF("dist"),()=>uOf("cur")+"/100 "+uOf("dist"),null],"kWh/100 km":[x=>x/uF("dist"),()=>"kWh/100 "+uOf("dist"),null]};
const cv=(x,u)=>{const c=CV[u];return c?[x==null||!isFinite(x)?null:c[0](Number(x)),c[1]()]:[x,u||""]};
/* i galloni, i kgf·m e simili hanno numeri piccoli: un decimale in più */
const cvDec=(u,d)=>{const s=CV[u]&&CV[u][1]();return s==="kgf·m"||(u==="L"||u==="L/h")&&s!==u?d+1:s==="kPa"||s==="psi"&&d>1||s==="ft"?Math.max(0,d-1):d};
const fmt=(x,d=0)=>{if(x==null||!isFinite(x))return"–";let s=Number(x).toFixed(d);if(/^-0(\.0+)?$/.test(s))s=s.slice(1);return uOf("dec")===","?s.replace(".",","):s};
const q=(x,u,d=0)=>{const[v,l]=cv(x,u);return fmt(v,cvDec(u,d))+(l?" "+l:"")};
/* secondo valore di consumo, quando un widget ne mostra due: litri per 100 km accanto a km/l e viceversa */
const cons2=kml=>uOf("cons")==="L/100 km"?[kml,"km/l"]:[kml>0?100/kml:null,"L/100 km"];
const pad2=n=>String(n).padStart(2,"0");
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate())};
const fDate=(t,short)=>{const d=new Date(t),a=pad2(d.getDate()),b=pad2(d.getMonth()+1),y=d.getFullYear(),f=uOf("date");return f==="ymd"?(short?b+"-"+a:y+"-"+b+"-"+a):(f==="mdy"?b+"/"+a:a+"/"+b)+(short?"":"/"+y)};
const fTime=t=>{if(!t)return"";const d=new Date(t),h=d.getHours(),m=pad2(d.getMinutes());return uOf("time")==="h12"?(h%12||12)+":"+m+(h<12?" AM":" PM"):pad2(h)+":"+m};
const hhmm=fTime;
/* campo numerico nell'unità dell'utente; onset riceve il valore in unità base */
function unitInput(u,val,dec,onset,label){const inv=CV[u]&&CV[u][2],i=h("input",{type:"text",inputmode:"decimal",value:val==null?"":fmt(cv(val,u)[0],dec),"aria-label":label||"",onchange:()=>{const v=parseFloat(i.value.replace(",","."));if(!isFinite(v)||(u!=="°C"&&v<0)){i.value=val==null?"":fmt(cv(val,u)[0],dec);return}val=inv?inv(v):v;try{onset(+val.toFixed(4))}catch(e){toast(e.message,5000)}}});return i}
