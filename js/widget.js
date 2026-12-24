"use strict";
/* Auto Dash · disegni e widget */
/* ---------- widget ---------- */
const TH=[
 {id:"cool",name:"Acqua",min:0,max:130,a:75,b:100,hot:108},
 {id:"oil",name:"Olio",min:0,max:150,a:80,b:115,hot:130},
 {id:"t48",name:"Batt.",min:0,max:60,a:12,b:40,hot:50},
 {id:"iat",name:"Aspir.",min:-20,max:90,a:5,b:45,hot:65},
 {id:"amb",name:"Esterna",min:-15,max:45,a:3,b:28,hot:36},
];
const tStops=c=>[[c.min,"#3b82f6"],[c.a,"#3b82f6"],[c.a+(c.b-c.a)*.12,"#34d058"],[c.b,"#34d058"],[c.b+(c.hot-c.b)*.4,"#facc15"],[c.b+(c.hot-c.b)*.75,"#fb923c"],[c.hot,"#ef4444"],[c.max,"#dc2626"]];
const tState=(c,v)=>v==null?["–",""]:v<c.a?["bassa","b"]:v<=c.b?["ideale","g"]:v<c.hot?["alta","o"]:["critica","r"];
const zbarHTML=(c,v)=>{const R=c.max-c.min,p=x=>(x-c.min)/R*100;const m=v==null?null:clamp(p(v),0,100);
 return`<div class="zbar"><div class="zb"><i style="width:${p(c.a)}%;background:#3b82f6"></i><i style="width:${p(c.b)-p(c.a)}%;background:#34d058"></i><i style="width:${p(c.hot)-p(c.b)}%;background:linear-gradient(90deg,#facc15,#fb923c)"></i><i style="width:${100-p(c.hot)}%;background:#ef4444"></i></div>${m==null?"":`<span class="mk" style="left:${m}%"></span>`}</div>`};
const hex2=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function colorAt(v,st){if(v<=st[0][0])return st[0][1];if(v>=st[st.length-1][0])return st[st.length-1][1];for(let i=0;i<st.length-1;i++){const[a,ca]=st[i],[b,cb]=st[i+1];if(v>=a&&v<=b){const f=(v-a)/(b-a),A=hex2(ca),B=hex2(cb);return"rgb("+A.map((x,k)=>Math.round(x+(B[k]-x)*f)).join(",")+")"}}}
const any=(...ids)=>ids.some(i=>Veh.has(i));
const V=id=>Live.v[id];
const setHTML=(el,html)=>{if(el._h!==html){el._h=html;el.innerHTML=html}};
const setTxt=(el,t)=>{if(el.textContent!==t)el.textContent=t};
const valHTML=(x,unit,d=0)=>`${fmt(x,d)}<small>${unit||""}</small>`;

function arcSVG(box,val,min,max,color,w,hh,rad,th){
 const cx=w/2,cy=hh-14,a0=Math.PI,a1=Math.PI*2;const f=clamp((val-min)/(max-min||1),0,1);
 const pt=a=>[cx+rad*Math.cos(a),cy+rad*Math.sin(a)];const[x0,y0]=pt(a0),[x1,y1]=pt(a1),[xv,yv]=pt(a0+(a1-a0)*f);
 box.innerHTML=`<path d="M${x0} ${y0}A${rad} ${rad} 0 0 1 ${x1} ${y1}" stroke="var(--card2)" stroke-width="${th}" fill="none" stroke-linecap="round"/>`+(f>.005?`<path d="M${x0} ${y0}A${rad} ${rad} 0 0 1 ${xv} ${yv}" stroke="${color}" stroke-width="${th}" fill="none" stroke-linecap="round"/>`:"")}
function thermoSVG(val,min,max,st){const f=val==null?0:clamp((val-min)/(max-min),0,1);const col=val==null?"var(--line)":colorAt(val,st);const H=76,y=6+H*(1-f);
 return`<svg width="40" height="118" viewBox="0 0 40 118"><rect x="14" y="6" width="12" height="${H}" rx="6" fill="var(--card2)" stroke="var(--line)"/><circle cx="20" cy="94" r="13" fill="${col}"/><rect x="16" y="${y}" width="8" height="${6+H-y+8}" rx="4" fill="${col}"/>${[.25,.5,.75].map(t=>`<line x1="28" x2="33" y1="${6+H*(1-t)}" y2="${6+H*(1-t)}" stroke="var(--line)"/>`).join("")}</svg>`}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* Colore del mercurio dalla temperatura assoluta (arrotondata): gelo <=4, blu 5-20, azzurro 21-40, verde prato 41-65, verde pino 66-74, giallo 75-85, arancio 86-95, rosso 96-120, bordeaux >120 */
const tColor=v=>{const n=Math.round(v);return n<=4?"#e0f2fe":n<=20?"#2563eb":n<=40?"#38bdf8":n<=65?"#7ccf3a":n<=74?"#1f7a4d":n<=85?"#facc15":n<=95?"#fb923c":n<=120?"#ef4444":"#7f1d1d"};
function thermoSVG2(val,m,H,tw){
 const sz=m.smax-m.smin,f=val==null?0:clamp((val-m.smin)/sz,0,1),col=val==null?"var(--line)":tColor(val);
 const x=18,top=6,cx=x+tw/2,cy=top+H+14,y=top+H*(1-f),frost=val!=null&&Math.round(val)<=4;
 let s=`<svg width="${tw+44}" height="${H+46}" viewBox="0 0 ${tw+44} ${H+46}" role="img" aria-label="temperatura ${val==null?"non disponibile":Math.round(val)+" gradi"}">`;
 s+=`<rect x="${x}" y="${top}" width="${tw}" height="${H}" rx="${tw/2}" fill="var(--card2)" stroke="var(--line)"/>`;
 s+=`<circle class="bulb" cx="${cx}" cy="${cy}" r="${tw*.95}" fill="${col}" stroke="${frost?"#7dd3fc":"none"}" stroke-width="2"/>`;
 s+=`<rect class="hg" x="${x+tw*.22}" y="${y}" width="${tw*.56}" height="${top+H-y+8}" rx="${tw*.28}" fill="${col}"/>`;
 if(m.lim)m.lim.forEach(L=>{if(L<m.smin||L>m.smax)return;const yy=top+H*(1-(L-m.smin)/sz);s+=`<line class="lim" x1="${x+1.5}" x2="${x+tw-1.5}" y1="${yy}" y2="${yy}" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round"/><text x="${x+tw+4}" y="${yy+3}" font-size="9" font-weight="700" fill="var(--mut)">${L}</text>`});
 if(frost)s+=`<g class="snow" transform="translate(${cx-9},${cy-9}) scale(.75)" stroke="#0c4a6e" fill="none" stroke-width="2.2" stroke-linecap="round">${IC.snow}</g>`;
 return s+"</svg>"}
const tStatus=(m,v)=>v==null||!m.lim?["",""]:v<m.lim[0]?["sotto min","b"]:v>m.lim[1]?["sopra max","r"]:["nei limiti",""];
const TLEG=[["gelo ≤4","#e0f2fe"],["5–20","#2563eb"],["21–40","#38bdf8"],["41–65","#7ccf3a"],["66–74","#1f7a4d"],["75–85","#facc15"],["86–95","#fb923c"],["96–120","#ef4444"],[">120","#7f1d1d"]];
const tempWidget=primary=>()=>{const ids=Object.values(Veh.S).filter(s=>s.temp&&!!s.temp.p===primary).map(s=>s.id);const box=h("div",{class:"tgrid"});
 const leg=primary?h("div",{class:"legend"},...TLEG.map(([t,c])=>h("span",null,h("i",{style:"background:"+c}),t)),h("span",null,"· lineette nella colonnina = minimo e massimo consentiti")):null;
 const root=h("section",{class:"card cAll"},h("div",{class:"lab",style:"margin-bottom:6px"},primary?"Temperature principali":"Altre temperature del veicolo"),leg,box);
 return{root,need:ids,update(){box.innerHTML=ids.filter(i=>Veh.has(i)).map(id=>{const s=Veh.S[id],m=s.temp,v=V(id),[st,cls]=tStatus(m,v);return`<div class="tcol${primary?"":" sm"}">${thermoSVG2(v,m,primary?120:78,primary?16:12)}<b>${v==null?"<span class=\"nd\">n/d</span>":Math.round(v)+"°"}</b><em class="tstat" style="color:${cls==="b"?"var(--b)":cls==="r"?"var(--r)":"var(--mut)"}">${st||"&nbsp;"}</em>${esc(s.label)}</div>`}).join("")}}};
function battPbSVG(p,chg,txt){const x=p==null?0:clamp(p,0,100),col=p==null?"var(--line)":battColor(x),bx=14,by=34,bw=212,bh=92,iw=bw-14,ih=bh-14,fh=ih*x/100;
 let s=`<svg viewBox="0 0 240 140" style="width:100%;max-width:340px;height:auto" role="img" aria-label="batteria al piombo ${p==null?"non disponibile":Math.round(x)+" per cento"}">`;
 s+=`<rect x="46" y="20" width="36" height="16" rx="3" fill="#d33"/><rect x="158" y="20" width="36" height="16" rx="3" fill="var(--fg)"/><text x="64" y="16" text-anchor="middle" font-size="15" font-weight="800" fill="#d33">+</text><text x="176" y="16" text-anchor="middle" font-size="17" font-weight="800" fill="var(--fg)">−</text>`;
 s+=`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="9" fill="var(--card2)" stroke="var(--fg)" stroke-width="5"/>`;
 s+=`<rect class="bfill" x="${bx+7}" y="${(by+7+ih-fh).toFixed(1)}" width="${iw}" height="${fh.toFixed(1)}" rx="4" fill="${col}"/>`;
 for(let i=1;i<6;i++)s+=`<line x1="${(bx+7+iw*i/6).toFixed(1)}" x2="${(bx+7+iw*i/6).toFixed(1)}" y1="${by+7}" y2="${by+bh-7}" stroke="var(--bg)" stroke-width="2" opacity=".4"/>`;
 s+=`<rect x="${bx+bw/2-34}" y="${by+bh-17}" width="68" height="9" rx="3" fill="var(--bg)" opacity=".25"/>`;
 if(chg)s+=`<polygon class="bolt" points="44,64 32,92 42,92 37,116 58,84 48,84 54,64" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/>`;
 s+=`<text x="${bx+bw/2+(chg?14:0)}" y="${by+bh/2+11}" text-anchor="middle" font-size="36" font-weight="800" fill="var(--fg)" stroke="var(--bg)" stroke-width="5" paint-order="stroke">${txt}</text>`;
 return s+"</svg>"}
const battColor=p=>p>=60?"#34d058":p>=30?"#f5c518":p>=15?"#f59e0b":"#ef4444";
const batt12Pct=v=>clamp((v-11.8)/(12.7-11.8)*100,0,100);
function battSVG(p,chg,txt){const x=p==null?0:clamp(p,0,100),col=p==null?"var(--line)":battColor(x),bx=6,by=6,bw=206,bh=98,iw=bw-16;
 let s=`<svg viewBox="0 0 240 112" style="width:100%;max-width:340px;height:auto" role="img" aria-label="batteria ${p==null?"non disponibile":Math.round(x)+" per cento"}">`;
 s+=`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="16" fill="var(--card2)" stroke="var(--fg)" stroke-width="5"/><rect x="${bx+bw+3}" y="${by+bh/2-17}" width="15" height="34" rx="5" fill="var(--fg)"/>`;
 s+=`<rect class="bfill" x="${bx+8}" y="${by+8}" width="${(iw*x/100).toFixed(1)}" height="${bh-16}" rx="9" fill="${col}"/>`;
 for(let i=1;i<4;i++)s+=`<line x1="${bx+8+iw*i/4}" x2="${bx+8+iw*i/4}" y1="${by+8}" y2="${by+bh-8}" stroke="var(--bg)" stroke-width="2" opacity=".35"/>`;
 if(chg)s+=`<polygon class="bolt" points="48,28 34,60 46,60 40,86 62,50 50,50 56,28" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/>`;
 s+=`<text x="${bx+bw/2+(chg?16:0)}" y="${by+bh/2+13}" text-anchor="middle" font-size="38" font-weight="800" fill="var(--fg)" stroke="var(--bg)" stroke-width="5" paint-order="stroke">${txt}</text>`;
 return s+"</svg>"}
