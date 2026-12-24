"use strict";
/* Auto Dash · dati finti della Demo, GPS, schermo acceso */
/* ---------- simulatore ---------- */
const Sim={tm:null,t:0,
 start(){Sim.t=Math.random()*5;Sim.stop();Sim.tm=setInterval(()=>Sim.step(0.5),500);Sim.step(0.5)},
 stop(){clearInterval(Sim.tm);Sim.tm=null},
 step(dt){
  Sim.t+=dt;const t=Sim.t,hy=Veh.p.hybrid;
  const speed=Math.max(0,62+52*Math.sin(t/9)+8*Math.sin(t/2.3));
  const ev=hy&&(speed<28||Math.sin(t/17)>0.55);
  const acc=Math.cos(t/9)*52/9;const thr=clamp(10+acc*5+(ev?-8:12),8,95);
  const fuelIdx=Math.sin(t/60)>0&&Veh.fuels.length>1?1:0;const fu=Veh.fuels[fuelIdx];
  const P=(hy?clamp(acc*1.4,-14,14):0);const V=46.5+P*0.12,I=P*1000/V;
  const vi=Math.round(V*64),ii=Math.round(I*10)&0xffff;
  const ch={speed,rpm:ev?0:900+speed*18+thr*4,pedal:14.5+Math.max(0,thr-10)*0.9,thr,load:ev?0:thr*.9,maf:ev?0:1.5+thr*.9,frate:ev?0:1.5+speed/14,
   cool:62+28*(0.5+0.5*Math.sin(t/70)),oil:70+18*(0.5+0.5*Math.sin(t/90)),iat:30,amb:6,v12:ev?12.6:14.3,level:fuelIdx?32:81,ftype:fu.codes[fu.codes.length-1],
   tqact:ev?0:Math.round(clamp(thr*.6,0,60)),tqreq:ev?0:Math.round(clamp(thr*.6+5,0,65)),tqref:236,fuelgs:ev?0:+((1.5+speed/14)*.208).toFixed(2),gear_a:speed<4?0:speed<22?1:speed<45?2:speed<75?3:4,
   tt_in:ev?120:Math.round(380+thr*4),tt_out:ev?110:Math.round(340+thr*3.5),cact:Math.round(30+thr*.35),egt:ev?90:Math.round(300+thr*4),gpf_in:ev?80:Math.round(250+thr*2),gpf_out:ev?70:Math.round(230+thr*2),
   rpm_e:hy?Math.round(speed*104):0,rpm_s:ev?0:Math.round((900+speed*18+thr*4)*2.006),
   soc:clamp(55+30*Math.sin(t/35),4,98),rail:170+thr*1.2,hv:{V,I},mode:[1,3,4,7,5][Math.floor(t/25)%5],gear:4,awd:[0,1,3,5,5][Math.floor(t/25)%5],
   esc:Math.floor(t/70)%2?170:174,hdc:Math.floor(t/50)%3===0?1:0,park:0,alat:clamp(9*Math.sin(t/4),-20,20),alon:clamp(acc*3,-24,24),v48:V,t48:24+14*(0.5+0.5*Math.sin(t/60))};
  if(Veh.p.id==="skoda-kamiq"){const g=speed<4?0:speed<22?1:speed<36?2:speed<50?3:speed<65?4:speed<82?5:speed<100?6:7;
   Object.assign(ch,{gear_a:g,gear_e:g,gear:Math.max(3,g+2),clu1:Math.round(60+25*(0.5+0.5*Math.sin(t/40))),clu2:Math.round(65+25*(0.5+0.5*Math.sin(t/45))),atf:Math.round(50+20*(0.5+0.5*Math.sin(t/80))),brkp:acc<-1.2?clamp(-acc*6,0,60):0,soc12:78,t12:18,i12:12.5,tqref:200})}
  const HYB=new Set(["soc","hv","v48","t48","rpm_e","rpm_s"]);let changed=false;for(const id of Object.keys(Veh.S)){const s=Veh.S[id];if(id in ch&&(hy||!HYB.has(id))){s.dead=false;Live.put(id,ch[id])}else if(!s.dead){s.dead=true;changed=true}}if(changed)Pages.refreshVisibility();
  {const al=Math.cos(t/9)*52/9,tot=clamp(al*90+(ev?-20:60),-250,600),r=clamp(.08+.1*ch.awd,0,.6),lat=clamp(ch.alat/20*.15,-.3,.3),qq=(x)=>Math.round(x);
   Live.put("tq_fl",qq(tot*(1-r)*(.5+lat)));Live.put("tq_fr",qq(tot*(1-r)*(.5-lat)));Live.put("tq_rl",qq(tot*r*(.5+lat)));Live.put("tq_rr",qq(tot*r*(.5-lat)));
   for(const k of["fl","fr","rl","rr"])Live.put("ws_"+k,speed*(1+(k[1]==="l"?-1:1)*ch.alat*.004));
   const br=al<-1.2?clamp(-al*25,0,100):0;Live.put("brk",Math.round(br));Live.put("abs",br>60&&Math.sin(t*3)>.5?1:0)}
    for(const w of["fl","fr","rl","rr"]){const f=w[0]==="f"?2.4:2.3;Live.put("tp_"+w,+(f+.05*Math.sin(t/20)+(w==="rr"?-0.1:0)).toFixed(2));Live.put("tt_"+w,Math.round(22+Math.min(18,speed/8)))}
  Live.put("steer",+(280*Math.sin(t/5)).toFixed(0));
  Live.hz=2;S_alt=1540+14*Math.sin(t/30);GPS.alt=S_alt;GPS.spd=speed;tick()}};
let S_alt=null;
const GPS={alt:null,spd:null,on:false};
function startGps(){if(GPS.on||!navigator.geolocation)return;GPS.on=true;navigator.geolocation.watchPosition(p=>{GPS.alt=p.coords.altitude;GPS.spd=p.coords.speed!=null?p.coords.speed*3.6:null},()=>{},{enableHighAccuracy:true,maximumAge:1000})}
/* il sistema toglie il blocco schermo quando l'app va in secondo piano: si richiede di nuovo al ritorno (vedi avvio.js) */
async function wake(){try{if(navigator.wakeLock&&!document.hidden)await navigator.wakeLock.request("screen")}catch(e){}}
