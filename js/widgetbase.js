"use strict";
/* Auto Dash · widget adattabili: "speed" (velocità) e "dato" (qualsiasi segnale, anche creato dall'utente).
   Disegnano una volta sola e poi cambiano solo testi e attributi, così le transizioni CSS restano fluide. */
const VIEWS={auto:"Secondo lo stile",numero:"Solo numero",barra:"Numero e barra",arco:"Arco",grafico:"Grafico",lancetta:"Colonnina"};
const TINTS={auto:"Automatico",acc:"Tema",g:"Verde",b:"Blu",y:"Giallo",o:"Arancio",r:"Rosso",p:"Viola"};
const tint=(c,d)=>isHex(c)?c:c&&c!=="auto"&&TINTS[c]?"var(--"+c+")":d?"var(--"+d+")":"var(--acc)";
const arcD=(cx,cy,r,a,b)=>{const p=t=>(cx+r*Math.cos(t)).toFixed(2)+" "+(cy+r*Math.sin(t)).toFixed(2);return`M${p(a)}A${r} ${r} 0 ${b-a>Math.PI?1:0} 1 ${p(b)}`};
/* arco graduato: pathLength=100, quindi il riempimento è una percentuale */
const arcG=(cx,cy,r,w,a,b)=>`<path class="ar0" d="${arcD(cx,cy,r,a,b)}" stroke-width="${w}"/><path class="ar1" d="${arcD(cx,cy,r,a,b)}" stroke-width="${w}" pathLength="100" stroke-dasharray="0 200"/>`;
const setArc=(p,f)=>p.setAttribute("stroke-dasharray",(f*100).toFixed(1)+" 200");
const stateOf=(o,g,v)=>typeof v!=="number"?"":(o.hi!=null&&v>o.hi)||(o.hi==null&&g.lim&&v>g.lim[1])?"alto":(o.lo!=null&&v<o.lo)?"basso":"";
W.dato=(o,size)=>{o=o||{};const gs=(o.sig||[]).map(sig).filter(Boolean),many=gs.length>1,g=gs[0],sub=o.sub?sig(o.sub):null,st=styleNow();
 const need=[...new Set([...gs,sub].filter(Boolean).flatMap(x=>x.need))],always=gs.some(x=>!x.need.length);
 const root=h("section",{class:"card t"+(o.clear?" clear":"")});if(!g)return{root,need:["-"],update(){}};
 const lab=h("div",{class:"k"},g.icon&&!many&&!o.title?ico(g.icon):null,o.title||(many?"":g.short));
 if(many){const rows=gs.map(x=>{const b=h("b",{class:"num"}),s=h("span",null,x.short);return{x,b,s,el:h("div",{class:"mr"},s,b)}});root.classList.add("many");if(o.title)root.append(lab);root.append(h("div",{class:"mrs"},...rows.map(r=>r.el)));
  return{root,need,always,update(){for(const r of rows){const v=r.x.get(),bad=stateOf(o,r.x,v);setHTML(r.b,v==null?NDH:typeof v==="number"?valHTML(v,r.x.unit,o.dec??r.x.dec):esc(v));r.el.classList.toggle("warn",!!bad);r.el.classList.toggle("na",!r.x.ok())}}}}
 const min=o.min??g.min,max=o.max??g.max,range=!g.txt&&min!=null&&max!=null&&max>min;let view=o.view&&o.view!=="auto"?o.view:range&&(g.unit==="%"||g.id.startsWith("@lv_")||g.id==="soc")?(st==="quadrante"&&size!=="S"?"arco":"barra"):"numero";if(!range&&view!=="grafico")view="numero";if(g.txt)view="numero";
 const col=tint(o.color,o.color?null:g.color),val=h("div",{class:"v num"}),sb=h("div",{class:"s"}),two=g.unit==="%"&&(g.id==="soc"||g.id==="soc12")&&!o.color;root.style.setProperty("--c",col);root.classList.add("v-"+view);
 let fill=null,arc=null,cv=null,col2=null;const buf=[];let bt=0;
 if(view==="arco"){const s=svg(200,122,arcG(100,104,84,14,Math.PI,Math.PI*2),"arc");arc=s.querySelector(".ar1");root.append(lab,h("div",{class:"arcw"},s,val),sb)}
 else if(view==="lancetta"){fill=h("i");root.append(lab,h("div",{class:"colw"},h("div",{class:"col"},fill),val),sb);col2=1}
 else{root.append(lab,val);if(view==="barra"){fill=h("i");root.append(h("div",{class:"lv"},fill))}if(view==="grafico"){cv=h("canvas",{class:"graph",width:320,height:90,"aria-hidden":"true"});root.append(cv)}root.append(sb)}
 return{root,need,always,update(){const v=g.get(),bad=stateOf(o,g,v),f=range&&typeof v==="number"?clamp((v-min)/(max-min),0,1):0;
  setHTML(val,v==null?(g.na&&g.na()?"–":NDH):typeof v==="number"?valHTML(v,g.unit,o.dec??g.dec):esc(v));root.classList.toggle("warn",!!bad);
  if(two&&typeof v==="number")root.style.setProperty("--c",battColor(v));if(fill)fill.style[col2?"height":"width"]=(f*100).toFixed(1)+"%";if(arc)setArc(arc,f);
  if(cv&&typeof v==="number"&&T()-bt>=400){bt=T();buf.push(v);if(buf.length>150)buf.shift();graphDraw(cv,buf,getComputedStyle(root).getPropertyValue("--c")||"#4da3ff")}
  const sv=sub?sub.get():null;setTxt(sb,bad?(bad==="alto"?"sopra il limite":"sotto il limite"):sub&&sv!=null?subText(sub,sv):v==null&&g.na?g.na():g.exp?"da verificare":"")}}};