/* Sagome viste dall'alto: dimensioni reali (m) per profilo. drv: fwd | shaft (albero) | emotor (motore posteriore, senza albero) */
const CARS={"dacia-bigster-hg150":{L:4.57,W:1.81,wb:2.70,of:.92,style:"suv",rails:1,drv:"emotor"},
 "skoda-kamiq":{L:4.24,W:1.79,wb:2.65,of:.85,style:"suv",drv:"fwd"},
 "renault-clio-v":{L:4.05,W:1.80,wb:2.58,of:.84,style:"hatch",drv:"fwd"},
 "jeep-renegade":{L:4.24,W:1.81,wb:2.57,of:.84,style:"boxy",rails:1,drv:"shaft"},
 "volvo-xc90":{L:4.95,W:1.92,wb:2.98,of:.91,style:"wagon",rails:1,drv:"emotor"},
 "byd-atto2-dmi":{L:4.31,W:1.83,wb:2.62,of:.88,style:"suv",drv:"fwd"},
 "generic-obd2":{L:4.40,W:1.80,wb:2.65,of:.90,style:"hatch",drv:"fwd"}};
const SX=1.3,SY=.84;
function carGeom(p){const c=CARS[p&&p.id]||CARS["generic-obd2"],k=80,kx=k*SX,ky=k*SY,L=c.L*ky,W=c.W*kx,wb=c.wb*ky,hl=L/2,hw=W/2,yF=-hl+c.of*ky,yR=yF+wb;
 return{c,k,kx,ky,L,W,wb,hl,hw,yF,yR,xw:hw-.14*kx,ww:.235*kx,wh:.7*k*.95}}
const carBox=(g,px)=>`${(-(g.hw+px)).toFixed(1)} ${(-(g.hl+14)).toFixed(1)} ${(2*(g.hw+px)).toFixed(1)} ${(g.L+28).toFixed(1)}`;
function carBodySVG(g){const hl=g.hl,hw=g.hw,st=g.c.style,f=n=>n.toFixed(1),rf=hw*({boxy:.34,hatch:.6,wagon:.5}[st]||.52),rr=hw*({boxy:.34,hatch:.5,wagon:.42}[st]||.46);
 return `<path d="M${f(-hw+rf)} ${f(-hl)}H${f(hw-rf)}Q${f(hw)} ${f(-hl)} ${f(hw)} ${f(-hl+rf)}V${f(hl-rr)}Q${f(hw)} ${f(hl)} ${f(hw-rr)} ${f(hl)}H${f(-hw+rr)}Q${f(-hw)} ${f(hl)} ${f(-hw)} ${f(hl-rr)}V${f(-hl+rf)}Q${f(-hw)} ${f(-hl)} ${f(-hw+rf)} ${f(-hl)}Z" fill="var(--card)" stroke="var(--mut)" stroke-width="2.5"/>`}
const wheelXY=g=>({fl:[-g.xw,g.yF],fr:[g.xw,g.yF],rl:[-g.xw,g.yR],rr:[g.xw,g.yR]});
const wheelRect=(g,x,y,fill,stroke,sw)=>`<rect x="${(x-g.ww/2).toFixed(1)}" y="${(y-g.wh/2).toFixed(1)}" width="${g.ww.toFixed(1)}" height="${g.wh.toFixed(1)}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const wheelsOut=g=>{const wW=g.ww*1.35,wH=g.wh*1.25,wx=g.hw+wW/2+3;return{wW,wH,wx,wg:{ww:wW,wh:wH},xa:wx-wW/2,wl:{fl:[-wx,g.yF],fr:[wx,g.yF],rl:[-wx,g.yR],rr:[wx,g.yR]}}};
const symG=(n,x,y,sc,col)=>`<g transform="translate(${x-12*sc} ${y-12*sc}) scale(${sc})" stroke="${col}" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</g>`;
const lockOf=()=>{const m=Veh.S&&Veh.S.mode;if(!m||!m.enum)return null;return V("mode")==null?undefined:Number(V("mode"))===5};
const CMP={
 engine:()=>`<path d="M-15 -3H15V8L11 12H-11L-15 8Z" fill="var(--card)"/><path d="M-12 -3V-9H12V-3M-6 -9V-3M0 -9V-3M6 -9V-3"/><circle cx="19" cy="3" r="3.2" fill="var(--card)"/><path d="M-15 3H-19"/>`,
 tank:(l,col)=>`<rect x="-16" y="-10" width="32" height="20" rx="7" fill="var(--card)"/><rect x="-14" y="${(8-16*l).toFixed(1)}" width="28" height="${(16*l).toFixed(1)}" rx="4" fill="${col}" fill-opacity=".4" stroke="none"/><path d="M9 -10V-14H14"/>`,
 battery:(l,col)=>`<rect x="-17" y="-9" width="31" height="18" rx="3" fill="var(--card)"/><path d="M14 -4V4" stroke-width="4"/><rect x="-15" y="-7" width="${(27*l).toFixed(1)}" height="14" rx="1.5" fill="${col}" fill-opacity=".45" stroke="none"/>`,
 starter:()=>`<rect x="-17" y="-6" width="21" height="12" rx="3" fill="var(--card)"/><rect x="-12" y="-11" width="10" height="5" rx="1.5" fill="var(--card)"/><path d="M4 0H8"/><circle cx="14" cy="0" r="4.6" fill="var(--card)"/><path d="M14 -8.2V-6.4M14 6.4V8.2M20.4 0H22M5.4 0M9.6 -5l1.2 1.2M18.4 5l-1.2-1.2M18.4 -5l-1.2 1.2M9.6 5l1.2-1.2"/>`,
 emotor:()=>`<rect x="-16" y="-9" width="23" height="18" rx="5" fill="var(--card)"/><path d="M-11 -9V9M-7 -9V9"/><path d="M7 0H15M15 -4V4"/><path d="M0 -5L-3 1H1L-1 6L4 -1H0Z" fill="currentColor"/>`,
 diff:()=>`<circle r="8.5" fill="var(--card)"/><circle r="3.4"/><path d="M0 -8.5V-12M0 8.5V12M-8.5 0H-12M8.5 0H12"/>`};
function comp(kind,x,y,col,on,val,lvl,title){const st=on?col:"var(--mut)";
 let s=`<g transform="translate(${x} ${y})" fill="none" stroke="${st}" color="${st}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><title>${title||kind}</title>${CMP[kind](lvl==null?0:clamp(lvl,0,1),st)}</g>`;
 if(val!=null&&val!=="")s+=`<text x="${x}" y="${y+23}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--fg)" stroke="var(--card2)" stroke-width="3" paint-order="stroke">${val}</text>`;return s}
const EngS={prev:null,crankT:0};
function engFlows(){const rpm=V("rpm"),sp=V("speed")||0,hy=!!Veh.p.hybrid,P=Live.hvP,ft=Live.ft||Veh.fuels[0];const iceOn=rpm!=null&&rpm>=1;
 if(iceOn&&EngS.prev!=null&&EngS.prev<1)EngS.crankT=T();if(rpm!=null)EngS.prev=rpm;
 const crank=hy&&T()-EngS.crankT<2500,ev=hy&&!iceOn&&sp>2,Pp=P==null?0:P;
 return{rpm,sp,hy,iceOn,ev,crank,P,ft,fr:Live.fr,Pe:hy&&!iceOn?Pp:0,Ps:hy&&iceOn?Pp:0}}
const flowP=(id,d,on,col,rev,w)=>`<path data-f="${id}" d="${d}" fill="none" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`+(on?`<path data-f="${id}" d="${d}" class="fl${rev?" rv":""}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`:"");
function flowSVG(F){const g=carGeom(Veh.p),th=.3,cT="var(--"+F.ft.color+")",cY="var(--y)",wd=(x,m)=>(3+Math.min(5,Math.abs(x)/m*5)).toFixed(1),mx=Veh.p.hvMax||15,xw=g.xw,ww=g.ww,yF=g.yF,yR=g.yR,hw=g.hw,k=g.ky;
 const WO=wheelsOut(g),xa=WO.xa,iceY=yF-.5*k,sgY=yF+.62*k,batY=(yF+yR)/2-.12*k,emY=yR-.55*k,tkY=yR-1.0*k,hy=F.hy,ft=F.ft,ix=-hw*.2,tx=-hw*.5,sx=hw*.36;
 let s=`<svg viewBox="${carBox(g,WO.wW+16)}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;max-height:calc(100dvh - 290px);display:block;margin:6px auto" role="img" aria-label="flussi di energia tra i motori"><g>`;
 s+=carBodySVG(g);
 const wl=WO.wl,drv=F.sp>2;
 for(const w in wl){const front=w[0]==="f",on=front?F.iceOn&&drv:(hy&&Math.abs(F.Pe)>th);s+=wheelRect(WO.wg,wl[w][0],wl[w][1],on?(front?"color-mix(in srgb,"+cT+" 55%,var(--card2))":"color-mix(in srgb,"+cY+" 55%,var(--card2))"):"var(--card2)","var(--fg)",2)}
 s+=flowP("fuel",`M${tx} ${tkY-12}V${iceY}H${ix-20}`,F.iceOn,cT,false,wd(F.fr||0,8));
 s+=`<path d="M${-xa} ${yF}H${xa}" stroke="var(--mut)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>`;
 s+=flowP("ice-w",`M${ix} ${iceY+12}V${yF}H0M0 ${yF}H${-xa}M0 ${yF}H${xa}`,F.iceOn&&drv,cT,false,5);
 if(hy){const asst=F.Ps>th||F.crank,chrg=F.Ps<-th&&!F.crank;
  s+=flowP("ice-sg",`M${ix+20} ${iceY}H${sx}V${sgY-12}`,F.iceOn&&(asst||chrg)||F.crank,cY,asst,wd(F.Ps,mx));
  s+=flowP("bat-sg",`M17 ${batY}H${sx}V${sgY+12}`,Math.abs(F.Ps)>th||F.crank,cY,chrg,wd(F.Ps,mx));
  s+=flowP("bat-em",`M0 ${batY+11}V${emY-10}`,Math.abs(F.Pe)>th,cY,F.Pe<-th,wd(F.Pe,mx));
  s+=`<path d="M${-xa} ${yR}H${xa}" stroke="var(--mut)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>`;
  s+=flowP("em-w",`M0 ${emY+10}V${yR}M0 ${yR}H${-xa}M0 ${yR}H${xa}`,Math.abs(F.Pe)>th,cY,F.Pe<-th,wd(F.Pe,mx))}
 const lv=V("level");
 s+=comp("engine",ix,iceY,cT,F.iceOn,F.iceOn?fmt(F.rpm,0)+" rpm":"spento",0,"Motore termico");
 s+=comp("tank",tx,tkY,cT,F.iceOn,lv!=null?fmt(lv,0)+"%":"–",lv!=null?lv/100:0,"Serbatoio "+ft.name);
 s+=comp("diff",0,yF,"var(--fg)",true,null,0,"Differenziale anteriore (DA)");
 if(hy){const hv=V("hv"),soc=V("soc"),re=V("rpm_e"),rs=V("rpm_s");
  s+=comp("starter",sx,sgY,cY,Math.abs(F.Ps)>th||F.crank,rs!=null?fmt(rs,0)+" rpm":F.crank?"AVVIO":fmt(F.Ps,1)+" kW",0,"Motorino di avviamento / generatore");
  s+=comp("battery",0,batY,cY,Math.abs(F.P||0)>th,soc!=null?fmt(soc,0)+"%":(hv&&hv.V!=null?fmt(hv.V,1)+" V":"–"),soc!=null?soc/100:0,"Batteria 48V");
  s+=comp("emotor",0,emY,cY,Math.abs(F.Pe)>th,re!=null?fmt(re,0)+" rpm":fmt(F.Pe,1)+" kW",0,"Motore elettrico posteriore");
  s+=comp("diff",0,yR,"var(--fg)",true,null,0,"Differenziale posteriore (DP)")}
 return s+"</g></svg>"}

