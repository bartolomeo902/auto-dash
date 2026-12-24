"use strict";
/* Auto Dash · comandi permessi, formule, controllo dei profili */
/* ---------- sicurezza: comandi di sola lettura, formule senza eval, controllo dei profili importati ---------- */
/* Elenco dei comandi permessi, non di quelli vietati: tutto passa da ELM.raw, quindi nulla di diverso arriva all'auto.
   Servizi di sola lettura: 01 02 03 07 09 0A 19 21 22. Gli AT sono solo quelli che regolano l'adattatore
   (niente ATCAF0 e ATPP: con quelli si potrebbero comporre messaggi liberi o cambiare l'adattatore). */
const Safe={
 HEX:/^(?:01|02|03|07|09|0A|19|21|22)[0-9A-F]{0,24}$/,
 AT:/^AT(?:Z|WS|D|I|@1|RV|DP|DPN|PC|AL|NL|AR|E[01]|L[01]|H[01]|S[01]|AT[012]|SP[0-9A-C]|SPA[0-9A-C]|ST[0-9A-F]{2}|SH(?:[0-9A-F]{3}|[0-9A-F]{6}|[0-9A-F]{8})|CRA(?:[0-9A-FX]{3}|[0-9A-FX]{8})?|CP[0-9A-F]{2}|FCSH(?:[0-9A-F]{3}|[0-9A-F]{8})|FCSD[0-9A-F]{2,10}|FCSM[012])$/,
 norm:c=>String(c==null?"":c).replace(/ /g,"").toUpperCase(),
 ok(c){c=Safe.norm(c);return Safe.HEX.test(c)||Safe.AT.test(c)}};
/* Formule dei sensori: piccolo valutatore con la sintassi già usata nei profili (d[n], d.length, sg16, Math.*, operatori, ?:, null, {V:..,I:..}).
   Non esegue JavaScript: un profilo importato può solo fare conti sui byte ricevuti. */
const Formula={
 FN:{min:Math.min,max:Math.max,abs:Math.abs,round:Math.round,floor:Math.floor,ceil:Math.ceil,sqrt:Math.sqrt,pow:Math.pow,log:Math.log,exp:Math.exp},
 BIN:{"||":[1,(a,b)=>e=>a(e)||b(e)],"&&":[2,(a,b)=>e=>a(e)&&b(e)],"|":[3,(a,b)=>e=>a(e)|b(e)],"^":[4,(a,b)=>e=>a(e)^b(e)],"&":[5,(a,b)=>e=>a(e)&b(e)],
  "==":[6,(a,b)=>e=>a(e)==b(e)],"!=":[6,(a,b)=>e=>a(e)!=b(e)],"===":[6,(a,b)=>e=>a(e)===b(e)],"!==":[6,(a,b)=>e=>a(e)!==b(e)],
  "<":[7,(a,b)=>e=>a(e)<b(e)],">":[7,(a,b)=>e=>a(e)>b(e)],"<=":[7,(a,b)=>e=>a(e)<=b(e)],">=":[7,(a,b)=>e=>a(e)>=b(e)],
  "<<":[8,(a,b)=>e=>a(e)<<b(e)],">>":[8,(a,b)=>e=>a(e)>>b(e)],">>>":[8,(a,b)=>e=>a(e)>>>b(e)],"+":[9,(a,b)=>e=>a(e)+b(e)],"-":[9,(a,b)=>e=>a(e)-b(e)],
  "*":[10,(a,b)=>e=>a(e)*b(e)],"/":[10,(a,b)=>e=>a(e)/b(e)],"%":[10,(a,b)=>e=>a(e)%b(e)]},
 tokens(src){const re=/\s*(?:(0x[0-9a-f]+|\d+(?:\.\d+)?|\.\d+)|"([\w +\-/°.]{0,16})"|([A-Za-z]\w*)|(===|!==|==|!=|<=|>=|<<|>>>|>>|&&|\|\||[-+*\/%&|^~!<>?:()[\]{},.]))/iy,o=[];
  src=src.trim();while(re.lastIndex<src.length){const at=re.lastIndex,m=re.exec(src);if(!m)throw new Error("simbolo non ammesso vicino a «"+src.slice(at,at+12)+"»");
   o.push(m[1]!==undefined?{t:"n",v:Number(m[1])}:m[2]!==undefined?{t:"s",v:m[2]}:m[3]!==undefined?{t:"i",v:m[3]}:{t:"o",v:m[4]})}return o},
 compile(src){src=String(src);if(src.length>400)throw new Error("formula troppo lunga");const k=Formula.tokens(src);let i=0,deep=0;
  const is=v=>i<k.length&&k[i].t==="o"&&k[i].v===v,eat=v=>{if(!is(v))throw new Error("manca «"+v+"»");i++};
  const list=()=>{const a=[];eat("(");if(!is(")"))for(;;){a.push(expr());if(!is(","))break;i++}eat(")");return a};
  const prim=()=>{const x=k[i];if(!x)throw new Error("formula incompleta");
   if(x.t==="n"||x.t==="s"){i++;return()=>x.v}
   if(x.t==="i"){i++;if(x.v==="null")return()=>null;if(x.v==="true")return()=>true;if(x.v==="false")return()=>false;
    if(x.v==="d"){if(is("[")){i++;const n=expr();eat("]");return e=>{const j=n(e);return Number.isInteger(j)?e[j]:undefined}}eat(".");if(k[i]&&k[i].v==="length"){i++;return e=>e.length}throw new Error("dopo d serve [n] o .length")}
    if(x.v==="sg16"){const a=list();if(a.length!==2)throw new Error("sg16 vuole due valori");return e=>sg16(a[0](e),a[1](e))}
    let n=x.v;if(n==="Math"){eat(".");n=k[i]&&k[i].t==="i"?k[i++].v:""}
    if(!Object.prototype.hasOwnProperty.call(Formula.FN,n))throw new Error("nome non ammesso: "+(n||x.v));const f=Formula.FN[n],a=list();return e=>f(...a.map(g=>g(e)))}
   if(x.v==="("){i++;const a=expr();eat(")");return a}
   if(x.v==="{"){i++;const a=[];for(;;){const n=k[i++];if(!n||n.t!=="i")throw new Error("nome del campo mancante");eat(":");a.push([n.v,expr()]);if(!is(","))break;i++}eat("}");return e=>Object.fromEntries(a.map(([n,g])=>[n,g(e)]))}
   throw new Error("«"+x.v+"» fuori posto")};
  const un=()=>{if(++deep>60)throw new Error("formula troppo annidata");try{const x=k[i];if(x&&x.t==="o"&&"-+!~".includes(x.v)){i++;const a=un();return x.v==="-"?e=>-a(e):x.v==="+"?e=>+a(e):x.v==="!"?e=>!a(e):e=>~a(e)}return prim()}finally{deep--}};
  const bin=p=>{let a=un();for(;;){const o=k[i]&&k[i].t==="o"&&Formula.BIN[k[i].v];if(!o||o[0]<p)return a;i++;a=o[1](a,bin(o[0]+1))}};
  const expr=()=>{if(++deep>60)throw new Error("formula troppo annidata");try{const c=bin(1);if(!is("?"))return c;i++;const a=expr();eat(":");const b=expr();return e=>c(e)?a(e):b(e)}finally{deep--}};
  const f=expr();if(i<k.length)throw new Error("testo in più: «"+k[i].v+"»");return f}};