const subText=(s,v)=>s.id.startsWith("@km_")?"circa "+q(v,"km",0):s.id==="@hvP"?(v>.3?"in uso "+q(v,"kW",1):v<-.3?"in carica "+q(-v,"kW",1):"a riposo"):s.short.toLowerCase()+" "+(typeof v==="number"?q(v,s.unit,s.dec):v);
function graphDraw(cv,a,color){const x=cv.getContext&&cv.getContext("2d");if(!x)return;const w=cv.width,hh=cv.height;x.clearRect(0,0,w,hh);if(a.length<2)return;let mn=Math.min(...a),mx=Math.max(...a);if(mx-mn<1e-6){mx+=1;mn-=1}
 const X=i=>i*w/(a.length-1),Y=v=>hh-6-(v-mn)/(mx-mn)*(hh-12);x.beginPath();a.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle=color.trim();x.lineWidth=4;x.lineJoin="round";x.stroke()}

/* marcia e modo guida in una riga, solo se l'auto li dà */
const gearText=()=>{const t=k=>{const s=Veh.S[k],v=V(k);return s&&v!=null&&Veh.has(k)?(s.enum?s.enum[v]||"":String(v)):""},g=t("gear"),a=t("gear_a");return[g&&/^[A-Z]$/.test(g)&&a&&a!=="0"&&g!=="R"&&g!=="P"&&g!=="N"?g+a:g||(a==="0"?"N":a),t("mode")].filter(Boolean).join(" · ")};
const driveKind=()=>{const F=engFlows();return F.rpm==null?["","",""]:F.ev?["Elettrico","bolt","y"]:F.iceOn?[F.ft.name,F.ft.icon,F.ft.color]:["Motore spento","",""]};
W.speed=(o,size)=>{o=o||{};const st=styleNow(),num=h("span",{class:"n num"},"–"),unit=h("small"),en=h("span",{class:"en"}),ge=h("span",{class:"ge"}),root=h("section",{class:"card spd sp-"+st+(o.clear?" clear":"")});let arc=null,tape=null,ticks=null,topU="",tapeU="";
 const top=()=>{const vm=Math.max(160,Veh.p.vmax||180);return uOf("speed")==="mph"?Math.ceil(vm*MI/20)*20:Math.ceil(vm/20)*20};
 if(st==="quadrante"){const s=svg(340,306,"","dial");s.innerHTML=arcG(170,170,150,16,Math.PI*.8,Math.PI*2.2)+'<g class="tk"></g>';arc=s.querySelector(".ar1");ticks=s.querySelector(".tk");root.append(h("div",{class:"dialw"},s,h("div",{class:"dn"},num,unit)),h("div",{class:"sr"},en,ge))}
 else if(st==="nastro"){tape=svg(346,74,'<g class="tp"></g><path class="ptr" d="M173 55l-11 19h22z"/>',"tape");root.append(h("div",{class:"sr"},en,ge),h("div",{class:"bn"},num),unit,tape)}
 else root.append(h("div",{class:"sr"},en,ge),h("div",{class:"bn"},num,unit));
 return{root,need:["speed"],update(){const v=V("speed"),x=cv(v,"km/h")[0],k=driveKind(),u=uOf("speed");setTxt(num,fmt(x,0));setTxt(unit,u);root.style.setProperty("--c",o.color&&o.color!=="auto"?tint(o.color):k[2]?"var(--"+k[2]+")":"var(--mut)");root.classList.toggle("lit",!!k[2]);
  setHTML(en,(k[1]?icoHTML(k[1])+" ":"")+esc(k[0]));setTxt(ge,gearText());
  if(arc){const m=top();setArc(arc,x==null?0:clamp(x/m,0,1));if(topU!==m+u){topU=m+u;let s="";for(let i=0;i<=m;i+=10){const big=i%(m>180?40:m>100?30:20)===0,a=Math.PI*.8+Math.PI*1.4*i/m,p=r=>(170+r*Math.cos(a)).toFixed(1)+" "+(170+r*Math.sin(a)).toFixed(1);s+=`<path d="M${p(127)}L${p(big?111:119)}" stroke-width="${big?3:1.5}"/>`;if(big)s+=`<text x="${(170+93*Math.cos(a)).toFixed(1)}" y="${(176+93*Math.sin(a)).toFixed(1)}">${i}</text>`}ticks.innerHTML=s}}
  if(tape){const g=tape.firstChild;if(tapeU!==u){tapeU=u;let s="";for(let i=0;i<=260;i+=2){const b=i%10===0;s+=`<path d="M${i*4.1} 0V${b?26:13}" stroke-width="${b?2.5:1.5}"${b?"":' class="mn"'}/>`;if(b)s+=`<text x="${i*4.1}" y="50">${i}</text>`}g.innerHTML=s}g.style.transform="translateX("+(173-(x||0)*4.1).toFixed(1)+"px)"}}}};