function altSVG(arr,cur){const v=(arr||[]).filter(x=>x!=null);if(cur!=null)v.push(cur);if(v.length<2)return`<div class="lab" style="text-transform:none;letter-spacing:0">Il grafico compare dopo qualche secondo di guida con il GPS attivo.</div>`;
 const W0=320,H0=110,mn=Math.min(...v),mx=Math.max(...v),r=Math.max(mx-mn,10),lo=mn-r*.1,hi=mx+r*.1,n=v.length;
 const X=i=>(30+i*(W0-36)/(n-1)).toFixed(1),Y=a=>(H0-16-(a-lo)/(hi-lo)*(H0-28)).toFixed(1);
 const pts=v.map((a,i)=>X(i)+","+Y(a)).join(" ");
 return`<svg viewBox="0 0 ${W0} ${H0}" style="width:100%;height:auto" role="img" aria-label="grafico altitudine"><polygon points="${X(0)},${H0-16} ${pts} ${X(n-1)},${H0-16}" fill="var(--acc)" opacity=".25"/><polyline fill="none" stroke="var(--acc)" stroke-width="2.2" points="${pts}"/><text x="2" y="${Y(mx)}" font-size="9" fill="var(--mut)" dominant-baseline="middle">${Math.round(mx)}</text><text x="2" y="${Y(mn)}" font-size="9" fill="var(--mut)" dominant-baseline="middle">${Math.round(mn)}</text><text x="${W0-4}" y="${H0-3}" text-anchor="end" font-size="9" fill="var(--mut)">ora</text></svg>`}
function stackBar(parts){const tot=parts.reduce((a,x)=>a+x.v,0);if(tot<=0)return`<div class="stk"></div>`;return`<div class="stk">`+parts.filter(x=>x.v>0).map(x=>`<i style="width:${(100*x.v/tot).toFixed(1)}%;background:var(--${x.c})"></i>`).join("")+`</div>`}
const legend=(parts,f)=>`<div class="lg2">`+parts.map(x=>`<span><i style="background:var(--${x.c})"></i>${x.ic?icoHTML(x.ic)+" ":""}${x.l} <b style="color:var(--fg)">${f(x)}</b></span>`).join("")+`</div>`;
function tripView(t){
 const fuels=Veh.fuels,hy=!!Veh.p.hybrid,kmE=t.kmEv||0;let cost=0;const cf={};fuels.forEach(f=>{cf[f.key]=(t.lit[f.key]||0)*f.price;cost+=cf[f.key]});
 const kmP=fuels.map(f=>({l:f.name,c:f.color,ic:f.icon,v:t.km[f.key]||0})),costP=fuels.map(f=>({l:f.name,c:f.color,ic:f.icon,v:cf[f.key]}));if(hy)kmP.push({l:"Elettrico",c:"y",ic:"bolt",v:kmE});
 const sumKm=kmP.reduce((a,x)=>a+x.v,0)||1;
 const kpi=(l,v)=>`<div><span class="lab">${l}</span><b>${v}</b></div>`;
 let s=`<div class="sum">${kpi("Distanza",fmt(t.dist,2)+" km")}${kpi("Durata",fmtT(t.time))}${kpi("Spesa totale",fmt(cost,2)+" €")}${kpi("Costo",t.dist>.3?fmt(cost/t.dist*100,1)+" €/100 km":"–")}${kpi("Dislivello",t.altMin==null?"n/d":"+"+fmt(t.asc,0)+" / −"+fmt(t.desc,0)+" m")}</div>`;
 s+=`<div class="lab" style="margin-top:14px">Km per fonte di energia</div>${stackBar(kmP)}${legend(kmP,x=>fmt(x.v,1)+" km · "+fmt(100*x.v/sumKm,0)+"%")}`;
 s+=`<div class="lab" style="margin-top:14px">Euro spesi per carburante</div>${stackBar(costP)}${legend(costP,x=>fmt(x.v,2)+" €")}`;
 s+=`<div class="g3">`+fuels.map(f=>{const km=t.km[f.key]||0,l=t.lit[f.key]||0,c=cf[f.key];return`<div class="fc" style="--c:var(--${f.color})"><div class="lab" style="color:var(--${f.color})">${icoHTML(f.icon)} ${f.name}</div><div class="big">${l>.01&&km>.05?fmt(Math.min(99,km/l),1):"–"}<small>km/l</small></div><div class="kv"><span>Distanza</span><b>${fmt(km,1)} km</b></div><div class="kv"><span>Consumato</span><b>${fmt(l,2)} L</b></div><div class="kv"><span>Speso</span><b>${fmt(c,2)} €</b></div><div class="kv"><span>Costo</span><b>${km>.3?fmt(c/km*100,1)+" €/100 km":"–"}</b></div><div class="kv"><span>Prezzo</span><b>${fmt(f.price,3)} €/L</b></div></div>`}).join("");
 if(hy)s+=`<div class="fc" style="--c:var(--y)"><div class="lab" style="color:var(--y)">${icoHTML("bolt")} Elettrico</div><div class="big">${t.movTime>0?fmt(100*t.evTime/t.movTime,0):"–"}<small>% in EV</small></div><div class="kv"><span>Solo EV</span><b>${fmt(kmE,1)} km</b></div><div class="kv"><span>Erogata</span><b>${fmt(t.energyOut,2)} kWh</b></div><div class="kv"><span>Rigenerata</span><b>${fmt(t.energyIn,2)} kWh</b></div><div class="kv"><span>Consumo</span><b>${t.dist>.3?fmt(t.energyOut/t.dist*100,1)+" kWh/100 km":"–"}</b></div></div>`;
 return s+`</div>`}
function splitAP(D){if(D.any&&Math.abs(D.f)+Math.abs(D.r)>1)return fmt(100*Math.abs(D.f)/(Math.abs(D.f)+Math.abs(D.r)),0)+" / "+fmt(100*Math.abs(D.r)/(Math.abs(D.f)+Math.abs(D.r)),0);
 const d=Dv();if(Veh.p.hybrid&&d.Pice!=null){const pe=Math.max(0,d.F.Pe),pi=Math.max(0,d.Pice);if(pe+pi>.3)return"≈ "+fmt(100*pi/(pe+pi),0)+" / "+fmt(100*pe/(pe+pi),0)}return NDH}
function dtData(){const w={},tp={},tt={};let any=false;for(const k of["fl","fr","rl","rr"]){const x=V("tq_"+k);w[k]=x==null?null:x;if(x!=null)any=true;tp[k]=V("tp_"+k);tt[k]=V("tt_"+k)}
 return{w,tp,tt,any,f:any?(w.fl||0)+(w.fr||0):null,r:any?(w.rl||0)+(w.rr||0):null,brk:V("brk")!=null?V("brk"):(V("brkp")!=null?Math.min(100,Math.max(0,V("brkp"))):null),abs:V("abs")==null?null:V("abs"),awd:V("awd"),steer:V("steer"),sp:V("speed")||0,ws:{fl:V("ws_fl"),fr:V("ws_fr"),rl:V("ws_rl"),rr:V("ws_rr")},lock:lockOf()}}
const tqCol=n=>n==null?"var(--card2)":n<-5?"#38bdf8":n<135?"#34d058":n<270?"#f5c518":"#ef4444";
const tpCol=b=>b==null?"var(--mut)":b<1.8?"var(--r)":b<2.0?"var(--o)":b<=3.4?"var(--g)":"var(--o)";
function dtSVG(D){const g=carGeom(Veh.p),c=g.c,F=engFlows(),brk=D.brk||0,abs=!!D.abs,yF=g.yF,yR=g.yR,k=g.ky,th=.3;
 const WO=wheelsOut(g),wW=WO.wW,wx=WO.wx,wg=WO.wg,px=wW+62,cT="var(--"+F.ft.color+")",cY="var(--y)";
 const wl={fl:[-wx,yF],fr:[wx,yF],rl:[-wx,yR],rr:[wx,yR]};
 let s=`<svg viewBox="${carBox(g,px)}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;max-height:calc(100dvh - 290px);display:block;margin:6px auto" role="img" aria-label="schema trasmissione"><g>`+carBodySVG(g);
 const base=(d)=>`<path d="${d}" stroke="var(--mut)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>`,iceY=yF-.5*k,eY=yR-.55*k,fwd=c.drv==="fwd";
 const neg=w=>D.w[w]!=null&&D.w[w]<-5;
 const front=D.any?(D.f>5||D.f<-5):(F.iceOn&&F.sp>2),frontRev=D.any?D.f<-5:false;
 const rear=D.any?(D.r>5||D.r<-5):(c.drv==="emotor"?Math.abs(F.Pe)>th:c.drv==="shaft"&&F.iceOn&&F.sp>2&&(D.awd||0)>0),rearRev=D.any?D.r<-5:(c.drv==="emotor"&&F.Pe<-th);
 const xa=wx-wW/2;
 s+=base(`M${-xa} ${yF}H${xa}`);
 if(!fwd)s+=base(`M${-xa} ${yR}H${xa}`);else s+=`<path d="M${-xa} ${yR}H${xa}" stroke="var(--line)" stroke-width="3" stroke-dasharray="4 5" fill="none"/>`;
 s+=flowP("ice-da",`M0 ${iceY+12}V${yF-9}`,F.iceOn||front,cT,frontRev,5);
 s+=flowP("da-fl",`M0 ${yF}H${-xa}`,front,cT,frontRev||neg("fl"),5)+flowP("da-fr",`M0 ${yF}H${xa}`,front,cT,frontRev||neg("fr"),5);
 if(!fwd){
  if(c.drv==="shaft")s+=base(`M0 ${yF+9}V${yR-9}`)+flowP("shaft",`M0 ${yF+9}V${yR-9}`,rear,cT,rearRev,5);
  else s+=flowP("em-dp",`M0 ${eY+11}V${yR-9}`,rear,cY,rearRev,5);
  const rc=c.drv==="shaft"?cT:cY;
  s+=flowP("dp-rl",`M0 ${yR}H${-xa}`,rear,rc,rearRev||neg("rl"),5)+flowP("dp-rr",`M0 ${yR}H${xa}`,rear,rc,rearRev||neg("rr"),5)}
 s+=comp("engine",0,iceY,cT,F.iceOn,null,0,"Motore termico");
 s+=comp("diff",0,yF,"var(--fg)",true,null,0,"Differenziale anteriore (DA)");
 if(!fwd){if(c.drv==="emotor")s+=comp("emotor",0,eY,cY,Math.abs(F.Pe)>th,null,0,"Motore elettrico posteriore");s+=comp("diff",0,yR,"var(--fg)",true,null,0,"Differenziale posteriore (DP)")}
 if(!fwd&&D.lock!==null){const on=D.lock===true,my=(yF+yR)/2-.1*k;s+=`<circle cx="0" cy="${my}" r="19" fill="${on?"var(--p)":"var(--card)"}" stroke="${on?"var(--p)":"var(--line)"}" stroke-width="2.5"/>`+symG(on?"lockc":"locko",0,my,1.05,on?"#fff":"var(--mut)")+`<text x="0" y="${my+32}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${on?"var(--p)":"var(--mut)"}" stroke="var(--card2)" stroke-width="3" paint-order="stroke">4x4 LOCK ${D.lock===undefined?"?":on?"ATTIVO":"no"}</text>`}
 for(const w in wl){const[x,y]=wl[w],tq=D.w[w],sl=D.ws[w]!=null&&D.sp>5?(D.ws[w]-D.sp)/D.sp*100:null,sd=x<0?-1:1,tx=x+sd*(wW/2+6),anc=sd<0?"end":"start",pr=D.tp[w],tt=D.tt[w];
  const rot=w[0]==="f"&&D.steer!=null?clamp(D.steer/15,-35,35):0;
  s+=`<g${abs?' class="absb"':""}><g transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})">`+wheelRect(wg,x,y,tqCol(tq),brk>5?"#ef4444":"var(--fg)",(2.5+brk/18).toFixed(1))+`</g></g>`;
  s+=`<text x="${tx}" y="${y-10}" text-anchor="${anc}" font-size="12" font-weight="800" fill="${tq==null?"var(--mut)":"var(--fg)"}">${tq==null?"n/d":Math.round(tq)+" Nm"}</text>`+
   `<text x="${tx}" y="${y+5}" text-anchor="${anc}" font-size="${pr==null?8.5:11.5}" font-weight="700" fill="${tpCol(pr)}">${pr==null?"gomma n/d":fmt(pr,1)+" bar"}</text>`+
   `<text x="${tx}" y="${y+19}" text-anchor="${anc}" font-size="10" fill="var(--mut)">${tt!=null?fmt(tt,0)+"°C":""}${tt!=null&&sl!=null?" · ":""}${sl!=null?(sl>=0?"+":"")+sl.toFixed(0)+"%":""}</text>`}
 return s+"</g></svg>"}
