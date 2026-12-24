"use strict";
/* Auto Dash · aspetto: stile, tema, colori, trasparenza. Tutto in U.look, per utente.
   I widget non sanno quale stile è attivo: leggono le variabili CSS e, dove il disegno cambia, chiamano styleNow(). */
const STYLES={vetro:{name:"Vetro",note:"vetro traslucido, barra che galleggia"},tessere:{name:"Tessere",note:"schede colorate, numeri grandi"},quadrante:{name:"Quadrante",note:"come un cruscotto, con archi"},nastro:{name:"Nastro",note:"nero, numeri enormi, righe"}};
const ACCENTS=["#4da3ff","#34d058","#ffd23f","#ff9d5c","#ff5d52","#e879c7","#a78bfa","#2dd4bf"];
const BACKS={tinta:"Tinta unita",sfumatura:"Sfumatura",alone:"Alone dal basso"};
const LOOK0={style:"vetro",accent:"",alpha:100,back:"tinta",scale:100,radius:22,solid:false};
/* forme più tonde nel Vetro, se l'utente non ha scelto l'arrotondamento */
const RADIUS={vetro:28};
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c||"");
const lookOf=k=>{const v=U.look&&U.look[k],d=k==="radius"&&RADIUS[styleNow()]||LOOK0[k];if(k==="solid")return v===true;if(k==="style")return STYLES[v]?v:d;if(k==="back")return BACKS[v]?v:d;if(k==="accent")return isHex(v)?v:"";return typeof v==="number"&&isFinite(v)?clamp(v,...{alpha:[0,100],scale:[90,130],radius:[0,32]}[k]):d};
const styleNow=()=>lookOf("style");
const lum=c=>{const[r,g,b]=hex2(c).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const onColor=c=>lum(c)>.24?"#0b0e11":"#ffffff";
const media=q=>!!(window.matchMedia&&window.matchMedia(q).matches);
const isDark=()=>!(U.theme==="light"||((U.theme||"auto")==="auto"&&media("(prefers-color-scheme: light)")));
/* Vetro pieno: scelto dall'utente, chiesto dal sistema (Safari non dice "riduci trasparenza", ma dice "aumenta contrasto") o sfocatura assente */
const SOLID_MEDIA=["(prefers-reduced-transparency: reduce)","(prefers-contrast: more)"];
const solidNow=()=>lookOf("solid")||SOLID_MEDIA.some(media)||!!(window.CSS&&CSS.supports&&!CSS.supports("backdrop-filter","blur(1px)")&&!CSS.supports("-webkit-backdrop-filter","blur(1px)"));
function applyTheme(){const r=document.documentElement,a=lookOf("accent"),s=r.style;r.setAttribute("data-theme",U.theme||"auto");r.setAttribute("data-style",styleNow());r.setAttribute("data-back",lookOf("back"));r.toggleAttribute("data-solid",styleNow()==="vetro"&&solidNow());
 if(a){s.setProperty("--acc",a);s.setProperty("--onacc",onColor(a))}else{s.removeProperty("--acc");s.removeProperty("--onacc")}
 s.setProperty("--ca",lookOf("alpha")+"%");s.setProperty("--fs",String(lookOf("scale")/100));s.setProperty("--rad",lookOf("radius")+"px");
 document.querySelector('meta[name="theme-color"]').setAttribute("content",isDark()?({nastro:"#000000",vetro:"#07090d"}[styleNow()]||"#090b0d"):styleNow()==="vetro"?"#e9edf3":"#e9ecef")}
