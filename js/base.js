"use strict";
/* Auto Dash · util, archivio locale, messaggi */
/* ---------- util ---------- */
const $=(q,r=document)=>r.querySelector(q);
const h=(tag,a,...kids)=>{a=a||{};const e=document.createElement(tag);for(const[k,v]of Object.entries(a)){if(k==="class")e.className=v;else if(k==="html")e.innerHTML=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?"":v)}for(const c of kids.flat()){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c))}return e};
const VER="0.14a";
/* l'app si è trasferita: il vecchio sito lo segnala (solo quello: i fork su altri github.io non mostrano nulla) */
const OLD_HOST="bartolomeo902.github.io";
const NEW_SITE="https://auto-dash.bartolomeo902.workers.dev/";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sg16=(a,b)=>{let v=a*256+b;return v>=32768?v-65536:v};
const NS="http://www.w3.org/2000/svg";
const svg=(w,hh,inner,cls)=>{const s=document.createElementNS(NS,"svg");s.setAttribute("viewBox",`0 0 ${w} ${hh}`);s.setAttribute("width",w);s.setAttribute("height",hh);if(cls)s.setAttribute("class",cls);s.innerHTML=inner||"";return s};
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
/* lsSet risponde false se non ha potuto salvare (memoria piena o negata) e lo dice a schermo */
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){dlog("salvataggio "+k+": "+e.message);if(!(T()-(lsSet._t||0)<60000)){lsSet._t=T();toast("Memoria del telefono piena o non disponibile: ultimo salvataggio non riuscito. Esporta e poi elimina i viaggi vecchi.",8000)}return false}};
/* a blocchi: con molti dati un'unica chiamata supera il limite di argomenti del browser */
const b64=u8=>{let s="";for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode(...u8.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const T=()=>Date.now();
const LOG=[];function dlog(m){LOG.push(new Date().toLocaleTimeString("it-IT")+" "+m);if(LOG.length>80)LOG.shift();const e=$("#dbg");if(e)e.textContent=LOG.join("\n")}
/* come append, ma salta null e false (append scriverebbe «null» sullo schermo) */
const addTo=(el,...k)=>el.append(...k.filter(x=>x!=null&&x!==false));
/* come replaceChildren, ma chi usa la tastiera o il lettore di schermo resta sulla stessa voce invece di tornare all'inizio */
const swap=(box,...k)=>{const L=()=>[...box.querySelectorAll("button,input,select")],a=document.activeElement,i=a&&box.contains(a)?L().indexOf(a):-1;box.replaceChildren(...k);if(i<0)return;const t=box.contains(a)?a:L()[i];if(t)t.focus({preventScroll:true})};
function toast(msg,ms=3200,action){const t=$("#toast");t.replaceChildren(msg,action?h("button",{class:"ghost",onclick:()=>{t.classList.add("hidden");action.fn()}},action.label):"");t.classList.remove("hidden");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.add("hidden"),ms)}
function setStatus(s){$("#stat").textContent=s;dlog(s)}
window.addEventListener("error",e=>setStatus("errore JS: "+e.message));
window.addEventListener("unhandledrejection",e=>setStatus("errore: "+(e.reason&&e.reason.message||e.reason||"rifiutato")));