function dtChart(b,any){const W0=320,H0=96,n=b.f.length;if(!any&&b.b.every(x=>x==null)||n<2)return`<div class="lab" style="text-transform:none;letter-spacing:0">Il grafico di coppia, freno e ABS compare con i dati.</div>`;
 const X=i=>(4+i*(W0-8)/(Math.max(n,2)-1)).toFixed(1),Yt=v=>(H0-4-(clamp(v,-300,600)+300)/900*(H0-8)).toFixed(1),Yb=v=>(H0-4-clamp(v,0,100)/100*(H0-8)).toFixed(1);
 const line=(arr,y,col)=>{const pts=arr.map((v,i)=>v==null?null:X(i)+","+y(v)).filter(Boolean);return pts.length>1?`<polyline fill="none" stroke="${col}" stroke-width="2" points="${pts.join(" ")}"/>`:""};
 const bars=b.a.map((v,i)=>v?`<rect x="${X(i)}" y="2" width="3" height="${H0-4}" fill="#f97316" opacity=".5"/>`:"").join("");
 return`<div class="lg2" style="margin-bottom:4px"><span><i style="background:var(--acc)"></i>coppia ant.</span><span><i style="background:#a855f7"></i>coppia post.</span><span><i style="background:#ef4444"></i>freno</span><span><i style="background:#f97316"></i>ABS</span></div><svg viewBox="0 0 ${W0} ${H0}" style="width:100%;height:auto" role="img" aria-label="grafico dinamico"><line x1="4" x2="${W0-4}" y1="${Yt(0)}" y2="${Yt(0)}" stroke="var(--line)" stroke-dasharray="3 3"/>${bars}${line(b.f,Yt,"var(--acc)")}${line(b.r,Yt,"#a855f7")}${line(b.b,Yb,"#ef4444")}</svg>`}
const NDH='<span class="nd">n/d</span>';
const nv=(x,d=0,u="")=>x==null||!isFinite(x)?NDH:fmt(x,d)+(u?"<small>"+u+"</small>":"");
const kvH=(l,v)=>`<div class="kv"><span>${l}</span><b>${v}</b></div>`;
const WHEEL_RPM=8.13,KWH_L={benzina:3,gpl:2.2,diesel:3.5};
function Dv(){const rpm=V("rpm"),ref=V("tqref")!=null?V("tqref"):(Veh.p.tqRef||null),ta=V("tqact"),tr=V("tqreq"),sp=V("speed")||0;
 const nmA=ta!=null&&ref?ta/100*ref:null,nmR=tr!=null&&ref?tr/100*ref:null,P=nmA!=null&&rpm!=null?Math.max(0,nmA)*rpm*Math.PI/30/1000:null;
 const wr=k=>V("ws_"+k)==null?null:V("ws_"+k)*WHEEL_RPM;
 return{rpm,nmA,nmR,Pice:P,wr:{fl:wr("fl"),fr:wr("fr"),rl:wr("rl"),rr:wr("rr")},F:engFlows(),sp}}
const tankL=f=>(U.tank&&U.tank[f.key])||(Veh.p.tank&&Veh.p.tank[f.key])||50;
const cap48=()=>U.cap48||Veh.p.cap48||.85;
function fuelRes(f){const l=Veh.lvl()[f.key];if(!l)return{pct:null,lit:null,km:null,kml:null};const lit=l.v/100*tankL(f),t=Veh.trip,km=t.km[f.key]||0,li=t.lit[f.key]||0;let kml=null;
 if(km>=2&&li>=.15)kml=km/li;else if(U.kml&&U.kml[f.key])kml=U.kml[f.key];return{pct:l.v,lit,km:kml?lit*kml:null,kml}}
