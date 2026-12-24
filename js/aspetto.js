"use strict";
/* Auto Dash · aspetto: stile, tema, colori, trasparenza. Tutto in U.look, per utente.
   I widget non sanno quale stile è attivo: leggono le variabili CSS e, dove il disegno cambia, chiamano styleNow(). */
const STYLES={vetro:{name:"Vetro",note:"vetro traslucido, barra che galleggia"},tessere:{name:"Tessere",note:"schede colorate, numeri grandi"},quadrante:{name:"Quadrante",note:"come un cruscotto, con archi"},nastro:{name:"Nastro",note:"nero, numeri enormi, righe"}};
const ACCENTS=["#4da3ff","#34d058","#ffd23f","#ff9d5c","#ff5d52","#e879c7","#a78bfa","#2dd4bf"];
const BACKS={tinta:"Tinta unita",sfumatura:"Sfumatura",alone:"Alone dal basso"};
const LOOK0={style:"vetro",accent:"",alpha:100,back:"tinta",scale:100,radius:22,solid:false,vetro:false,tint:false,glass:50};
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c||"");
const lookOf=k=>{const v=U.look&&U.look[k],d=k==="radius"&&glassNow()?28:LOOK0[k];if(typeof d==="boolean")return v===true;if(k==="style")return STYLES[v]?v:d;if(k==="back")return BACKS[v]?v:d;if(k==="accent")return isHex(v)?v:"";return typeof v==="number"&&isFinite(v)?clamp(v,...{alpha:[0,100],scale:[90,130],radius:[0,32],glass:[0,100]}[k]):d};
const styleNow=()=>lookOf("style");
/* effetto vetro: fa parte dello stile Vetro, negli altri si accende a parte (U.look.vetro). Con il vetro gli angoli di partenza sono più tondi */
const glassNow=()=>styleNow()==="vetro"||lookOf("vetro");
const lum=c=>{const[r,g,b]=hex2(c).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const onColor=c=>lum(c)>.24?"#0b0e11":"#ffffff";
const media=q=>!!(window.matchMedia&&window.matchMedia(q).matches);
const isDark=()=>!(U.theme==="light"||((U.theme||"auto")==="auto"&&media("(prefers-color-scheme: light)")));
/* Vetro pieno: scelto dall'utente, chiesto dal sistema (Safari non dice "riduci trasparenza", ma dice "aumenta contrasto") o sfocatura assente */
const SOLID_MEDIA=["(prefers-reduced-transparency: reduce)","(prefers-contrast: more)"];
const solidNow=()=>lookOf("solid")||SOLID_MEDIA.some(media)||!!(window.CSS&&CSS.supports&&!CSS.supports("backdrop-filter","blur(1px)")&&!CSS.supports("-webkit-backdrop-filter","blur(1px)"));
/* colore per sfondo e tinta del vetro: scurito nel tema scuro, schiarito nel chiaro, finché il testo sopra resta leggibile */
const toward=(c,end,ok)=>{let x=c;for(let k=.04;k<1&&!ok(lum(x));k+=.04)x="#"+hex2(c).map(n=>Math.round(n+(end-n)*k).toString(16).padStart(2,"0")).join("");return x};
const wallOf=(c,dark)=>toward(c,dark?0:255,l=>dark?l<=.27:l>=.12);
/* il contrario: colore principale usato per scrivere (voce scelta, marcia nel Nastro, contorno del fuoco) */
const inkOf=(c,dark)=>toward(c,dark?255:0,l=>dark?l>=.34:l<=.08);
function applyTheme(){const r=document.documentElement,a=lookOf("accent"),s=r.style;r.setAttribute("data-theme",U.theme||"auto");r.setAttribute("data-style",styleNow());r.setAttribute("data-back",lookOf("back"));const gl=glassNow(),g=lookOf("glass");r.toggleAttribute("data-glass",gl);r.toggleAttribute("data-tint",gl&&lookOf("tint"));r.toggleAttribute("data-solid",gl&&solidNow());
 s.setProperty("--k0",String(Math.max(0,50-g)/50));s.setProperty("--k1",String(Math.max(0,g-50)/50));
 if(a){s.setProperty("--acc",a);s.setProperty("--onacc",onColor(a))}else{s.removeProperty("--acc");s.removeProperty("--onacc")}
 s.setProperty("--ca",lookOf("alpha")+"%");s.setProperty("--fs",String(lookOf("scale")/100));s.setProperty("--rad",lookOf("radius")+"px");
 s.removeProperty("--wall");s.removeProperty("--acct");
 {const c=a||(gl?getComputedStyle(r).getPropertyValue("--acc").trim():"");if(isHex(c)){s.setProperty("--acct",inkOf(c,isDark()));if(gl)s.setProperty("--wall",wallOf(c,isDark()))}}
 document.querySelector('meta[name="theme-color"]').setAttribute("content",isDark()?(styleNow()==="nastro"?"#000000":gl?"#07090d":"#090b0d"):gl?"#e9edf3":"#e9ecef")}