/* Controllo di un profilo non di fabbrica: errori in chiaro, oppure niente se va bene */
function checkProfile(p){const bad=m=>{throw new Error(m)};
 if(!p||typeof p!=="object"||!p.id||!p.name||!Array.isArray(p.sensors)||!p.ecus||typeof p.ecus!=="object")bad("Servono id, name, ecus e sensors");
 if(!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(p.id))bad("id del profilo: solo lettere, numeri, - e _");
 if(JSON.stringify(p).length>200000||p.sensors.length>400)bad("Profilo troppo grande");
 (function walk(o,key){if(typeof o==="string"){if(key!=="f"&&/[<>"&]/.test(o))bad("Caratteri non ammessi (< > \" &) in «"+key+"»")}else if(o&&typeof o==="object")for(const k of Object.keys(o)){if(!Array.isArray(o)&&/[<>"&]/.test(k))bad("Nome di campo non ammesso");walk(o[k],Array.isArray(o)?key:k)}})(p,"");
 if(p.proto!=null&&!/^[0-9A-C]$/i.test(p.proto))bad("proto deve essere una cifra da 0 a C");
 for(const[k,e]of Object.entries(p.ecus)){if(!e||(e.h!=null&&!/^([0-9A-F]{3}|[0-9A-F]{6}|[0-9A-F]{8})$/i.test(e.h))||!/^(\*|[0-9A-F]{3,8})$/i.test(e.r||"")||(e.p!=null&&!/^[0-9A-C]$/i.test(e.p)))bad("Centralina "+k+": indirizzi non validi")}
 for(const s of p.sensors){if(!s||!/^[a-z][a-z0-9_]{0,31}$/i.test(s.id||""))bad("Sensore con id non valido");if(!s.cmd)continue;
  if(!Safe.HEX.test(Safe.norm(s.cmd)))bad("Sensore "+s.id+": «"+String(s.cmd).slice(0,24)+"» non è un comando di sola lettura (ammessi 01 02 03 07 09 0A 19 21 22)");
  if(!Object.prototype.hasOwnProperty.call(p.ecus,s.ecu))bad("Sensore "+s.id+": centralina «"+s.ecu+"» non definita");
  try{Formula.compile(s.f)}catch(e){bad("Sensore "+s.id+": "+e.message)}}
 return p}