function derive(){const a=V("cat1"),b=V("cat2"),c=a!=null&&b!=null?(a+b)/2:(a!=null?a:b);if(c!=null){Live.v.cat=c;Live.t.cat=T()}}
function sparkDraw(cv,id,color){
 if(!cv.getContext)return;const a=Hist.get(id);const c=cv.getContext("2d");if(!c)return;const w=cv.width,hh=cv.height;c.clearRect(0,0,w,hh);if(a.length<2)return;
 const mn=Math.min(...a),mx=Math.max(...a),r=(mx-mn)||1;c.strokeStyle=color||"#4da3ff";c.lineWidth=2;c.lineJoin="round";c.beginPath();
 a.forEach((v,i)=>{const x=i*(w/(a.length-1)),y=hh-3-(v-mn)/r*(hh-6);i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke()}
function tileW(id,label,unit,dec,opts={}){
 const val=h("div",{class:"val"}),lab=h("div",{class:"lab"},label);const bar=opts.bar?h("div",{class:"bar"},h("i")):null;
 const cv=opts.spark?h("canvas",{class:"spark",width:200,height:28}):null;
 const root=h("section",{class:"card"+(opts.cls?" "+opts.cls:"")},lab,val,bar,cv);
 return{root,need:[id],update(){const x=V(id);setHTML(val,valHTML(x,unit,dec));if(bar){const i=bar.firstChild;i.style.width=clamp(((x||0)-opts.bar[0])/(opts.bar[1]-opts.bar[0])*100,0,100)+"%";i.style.background=opts.barColor?opts.barColor(x):"var(--acc)"}if(cv)sparkDraw(cv,id,opts.sparkColor)}}}

const W={
 driveIce:()=>{const root=h("section",{class:"card mcard"});
  return{root,need:["rpm"],update(){const d=Dv(),ft=Live.ft||Veh.fuels[0],t=Veh.trip,on=d.rpm!=null&&d.rpm>=1,km=t.km[ft.key]||0,li=t.lit[ft.key]||0,avg=li>.05&&km>.2?km/li:null,fr=Live.fr,inst=fr>.2&&d.sp>2?Math.min(99,d.sp/fr):null;
   setHTML(root,`<div class="lab" style="color:var(--${ft.color})">${icoHTML(ft.icon)} Motore termico</div><div class="val">${on?fmt(d.rpm,0):"–"}<small>rpm</small></div>`+kvH("Erogato (viaggio)",d.Pice==null?NDH:fmt(t.eIce,2)+"<small>kWh</small>")+kvH("Potenza ora",nv(d.Pice,1,"kW"))+kvH("Resa media",nv(avg,1,"km/l"))+kvH("Resa ora",nv(inst,1,"km/l")))}}},
 clioDash:()=>{const root=h("section",{class:"card cAll"});
  return{root,need:["rpm"],update(){const sp=V("speed"),rpm=V("rpm"),ft=Veh.fuels[0],r=fuelRes(ft),t=Veh.trip,km=t.km[ft.key]||0,li=t.lit[ft.key]||0,avg=li>.05&&km>.2?li/km*100:null,fr=Live.fr,mov=sp!=null&&sp>2,inst=fr!=null&&mov?fr/sp*100:null,v12=V("v12"),cool=V("cool"),oil=V("oil"),on=rpm!=null&&rpm>=1;
   const tile=(l,v,s,c,w)=>`<div class="tile${w?" wide":""}"><div class="lab"${c?` style="color:var(--${c})"`:""}>${l}</div><div class="val">${v}</div><div class="lab" style="text-transform:none;letter-spacing:0;margin-top:2px">${s||"&nbsp;"}</div></div>`;
   const lv=r.pct;
   setHTML(root,`<div class="row sp" style="align-items:flex-end"><div class="sbig">${sp==null?"–":fmt(sp,0)}<small>km/h</small></div><div style="text-align:right"><div class="val">${on?fmt(rpm,0):"–"}<small>giri</small></div><div class="lab">${on?"motore acceso":rpm==null?"":"motore spento"}</div></div></div>`+
   `<div class="clgrid">`+
   tile("Consumo adesso",on&&inst!=null?valHTML(inst,"L/100km",1)+" <small>·</small> "+valHTML(100/inst,"km/l",1):`<span style="color:var(--mut)">– <small>L/100km</small> · – <small>km/l</small></span>`,!on?"motore spento":inst!=null?(ft.price?fmt(inst*ft.price,2)+" € ogni 100 km · ":"")+fmt(fr,1)+" L/h":"da fermo"+(fr!=null?" · "+fmt(fr,1)+" L/h":""),null,1)+
   tile("Media viaggio",avg!=null?valHTML(avg,"L/100km",1)+" <small>·</small> "+valHTML(100/avg,"km/l",1):`<span style="color:var(--mut)">– <small>L/100km</small> · – <small>km/l</small></span>`,km>.2?fmt(km,1)+" km · "+fmt(li,2)+" L":"nessun dato ancora",null,1)+
   `<div class="tile wide"><div class="lab" style="color:var(--${ft.color})">${icoHTML(ft.icon)} Benzina</div><div class="val">${nv(lv,0,"%")}${r.lit!=null?` <small>${fmt(r.lit,1)} L</small>`:""}</div><div class="bar"><i style="width:${lv||0}%;background:${lv!=null&&lv<15?"var(--r)":"var(--"+ft.color+")"}"></i></div><div class="lab" style="text-transform:none;letter-spacing:0;margin-top:4px">${r.km!=null?"autonomia ~"+fmt(r.km,0)+" km":"autonomia: serve un po' di strada"}${lv!=null&&lv<15?" · RISERVA":""}</div></div>`+
   tile("Batteria 12V",v12==null?NDH:valHTML(v12,"V",1),v12==null?"":v12>13.2?"in carica":v12<12.2?"scarica":"ok")+
   tile("Acqua",nv(cool,0,"°C"),cool==null?"":cool<60?"in riscaldamento":cool>105?"troppo calda":"regolare")+
   tile("Olio",nv(oil,0,"°C"),oil==null?"":oil<60?"in riscaldamento":oil>125?"troppo caldo":"regolare")+
   tile("Esterna",nv(V("amb"),0,"°C"),V("amb")!=null&&V("amb")<=3?"possibile ghiaccio":"")+
   `</div>`)}}},
 driveEm:()=>{const root=h("section",{class:"card mcard"});
  return{root,need:["rpm"],update(){const hy=!!Veh.p.hybrid;root.classList.toggle("hidden",!hy);if(!hy)return;const d=Dv(),t=Veh.trip,re=V("rpm_e"),Pe=d.F.Pe;
   setHTML(root,`<div class="lab" style="color:var(--y)">${icoHTML("bolt")} Motore el. posteriore</div><div class="val">${re!=null?fmt(re,0)+"<small>rpm</small>":NDH}</div>`+kvH("Erogato (viaggio)","≈ "+fmt(t.eEm,2)+"<small>kWh</small>")+kvH("Potenza ora","≈ "+fmt(Pe,1)+"<small>kW</small>")+kvH("Stato",Pe>.3?"trazione":Pe<-.3?"rigenera":"fermo"))}}},
 driveEnergy:()=>{const root=h("section",{class:"card cAll"});
  return{root,need:["level"],update(){const cols=Veh.fuels.map(f=>{const r=fuelRes(f);return`<div class="ecol"><div class="lab" style="color:var(--${f.color})">${icoHTML(f.icon)} ${f.name}</div><div class="bar"><i style="width:${r.pct||0}%;background:var(--${f.color})"></i></div>${kvH("residuo",nv(r.pct,0,"%")+" · "+nv(r.lit,1,"L"))}${kvH("autonomia",r.km!=null?"~"+fmt(r.km,0)+"<small>km</small>":NDH)}</div>`});
   if(Veh.p.hybrid){const s=V("soc");cols.push(`<div class="ecol"><div class="lab" style="color:var(--y)">${icoHTML("bolt")} Batteria 48V</div><div class="bar"><i style="width:${s||0}%;background:${s==null?"var(--line)":battColor(s)}"></i></div>${kvH("carica",nv(s,0,"%"))}${kvH("energia",s==null?NDH:"~"+fmt(s/100*cap48(),2)+"<small>kWh</small>")}</div>`)}
   setHTML(root,`<div class="lab">Energia residua · autonomia sulla resa media del viaggio</div><div class="egrid">${cols.join("")}</div>`)}}},
 pedals:()=>{const root=h("section",{class:"card cAll"});
  return{root,need:[],always:true,update(){const bp=V("brkp"),b=bp!=null?clamp(bp/80*100,0,100):(V("brk")!=null?clamp(V("brk"),0,100):(V("brksw")!=null?(V("brksw")?100:0):null)),pr=V("pedal"),a=pr==null?null:clamp((pr-14.5)/85.5*100,0,100);
   const bar=(l,x,c)=>`<div class="pdl"><div class="pbar"><i style="height:${x==null?0:clamp(x,0,100)}%;background:${c}"></i></div><b>${x==null?NDH:fmt(x,0)+"%"}</b><span>${l}</span></div>`;
   setHTML(root,`<div class="lab">Pedali (posizione relativa)</div><div class="pedrow">${bar("Freno",b,"var(--r)")}${bar("Acceleratore",a,"var(--g)")}</div>`)}}},
 driveState:()=>{const root=h("section",{class:"card cAll"});
  return{root,need:[],always:true,update(){const sp=V("speed"),sm=Veh.S.mode,sg=Veh.S.gear,m=V("mode"),g=V("gear"),rpm=V("rpm"),hy=!!Veh.p.hybrid,ft=Live.ft||Veh.fuels[0];
   const mt=m==null?null:(sm&&sm.enum&&sm.enum[m])||"?"+m,gt=g==null?null:(sg&&sg.enum&&sg.enum[g])||"?"+g;
   let act;if(rpm==null)act=`<span class="chip">${NDH}</span>`;else if(rpm<1)act=hy&&(sp||0)>2?`<span class="chip y">${icoHTML("bolt")} EV</span>`:`<span class="chip">fermo</span>`;else act=`<span class="chip ${ft.color}">${icoHTML(ft.icon)} ${ft.name}</span>`;
   setHTML(root,`<div class="row sp" style="align-items:flex-end"><div class="sbig">${sp==null?"–":fmt(sp,0)}<small>km/h</small></div><div class="lab">velocità</div></div><div class="chips">${mt!=null?`<span class="chip p">${mt}</span>`:""}${gt!=null?`<span class="chip b">${gt}</span>`:""}${act}</div>`)}}},
 speedArc:()=>{const box=svg(230,150,"");const num=h("div",{class:"xl",style:"margin-top:-78px"},"–");const root=h("section",{class:"card c2",style:"text-align:center"},h("div",{class:"lab"},"Velocità"),box,num,h("div",{class:"lab",style:"margin-top:6px"},"km/h"));
  return{root,need:["speed"],update(){const v=V("speed");setTxt(num,v==null?"–":String(Math.round(v)));arcSVG(box,v||0,0,Math.max(160,Veh.p.vmax||160),"var(--acc)",230,150,100,16)}}},
 modeGear:()=>{const m=h("span",{class:"chip p"},"–"),g=h("span",{class:"chip b"},"–");const root=h("section",{class:"card"},h("div",{class:"lab"},"Modo guida"),h("div",{style:"margin:8px 0"},m),h("div",{class:"lab",style:"margin-top:6px"},"Marcia"),h("div",{style:"margin-top:6px"},g));
  return{root,need:["mode","gear"],update(){const sm=Veh.S.mode,sg=Veh.S.gear;const a=V("mode"),b=V("gear");setTxt(m,a==null?"–":(sm&&sm.enum&&sm.enum[a])||"?"+a);setTxt(g,b==null?"–":(sg&&sg.enum&&sg.enum[b])||"?"+b)}}},
 engineState:()=>{const c=h("span",{class:"chip"},"–"),r=h("div",{class:"val"});const root=h("section",{class:"card"},h("div",{class:"lab"},"Motore"),h("div",{style:"margin:8px 0"},c),h("div",{class:"lab",style:"margin-top:6px"},"Giri"),r);
  return{root,need:["rpm"],update(){const rpm=V("rpm"),sp=V("speed");setHTML(r,valHTML(rpm,"rpm"));if(rpm==null){setTxt(c,"–");return}const hy=Veh.p.hybrid,off=rpm<1,ft=Live.ft||Veh.fuels[0];
   if(off&&hy&&(sp||0)>2){c.innerHTML=icoHTML("bolt")+" EV";c.className="chip y"}else if(off){c.textContent="spento";c.className="chip"}else{c.innerHTML=icoHTML(ft.icon)+" "+(hy?"TERMICO":"acceso");c.className="chip "+ft.color}}}},
 fuels:()=>{const root=h("section",{class:"card cAll"});const note=h("div",{class:"lab"},"");const cols=Veh.fuels.map(f=>({f,chip:h("span",{class:"chip "+f.color},ico(f.icon)," "+f.name),v:h("span",{class:"val"}),bar:h("i"),t:h("div",{class:"lab",style:"margin-top:4px"})}));
  root.append(h("div",{class:"row sp"},h("div",{class:"lab"},"Carburante"),note),h("div",{class:"fgrid",style:"grid-template-columns:repeat("+cols.length+",minmax(0,1fr))"},...cols.map(c=>h("div",{class:"fcol"},h("div",{class:"fhd"},c.chip,c.v),h("div",{class:"bar"},c.bar),c.t))));
  return{root,need:["level"],update(){const act=Veh.has("ftype")&&V("ftype")!=null?Veh.fuelOf(V("ftype")):Veh.fuels[0];const L=Veh.lvl();
   cols.forEach(c=>{const l=L[c.f.key];const on=c.f===act;c.chip.className="chip "+c.f.color+(on||Veh.fuels.length===1?"":" dim");setHTML(c.v,valHTML(l?l.v:null,"%"));c.v.style.opacity=on?1:.55;c.bar.style.width=(l?l.v:0)+"%";c.bar.style.background=`var(--${c.f.color})`;setTxt(c.t,on?"in uso adesso":(l?"ultima lettura "+hhmm(l.t):"mai letto"))});
   setTxt(note,Veh.fuels.length>1?"l'auto legge solo il serbatoio in uso":"")}}},
 hybrid:()=>{const v=h("div",{class:"val"}),i=h("i");const root=h("section",{class:"card cAll"},h("div",{class:"row sp"},h("div",{class:"lab",style:"color:var(--y)"},ico("bolt")," Batteria ibrida"),v),h("div",{class:"bar"},i));
  return{root,need:["soc"],update(){const x=V("soc");setHTML(v,valHTML(x,"%"));i.style.width=(x||0)+"%";i.style.background=x==null?"var(--line)":battColor(x)}}},
 pedal:()=>{const v=h("div",{class:"val"}),i=h("i"),raw=h("div",{class:"lab",style:"margin-top:4px"}),kd=h("span",{class:"kd"},"KICKDOWN");const root=h("section",{class:"card"},h("div",{class:"lab"},"Pedale",kd),v,h("div",{class:"bar"},i),raw);
  return{root,need:["pedal"],update(){const x=V("pedal");if(x==null)return;const p0=Veh.p.pedal0??14.5,p1=Veh.p.pedal1??90.6;const n=clamp((x-p0)/(p1-p0)*100,0,100);setHTML(v,valHTML(n,"%"));i.style.width=n+"%";const kdv=U.kd||86;i.style.background=x>=kdv&&Veh.p.id.startsWith("dacia")?"var(--r)":"var(--g)";kd.classList.toggle("on",Veh.p.id.startsWith("dacia")&&x>=kdv);setTxt(raw,"grezzo "+fmt(x,0)+"%")}}},
 consumi:()=>{const tb=h("div",{class:"cons"}),eb=h("div",{class:"cons"});const root=h("section",{class:"card cAll"},h("div",{class:"lab",style:"margin-bottom:8px"},"Consumi: motore termico ed elettrico, valori distinti"),h("div",{class:"row",style:"align-items:stretch;gap:14px"},tb,eb));
  return{root,need:["frate","maf","hv"],update(){
   const sp=V("speed")||0,rpm=V("rpm"),hy=Veh.p.hybrid,ft=Live.ft||Veh.fuels[0];let wk=0,wl=0,we=0;Veh.win.forEach(x=>{wk+=x.km;wl+=x.l;we+=x.kwh||0});
   const icOn=rpm==null||rpm>=1,hvv=V("hv"),P=Live.hvP,elOn=hy&&((P!=null&&Math.abs(P)>.3)||(rpm!=null&&rpm<1&&sp>2));
   tb.style.setProperty("--c","var(--"+ft.color+")");tb.classList.toggle("off",!icOn);
   const kml=wl>5e-5&&sp>2?Math.min(99,wk/wl):null,fr=Live.fr,pr=ft.price;
   const big=icOn?(kml!=null?valHTML(kml,"km/l",1):valHTML(fr,"L/h",1)):"–";
   const sub=icOn?[fr!=null?fmt(fr,1)+" L/h":"",kml&&pr?fmt(100/kml*pr,2)+" €/100 km":""].filter(Boolean).join(" · "):"spento";
   setHTML(tb,`<div class="lab" style="color:var(--${ft.color})">${icoHTML(ft.icon)} ${ft.name}</div><div class="val">${big}</div><div class="lab" style="margin-top:4px;text-transform:none;letter-spacing:0">${sub}</div>`);
   if(!hy){eb.classList.add("hidden");return}eb.classList.remove("hidden");eb.style.setProperty("--c","var(--y)");eb.classList.toggle("off",!elOn);
   let big2="–",sub2="";if(hvv&&hvv.V!=null&&P!=null){big2=valHTML(P,"kW",1);const k100=wk>.05?we/wk*100:null;sub2=(P>.3?"eroga":P<-.3?"rigenera":"fermo")+(k100!=null?" · "+fmt(k100,1)+" kWh/100 km":"")}else if(elOn){big2="EV"}
   setHTML(eb,`<div class="lab" style="color:var(--y)">${icoHTML("bolt")} Elettrico</div><div class="val">${big2}</div><div class="lab" style="margin-top:4px;text-transform:none;letter-spacing:0">${sub2}</div>`)}}},
 battHybrid:()=>{const box=h("div",{style:"text-align:center"}),info=h("div",{class:"ebat"}),c1=h("canvas",{class:"spark",width:200,height:28}),c2=h("canvas",{class:"spark",width:200,height:28});
  const root=h("section",{class:"card cAll"},h("div",{class:"lab",style:"color:var(--y)"},ico("bolt")," Batteria ibrida (48V)"),box,info,h("div",{class:"lab",style:"margin-top:8px"},"tensione"),c1,h("div",{class:"lab",style:"margin-top:6px"},"potenza: salita = scarica, discesa = ricarica"),c2);
  return{root,need:["soc"],update(){const x=V("soc"),P=Live.hvP,hv=V("hv"),vv=V("v48")!=null?V("v48"):(hv&&hv.V!=null?hv.V:null),I=hv&&hv.I!=null?(Veh.inv()?-hv.I:hv.I):null,vr=vv!=null&&I!=null?vv+I*.03:null;
   setHTML(box,battSVG(x,P!=null&&P<-.3,x==null?"–":Math.round(x)+"%"));
   setHTML(info,kvH("Tensione",nv(vv,1,"V"))+kvH("Stima a riposo",vr==null?NDH:"≈ "+fmt(vr,1)+"<small>V</small>")+kvH("Stato",P==null?NDH:P>.3?"in scarica "+fmt(P,1)+" kW":P<-.3?"in carica "+fmt(-P,1)+" kW":"ferma")+kvH("Energia residua",x==null?NDH:"≈ "+fmt(x/100*cap48(),2)+"<small>kWh</small>")+kvH("Stato di salute (SoH)",NDH));
   sparkDraw(c1,V("v48")!=null?"v48":"hvP","#f5c518");sparkDraw(c2,"hvP",P!=null&&P<0?"#34d058":"#ef4444")}}},
 batt12:()=>{const box=h("div",{style:"text-align:center"}),info=h("div",{class:"ebat"}),cv=h("canvas",{class:"spark",width:200,height:28});
  const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Batteria 12V (piombo / AGM)"),box,info,h("div",{class:"lab",style:"margin-top:8px"},"tensione"),cv);
  return{root,need:["v12"],update(){const x=V("v12");if(x==null){setHTML(box,battPbSVG(null,false,"–"));setHTML(info,"");return}const s12=V("soc12"),pc=s12!=null?clamp(s12,0,100):batt12Pct(x),chg=x>13.2,rest=chg?x-1.1:x;
   setHTML(box,battPbSVG(pc,chg,Math.round(pc)+"%"));
   setHTML(info,kvH("Tensione",fmt(x,1)+"<small>V</small>")+kvH("Stima a riposo","≈ "+fmt(rest,1)+"<small>V</small>")+kvH("Stato",chg?"in carica (alternatore / DC-DC)":x<12.4?"in scarica":"a riposo")+kvH("Carica",s12!=null?"letta dall'auto":"stimata dalla tensione")+kvH("Stato di salute (SoH)",NDH));sparkDraw(cv,"v12","#6aa8ff")}}},
 fuelInst:()=>{const root=h("section",{class:"card cAll"});
  return{root,need:["frate","maf"],update(){const fr=Live.fr,sp=V("speed")||0,ft=Live.ft||Veh.fuels[0],kml=fr>.2&&sp>2?Math.min(99,sp/fr):null,l100=sp>2&&fr>0?fr/sp*100:null,kw=fr!=null?fr*(KWH_L[ft.key]||3):null;
   setHTML(root,`<div class="lab" style="color:var(--${ft.color})">${icoHTML(ft.icon)} Consumo istantaneo</div><div class="row sp" style="align-items:flex-end"><div class="val">${kml==null?"–":fmt(kml,1)}<small>km/l</small></div><div class="val" style="font-size:26px">${l100==null?"–":fmt(l100,1)}<small>L/100 km</small></div></div>`+kvH("Carburante",nv(fr,1,"L/h")+" · "+(fr==null?NDH:fmt(fr/3600,5)+"<small>L/s</small>"))+kvH("Potenza stimata dal consumo",kw==null?NDH:fmt(kw,1)+"<small>kW</small> · "+fmt(kw*1.36,0)+"<small>CV</small>")+`<div class="lab" style="text-transform:none;letter-spacing:0;margin-top:4px">${ft.name}: ${KWH_L[ft.key]||3} kWh per litro (ipotesi)</div>`)}}},
 v48:()=>tileW("v48","Tensione batteria ibrida","V",1,{spark:true,sparkColor:"#f5c518"}),

 tempsPrimary:tempWidget(true),
 tempsSecondary:tempWidget(false),
 rail:()=>tileW("rail","Rail carburante","bar",0,{spark:true}),
 engines:()=>{const fsvg=h("div"),cT=h("div",{class:"fc"}),cE=h("div",{class:"fc"}),cS=h("div",{class:"fc"});
  const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Motori e flussi di energia"),fsvg,h("div",{class:"row3"},cT,cE,cS),h("div",{class:"lab",style:"text-transform:none;letter-spacing:0;margin-top:10px"},(Veh.p.hybrid?"Il pacco 48V alimenta motore posteriore, avviamento e DC/DC insieme: la ripartizione dei kW è una stima. Rosso = contribuisce alla trazione, verde = ricarica la batteria. n/d = non ancora letto dall'auto.":"n/d = non ancora letto dall'auto.")));
  const col=x=>x>.3?"var(--r)":x<-.3?"var(--g)":"var(--fg)";
  return{root,need:["rpm"],update(){const F=engFlows(),D=Dv(),hy=!!Veh.p.hybrid;setHTML(fsvg,flowSVG(F));const ft=F.ft,re=V("rpm_e"),rs=V("rpm_s");
   cT.style.setProperty("--c","var(--"+ft.color+")");cT.style.opacity=F.iceOn?1:.55;
   setHTML(cT,`<div class="lab" style="color:var(--${ft.color})">${icoHTML(ft.icon)} Termico</div><div class="big">${F.iceOn?fmt(F.rpm,0):"–"}<small>rpm</small></div>`+kvH("Potenza",nv(D.Pice,1,"kW"))+kvH("Nm richiesti",nv(D.nmR,0))+kvH("Nm effettivi",nv(D.nmA,0))+kvH("Nm alle ruote",NDH)+kvH("Ruote ant. rpm",nv(D.wr.fl,0)+" / "+nv(D.wr.fr,0)));
   cE.classList.toggle("hidden",!hy);cS.classList.toggle("hidden",!hy);
   if(hy){cE.style.setProperty("--c","var(--y)");cS.style.setProperty("--c","var(--y)");cE.style.opacity=Math.abs(F.Pe)>.3?1:.55;cS.style.opacity=(Math.abs(F.Ps)>.3||F.crank)?1:.55;
    setHTML(cE,`<div class="lab" style="color:var(--y)">${icoHTML("bolt")} Elettrico post.</div><div class="big">${re!=null?fmt(re,0):"–"}<small>rpm</small></div>`+kvH("Potenza","<span style=\"color:"+col(F.Pe)+"\">"+fmt(F.Pe,1)+"</span><small>kW</small>")+kvH("Stato",F.Pe>.3?"trazione":F.Pe<-.3?"rigenera":"fermo")+kvH("Marcia (1ª/2ª)",NDH)+kvH("Nm richiesti / effettivi",NDH+" / "+NDH)+kvH("Nm alle ruote",NDH)+kvH("Ruote post. rpm",nv(D.wr.rl,0)+" / "+nv(D.wr.rr,0)));
    setHTML(cS,`<div class="lab" style="color:var(--y)">${icoHTML("gear")} Avviamento 48V</div><div class="big">${rs!=null?fmt(rs,0):"–"}<small>rpm</small></div>`+kvH("Potenza","<span style=\"color:"+col(F.Ps)+"\">"+fmt(F.Ps,1)+"</span><small>kW</small>")+kvH("Stato",F.crank?"AVVIO":F.Ps>.3?"assiste":F.Ps<-.3?"ricarica":"riposo"))}}}},
 dct:()=>{const root=h("section",{class:"card cAll mcard"});
  return{root,need:["gear_a"],update(){const ga=V("gear_a"),g=V("gear"),sg=Veh.S.gear,gt=g==null?null:(sg&&sg.enum&&sg.enum[g])||"?"+g;
   setHTML(root,`<div class="lab">Cambio a doppia frizione (${Veh.p.gears||6} marce)</div><div class="row sp" style="align-items:flex-end"><div class="val">${ga==null?"–":ga===0?"N":ga}<small>marcia</small></div><div class="chips" style="margin:0">${gt?`<span class="chip b">${gt}</span>`:""}</div></div>`+kvH("Frizioni (pari / dispari)",NDH+" / "+NDH))}}},
 engineCard:()=>{const valve=svg(130,120,""),maf=svg(130,120,"");const thr=h("div",{class:"val"}),thrw=h("div",{class:"lab"}),mv=h("div",{class:"val"}),ld=h("div",{class:"val",style:"font-size:26px"}),lb=h("i");
  const root=h("section",{class:"card c2"},h("div",{class:"lab"},"Motore termico"),h("div",{class:"row sp",style:"align-items:flex-end;margin-top:6px"},h("div",{style:"text-align:center"},valve,thr,thrw),h("div",{style:"text-align:center"},maf,mv,h("div",{class:"lab"},"carburante"))),h("div",{class:"row sp",style:"margin-top:10px"},h("div",{class:"lab"},"Carico motore"),ld),h("div",{class:"bar"},lb));const ex=h("div",{style:"margin-top:10px"});root.append(ex);
  return{root,need:["thr","maf","load"],update(){const t=V("thr"),m=V("fuelgs")!=null?V("fuelgs")*5:V("maf"),a=(t==null?0:t)/100*90;
   valve.innerHTML=`<line x1="6" x2="124" y1="16" y2="16" stroke="var(--line)" stroke-width="4"/><line x1="6" x2="124" y1="104" y2="104" stroke="var(--line)" stroke-width="4"/><g transform="rotate(${a} 65 60)"><rect x="61" y="18" width="8" height="84" rx="3" fill="var(--acc)"/></g><circle cx="65" cy="60" r="7" fill="var(--fg)"/><path d="M10 60h16m-6-6l6 6-6 6" stroke="var(--mut)" stroke-width="2" fill="none" opacity="${t>50?1:.45}"/>`;
   const f=m==null?0:Math.min(1,m/90),n=Math.ceil(f*4);let ar="";for(let i=0;i<4;i++)ar+=`<path d="M${24+i*4} ${26+i*20}h26m-6-6l6 6-6 6" stroke="${i<n?"var(--acc)":"var(--line)"}" stroke-width="3" fill="none"/>`;
   maf.innerHTML=`<rect x="6" y="10" width="118" height="100" rx="12" fill="none" stroke="var(--line)" stroke-width="4"/>${ar}<rect x="82" y="2" width="18" height="30" rx="4" fill="var(--card2)"/><line x1="91" x2="91" y1="32" y2="86" stroke="${f>.02?"var(--o)":"var(--line)"}" stroke-width="3"/>`;
   setHTML(thr,valHTML(t,"%"));setTxt(thrw,t==null?"":(t<15?"farfalla quasi chiusa":t>70?"farfalla aperta":"farfalla in apertura"));setHTML(mv,V("fuelgs")!=null?valHTML(V("fuelgs"),"g/s",2):valHTML(V("maf"),"g/s",1));
   {const tr=Veh.trip,fu=Veh.fuels.map(f=>{const r=fuelRes(f);return`<span style="color:var(--${f.color})">${icoHTML(f.icon)}</span> ${r.lit==null?NDH:fmt(r.lit*(KWH_L[f.key]||3),0)+"<small>kWh</small>"}`}).join(" · "),ton=tr.iceT||0,tot=Math.max(tr.time,1);
    setHTML(ex,kvH("Energia residua nei serbatoi",fu)+kvH("Termico acceso / spento (viaggio)",fmt(ton/60,1)+" / "+fmt((tot-ton)/60,1)+"<small>min</small> · "+fmt(100*ton/tot,0)+"%"))}setHTML(ld,valHTML(V("load"),"%"));lb.style.width=(V("load")||0)+"%";lb.style.background="var(--o)"}}},
 gmeter:()=>{const cv=h("canvas",{width:240,height:240,style:"margin:0 auto"});const la=h("b",null,"–"),lo=h("b",null,"–");const pts=[];
  const root=h("section",{class:"card c2",style:"text-align:center"},h("div",{class:"lab"},"Accelerazione (laterale / longitudinale)"),cv,h("div",{class:"row sp",style:"margin-top:6px"},h("span",{class:"lab"},"lat ",la),h("span",{class:"lab"},"long ",lo)));
  const draw=()=>{if(!cv.getContext)return;const x=cv.getContext("2d");if(!x)return;const w=240,hh=240,cx=w/2,cy=hh/2,css=getComputedStyle(document.documentElement);x.clearRect(0,0,w,hh);x.strokeStyle=css.getPropertyValue("--line")||"#243040";x.lineWidth=1.5;for(const r of[40,80,115]){x.beginPath();x.arc(cx,cy,r,0,7);x.stroke()}x.beginPath();x.moveTo(8,cy);x.lineTo(w-8,cy);x.moveTo(cx,8);x.lineTo(cx,hh-8);x.stroke();const sc=115/25;
   pts.forEach((p,i)=>{x.fillStyle=`rgba(77,163,255,${(i+1)/pts.length*.5})`;x.beginPath();x.arc(cx+p[0]*sc,cy-p[1]*sc,5,0,7);x.fill()});const p=pts[pts.length-1];if(p){x.fillStyle="#4da3ff";x.beginPath();x.arc(cx+p[0]*sc,cy-p[1]*sc,10,0,7);x.fill()}};
  return{root,need:["alat","alon"],update(){const a=V("alat"),b=V("alon");if(a!=null&&b!=null){pts.push([a,b]);if(pts.length>25)pts.shift();setTxt(la,fmt(a,0));setTxt(lo,fmt(b,0))}draw()}}},
 drivetrain:()=>{const svgb=h("div"),stats=h("div",{class:"sum"}),chart=h("div",{style:"margin-top:10px"}),note=h("div",{class:"lab",style:"text-transform:none;letter-spacing:0;margin-top:8px"});
  const buf={f:[],r:[],b:[],a:[],t:0};
  const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Trasmissione: coppia, freni e ABS"),svgb,stats,chart,note);
  return{root,need:[],always:true,update(){const D=dtData();
   if(T()-buf.t>=250){buf.t=T();buf.f.push(D.f);buf.r.push(D.r);buf.b.push(D.brk);buf.a.push(D.abs?1:0);if(buf.f.length>120)for(const k of["f","r","b","a"])buf[k].shift()}
   setHTML(svgb,dtSVG(D));
   setHTML(stats,`<div><span class="lab">Asse anteriore</span><b>${D.any?fmt(D.f,0)+" Nm":"n/d"}</b></div>${Veh.p.fwd?"":`<div><span class="lab">Asse posteriore</span><b>${D.any?fmt(D.r,0)+" Nm":"n/d"}</b></div><div><span class="lab">Trazione ant. / post.</span><b>${splitAP(D)}</b></div>`}<div><span class="lab">Sx / Dx ant.</span><b>${D.any&&D.w.fl!=null&&D.w.fr!=null&&Math.abs(D.w.fl)+Math.abs(D.w.fr)>1?fmt(100*Math.abs(D.w.fl)/(Math.abs(D.w.fl)+Math.abs(D.w.fr)),0)+" / "+fmt(100*Math.abs(D.w.fr)/(Math.abs(D.w.fl)+Math.abs(D.w.fr)),0):NDH}</b></div><div><span class="lab">Sx / Dx post.</span><b>${D.any&&D.w.rl!=null&&D.w.rr!=null&&Math.abs(D.w.rl)+Math.abs(D.w.rr)>1?fmt(100*Math.abs(D.w.rl)/(Math.abs(D.w.rl)+Math.abs(D.w.rr)),0)+" / "+fmt(100*Math.abs(D.w.rr)/(Math.abs(D.w.rl)+Math.abs(D.w.rr)),0):NDH}</b></div><div><span class="lab">Temp. freni</span><b>${NDH}</b></div><div><span class="lab">Anomalie gomme</span><b>${NDH}</b></div><div><span class="lab">Freno</span><b>${D.brk==null?"n/d":fmt(D.brk,0)+"%"}</b></div><div><span class="lab">ABS</span><b style="color:${D.abs?"var(--r)":"inherit"}">${D.abs==null?"n/d":D.abs?"ATTIVO":"inattivo"}</b></div><div><span class="lab">Sterzo</span><b>${D.steer==null?"n/d":(D.steer>0?"◀ ":D.steer<0?"▶ ":"")+fmt(Math.abs(D.steer),0)+"°"}</b></div>${Veh.p.fwd?"":`<div><span class="lab">Lock 4x4</span><b>${D.lock==null?"n/d":D.lock?"ATTIVO":"no"}</b></div>`}`);
   setHTML(chart,dtChart(buf,D.any));
   setTxt(note,D.any?(Link.mode==="sim"?"Dati simulati.":""):(Veh.p.fwd?"Velocità delle ruote, sterzo e freno dall'ESP; coppia per ruota, ABS e temperatura freni non sono leggibili su questa auto (n/d).":"Coppia per ruota, ABS e freni non sono ancora decodificati su questa auto: i campi mostrano n/d. Il lock 4x4 e la richiesta di trazione sono letti davvero dall'auto."))}}},
 flags:()=>{const esc=h("span",{class:"chip"},"–"),hdc=h("span",{class:"chip"},"–"),park=h("span",{class:"chip"},"–");
  const cell=(t,c)=>h("div",{class:"card"},h("div",{class:"lab"},t),h("div",{style:"margin-top:10px"},c));const wrap=h("div",{style:"display:contents"},cell("ESC",esc),cell("Hill Descent",hdc),cell("Freno di stazionamento",park));
  return{root:wrap,need:["esc","hdc","park"],update(){const e=V("esc"),hh=V("hdc"),p=V("park");setTxt(esc,e==null?"–":(e===(Veh.p.flags&&Veh.p.flags.escOffValue)?"SPENTO":"attivo"));esc.className="chip "+(e===170?"r":"");setTxt(hdc,hh==null?"–":(hh?"ATTIVO":"off"));hdc.className="chip "+(hh?"o":"");setTxt(park,p==null?"–":(p?"INSERITO":"libero"));park.className="chip "+(p?"r":"")}}},
 incl:()=>{const side=svg(220,124,""),rear=svg(220,124,"");const tp=h("div",{class:"val"}),tr=h("div",{class:"val"}),mp=h("div",{class:"lab"}),mr=h("div",{class:"lab"}),note=h("div",{class:"lab",style:"text-transform:none;letter-spacing:0;margin-top:8px"});
  const seg=h("div",{class:"seg",style:"margin-top:10px"});const sb={};[["auto","Auto"],["esp","ESP"],["phone","Telefono"]].forEach(([k,l])=>{sb[k]=h("button",{onclick:()=>{if(k==="phone"&&!Incl.phone.on){Incl.phoneOn();return}Incl.src=k;Incl.save()}},l);seg.append(sb[k])});
  const col=a=>a==null?"var(--line)":Math.abs(a)>=30?"var(--r)":Math.abs(a)>=20?"var(--o)":"var(--acc)";
  const root=h("section",{class:"card cAll"},h("div",{class:"row sp"},h("div",{class:"lab"},"Pendenze (inclinometro)"),h("div",{class:"row"},h("button",{onclick:()=>Incl.zero()},"Azzera"),h("button",{onclick:()=>{Incl.maxP=Incl.maxR=0}},"Reset max"))),
   h("div",{class:"row",style:"justify-content:space-around;margin-top:8px;align-items:flex-end"},h("div",{style:"text-align:center"},side,tp,mp),h("div",{style:"text-align:center"},rear,tr,mr)),seg,note);
  const deg=a=>a==null?"–":fmt(a,0)+"° · "+fmt(Math.tan(a/57.2958)*100,0)+"%";
  return{root,need:[],always:true,update(){const P=Incl.pitch,R=Incl.roll,cp=col(P),cr=col(R);
   side.innerHTML=`<line x1="8" x2="212" y1="110" y2="110" stroke="var(--line)" stroke-width="2"/><g transform="rotate(${-(P||0)} 110 110)"><path d="M28 94 Q28 82 40 78 L64 76 L84 56 Q88 52 94 52 L140 52 Q148 52 154 58 L170 76 L190 80 Q196 82 196 90 L196 98 L28 98 Z" fill="var(--card2)" stroke="${cp}" stroke-width="3.5" stroke-linejoin="round"/><path d="M92 58 L138 58 L156 76 L76 76 Z" fill="var(--bg2)" opacity=".8"/><circle cx="62" cy="98" r="12" fill="var(--bg)" stroke="${cp}" stroke-width="4"/><circle cx="162" cy="98" r="12" fill="var(--bg)" stroke="${cp}" stroke-width="4"/></g>`;
   rear.innerHTML=`<line x1="8" x2="212" y1="112" y2="112" stroke="var(--line)" stroke-width="2"/><g transform="rotate(${R||0} 110 112)"><path d="M54 96 L54 70 Q54 60 64 56 L76 42 Q80 38 86 38 L134 38 Q140 38 144 42 L156 56 Q166 60 166 70 L166 96 Z" fill="var(--card2)" stroke="${cr}" stroke-width="3.5" stroke-linejoin="round"/><path d="M82 44 L138 44 L148 58 L72 58 Z" fill="var(--bg2)" opacity=".8"/><rect x="48" y="88" width="16" height="24" rx="4" fill="var(--bg)" stroke="${cr}" stroke-width="4"/><rect x="156" y="88" width="16" height="24" rx="4" fill="var(--bg)" stroke="${cr}" stroke-width="4"/></g>`;
   setHTML(tp,P==null?"–":deg(P)+`<small>${P>0.5?"salita":P<-0.5?"discesa":"piano"}</small>`);setHTML(tr,R==null?"–":deg(R)+`<small>${R>0.5?"dx giù":R<-0.5?"sx giù":"piano"}</small>`);
   setTxt(mp,"max "+fmt(Incl.maxP,0)+"° (profilo)");setTxt(mr,"max "+fmt(Incl.maxR,0)+"° (laterale)");
   for(const k in sb)sb[k].classList.toggle("on",Incl.src===k);
   const fast=(V("speed")||0)>=15;setTxt(note,P==null&&R==null?"Nessuna sorgente: scegli Telefono per usare i sensori del telefono (fermo, su un supporto rigido).":(Incl.src!=="phone"&&Veh.p.esp&&fast?"Laterale in pausa sopra 15 km/h: le curve falserebbero la misura. Azzera su terreno piano.":"Azzera su terreno piano. Soglie: 20° attenzione, 30° limite."))}}},
 awd:()=>{const box=h("div",{style:"text-align:center"}),lbl=h("div",{style:"font-weight:800;font-size:17px;margin-top:6px;text-align:center"}),seg=h("div",{class:"stk",style:"height:14px;gap:3px;background:transparent"});
  const root=h("section",{class:"card c2"},h("div",{class:"lab"},"Richiesta trazione integrale"),box,lbl,seg,h("div",{class:"row sp lab",style:"margin-top:4px"},h("span",null,"Solo anteriore"),h("span",null,"4x4 pieno")));
  const NAMES=["Solo anteriore","Posteriore in attesa","Aiuto leggero","Aiuto medio","Aiuto forte","4x4 al massimo"];
  return{root,need:["awd"],update(){const x=V("awd"),n=x==null?0:clamp(Math.round(x),0,5),g=carGeom(Veh.p),sc=.5;
   const WO=wheelsOut(g),wl=WO.wl,xa=WO.xa,ra=x==null?0:n/5,bw=g.hw+WO.wW+10;let s=`<svg viewBox="${(-bw*sc).toFixed(1)} ${(-g.L*sc/2-8).toFixed(1)} ${(2*bw*sc).toFixed(1)} ${(g.L*sc+16).toFixed(1)}" style="height:150px;width:auto" role="img" aria-label="trazione"><g transform="scale(${sc})">`+carBodySVG(g);
   s+=`<path d="M${-xa} ${g.yF}H${xa}" stroke="var(--acc)" stroke-width="8" stroke-linecap="round"/>`;
   s+=`<path d="M${-xa} ${g.yR}H${xa}" stroke="var(--p)" stroke-width="8" stroke-linecap="round" opacity="${(.15+.85*ra).toFixed(2)}"/>`;
   if(g.c.drv==="shaft")s+=`<path d="M0 ${g.yF}V${g.yR}" stroke="var(--p)" stroke-width="7" opacity="${(.15+.85*ra).toFixed(2)}"/>`;
   for(const w in wl)s+=wheelRect(WO.wg,wl[w][0],wl[w][1],w[0]==="f"?"var(--acc)":"color-mix(in srgb,var(--p) "+Math.round(20+80*ra)+"%,var(--card2))","var(--fg)",3);
   setHTML(box,s+"</g></svg>");setTxt(lbl,x==null?"–":NAMES[n]);
   seg.innerHTML=[1,2,3,4,5].map(i=>`<i style="flex:1;border-radius:6px;background:${x!=null&&i<=n?"var(--p)":"var(--card2)"}"></i>`).join("")}}},
 gps:()=>{const s=h("div",{class:"val"});const root=h("section",{class:"card"},h("div",{class:"lab"},"Velocità GPS"),s);
  return{root,need:[],always:true,update(){setHTML(s,valHTML(GPS.spd,"km/h"))}}},
 altChart:()=>{const big=h("div",{class:"val"}),sub=h("div",{class:"lab",style:"text-transform:none;letter-spacing:0;margin-top:4px"}),ch=h("div",{style:"margin-top:8px"});
  const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Altitudine (GPS)"),big,sub,ch);
  return{root,need:[],always:true,update(){const t=Veh.trip;setHTML(big,valHTML(GPS.alt,"m"));
   setTxt(sub,t.altMin==null?"Nessun dato GPS: consenti la posizione al sito per vedere l'altitudine.":"min "+fmt(t.altMin,0)+" m · max "+fmt(t.altMax,0)+" m · salita +"+fmt(t.asc,0)+" m · discesa −"+fmt(t.desc,0)+" m");
   setHTML(ch,altSVG(t.ser.a,GPS.alt))}}},
 trip:()=>{
  const rec=h("button",{onclick:()=>{Trip.rec=!Trip.rec;if(Trip.rec)Trip.rows=[];rec.textContent=Trip.rec?"Ferma":"Registra"}},"Registra");
  const sav=h("button",{onclick:saveCsv},"Salva CSV");const rst=h("button",{onclick:()=>{finishTrip()}},"Azzera e salva");const box=h("div"),rs=h("div",{class:"lab",style:"margin-top:10px;text-transform:none;letter-spacing:0"});
  const root=h("section",{class:"card cAll"},h("div",{class:"row sp"},h("div",{class:"lab"},"Viaggio in corso"),h("div",{class:"row"},rst,rec,sav)),box,rs);
  return{root,need:[],always:true,update(){setHTML(box,tripView(Veh.trip));setTxt(rs,Trip.rec?"Registrazione in corso: "+Trip.rows.length+" righe":"")}}},
 prices:()=>{const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Prezzi carburante (€/litro) · media nazionale Mimit 14/11/2026"));const inps=Veh.fuels.map(f=>{const i=h("input",{type:"number",step:"0.001",value:f.price,"aria-label":"prezzo "+f.name,onchange:()=>{const v=parseFloat(i.value);if(v>0){f.price=v;U.prices[f.key]=v;savePrefs()}}});return h("div",{style:"flex:1;min-width:120px"},h("label",null,f.name),i)});
  const caps=Veh.fuels.map(f=>{const i=h("input",{type:"number",step:"1",value:tankL(f),"aria-label":"capacità "+f.name,onchange:()=>{const v=parseFloat(i.value);if(v>0){U.tank=U.tank||{};U.tank[f.key]=v;savePrefs()}}});return h("div",{style:"flex:1;min-width:120px"},h("label",null,"Serbatoio "+f.name+" (L)"),i)});
  root.append(h("div",{class:"row",style:"align-items:flex-end"},...inps),h("div",{class:"row",style:"align-items:flex-end;margin-top:6px"},...caps),h("div",{class:"lab",style:"margin-top:8px;text-transform:none;letter-spacing:0"},"Il consumo di GPL è quello dichiarato dalla centralina: può essere sottostimato."));
  return{root,need:[],always:true,update(){}}},
 history:()=>{
  const HFs=HF;const seg=h("div",{class:"seg",style:"margin-top:8px"});const btns={};[["0","Oggi"],["7","7 giorni"],["30","30 giorni"],["all","Tutto"]].forEach(([k,l])=>{btns[k]=h("button",{onclick:()=>{HF.preset=k;upd(true)}},l);seg.append(btns[k])});
  const dFrom=h("input",{type:"date","aria-label":"da",onchange:()=>{HF.preset="c";HF.from=dFrom.value?new Date(dFrom.value+"T00:00:00").getTime():null;upd(true)}}),dTo=h("input",{type:"date","aria-label":"a",onchange:()=>{HF.preset="c";HF.to=dTo.value?new Date(dTo.value+"T23:59:59").getTime():null;upd(true)}});
  const simChk=h("input",{type:"checkbox",style:"width:auto;min-height:0",onchange:()=>{HF.sim=simChk.checked;upd(true)}});
  const sum=h("div",{class:"sum"}),chart=h("div",{style:"margin-top:12px"}),list=h("div"),exp=h("div",{class:"row",style:"margin-top:12px"});
  exp.append(h("button",{onclick:()=>exportRange("csv")},"Esporta CSV"),h("button",{onclick:()=>exportRange("json")},"Esporta JSON"),h("button",{class:"danger",onclick:async()=>{const t=currentTrips();if(t.length&&confirm("Eliminare "+t.length+" viaggi dell'intervallo?")){await Store.remove(t.map(x=>x.id));upd(true)}}},"Elimina intervallo"));
  const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Storico viaggi · "+Veh.p.short),seg,h("div",{class:"row",style:"margin-top:8px"},h("div",{style:"flex:1;min-width:130px"},h("label",null,"Da"),dFrom),h("div",{style:"flex:1;min-width:130px"},h("label",null,"A"),dTo)),
   h("label",{style:"display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px"},simChk,"Includi viaggi simulati"),sum,chart,list,exp);
  let sig="";
  function upd(force){const trips=currentTrips();const s=JSON.stringify([HF,Store.trips.length,Store.trips[0]&&Store.trips[0].end,trips.length]);if(!force&&s===sig)return;sig=s;
   for(const k in btns)btns[k].classList.toggle("on",HF.preset===k);const S=histSummary(trips);
   const fcell=Object.keys(S.km).map(k=>{const f=FUELS[k]||{name:k,color:"p",icon:"pump"},km=S.km[k],l=S.lit[k]||0;return`<div style="border-left:3px solid var(--${f.color})"><span class="lab" style="color:var(--${f.color})">${icoHTML(f.icon)} ${f.name}</span><b>${fmt(S.costF[k]||0,2)} €</b><span class="lab">${fmt(km,0)} km · ${fmt(l,1)} L${l>.05&&km>.3?" · "+fmt(km/l,1)+" km/l":""}</span></div>`}).join("");
   setHTML(sum,`<div><span class="lab">Viaggi</span><b>${trips.length}</b></div><div><span class="lab">Distanza</span><b>${fmt(S.dist,1)} km</b></div><div><span class="lab">Durata</span><b>${fmtT(S.time)}</b></div>${fcell}${Veh.p.hybrid?`<div style="border-left:3px solid var(--y)"><span class="lab" style="color:var(--y)">${icoHTML("bolt")} Elettrico</span><b>${fmt(S.eOut,2)} kWh</b><span class="lab">rigenerati ${fmt(S.eIn,2)} · EV ${S.ev==null?"–":S.ev+"%"}</span></div>`:""}<div><span class="lab">Costo</span><b>${fmt(S.cost,2)} €</b><span class="lab">${S.dist>.3?fmt(S.cost/S.dist*100,1)+" €/100 km":""}</span></div>`);
   setHTML(chart,histChart(trips));list.replaceChildren(...(trips.length?trips.slice(0,40).map(t=>h("div",{class:"item",onclick:()=>openTrip(t)},h("div",null,new Date(t.start).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})+(t.sim?"  (sim)":""),h("div",{class:"sub"},fmtT(t.time)+" · "+fmt(t.vavg,0)+" km/h medi"+(t.ev!=null?" · EV "+t.ev+"%":""))),h("b",null,fmt(t.dist,1)+" km · "+fmt(t.cost,2)+" €"))):[h("div",{class:"sub",style:"margin-top:10px"},"Nessun viaggio nell'intervallo. I viaggi si salvano da soli quando ti scolleghi, oppure con \"Azzera e salva\".")]))}
  return{root,need:[],always:true,update(){if(dFrom.value===""&&HF.from)dFrom.value=new Date(HF.from).toISOString().slice(0,10);simChk.checked=HF.sim;upd(false)},refresh(){upd(true)}}},
 diag:()=>{const root=h("section",{class:"card cAll"},h("div",{class:"lab"},"Diagnostica"),h("pre",{class:"dbg",id:"dbg"},LOG.join("\n")));return{root,need:[],always:true,update(){}}},
};
