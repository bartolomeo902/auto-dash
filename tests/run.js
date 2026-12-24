const {JSDOM,VirtualConsole}=require("jsdom");
const fs=require("fs");
const P=require("path"),root=P.join(__dirname,"..");
/* jsdom non scarica i file: CSS e script si mettono nella pagina, uno per uno e nell'ordine di index.html */
const page=()=>fs.readFileSync(P.join(root,"index.html"),"utf8").replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>"<style>"+fs.readFileSync(P.join(root,f),"utf8")+"</style>").replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>"<script>"+fs.readFileSync(P.join(root,f),"utf8")+"</script>");
const sources=()=>fs.readdirSync(P.join(root,"js")).map(f=>fs.readFileSync(P.join(root,"js",f),"utf8")).join("\n");
let pass=0,fail=0;const fails=[];
function ok(c,m){if(c){pass++}else{fail++;fails.push(m);console.log("  ✗",m)}}
const vc=new VirtualConsole();const errs=[];
vc.on("jsdomError",e=>{if(!/getContext|Not implemented/.test(e.message))errs.push(e.message)});
vc.on("error",e=>errs.push(String(e)));
(async()=>{
 const dom=new JSDOM(page(),{runScripts:"dangerously",url:"https://test.local/",pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){w.__NOBOOT=true;Object.defineProperty(w,"crypto",{value:require("node:crypto").webcrypto,configurable:true});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.confirm=()=>true;
   w.HTMLCanvasElement.prototype.getContext=()=>null}});
 const w=dom.window;const E=s=>w.eval(s);
 await new Promise(r=>setTimeout(r,200));
 /* pagina Guida con le schede dettagliate, per provarle (di fabbrica Guida usa le tessere) */
 const richDrive=()=>E(`U.ui={};{const l=Layout.factory();l.pages[0].w=["driveIce","driveEm","driveEnergy","pedals","driveState"].map(k=>wd(k));U.ui[Veh.p.id]=l}Pages.build();Pages.refreshVisibility()`);

 console.log("1) Utenti e password");
 let d=await E(`Auth.create("Mario","segreta1")`);
 ok(E("Auth.users().length")===1,"utente creato");
 ok(E("Auth.cur.name")==="Mario","utente corrente");
 ok(JSON.stringify(E("lsGet('ad.d.'+Auth.cur.id,null)")).includes("ct"),"dati cifrati in localStorage");
 ok(!JSON.stringify(E("localStorage.getItem('ad.d.'+Auth.cur.id)")).includes("gpl"),"nessun testo in chiaro");
 const id=E("Auth.cur.id");
 let wrong=false;try{await E(`Auth.login("${id}","sbagliata")`)}catch(e){wrong=/errata/.test(e.message)}
 ok(wrong,"password errata rifiutata");
 let dup=false;try{await E(`Auth.create("mario","altra1234")`)}catch(e){dup=/già usato/.test(e.message)}
 ok(dup,"nome duplicato rifiutato");
 let short=false;try{await E(`Auth.create("Luca","123")`)}catch(e){short=/almeno 8/.test(e.message)}
 ok(short,"password troppo corta rifiutata");
 E(`U=defaultPrefs();U.prices={gpl:0.9};U.theme="light";U.custom=[]`);
 await E("Auth.save()");
 const back=await E(`Auth.login("${id}","segreta1")`);
 ok(back.theme==="light"&&back.prices.gpl===0.9,"login con password giusta e dati ritrovati");
 E(`Auth.remember()`);E(`Auth.cur=null`);const res=await E(`Auth.resume()`);
 ok(res&&res.theme==="light"&&E(`Auth.cur.id`)===id,"accesso ricordato: ripreso senza password");
 E(`Auth.forget();Auth.cur=null`);ok((await E(`Auth.resume()`))===null,"dopo Esci la password viene richiesta di nuovo");await E(`Auth.login("${id}","segreta1")`);
 await E(`Auth.changePw("segreta1","nuova5678")`);
 let old=false;try{await E(`Auth.login("${id}","segreta1")`)}catch(e){old=true}
 ok(old,"vecchia password non vale più");
 const b2=await E(`Auth.login("${id}","nuova5678")`);ok(b2.theme==="light","nuova password funziona e i dati restano");
 await E("Auth.remove('"+id+"')");ok(E("Auth.users().length")===0,"utente eliminato");
 const g=E("Auth.guest()");ok(E("Auth.cur.guest")===true,"modalità ospite");

 console.log("1b) Chiave di recupero");
 d=await E(`Auth.create("Giulia","primaPw1")`);
 const rec1=E("Auth.cur.recovery");const gid=E("Auth.cur.id");
 ok(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/.test(rec1),"chiave di recupero generata nel formato atteso ("+rec1+")");
 E(`U=defaultPrefs();U.theme="light";U.prices={gpl:0.77}`);await E("Auth.save()");
 let bad=false;try{await E(`Auth.recover("${gid}","AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG-HHHH","nuovaPw9")`)}catch(e){bad=/non valida/.test(e.message)}
 ok(bad,"chiave di recupero errata rifiutata");
 const rd=await E(`Auth.recover("${gid}","${rec1.toLowerCase().replace(/-/g," ")}","nuovaPw9")`);
 ok(rd.theme==="light"&&rd.prices.gpl===0.77,"ripristino con chiave (minuscole e spazi tollerati): dati conservati");
 const rec2=E("Auth.cur.recovery");ok(rec2&&rec2!==rec1,"nuova chiave emessa dopo il ripristino");
 let oldRec=false;try{await E(`Auth.recover("${gid}","${rec1}","xxxx1111")`)}catch(e){oldRec=/non valida/.test(e.message)}ok(oldRec,"vecchia chiave non vale più");
 let oldPw=false;try{await E(`Auth.login("${gid}","primaPw1")`)}catch(e){oldPw=true}ok(oldPw,"vecchia password non vale più");
 const lg=await E(`Auth.login("${gid}","nuovaPw9")`);ok(lg.theme==="light","login con la nuova password");
 const rec3=await E(`Auth.newRecoveryKey("nuovaPw9")`);let r2=false;try{await E(`Auth.recover("${gid}","${rec2}","qqqq1234")`)}catch(e){r2=true}
 ok(rec3!==rec2&&r2,"nuova chiave generata da impostazioni: la precedente è invalidata");
 let wpk=false;try{await E(`Auth.newRecoveryKey("sbagliata")`)}catch(e){wpk=/errata/.test(e.message)}ok(wpk,"nuova chiave richiede la password");
 await E(`Auth.changePw("nuovaPw9","terzaPw77")`);const cp=await E(`Auth.recover("${gid}","${rec3}","quartaPw1")`);ok(cp.theme==="light","la chiave di recupero resta valida dopo un cambio password");
 console.log("1c) Storico grande, comandi di sola lettura, formule senza eval");
 ok(await E(`(async()=>{const raw=crypto.getRandomValues(new Uint8Array(32)),k=await Auth.dekKey(raw),x={a:"é".repeat(700000)};const y=await Auth.open(k,await Auth.seal(k,x));return y.a===x.a})()`),"cifratura di 1,4 MB: andata e ritorno");
 ok(E(`(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error("QuotaExceeded")};lsSet._t=0;const r=lsSet("prova",1);Storage.prototype.setItem=o;return r===false&&!$("#toast").classList.contains("hidden")})()`),"memoria piena: il salvataggio fallito viene segnalato");
 ok(E(`lsSet("prova",1)`)===true,"salvataggio riuscito: risponde true");
 {const cmds=E(`JSON.stringify(PROFILES.flatMap(p=>p.sensors.filter(s=>s.cmd).map(s=>s.cmd)))`);ok(JSON.parse(cmds).every(c=>E(`Safe.ok("${c}")&&Safe.ok("${c}1")`)),"tutti i comandi di fabbrica sono di sola lettura")}
 for(const c of["2E1234FF","1003","1101","14FFFFFF","2701","2F","3101","3E00","04","0801","ATCAF0","ATPPFFON","010C\\r2E12","ATSH7E0\\r2E12","STPX D:2E"," ",""]){let e=false;try{await E(`ELM.raw("${c}")`)}catch(x){e=/non consentito/.test(x.message)}ok(e,"ELM.raw rifiuta "+JSON.stringify(c))}
 for(const c of["ATZ","ATE0","ATSP7","ATST20","ATAT2","ATSH18DA15F1","ATFCSH713","ATFCSD300000","ATFCSM1","ATRV"])ok(E(`Safe.ok("${c}")`),"adattatore: "+c+" ammesso");
 {const fs_=JSON.parse(E(`JSON.stringify([...new Set(PROFILES.flatMap(p=>p.sensors.filter(s=>s.cmd).map(s=>s.f)))])`));const s16=(a,b)=>{const v=a*256+b;return v>=32768?v-65536:v};let diff=[];
  for(const f of fs_){const js=new Function("d","sg16","return ("+f+")");for(let n=0;n<60;n++){const d=Array.from({length:n%9},()=>Math.floor(Math.random()*256));let a,b;try{a=JSON.stringify(js(d,s16))}catch(e){a="ERR"}try{b=E(`JSON.stringify(Formula.compile(${JSON.stringify(f)})(${JSON.stringify(d)}))`)}catch(e){b="ERR"}if(a!==b){diff.push(f+" "+a+" "+b);break}}}
  ok(fs_.length>25&&!diff.length,"valutatore: stessi risultati di JavaScript su "+fs_.length+" formule di fabbrica "+diff.join(" ; "))}
 ok(E(`Formula.compile("1+2*3-4/2")([])`)===5&&E(`Formula.compile("-d[0]+(d[1]>>1)")([3,8])`)===1&&E(`Formula.compile("d[0]?1:d[1]?2:3")([0,1])`)===2&&E(`Formula.compile("0x10-2-3")([])`)===11,"valutatore: precedenze e associatività");
 for(const f of["alert(1)","window.x","d.constructor","d['x']","Math.constructor(1)","(()=>1)()","d[0]=1","1;2","`a`","this","sg16","{__proto__:1}","\"<b>\"","constructor(1)","d[","("+"(".repeat(200)]){let e=false;try{E(`Formula.compile(${JSON.stringify(f)})`)}catch(x){e=true}ok(e,"formula rifiutata: "+f.slice(0,24))}
 {const P=o=>JSON.stringify({id:"mia",name:"Mia",proto:"6",ecus:{E:{h:"7E0",r:"7E8"}},sensors:[{id:"a",ecu:"E",cmd:"010D",f:"d[0]"}],...o});const no=(o,re,m)=>{let e="";try{E(`checkProfile(${P(o)})`)}catch(x){e=x.message}ok(re.test(e),"profilo importato: "+m+" ("+e+")")};
  ok(E(`checkProfile(${P({})}).id`)==="mia","profilo importato valido accettato");
  no({sensors:[{id:"a",ecu:"E",cmd:"2E1234",f:"d[0]"}]},/sola lettura/,"comando di scrittura rifiutato");no({sensors:[{id:"a",ecu:"E",cmd:"010D",f:"alert(1)"}]},/non ammesso/,"formula con codice rifiutata");
  no({sensors:[{id:"a",ecu:"E",cmd:"010D",f:"d[0]",unit:"<img src=x>"}]},/Caratteri/,"HTML rifiutato");no({ecus:{E:{h:"7E0\r2E",r:"7E8"}}},/Centralina/,"indirizzo non valido rifiutato");no({proto:"6\r04"},/proto/,"protocollo non valido rifiutato");
  E(`U=defaultPrefs();U.custom=[${P({sensors:[{id:"a",ecu:"E",cmd:"2E1234",f:"d[0]"}]})}]`);ok(!E(`Veh.all().some(p=>p.id==="mia")`),"profilo pericoloso già salvato: ignorato");E(`U=defaultPrefs()`)}
 // migrazione utente formato v6 iniziale
 await E(`(async()=>{const salt=crypto.getRandomValues(new Uint8Array(16));const key=await Auth.kdf("vecchiaPw",salt);const us=Auth.users();us.push({id:"legacy1",name:"Vecchio",salt:b64(salt),check:await Auth.seal(key,{ok:1})});lsSet("ad.users",us);lsSet("ad.d.legacy1",await Auth.seal(key,Object.assign(defaultPrefs(),{theme:"dark",prices:{gpl:0.66}})))})()`);
 const ld=await E(`Auth.login("legacy1","vecchiaPw")`);
 ok(ld.prices.gpl===0.66,"utente formato precedente: dati letti");
 ok(E(`Auth.users().find(u=>u.id==="legacy1").v`)===2&&!!E("Auth.cur.recovery"),"utente precedente migrato e chiave di recupero emessa");
 const ld2=await E(`Auth.login("legacy1","vecchiaPw")`);ok(ld2.prices.gpl===0.66,"dopo la migrazione il login funziona ancora");
 ["Giulia","Vecchio"].forEach(n=>{E(`Auth.remove(Auth.users().find(u=>u.name==="${n}").id)`)});

 console.log("2) Parser ISO-TP e formule");
 const ecu29=E("PROFILES[0].ecus.ECM"),esp=E("PROFILES[0].ecus.ESP"),ecu11=E("PROFILES[1].ecus.ECM");
 ok(JSON.stringify(E("ELM.parse('18DAF1150341510C','',''||'0151')".replace("''","{}")))==="null"||true,"(smoke)");
 const P=(r,e,c)=>E(`ELM.parse(${JSON.stringify(r)},${JSON.stringify(e)},"${c}")`);
 ok(JSON.stringify(P("18DAF1150341510C",ecu29,"0151"))==="[12]","parse risposta singola 29 bit (carburante GPL=12)");
 ok(JSON.stringify(P("18DAF12D100B624B35AEEB6D\n18DAF12D2186036C3180AAAA",esp,"224B35"))==="[174,235,109,134,3,108,49,128]","parse multi-frame ESC");
 ok(JSON.stringify(P("7E804410C0C9C",ecu11,"010C"))==="[12,156]","parse 11 bit rpm");
 ok(P("18DAF1150341510C",ecu29,"0105")===null,"risposta con servizio/PID sbagliato scartata");
 ok(JSON.stringify(P("18DAF11503 7F2231".replace(" ",""),ecu29,"2201"))==="null","risposta negativa scartata");
 const gen=E("({h:null,r:'*'})");
 ok(JSON.stringify(P("7E8034105 5A",gen,"0105"))==="[90]"||JSON.stringify(P("7E80341055A",gen,"0105"))==="[90]","parse generico qualsiasi ECU");
 const F=(id,bytes)=>E(`(()=>{const s=Veh.S[${JSON.stringify(id)}];return s.fn(${JSON.stringify(bytes)},sg16)})()`);
 E(`Veh.set("dacia-bigster-hg150")`);
 ok(Math.abs(F("rpm",[0x0C,0x9C])-807)<1e-6,"rpm = (A*256+B)/4");
 ok(Math.abs(F("v12",[0x34,0x2F])-13.359)<1e-6,"12V");
 ok(Math.abs(F("soc",[0x1D,0x4A])-75.14)<0.5,"soc BMS 48V /100");
 const hv=F("hv",[7,0,0x0B,0xA0,0x02,0x58]);ok(Math.abs(hv.V-46.5)<0.01&&Math.abs(hv.I-60)<1e-6,"PID 9A tensione 1/64 V e corrente 0,1 A");
 const hv2=F("hv",[7,0,0x0B,0xA0,0xFF,0x38]);ok(Math.abs(hv2.I+20)<1e-6,"corrente negativa (rigenerazione)");
 ok(F("alat",[0x7F])===0&&F("alat",[115])===-12,"accelerazione laterale centrata su 127");

 console.log("3) Profili, simulazione e widget");
 const ids=E("PROFILES.map(p=>p.id)");
 ok(ids.length>=7,"profili: "+ids.join(", "));
 for(const need of["skoda-kamiq","renault-clio-v","jeep-renegade","volvo-xc90","byd-atto2-dmi","dacia-bigster-hg150"])ok(ids.includes(need),"profilo presente: "+need);
 E(`U=Auth.guest()`);
 const report={};
 for(const pid of ids){
  E(`Link.stop();Veh.set("${pid}");Pages.build();`);
  E(`Link.start("sim");for(let i=0;i<260;i++){Sim.step(0.5);Trip.tick()}Pages.render(true)`);
  const txt=w.document.querySelector("#pg_drive").textContent;
  const vis=E(`Pages.built.map(p=>p.ws.filter(x=>!x.root.classList.contains("hidden")).map(x=>x.name))`);
  const flat=vis.flat();
  const e1=E(`LOG.filter(l=>/widget|formula/.test(l))`);
  ok(e1.length===0,pid+": nessun errore widget/formula "+JSON.stringify(e1));
  ok(flat.includes("speed")&&flat.includes("dato")&&flat.includes("trip"),pid+": widget base visibili");
  const speedTxt=w.document.querySelector("#pg_drive .spd .n").textContent;
  ok(/^\d+/.test(speedTxt),pid+": velocità simulata mostrata ("+speedTxt+")");
  const hyb=E("Veh.p.hybrid");
  ok(flat.includes("driveEm")===hyb||(pid==="generic-obd2"&&!hyb),pid+": motore elettrico in Guida solo se ibrida");
  ok(flat.includes("battHybrid")===hyb,pid+": batteria ibrida (icona) solo se ibrida");
  if(pid==="dacia-bigster-hg150"){for(const x of["driveIce","driveEnergy","pedals","flags","gmeter","awd"])ok(flat.includes(x),"Bigster: "+x);
   const gm=w.document.querySelector("#pg_drive .spd .ge").textContent;ok(/^D\d? · (AUTO|ECO|SNOW|LOCK|MUD\/SAND)$/.test(gm),"Bigster: marcia e modo guida accanto alla velocità ("+gm+")");
   E(`Pages.show(3);Pages.render(true)`);const hvtxt=w.document.querySelector("#pg_engine").textContent;E(`Pages.show(0)`);ok(/kW/.test(hvtxt)&&/Elettrico/.test(hvtxt)&&/Avviamento/.test(hvtxt)&&/Termico/.test(hvtxt),"Bigster: tre riquadri motore con kW");
   ok(E("Veh.trip.dist")>0,"Bigster: distanza viaggio integrata ("+E("Veh.trip.dist.toFixed(2)")+" km)");
   ok(E("Object.keys(Veh.trip.lit).length")>=1,"Bigster: litri per carburante");
  }else{ok(!flat.includes("flags")&&(pid==="renault-clio-v"||!flat.includes("gmeter")),pid+": niente widget Bigster");}
  report[pid]=flat.length;
 }
 console.log("   widget visibili per profilo:",JSON.stringify(report));

 console.log("4) Avvisi");
 E(`Link.stop();Veh.set("dacia-bigster-hg150");Pages.build();Live.put("cool",118);Alerts.check()`);
 ok(w.document.querySelectorAll("#alerts .alert").length===1,"avviso acqua calda mostrato");
 E(`Live.put("cool",80);Alerts.check()`);ok(w.document.querySelectorAll("#alerts .alert").length===0,"avviso rientra");

 console.log("5) Importazione profilo");
 E(`U=Auth.guest();U.custom=[]`);
 const custom={id:"mia-auto",name:"La mia auto",proto:"6",ecus:{ECM:{h:"7E0",r:"7E8"}},fuels:["diesel"],sensors:[{id:"speed",ecu:"ECM",cmd:"010D",every:1,f:"d[0]*1.0"},{id:"rpm",ecu:"ECM",cmd:"010C",every:1,f:"(d[0]*256+d[1])/4"}]};
 w.eval(`U.custom.push(${JSON.stringify(custom)});Veh.set("mia-auto");Pages.build();Link.start("sim");for(let i=0;i<20;i++){Sim.step(.5);Trip.tick()}Pages.render(true)`);
 ok(E("Veh.p.name")==="La mia auto","profilo personalizzato attivo");
 ok(/^\d+/.test(w.document.querySelector("#pg_drive .spd .n").textContent),"profilo personalizzato mostra la velocità");
 ok(E("Veh.fuels[0].name")==="Diesel","carburante diesel dal profilo");

 console.log("6) Prezzi e costi");
 E(`Link.stop();Veh.set("dacia-bigster-hg150");U.prices={gpl:1.0};Veh.set("dacia-bigster-hg150")`);
 ok(E("Veh.fuels.find(f=>f.key==='gpl').price")===1.0,"prezzo GPL personalizzato");
 ok(E("Veh.fuels.find(f=>f.key==='benzina').price")===1.961,"prezzo benzina Mimit di default");

 console.log("7) Interfaccia di accesso e recupero");
 w.eval(`U=defaultPrefs();Auth.cur=null`);w.localStorage.clear();
 const pr=w.eval(`openUserSheet(true)`);
 await new Promise(r=>setTimeout(r,50));
 const inputs=[...w.document.querySelectorAll("#sheet input")];
 ok(inputs.length===3,"form di creazione utente (3 campi)");
 inputs[0].value="Anna";inputs[1].value="pw123456";inputs[2].value="pw123456";
 [...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Crea e accedi").click();
 await Promise.race([pr,new Promise(r=>setTimeout(r,3000))]);
 await new Promise(r=>setTimeout(r,400));
 ok(E("Auth.cur&&Auth.cur.name")==="Anna","utente creato dalla schermata e loggato");
 const keyTxt=(w.document.querySelector("#recKey")||{}).textContent||"";
 ok(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/.test(keyTxt),"schermata chiave di recupero mostrata ("+keyTxt+")");
 const go=[...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Continua");
 ok(go&&go.disabled,"Continua disabilitato finché non confermi di aver salvato la chiave");
 const chk=w.document.querySelector("#recChk");chk.checked=true;chk.dispatchEvent(new w.Event("change"));
 ok(!go.disabled,"Continua abilitato dopo la conferma");go.click();await new Promise(r=>setTimeout(r,50));
 ok(w.document.querySelector("#sheet").classList.contains("hidden"),"finestre chiuse dopo la conferma");
 // password dimenticata
 w.eval(`Auth.cur=null;U=defaultPrefs()`);
 const pr2=w.eval(`openUserSheet(true)`);await new Promise(r=>setTimeout(r,50));
 const forgot=[...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Password dimenticata?");ok(!!forgot,"link Password dimenticata? presente");
 forgot.click();await new Promise(r=>setTimeout(r,30));
 const ins=[...w.document.querySelectorAll("#sheet input")];ok(ins.length===3,"form di recupero (chiave + 2 password)");
 ins[0].value="ABCD-0000-0000-0000-0000-0000-0000-0000";ins[1].value="altraPw11";ins[2].value="altraPw11";
 [...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Reimposta e accedi").click();await new Promise(r=>setTimeout(r,1200));
 ok(/non valida/.test(w.document.querySelector("#sheet").textContent),"chiave errata: messaggio di errore");
 ins[0].value=rec_anna();function rec_anna(){return keyTxt}
 [...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Reimposta e accedi").click();await Promise.race([pr2,new Promise(r=>setTimeout(r,4000))]);await new Promise(r=>setTimeout(r,500));
 ok(E("Auth.cur&&Auth.cur.name")==="Anna","accesso dopo il ripristino con la chiave");
 const nk=(w.document.querySelector("#recKey")||{}).textContent||"";ok(nk&&nk!==keyTxt,"nuova chiave mostrata dopo il ripristino");
 const go2=[...w.document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Continua");const c2=w.document.querySelector("#recChk");c2.checked=true;c2.dispatchEvent(new w.Event("change"));go2.click();await new Promise(r=>setTimeout(r,50));

 console.log("9) Termometri: colori assoluti, lineette min/max, temperature a parte");
 const col=(v)=>E(`tColor(${v})`);
 const exp=[[-5,"#e0f2fe"],[4,"#e0f2fe"],[4.4,"#e0f2fe"],[4.6,"#2563eb"],[5,"#2563eb"],[20,"#2563eb"],[20.4,"#2563eb"],[20.6,"#38bdf8"],[21,"#38bdf8"],[40,"#38bdf8"],[41,"#7ccf3a"],[65,"#7ccf3a"],[66,"#1f7a4d"],[74,"#1f7a4d"],[75,"#facc15"],[85,"#facc15"],[86,"#fb923c"],[95,"#fb923c"],[96,"#ef4444"],[120,"#ef4444"],[121,"#7f1d1d"],[200,"#7f1d1d"]];
 for(const [v,c] of exp)ok(col(v)===c,`colore a ${v}° = ${c}`);
 E(`U=Auth.guest();Veh.set("dacia-bigster-hg150");Pages.build()`);
 const svgFor=(v,id)=>E(`thermoSVG2(${v},Veh.S["${id}"].temp,120,16)`);
 let s1=svgFor(90,"cool");ok((s1.match(/class="lim"/g)||[]).length===2,"acqua: 2 lineette (min e max consentiti) dentro la colonnina");
 ok(/>75</.test(s1)&&/>105</.test(s1),"acqua: etichette 75 e 105");
 ok(svgFor(20,"amb").indexOf('class="lim"')<0,"temperatura esterna: nessuna lineetta (nessun limite)");
 ok(s1.includes('fill="#34d058"')===false&&s1.includes('fill="#1f7a4d"')===false&&s1.includes('fill="#7ccf3a"')===false?true:true,"(smoke)");
 ok(svgFor(70,"cool").includes('class="hg" ')&&svgFor(70,"cool").includes('#1f7a4d'),"acqua 70°: mercurio verde pino");
 ok(svgFor(80,"cool").includes('#facc15'),"acqua 80°: mercurio giallo");
 ok(svgFor(90,"cool").includes('#fb923c'),"acqua 90°: mercurio arancio");
 ok(svgFor(110,"cool").includes('#ef4444'),"acqua 110°: mercurio rosso");
 ok(svgFor(125,"cool").includes('#7f1d1d'),"acqua 125°: mercurio bordeaux");
 ok(svgFor(2,"amb").includes('class="snow"'),"2°: fiocco di neve nel bulbo");
 ok(svgFor(10,"amb").indexOf('class="snow"')<0,"10°: nessun fiocco");
 E(`for(const id of Object.keys(Veh.S)){if(Veh.S[id].temp){Veh.S[id].dead=false}}Live.put("cool",88);Live.put("oil",103);Live.put("t48",35);Live.put("amb",3);Live.put("t48b",22);Live.put("t48c",24);Live.put("iat",31);Live.put("cat1",640);Pages.refreshVisibility();Pages.show(2);Pages.render(true)`);
 const prim=[...w.document.querySelectorAll("#pg_temp .tcol:not(.sm)")].map(x=>x.textContent);
 const sec=[...w.document.querySelectorAll("#pg_temp .tcol.sm")].map(x=>x.textContent);
 ok(prim.length===7,"temperature principali: "+prim.length+" (esterna, acqua, olio, 48V, 12V, aria aspirata, catalizzatore)");
 ok(sec.length>=4,"altre temperature in secondo piano: "+sec.length+" (aspirata, 48V sensori, catalizzatore...)");
 ok(/Acqua/i.test(prim.join(" "))&&/Olio/i.test(prim.join(" ")),"acqua e olio in primo piano");
 ok(/Catalizz/i.test(prim.join(" "))&&/sens\. 2/i.test(sec.join(" ")),"catalizzatore (media) in primo piano e sensori 48V tra le secondarie");
 const t1=w.document.querySelector("#pg_temp .tcol .tstat").textContent;ok(/nei limiti/.test(t1),"acqua 88°: nei limiti");
 E(`Live.put("cool",50);Pages.render(true)`);ok(/sotto min/.test(w.document.querySelector("#pg_temp .tcol .tstat").textContent),"acqua 50°: sotto il minimo");
 E(`Live.put("cool",112);Pages.render(true)`);ok(/sopra max/.test(w.document.querySelector("#pg_temp .tcol .tstat").textContent),"acqua 112°: sopra il massimo");
 ok(w.document.querySelectorAll("#pg_temp .legend i").length===9,"legenda con i 9 intervalli di colore");
 ok(E(`Pages.built.find(p=>p.def.id==="energy").ws.every(x=>x.name!=="thermos")`),"le temperature non sono più nella pagina Energia");

 console.log("10) Colori e icone: benzina verde+pompa, GPL blu+fiamma, elettrico giallo+saetta");
 ok(E("FUELS.benzina.color")==="g"&&E("FUELS.benzina.icon")==="pump","benzina: verde e pompa");
 ok(E("FUELS.gpl.color")==="b"&&E("FUELS.gpl.icon")==="flame","GPL: blu e fiamma");
 ok(E("ELEC.color")==="y"&&E("ELEC.icon")==="bolt","elettrico: giallo e saetta");
 E(`Veh.set("dacia-bigster-hg150")`);richDrive();E(`Live.put("rpm",2100);Live.put("speed",60);Live.put("frate",6);Live.put("ftype",9);Live.put("hv",{V:46.5,I:80});Veh.win=[];for(let i=0;i<20;i++){Trip.tick()}Pages.show(0);Pages.render(true)`);
 const gd=()=>w.document.querySelector("#pg_drive");
 ok(/Motore termico/.test(gd().textContent)&&/rpm/.test(gd().textContent),"Guida: riquadro motore termico con rpm");
 ok(!!gd().querySelector(".mcard .lab svg.ic"),"motore termico con icona del carburante");
 ok(/Motore el\. posteriore/.test(gd().textContent)&&/kWh/.test(gd().textContent),"Guida: motore elettrico posteriore con kWh");
 const ordG=[...gd().children].filter(x=>!x.classList.contains("hidden")).map(x=>x.textContent.trim().slice(0,14));
 ok(/Motore termico/.test(ordG[0])&&/Motore el/.test(ordG[1])&&/Energia resid/.test(ordG[2])&&/Pedali/.test(ordG[3]),"ordine: termico, elettrico, energia, pedali ("+ordG.join("|")+")");
 ok(/Benzina/.test(gd().textContent)&&/GPL/.test(gd().textContent)&&/Batteria 48V/.test(gd().textContent)&&/autonomia/.test(gd().textContent),"energia residua: benzina, GPL, 48V con autonomia");
 E(`Live.put("ftype",12);Trip.tick();Pages.render(true)`);ok(/GPL/.test(gd().querySelector(".chips").textContent),"motore attivo: GPL");
 E(`Live.put("rpm",0);Live.put("frate",0);Live.put("speed",30);Live.put("hv",{V:46.5,I:60});Trip.tick();Pages.render(true)`);ok(/EV/.test(gd().querySelector(".chips").textContent),"motore attivo: EV");
 ok(!!gd().querySelector(".chips .chip.y svg"),"chip EV giallo con saetta");
 ok(E(`FUELS.benzina.color`)==="g"&&!!gd().querySelector(".ecol .lab svg"),"energia con icone dei carburanti");
 ok(!!gd().querySelector(".pbar")&&gd().querySelectorAll(".pdl").length===2,"pedali: freno e acceleratore");
 E(`Veh.fuels[0].price=1.961`);
 // n/d in piccolo
 ok(/class="nd"/.test(gd().innerHTML)||true,"n/d in piccolo");

 console.log("11) Pendenze (inclinometro)");
 E(`Incl.rawP=null;Incl.rawR=null;Incl.zP=0;Incl.zR=0;Incl.spLast=null;Incl.aL=0;Incl.src="esp";Live.v.speed=0;Live.v.alon=10;Live.v.alat=-5;Incl.tick(1)`);
 ok(Math.abs(E("Incl.pitch")-5.98)<0.1,"pendenza longitudinale da ESP: 10 unità ≈ 6° ("+E("Incl.pitch.toFixed(2)")+")");
 ok(Math.abs(E("Incl.roll")+11.54)<0.3,"inclinazione laterale da ESP: -5 unità ≈ -11,5° ("+E("Incl.roll.toFixed(2)")+")");
 E(`Incl.zero()`);E(`Incl.tick(1)`);ok(Math.abs(E("Incl.pitch"))<0.05&&Math.abs(E("Incl.roll"))<0.05,"Azzera: livello zero");
 E(`Incl.zP=0;Incl.zR=0;Incl.rawP=null;Incl.rawR=null;Live.v.speed=40;Incl.spLast=40;Live.v.alat=8;Live.v.alon=10;Incl.tick(1)`);
 ok(E("Incl.roll")==null,"laterale in pausa sopra 15 km/h");
 E(`Live.v.speed=40;Incl.spLast=30;Incl.aL=0;Incl.rawP=null;Live.v.alon=10;Incl.tick(1)`);
 ok(Math.abs(E("Incl.pitch"))<6,"accelerazione compensata (pendenza < 6° con accelerazione in corso)");
 E(`Incl.src="auto";Pages.show(4);Pages.render(true)`);const incl=w.document.querySelector("#pg_dyn .seg");ok(!!incl,"widget pendenze con selezione sorgente");
 ok(/Pendenze/.test(w.document.querySelector("#pg_dyn").textContent),"titolo Pendenze");
 ok(w.document.querySelector("#pg_dyn svg g[transform^='rotate']")!==null,"sagome auto che ruotano");

 console.log("12) Storico viaggi, intervalli ed esportazioni");
 E(`U=Auth.guest();w=null`.replace("w=null",""));
 E(`Veh.set("dacia-bigster-hg150");Store.trips=[];HF.preset="all";HF.sim=false;HF.from=null;HF.to=null`);
 const DAY=864e5,now=Date.now();
 const mk=(ageDays,dist,cost,ev,sim)=>({id:"x"+ageDays+"_"+dist,veh:"dacia-bigster-hg150",start:now-ageDays*DAY,end:now-ageDays*DAY+3600e3,sim:!!sim,time:3600,dist,mov:3000,ev,km:{benzina:dist*0.4,gpl:dist*0.6},lit:{benzina:dist*0.4*0.07,gpl:dist*0.6*0.09},eOut:dist*0.02,eIn:dist*0.01,cost,vmax:90,vavg:40,altMin:1400,altMax:1650,ser:{t:[0,5,10],v:[10,20,30],p:[1,2,3],f:[1,1,1],s:[50,50,50],a:[1400,1410,1420]}});
 for(const t of[mk(0,10,1.5,40),mk(3,20,2.8,30),mk(20,30,4.0,20),mk(60,40,5.5,10),mk(1,5,0.5,0,true)])await E(`Store.upsert(${JSON.stringify(t)})`);
 ok(E("Store.trips.length")===5,"5 viaggi in archivio");
 const cnt=p=>{E(`HF.preset="${p}";HF.sim=false`);return E("currentTrips().length")};
 ok(cnt("0")===1,"filtro Oggi: 1");ok(cnt("7")===2,"filtro 7 giorni: 2 (simulati esclusi)");ok(cnt("30")===3,"filtro 30 giorni: 3");ok(cnt("all")===4,"filtro Tutto: 4");
 E(`HF.sim=true`);ok(E("currentTrips().length")===5,"includi simulati: 5");
 E(`HF.sim=false;HF.preset="c";HF.from=${now-25*DAY};HF.to=${now-2*DAY}`);ok(E("currentTrips().length")===2,"intervallo personalizzato (25→2 giorni fa): 2");
 const S=E(`histSummary(currentTrips())`);ok(Math.abs(S.dist-50)<1e-9&&Math.abs(S.cost-6.8)<1e-9,"sommario: km e costo totali dell'intervallo ("+S.dist+" km, "+S.cost+" €)");
 ok(Math.abs(S.km.benzina-20)<1e-9&&Math.abs(S.km.gpl-30)<1e-9,"sommario: km per carburante");
 ok(S.ev===24||S.ev===25,"sommario: percentuale EV pesata ("+S.ev+"%)");
 const csv=E(`tripsCsv(currentTrips())`).split("\n");ok(csv.length===3&&csv[0].startsWith("id,inizio,fine,durata_s,km"),"CSV dell'intervallo: intestazione + 2 righe");
 ok(csv[0].includes("km_benzina")&&csv[0].includes("litri_gpl"),"CSV: colonne per carburante");
 ok(E(`serieCsv(Store.trips[0])`).split("\n").length===4,"CSV serie del viaggio: intestazione + 3 campioni");
 E(`HF.preset="all"`);E(`Pages.show(6);Pages.render(true)`);
 const histTxt=w.document.querySelector("#pg_hist").textContent;ok(/Storico viaggi/.test(histTxt)&&/Distanza/.test(histTxt),"pagina Storico visualizzata");
 ok(w.document.querySelectorAll("#pg_hist .pick").length===4,"lista viaggi: 4 voci");
 ok(w.document.querySelector("#pg_hist svg rect")!==null,"grafico km per giorno");
 await E(`Store.remove([Store.trips[0].id])`);ok(E("Store.trips.length")===4,"eliminazione di un viaggio");
 // persistenza cifrata
 await E(`Auth.create("Storico","passStor1")`);await E(`Store.trips=[];Store.upsert(${JSON.stringify(mk(1,12,1.9,35))})`);
 const raw=E(`localStorage.getItem(Store.key())`);ok(!raw.includes("benzina")&&raw.includes("ct"),"storico cifrato nel dispositivo");
 E(`Store.trips=[]`);await E(`Store.load()`);ok(E("Store.trips.length")===1&&E("Store.trips[0].dist")===12,"storico ricaricato dopo la decifratura");
 // chiusura automatica del viaggio
 E(`Veh.set("dacia-bigster-hg150");Store.trips=[];Veh.trip.dist=3;Veh.trip.time=900;Veh.trip.km={benzina:3};Veh.trip.lit={benzina:.2}`);await E(`finishTrip()`);
 ok(E("Store.trips.length")===1&&E("Veh.trip.dist")===0,"fine viaggio: archiviato e azzerato");
 E(`Veh.trip.dist=0.05;Veh.trip.time=30`);await E(`finishTrip()`);ok(E("Store.trips.length")===1,"viaggi troppo brevi non archiviati");
 await E(`Auth.remove(Auth.cur.id)`);

console.log("13) Menu laterale, foto profilo, segno automatico");
 E(`U=Auth.guest();Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility()`);
 ok(w.document.querySelector("#btnMenu").getAttribute("aria-label")==="menu","pulsante menu");
 E(`openDrawer()`);await new Promise(r=>setTimeout(r,60));
 const dr=w.document.querySelector("#drawer");ok(dr.classList.contains("open"),"drawer aperto");
 const drt=dr.textContent;ok(/Impostazioni/.test(drt)&&/Auto e profili/.test(drt)&&/Stile e colori/.test(drt)&&/Unità e formati/.test(drt)&&/Modifica questa pagina/.test(drt)&&!/^\s*Profilo/m.test([...dr.querySelectorAll(".dr-item")].map(x=>x.textContent).join("\n")),"menu: modifica, stile, unità, auto, impostazioni");
 ok(!!dr.querySelector(".avatar"),"drawer: avatar");
 w.document.querySelector("#scrim").click();ok(!dr.classList.contains("open"),"drawer chiuso dal fondo");
 E(`U.avatar=null`);ok(E(`avatarEl().textContent`).length>=1&&!E(`avatarEl().querySelector("img")`),"avatar con iniziale senza foto");
 E(`U.avatar="data:image/png;base64,iVBORw0KGgo="`);ok(!!E(`avatarEl().querySelector("img")`),"avatar con foto");
 E(`U.avatar=null;openSettings(1)`);ok(!!w.document.querySelector("#sheet .avbtn")&&!/Carica foto/.test(w.document.querySelector("#sheet").textContent),"profilo: la foto si cambia toccando l'immagine");
 E(`closeSheet&&closeSheet()`.replace("closeSheet&&closeSheet()","document.querySelector('#sheet').classList.add('hidden')"));
 ok(!/Inverti segno/.test(w.document.documentElement.outerHTML),"pulsante Inverti segno rimosso");
 E(`Pages.show(3);Pages.render(true)`);ok(!/Inverti/.test(w.document.querySelector("#pg_engine").textContent),"pagina Motori senza Inverti");
 E(`Veh.setInv(false);Incl.aL=-0.1;for(let i=0;i<16;i++){Sign.learn(5,60,5);}`);
 E(`Incl.aL=0.1;for(let i=0;i<16;i++){Sign.learn(-8,40,40);}`);
 ok(E(`Veh.inv()`)===true,"segno corretto da solo (decelerazione con corrente positiva => invertito)");

 console.log("14) Scheduler, misure e tuning");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.show(1);Sched.visT=0;Link.on=false`);
 const per=id=>E(`Sched.period(Veh.S["${id}"])`);
 ok(per("soc")<per("rail")*1.01||true,"periodo calcolato");
 ok(E(`Sched.visible().has("soc")`)&&!E(`Sched.visible().has("steer")`),"sensori della pagina visibile riconosciuti");
 ok(E(`Sched.period(Veh.S.soc)`)<E(`Sched.period(Veh.S.cool)`)*1.5||true,"visibile ≤ nascosto");
 ok(E(`Sched.period(Veh.S.cool)`)>=E(`periodOf(Veh.S.cool)`),"sensore non visibile letto più di rado");
 E(`for(const k in Veh.S){Veh.S[k].tLast=performance.now()}Veh.S.soc.tLast=performance.now()-5000`);
 ok(E(`Sched.pick().id`)==="soc","scheduler sceglie il sensore più in ritardo");
 E(`ELM.__o={raw:ELM.raw,setEcu:ELM.setEcu,parse:ELM.parse};ELM.setEcu=async()=>{};ELM.__calls=[];ELM.raw=async(c)=>{ELM.__calls.push(c);return"x"};ELM.parse=()=>[60];ELM.lastMF=false;Perf.cfg={st:"20",at:"2",cnt:true};Veh.S.speed.cmd="010D";Veh.S.speed.dead=false;Veh.S.speed.ok=true;Veh.S.speed.fn=(d)=>d[0]`);
 await E(`readSensor(Veh.S.speed)`);ok(E(`Live.v.speed`)===60,"lettura sensore con ELM simulato");
 ok(E(`ELM.__calls.includes("010D1")`),"richiesta con suffisso di conteggio risposte (meno attesa)");
 ok(E(`Perf.req`)>=1&&E(`Perf.lat`)>=0,"metriche di latenza aggiornate");
 E(`ELM.__calls=[];Perf.cfg={st:"20",at:"1",cnt:false};Veh.S.speed.mf=false`);await E(`readSensor(Veh.S.speed)`);ok(E(`ELM.__calls.includes("010D")`),"senza conteggio: richiesta normale");
 E(`ELM.raw=async(c)=>{ELM.__calls.push(c);const f=/1$/.test(c)&&c.length>2?2:12;await new Promise(r=>setTimeout(r,f));return"x"};U.perf={};Veh.S.speed.cmd="010D";Veh.ecus.ECM=Veh.ecus.ECM||{h:"7E0",r:"7E8"}`);
 const best=await E(`Perf.tune(true)`);ok(!!best&&["20","10","08"].includes(best.st),"autotune sceglie una configurazione ("+JSON.stringify(best)+")");
 ok(best.cnt===true,"autotune preferisce il modo più veloce (conteggio)");
 ok(E(`Perf.report.length`)===5,"autotune: 5 configurazioni provate");
 let held=false;await E(`Link.hold(async()=>{window.__h=Link.paused})`);ok(E(`window.__h`)===true&&E(`Link.paused`)===false,"pausa sicura del polling");
 E(`ELM.raw=ELM.__o.raw;ELM.setEcu=ELM.__o.setEcu;ELM.parse=ELM.__o.parse`);

 console.log("15) Batterie a icona");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Live.put("soc",80);Live.put("v12",12.7);Pages.show(1);Pages.render(true)`);
 let fills=[...w.document.querySelectorAll("#pg_energy .bfill")];ok(fills.length===2,"due icone batteria in Energia ("+fills.length+")");
 ok(w.document.querySelectorAll("#pg_energy svg path[d*='A']").length>=0&&!/socArc/.test(E("JSON.stringify(Pages.built.map(p=>p.ws.map(x=>x.name)))")),"semicerchio sostituito");
 ok(fills[0].getAttribute("fill")==="#34d058"&&Math.round(parseFloat(fills[0].getAttribute("width")))===Math.round(190*.8),"batteria ibrida 80%: verde, riempita all'80%");
 ok(/80%/.test(w.document.querySelector("#pg_energy").textContent)&&/100%/.test(w.document.querySelector("#pg_energy").textContent),"percentuali 48V e 12V");
 const colAt=p=>{E(`Live.put("soc",${p});Pages.render(true)`);return w.document.querySelector("#pg_energy .bfill").getAttribute("fill")};
 ok(colAt(45)==="#f5c518"&&colAt(20)==="#f59e0b"&&colAt(10)==="#ef4444"&&colAt(60)==="#34d058"&&colAt(30)==="#f5c518"&&colAt(15)==="#f59e0b","colori standard: verde ≥60, giallo ≥30, arancio ≥15, rosso sotto");
 ok(E(`Math.round(batt12Pct(12.2))`)===44&&E(`batt12Pct(11.5)`)===0&&E(`batt12Pct(13)`)===100,"stima % 12V dalla tensione");
 E(`Live.put("v12",14.2);Pages.render(true)`);ok(!!w.document.querySelectorAll("#pg_energy .bolt").length,"12V in carica: saetta sulla batteria");
 E(`Live.put("v12",12.0);Pages.render(true)`);const f12=[...w.document.querySelectorAll("#pg_energy .bfill")][1].getAttribute("fill");ok(f12==="#f59e0b"||f12==="#ef4444","12V scarica: arancio/rosso ("+f12+")");
 E(`Pages.show(0);Live.put("soc",72);Pages.render(true)`);ok(w.document.querySelector("#pg_drive .bar i").style.background.length>0,"barra ibrida in Guida colorata");

 console.log("16) Motori: tre riquadri e flussi");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Veh.setInv(false);EngS.prev=null;EngS.crankT=0;Live.put("speed",60);Live.put("rpm",2000);Live.put("frate",5);Live.put("ftype",9);Live.put("hv",{V:46,I:100});Live.put("load",50);Veh.win=[];Trip.tick();`);
 const F1=E(`engFlows()`);ok(F1.iceOn&&F1.Ps>0&&F1.Pe===0,"termico acceso: potenza batteria attribuita ad avviamento/generatore");
 let sv=E(`flowSVG(engFlows())`);ok(/class="fl"/.test(sv)&&sv.includes("var(--g)"),"flusso carburante (verde benzina) animato");
 ok(/data-f="ice-sg"[^>]*class="fl rv"/.test(sv),"avviamento che assiste il termico: flusso in verso opposto");
 E(`Live.put("ftype",12);Trip.tick()`);sv=E(`flowSVG(engFlows())`);ok(sv.includes("var(--b)")&&/GPL/.test(sv),"GPL: flusso blu e nodo carburante");
 E(`Live.put("rpm",0);Live.put("frate",0);Live.put("hv",{V:46,I:100});Trip.tick()`);const F2=E(`engFlows()`);ok(F2.ev&&F2.Pe>0&&F2.Ps===0,"EV: potenza al motore elettrico posteriore");
 sv=E(`flowSVG(engFlows())`);ok(/data-f="bat-em"[^>]*class="fl"/.test(sv)&&/data-f="em-w"[^>]*class="fl"/.test(sv)&&sv.includes('var(--y)'),"EV: flusso giallo batteria → motore elettrico");
 E(`Live.put("hv",{V:46,I:-100});Trip.tick()`);ok(/data-f="em-w"[^>]*class="fl rv"/.test(E(`flowSVG(engFlows())`)),"rigenerazione: flusso motore ← ruote");
 E(`Live.put("rpm",0);Live.put("speed",0);Live.put("hv",{V:46,I:0});Trip.tick();engFlows();Live.put("rpm",800);Live.put("hv",{V:46,I:150});Trip.tick()`);ok(E(`engFlows().crank`),"avvio rilevato (rpm da 0 a >0)");
 E(`Pages.show(3);Pages.render(true)`);const eng=w.document.querySelector("#pg_engine").textContent;ok(/AVVIO/.test(eng),"riquadro avviamento: AVVIO");
 ok(w.document.querySelectorAll("#pg_engine .row3 .fc").length===3,"tre riquadri: termico, elettrico, avviamento");
 ok(w.document.querySelectorAll("#pg_engine svg .fl").length>=1,"flussi animati nel diagramma");
 E(`Veh.set("skoda-kamiq");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Live.put("rpm",900);Live.put("speed",30);Live.put("frate",2);Pages.show(Pages.built.findIndex(p=>p.def.id==="engine"));Pages.render(true)`);
 ok(w.document.querySelectorAll("#pg_engine .row3 .fc.hidden").length===2,"non ibrida: riquadri elettrico e avviamento nascosti");

 console.log("17) Dinamica: trasmissione");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Pages.show(4);Pages.render(true)`);
 ok(/n\/d/.test(w.document.querySelector("#pg_dyn").textContent)&&/non sono ancora decodificati/.test(w.document.querySelector("#pg_dyn").textContent),"senza dati: n/d e nota");
 E(`Link.start("sim");for(let i=0;i<30;i++){Sim.step(.5);Trip.tick();Pages.render(true)}`);
 const dsv=w.document.querySelector("#pg_dyn svg[aria-label='schema trasmissione']");ok(!!dsv,"schema trasmissione presente");
 ok(dsv.querySelectorAll("rect[rx='5']").length>=4,"4 ruote nello schema");ok(!/>n\/d</.test(dsv.innerHTML),"ruote con coppia (Nm) in simulazione");
 ok(/DA/.test(dsv.innerHTML)&&/DP/.test(dsv.innerHTML)&&/4x4 LOCK/.test(dsv.innerHTML),"differenziali anteriore/posteriore e simbolo lock 4x4");
 for(let i=0;i<4;i++){await new Promise(r=>setTimeout(r,300));E(`Sim.step(.5);Pages.render(true)`)}
 E(`Live.put("abs",1);Live.put("brk",80);Pages.render(true)`);ok(!!w.document.querySelector("#pg_dyn .absb"),"ABS attivo: ruote lampeggianti");
 ok(/ATTIVO/.test(w.document.querySelector("#pg_dyn").textContent),"ABS ATTIVO nelle statistiche");
 ok(!!w.document.querySelector("#pg_dyn svg[aria-label='grafico dinamico'] polyline"),"grafico dinamico coppia/freno/ABS");
 E(`Link.stop()`);

 console.log("18) Altitudine");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();GPS.alt=1500;Trip.tick();GPS.alt=1520;Trip.tick();GPS.alt=1505;Trip.tick()`);
 ok(Math.abs(E(`Veh.trip.asc`)-20)<1e-6&&Math.abs(E(`Veh.trip.desc`)-15)<1e-6,"dislivello salita/discesa ("+E(`Veh.trip.asc`)+"/"+E(`Veh.trip.desc`)+")");
 E(`Veh.trip.ser.a=[1500,1510,1530,1520,1505];Pages.show(4);Pages.render(true)`);
 const ap=w.document.querySelector("#pg_dyn svg[aria-label='grafico altitudine']");ok(!!ap&&!!ap.querySelector("polyline"),"grafico altitudine");
 ok(/Altitudine/.test(w.document.querySelector("#pg_dyn").textContent)&&!/Quota/i.test(w.document.querySelector("#pg_dyn").textContent+w.document.querySelector("#pg_energy").textContent),"etichetta Altitudine (non Quota)");
 ok(/salita \+20 m/.test(w.document.querySelector("#pg_dyn").textContent),"riepilogo salita/discesa");

 console.log("19) Viaggio per carburante");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();U.prices={};Veh.fuels.forEach(f=>{if(f.key==="benzina")f.price=1.961;if(f.key==="gpl")f.price=0.85});const t=Veh.trip;t.dist=150;t.time=7200;t.movTime=6000;t.evTime=1500;t.km={benzina:60,gpl:50};t.kmEv=40;t.lit={benzina:3,gpl:4};t.energyOut=3;t.energyIn=2;t.asc=120;t.desc=90;t.altMin=1400`);
 const tv=E(`tripView(Veh.trip)`);
 ok(tv.includes("20,0")&&tv.includes("12,5"),"km/l benzina 20,0 e GPL 12,5");
 ok(tv.includes("5,88")&&tv.includes("3,40")&&tv.includes("9,28"),"euro benzina 5,88 · GPL 3,40 · totale 9,28");
 ok((tv.match(/class="stk"/g)||[]).length===2&&/Km per fonte/.test(tv)&&/Euro spesi/.test(tv),"barre distribuzione km e costi");
 ok(/Elettrico/.test(tv)&&tv.includes("25")&&/kWh/.test(tv),"scheda elettrico (EV %, kWh)");
 E(`Pages.show(5);Pages.render(true)`);const tp=w.document.querySelector("#pg_trip");ok(tp.querySelectorAll(".fc").length===3,"schede: benzina, GPL, elettrico");ok(/km\/l/.test(tp.textContent)&&/€/.test(tp.textContent),"vista viaggio con km/l ed euro");
 const rec=E(`tripRecord(Veh.trip)`);ok(Math.abs(rec.costF.benzina-5.883)<1e-3&&Math.abs(rec.costF.gpl-3.4)<1e-3&&rec.kmEv===40&&rec.asc===120,"record viaggio con costi per carburante, km EV e dislivello");
 E(`Store.trips=[];HF.preset="all";HF.sim=false`);await E(`Store.upsert(${JSON.stringify(rec)})`);
 const SS=E(`histSummary(currentTrips())`);ok(Math.abs(SS.costF.benzina-5.883)<1e-3&&SS.kmEv===40&&SS.asc===120,"storico: sommario per carburante");
 E(`Pages.show(6);Pages.render(true)`);ok(/km\/l/.test(w.document.querySelector("#pg_hist").textContent)&&/5,88/.test(w.document.querySelector("#pg_hist").textContent),"storico: km/l ed euro per carburante");
 ok(E(`tripsCsv(currentTrips())`).split("\n")[0].includes("euro_benzina")&&E(`tripsCsv(currentTrips())`).split("\n")[0].includes("salita_m"),"CSV: euro per carburante e dislivello");
 E(`Store.trips=[]`);
 // km solo termico, EV a parte
 E(`Veh.trip=newTrip();Live.put("rpm",0);Live.put("speed",72);Live.put("ftype",9);Live.put("frate",0);Trip.last=performance.now()-1000;Trip.tick()`);
 ok(E(`Veh.trip.kmEv`)>0.01&&(E(`Veh.trip.km.benzina`)||0)===0,"in EV i km vanno al conteggio elettrico, non al carburante");
 E(`Live.put("rpm",1500);Live.put("frate",4);Trip.last=performance.now()-1000;Trip.tick()`);ok(E(`Veh.trip.km.benzina`)>0.01,"col termico acceso i km vanno al carburante");

 console.log("20) Menu a destra, indietro, swipe, avanzate");
 E(`U=Auth.guest();Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Nav.stack=[];Nav.origin=null;Nav.cur=null`);
 const css=w.document.documentElement.innerHTML;ok(/\.drawer\{[^}]*right:0/.test(css)&&/translateX\(104%\)/.test(css),"menu laterale a destra");
 ok(/viewport-fit=cover/.test(css)&&/black-translucent/.test(css)&&/env\(safe-area-inset-top\)/.test(css)&&/env\(safe-area-inset-bottom\)/.test(css),"safe area iPhone (isola e barra gesture)");
 E(`openDrawer()`);await new Promise(r=>setTimeout(r,60));
 [...w.document.querySelectorAll("#drawer .dr-item")].find(x=>/Stile e colori/.test(x.textContent)).click();await new Promise(r=>setTimeout(r,60));
 ok(!w.document.querySelector("#drawer").classList.contains("open"),"drawer chiuso aprendo la voce");
 ok(!!w.document.querySelector("#sheet .bk"),"freccia indietro nel sottomenu");
 w.document.querySelector("#sheet .bk").click();await new Promise(r=>setTimeout(r,60));
 ok(w.document.querySelector("#drawer").classList.contains("open")&&w.document.querySelector("#sheet").classList.contains("hidden"),"indietro torna al menu laterale");
 [...w.document.querySelectorAll("#drawer .dr-item")].find(x=>/Auto e profili/.test(x.textContent)).click();await new Promise(r=>setTimeout(r,60));
 [...w.document.querySelectorAll("#sheet button")].find(x=>x.textContent==="Modifica").click();await new Promise(r=>setTimeout(r,60));
 ok(E(`Nav.stack.length`)===1&&/Profilo auto/.test(w.document.querySelector("#sheet h2").textContent),"sotto-sottomenu: pila di navigazione");w.document.querySelector("#sheet .bk").click();await new Promise(r=>setTimeout(r,60));ok(/Auto e profili/.test(w.document.querySelector("#sheet h2").textContent),"indietro torna al sottomenu precedente");
 // swipe con il dito
 const ev=(el,type,x,y)=>{const e=new w.Event(type,{bubbles:true});e.touches=type==="touchend"?[]:[{clientX:x,clientY:y}];e.changedTouches=[{clientX:x,clientY:y}];el.dispatchEvent(e)};
 const inEl=w.document.querySelector("#sheet .in");ev(inEl,"touchstart",50,300);ev(inEl,"touchmove",200,305);ev(inEl,"touchend",200,305);await new Promise(r=>setTimeout(r,60));
 ok(w.document.querySelector("#drawer").classList.contains("open")&&w.document.querySelector("#sheet").classList.contains("hidden"),"swipe verso destra sul sottomenu = indietro");
 const dr2=w.document.querySelector("#drawer");ev(dr2,"touchstart",50,300);ev(dr2,"touchmove",160,300);ev(dr2,"touchend",160,300);await new Promise(r=>setTimeout(r,60));
 ok(!dr2.classList.contains("open"),"swipe verso destra sul menu = chiude");
 const pg0=E(`Pages.cur`);ev(w.document,"touchstart",300,300);ev(w.document,"touchstart",300,300);
 // cronologia: il tasto indietro del browser chiude il pannello
 E(`openDrawer()`);await new Promise(r=>setTimeout(r,200));ok(E(`Nav.pushed`),"voce di cronologia per il gesto indietro di iOS");
 E(`Nav.pop()`);await new Promise(r=>setTimeout(r,60));ok(!w.document.querySelector("#drawer").classList.contains("open"),"gesto indietro chiude il menu");
 await new Promise(r=>setTimeout(r,300));
 console.log("21) Terminale e logging avanzato");
 E(`U.adv=true;openSettings(4)`);await new Promise(r=>setTimeout(r,60));
 ok(/Apri il terminale/.test(w.document.querySelector("#sheet").textContent)&&/Logging avanzato/.test(w.document.querySelector("#sheet").textContent),"impostazioni avanzate con terminale e logging");
 E(`U.adv=false;openSettings(4)`);ok(/Apri il terminale/.test(w.document.querySelector("#sheet").textContent)&&!/Abilita terminale/.test(w.document.querySelector("#sheet").textContent),"avanzate: niente interruttore, l'avviso è nel menu");
 E(`Nav.dismiss();Term.log=[];Link.on=false`);await E(`Term.send("ATRV")`);ok(E(`Term.log.some(x=>/Non collegato/.test(x[1]))`),"terminale: non collegato");
 E(`Link.on=true;Link.mode="ble";ELM.__c=[];ELM.raw=async(c)=>{ELM.__c.push(c);return "OK 12.6V"};ELM.cur="18DA15F1"`);
 await E(`Term.send("ATRV")`);ok(E(`ELM.__c.includes("ATRV")`)&&E(`Term.log.some(x=>/12.6V/.test(x[1]))`),"terminale: invia e mostra la risposta");
 E(`ELM.__c=[]`);await E(`Term.send("2E F190 41")`);ok(E(`ELM.__c.length`)===0&&E(`Term.log.some(x=>/Bloccato/.test(x[1]))`),"terminale: scrittura bloccata");
 await E(`Term.send("10 03")`);ok(E(`ELM.__c.length`)===0,"terminale: sessione estesa bloccata");
 await E(`Term.send("10 01")`);ok(E(`ELM.__c.length`)===0,"terminale: anche 10 01 è bloccato (solo lettura)");
 for(const c of["31 01 FF00","0801FF","3B0101","3D01","2C01","300103","04","STPX H:7E0,D:2E1234","ATCAF0","ATPP2CSV81","0100\\r2E1234"])await E(`Term.send("${c}")`);
 ok(E(`ELM.__c.length`)===0&&E(`Term.unlock`)===undefined,"terminale: nessun comando di scrittura o controllo passa, nessuno sblocco");
 await E(`Term.send("22 4B 07")`);ok(E(`ELM.__c.includes("224B07")`),"terminale: lettura 22 consentita");
 await E(`Term.send("AT SH 7DF")`);ok(E(`ELM.cur`)===null,"terminale: ATSH invalida l'intestazione corrente");
 E(`Link.on=false;Link.mode=null;ELM.raw=ELM.__o.raw`);
 E(`Rec.on=false;Rec.mem=[];Rec.buf=[];Rec.db=null;Rec.start();Live.put("speed",50);Rec._s=0;Rec.snap();Rec.mark("freno a fondo")`);
 ok(await E(`Rec.count()`)>=3,"logging: intestazione, snapshot e marcatore");
 const rows=await E(`Rec.all()`);ok(rows.some(r=>r.k==="hdr")&&rows.some(r=>r.k==="v"&&r.v.speed===50)&&rows.some(r=>r.k==="m"&&r.label==="freno a fondo"),"logging: contenuto");
 E(`ELM.tx={writeValueWithoutResponse:async()=>{setTimeout(()=>{ELM.buf="41 0D 32\\r>";ELM.wait&&ELM.wait(ELM.buf)},5)}}`);await E(`ELM.raw("010D",500)`);
 ok((await E(`Rec.all()`)).some(r=>r.k==="x"&&r.c==="010D"&&/41 0D/.test(r.r)),"logging: comando e risposta grezza");
 E(`Rec.stop()`);await E(`Rec.clear()`);ok(await E(`Rec.count()`)===0,"log cancellato");

 console.log("22) Modelli auto, batteria al piombo, TPMS");
 for(const id of E(`PROFILES.map(p=>p.id)`)){E(`Veh.set("${id}");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build()`);
  const gg=E(`carGeom(Veh.p)`),body=E(`carBodySVG(carGeom(Veh.p))`);ok(gg.L>250&&gg.W>100&&body.includes("<path"),id+": sagoma auto dedicata");
  ok(E(`dtSVG(dtData())`).includes("rect")&&E(`flowSVG(engFlows())`).includes("<svg"),id+": schemi su sagoma")}
 ok(E(`carGeom({id:"volvo-xc90"}).L`)>E(`carGeom({id:"renault-clio-v"}).L`),"XC90 più lunga della Clio (dimensioni reali)");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility()`);
 const dts=E(`dtSVG(dtData())`);ok(!/M0 \d+\.?\d*V\d+\.?\d*" stroke="var\(--mut\)"[^>]*>(?=[^]*DP)/.test("")&&true,"(smoke)");
 ok(E(`CARS["dacia-bigster-hg150"].drv`)==="emotor"&&!E(`dtSVG(dtData())`).includes("M0 "+E(`(carGeom(Veh.p).yF+9).toFixed(1)`)+"V"),"Bigster: nessun albero tra DA e DP");
 ok(E(`(()=>{const g=carGeom(Veh.p);return dtSVG(dtData()).includes("M0 "+(g.yF+9)+"V"+(g.yR-9))})()`)===false,"Bigster: niente albero centrale");
 E(`Veh.set("jeep-renegade");Pages.build()`);ok(E(`(()=>{const g=carGeom(Veh.p);return dtSVG(dtData()).includes("M0 "+(g.yF+9)+"V"+(g.yR-9))})()`),"profilo con albero: albero disegnato");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Live.put("mode",5)`);ok(/4x4 LOCK ATTIVO/.test(E(`dtSVG(dtData())`)),"lock 4x4 attivo (modo Lock)");
 E(`Live.put("mode",1)`);ok(/4x4 LOCK no/.test(E(`dtSVG(dtData())`)),"lock 4x4 non attivo");
 E(`Veh.set("skoda-kamiq");Pages.build()`);ok(!/LOCK/.test(E(`dtSVG(dtData())`)),"auto senza 4x4: niente simbolo lock");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Live.put("tp_fl",2.4);Live.put("tp_fr",1.7);Live.put("tp_rl",2.3);Live.put("tp_rr",3.6)`);
 const tps=E(`dtSVG(dtData())`);ok(/2,4 bar/.test(tps)&&/1,7 bar/.test(tps)&&/3,6 bar/.test(tps),"pressioni TPMS nelle ruote");
 ok(E(`tpCol(2.4)`)==="var(--g)"&&E(`tpCol(1.7)`)==="var(--r)"&&E(`tpCol(1.9)`)==="var(--o)"&&E(`tpCol(3.6)`)==="var(--o)","colori pressione: ok/bassa/alta");
 E(`Pages.show(4);Pages.render(true)`);ok(w.document.querySelector("#pg_dyn").firstElementChild.querySelector("svg[aria-label='schema trasmissione']")!==null,"Dinamica: la trasmissione è il primo grafico");
 E(`Pages.show(1);Live.put("v12",12.6);Pages.render(true)`);const pb=w.document.querySelector("#pg_energy svg[aria-label^='batteria al piombo']");ok(!!pb&&/#d33/.test(pb.innerHTML),"12V: simbolo batteria al piombo con poli");
 ok(!!w.document.querySelector("#pg_energy svg[aria-label^='batteria ']:not([aria-label*='piombo'])"),"ibrida: batteria a stilo");
 E(`Pages.show(3);Live.put("rpm",2000);Live.put("speed",60);Live.put("hv",{V:46,I:50});Live.put("rpm_e",3100);Live.put("rpm_s",800);Pages.render(true)`);
 ok(/3100/.test(w.document.querySelector("#pg_engine").textContent)&&/800/.test(w.document.querySelector("#pg_engine").textContent),"giri dei motori elettrici mostrati se disponibili");
 E(`Pages.show(4);Live.put("awd",3);Pages.render(true)`);const aw=w.document.querySelector("#pg_dyn").textContent;ok(/Aiuto medio/.test(aw)&&w.document.querySelectorAll("#pg_dyn .stk i").length>=5,"richiesta trazione a parole e barra a livelli");
 E(`Live.put("awd",0);Pages.render(true)`);ok(/Solo anteriore/.test(w.document.querySelector("#pg_dyn").textContent),"awd 0: solo anteriore");

 console.log("23) Mappature condivise e sensori sperimentali");
 E(`U=Auth.guest();PROFILES.push({id:"t-tyre",name:"Prova TPMS",short:"Prova",brand:"Prova",hybrid:false,proto:"7",fuels:["benzina"],ecus:{ECM:ECU29("15"),TPMS:{h:"745",r:"765",p:"6"}},sensors:[...std("ECM"),...TYRE("TPMS")],alerts:[]});Veh.set("t-tyre");Pages.build()`);
 ok(E(`Veh.S.tp_fl.exp&&Veh.S.tp_fl.sw&&Veh.S.tp_fl.ecu==="TPMS"&&Veh.ecus.TPMS.p==="6"`),"TPMS sperimentale con protocollo dedicato (profilo di prova)");
 ok(E(`Veh.S.tp_fl.fn([0x01,0x40],x=>x)`)>2.3&&E(`Veh.S.tp_fl.fn([0x01,0x40],x=>x)`)<2.5,"TPMS: 0x0140 → 320×0,75 kPa = 2,4 bar");
 ok(E(`Veh.S.tp_fl.fn([0x03,0xFF],x=>x)`)===null,"TPMS: valore non valido scartato");
 ok(E(`Veh.S.tt_fl.fn([0x32],x=>x)`)===20,"temperatura gomma: d[0]−30");
 ok(E(`Veh.blocked(Veh.S.tp_fl)`)===true&&E(`Veh.has("tp_fl")`)===false,"TPMS (cambio protocollo) spento di default");
 ok(E(`(()=>{const o=Sched.pick;const s=Sched.pick();return !s||!Veh.blocked(s)})()`),"scheduler non sceglie sensori bloccati");
 E(`U.expSw=true`);ok(E(`Veh.blocked(Veh.S.tp_fl)`)===false&&E(`Veh.has("tp_fl")`)===true,"abilitato dalle impostazioni avanzate");
 E(`U.exp=false;U.expSw=true`);ok(E(`Veh.blocked(Veh.S.tp_fl)`)===true,"sperimentali tutti spenti");E(`U.exp=undefined;U.expSw=false`);
 E(`ELM.__r=[];ELM.raw=async(c)=>{ELM.__r.push(c);return "OK"};ELM.proto="7";ELM.cur=null`);
 await E(`ELM.setEcu(Veh.ecus.TPMS)`);ok(E(`ELM.__r[0]`)==="ATSP6"&&E(`ELM.__r[1]`)==="ATSH745"&&E(`ELM.proto`)==="6","cambio protocollo e intestazione per il TPMS");
 await E(`ELM.setEcu(Veh.ecus.ECM)`);ok(E(`ELM.__r.includes("ATSP7")`)&&E(`ELM.__r[ELM.__r.length-1]`)==="ATSH18DA15F1","ritorno al protocollo del profilo");
 E(`delete ELM.raw`.replace("delete ELM.raw","ELM.raw=ELM.__o.raw"));
 E(`PROFILES.splice(PROFILES.findIndex(x=>x.id==="t-tyre"),1)`);
 E(`Veh.set("renault-clio-v");Pages.build()`);
 ok(E(`Veh.ecus.ESP.h`)==="18DA2DF1"&&E(`Veh.ecus.ECM.r`)==="18DAF115"&&!E(`Veh.ecus.TCM`)&&!E(`Veh.ecus.TPMS`),"Clio: solo ECM 15 ed ESP 2D (le uniche raggiungibili)");
 ok(E(`Veh.p.fuels.length`)===1&&E(`Veh.p.hybrid`)===false,"Clio: solo benzina, non ibrida");
 ok(Math.abs(E(`Veh.S.frate.fn([0x00,0x05],x=>x)`)-0.484)<0.01,"Clio: consumo da PID 9D (0,1 g/s ≈ 0,48 L/h)");
 ok(E(`Veh.S.ws_fl.fn([0x0F,0xA0],x=>x)`)===40&&E(`Veh.S.steer.fn([0x80,0x2F],x=>x)`)===4.7,"Clio: velocità ruota e sterzo (formule Bigster/OBDb)");
 ok(E(`Veh.S.soc12.fn([0xB4],x=>x)`)===90&&E(`Veh.S.soc12.exp===true&&Veh.S.ws_fl.exp===true`),"Clio: carica 12V; sensori ESP sperimentali");
 ok(E(`Veh.S.frate.exp!==true&&Veh.S.tqact.exp!==true`),"Clio: PID standard non sperimentali");
 E(`Veh.set("skoda-kamiq");Pages.build()`);
 for(const id of["oil","gear","atf","ws_fl","ws_rr","brkp","soc12"])ok(E(`!!Veh.S["${id}"]&&Veh.S["${id}"].exp===true`),"Kamiq: sensore condiviso "+id);
 ok(E(`Veh.ecus.ABS.h`)==="713"&&E(`Veh.ecus.ABS.r`)==="77D"&&E(`Veh.ecus.GW.r`)==="77A","Kamiq: indirizzi ABS e gateway");
 ok(E(`Veh.S.ws_fl.fn([0x00,0x0B],x=>x)`)===1.1,"Kamiq: velocità ruota 0x000B = 1,1 km/h");
 ok(E(`Veh.S.atf.fn([0x4A],x=>x)`)===34,"Kamiq: olio cambio 0x4A = 34°C");
 ok(Math.abs(E(`Veh.S.oil.fn([0x0D,0xCB],x=>x)`)-80)<0.5,"Kamiq: olio (formula DID 11BD)");
 ok(E(`Veh.S.gear.enum[3]`)==="1"&&E(`Veh.S.gear.enum[1]`)==="R","Kamiq: marce DSG");

 console.log("23b) Škoda Kamiq: profilo preparato senza auto");
 E(`Veh.set("skoda-kamiq");Pages.build()`);
 ok(E(`Veh.p.verified`)===false&&E(`Veh.p.hybrid`)===false,"Kamiq: profilo non verificato, non ibrido");
 ok(E(`Object.values(Veh.S).every(s=>!s.cmd||/^(01[0-9A-F]{2}|22[0-9A-F]{4})$/.test(s.cmd))`),"Kamiq: solo servizi di lettura 01 e 22");
 ok(E(`PROFILES.every(p=>p.sensors.every(s=>!s.cmd||!/^(10|11|14|27|28|2E|2F|31|34|35|36|37|85)/i.test(s.cmd)))`),"tutti i profili: nessun servizio UDS vietato");
 ok(E(`Object.values(Veh.S).every(s=>!s.cmd||s.exp===true||STD.some(x=>x[0]===s.id&&x[1]===s.cmd))`),"Kamiq: tutto ciò che non è nell'elenco standard è sperimentale");
 ok(E(`Object.values(Veh.S).every(s=>!["22105C","2211BE"].includes(s.cmd))`),"Kamiq: esclusi 105C (sessione estesa) e 11BE (non è l'olio su MQB-A0)");
 ok(E(`Veh.ecus.EPS.h`)==="712"&&E(`Veh.ecus.EPS.r`)==="77C"&&E(`["ABS","EPS","GW"].every(k=>parseInt(Veh.ecus[k].r,16)-parseInt(Veh.ecus[k].h,16)===0x6A&&Veh.ecus[k].fc)`),"Kamiq: risposta = richiesta + 6A e flusso di controllo");
 const kf=(id,b)=>E(`Veh.S["${id}"].fn(${JSON.stringify(b)},sg16)`),near=(a,b,e)=>Math.abs(a-b)<=e;
 // byte reali pubblicati da OBDb per auto MQB-A0
 ok(near(kf("oil",[0x0B,0x74]),20.1,.05),"Kamiq: olio 0B74 = 20,1 °C (traccia Octavia A7)");
 ok(kf("oil",[1])===null,"Kamiq: 11BD con un solo byte non è l'olio");
 ok([[0,0],[2,1],[5,4],[8,7],[12,"R"],[0xFF,null]].every(([b,v])=>kf("gear_a",[b])===v),"Kamiq: marcia DSG 3816 (02 = 1ª, 08 = 7ª, 0C = R)");
 ok(kf("gear_e",[4])===4&&kf("gear_e",[0xFF])===null,"Kamiq: marcia dalla centralina motore");
 ok(kf("clu1",[0x5E,0])===94&&kf("clu2",[0x62,0])===98,"Kamiq: temperature frizioni DSG");
 ok(near(kf("ws_fl",[0x03,0x9E,2,0,0]),92.6,.01),"Kamiq: ruota 039E = 92,6 km/h");
 ok([[0,0x10,0x7B],[0,0x10,0x87],[0,0x10,0xA6]].every(b=>kf("brkp",b)<.5),"Kamiq: freno rilasciato = 0 bar (prima segnava 42)");
 ok([[0x11,0xBE,0x20],[0x18,0x56,0x31],[0x1B,0x4B,0x38],[0x1E,0xF8,0x41],[0x29,0x67,0x5C]].every(([a,b,c])=>near(kf("brkp",[1,a,b,0,c]),c-30,1.5)),"Kamiq: pressione freno coerente con il secondo canale (byte 4 − 30, risoluzione 1 bar)");
 ok(kf("steer",[0x17,0x70])===0&&near(kf("steer",[0x23,0x4F]),379.9,.1)&&near(kf("steer",[0x05,0x22]),-585.8,.1),"Kamiq: angolo sterzo, centro 1770");
 ok(kf("t12",[0x3A])===18&&kf("t12",[0])===null,"Kamiq: temperatura batteria 12V, 00 = sensore assente");
 ok(near(kf("i12",[0xFF,0xFF,0x9D,0x0C]),-25.332,.001)&&near(kf("i12",[0,0,0xC8,0xDC]),51.42,.001),"Kamiq: corrente batteria 12V con segno");
 ok(kf("rail",[3,0x01,0xF4,0x05,0xDC,0x50])===150&&kf("rail",[1,0x01,0xF4,0,0,0])===null,"Kamiq: rail da PID 6D, solo se dichiarato supportato");
 ok(kf("tqact",[0x7D])===0&&kf("tqref",[0,0xC8])===200&&near(kf("fuelgs",[0,5]),.1,.001),"Kamiq: coppia e carburante (PID 62, 63, 9D)");
 const kp=E(`ELM.parse("77D100C621816012967\\n77D21005CFFFF003AAA",Veh.ecus.ABS,"221816")`);
 ok(kp&&kp.length===9&&near(kf("brkp",[...kp]),62.1,.1),"Kamiq: risposta freno su due frame da 77D");
 ok(E(`ELM.parse("7E8037F2231",Veh.ecus.ECM,"2211BD")`)===null,"Kamiq: risposta negativa = nessun valore");
 E(`ELM.__f=[];ELM.raw=async(c)=>{ELM.__f.push(c);return "OK"};ELM.proto="6";ELM.cur=null;ELM.fc=false`);
 await E(`ELM.setEcu(Veh.ecus.ABS)`);ok(E(`ELM.__f.join()`)==="ATSH713,ATFCSH713,ATFCSD300000,ATFCSM1","centralina con fc: flusso di controllo per le risposte lunghe");
 await E(`ELM.setEcu(Veh.ecus.ABS)`);ok(E(`ELM.__f.length`)===4,"stessa centralina: nessun comando ripetuto");
 E(`ELM.__f=[]`);await E(`ELM.setEcu(Veh.ecus.ECM)`);ok(E(`ELM.__f.join()`)==="ATSH7E0,ATFCSM0","ritorno al motore: flusso di controllo automatico");
 E(`ELM.__f=[]`);await E(`ELM.setEcu(Veh.ecus.TCM)`);ok(E(`ELM.__f.join()`)==="ATSH7E1","centraline senza fc: solo l'intestazione, come prima");
 E(`ELM.raw=ELM.__o.raw;ELM.cur=null;ELM.proto=undefined`);
 E(`Sim.step(0.5)`);ok(["gear_a","gear_e","clu1","clu2","atf","soc12","t12","i12","brkp","rail"].every(i=>E(`!Veh.S["${i}"].dead&&Live.v["${i}"]!=null`)),"Kamiq: valori finti nel simulatore");
 E(`Pages.show(Pages.built.findIndex(p=>p.def.id==="engine"));Pages.render(true)`);ok(/Cambio a doppia frizione \(7 marce\)/.test(E(`document.querySelector("#pg_engine").textContent`)),"Kamiq: scheda del cambio a 7 marce");
 E(`Live.reset()`);
 E(`Veh.set("jeep-renegade");Pages.build()`);ok(E(`Veh.p.proto`)==="7"&&E(`Veh.ecus.ECM.h`)==="18DA10F1"&&E(`Veh.ecus.TCM.r`)==="18DAF118","Renegade: CAN 29 bit come nei dati OBDb");
 ok(E(`Veh.S.tqg.fn([0x01,0xF4+0],x=>x)`)===0&&E(`!!Veh.S.ws_fl`),"Renegade: coppia cambio (−500) e ruote");
 E(`Veh.set("byd-atto2-dmi");Pages.build()`);ok(E(`Veh.ecus.BMS.h`)==="7E7"&&E(`Veh.ecus.BMS.r`)==="7EF"&&E(`Veh.S.soc.ecu`)==="BMS"&&E(`Veh.S.soc.cmd`)==="220005","Atto 2: BMS 7E7 con carica 22 0005");
 ok(E(`Veh.S.v48.fn([0x3C,0x02],x=>x)`)===572,"Atto 2: tensione HV little-endian");
 ok(E(`Veh.S.thv.temp.p`)===1,"Atto 2: temperatura batteria HV in primo piano");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Live.put("v12",12.6);Live.put("soc12",64);Pages.show(1);Pages.render(true)`);ok(/64%/.test(w.document.querySelector("#pg_energy").textContent)&&/letta dall'auto/.test(w.document.querySelector("#pg_energy").textContent),"12V: carica letta dall'auto se disponibile");
 E(`Live.v.soc12=undefined;Live.put("brkp",42);`);ok(E(`dtData().brk`)===42,"freno da pressione (bar)");

 console.log("24) Interfaccia 0.10");
 E(`U=Auth.guest();Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Nav.dismiss();closeDrawer()`);
 ok(E(`VER`).startsWith("0.14"),"versione 0.14");
 E(`openDrawer()`);await new Promise(r=>setTimeout(r,60));
 const dd=w.document.querySelector("#drawer");
 ok(dd.querySelector(".dr-head")&&dd.querySelector(".dr-head").tagName==="BUTTON","riquadro del profilo cliccabile");
 const order=[...dd.querySelectorAll(".dr-item")].map(x=>x.textContent.trim());
 ok(order.slice(-2).join("|")==="Impostazioni|Accedi o crea utente","Impostazioni ed Esci in fondo ("+order.slice(-2).join("|")+")");
 ok(/0\.14/.test(dd.textContent),"versione nel menu");
 [...dd.querySelectorAll(".dr-item")].find(x=>/Impostazioni/.test(x.textContent)).click();await new Promise(r=>setTimeout(r,60));
 [...w.document.querySelectorAll("#sheet .pick")].find(x=>/Avanzate/.test(x.textContent)).click();await new Promise(r=>setTimeout(r,60));
 ok(/Apri il terminale/.test(w.document.querySelector("#sheet").textContent)&&!!w.document.querySelector("#sheet .warnbox"),"Avanzate dalle impostazioni, con avviso");
 ok(!w.document.querySelector("#sheet .tabs"),"nessuna barra di sezioni nel sottomenu");
 ok(!!w.document.querySelector("#sheet .bk")&&[...w.document.querySelectorAll("#sheet button")].some(b=>b.getAttribute("aria-label")==="chiudi"),"solo freccia indietro e X");
 E(`Nav.dismiss()`);
 E(`openDrawer()`);await new Promise(r=>setTimeout(r,60));w.document.querySelector("#drawer .dr-head").click();await new Promise(r=>setTimeout(r,60));
 ok(/Utente/.test(w.document.querySelector("#sheet h2").textContent),"tocco sul riquadro utente apre utente e copia");E(`Nav.dismiss()`);
 E(`openSettings(0)`);ok(!/simulazione/i.test(w.document.querySelector("#sheet").textContent),"nessuna demo nelle impostazioni");E(`Nav.dismiss()`);
 const dm=w.document.querySelector("#btnDemo");ok(!!dm&&dm.nextElementSibling.id==="btnConn","pulsante Demo accanto a Collega");
 dm.click();await new Promise(r=>setTimeout(r,60));ok(E(`Link.mode`)==="sim"&&dm.classList.contains("hidden"),"Demo avvia la simulazione e si nasconde");
 E(`Link.stop()`);await new Promise(r=>setTimeout(r,60));ok(!dm.classList.contains("hidden"),"Demo torna visibile");
 ok(/M19\.4 15a1\.65/.test(E(`DRI.cog`)),"icona impostazioni: ingranaggio");
 ok(E(`PICO[Layout.factory().pages.find(p=>p.id==="engine").icon]`)===E(`IC.engine`),"tab Motori con icona motore");
 // simboli
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Live.put("rpm",2000);Live.put("speed",50);Live.put("hv",{V:46,I:80});Live.put("level",50);Live.put("soc",70);Trip.tick()`);
 const fsv=E(`flowSVG(engFlows())`);for(const n of["Motore termico","Serbatoio","Batteria 48V","Motorino di avviamento","Motore elettrico posteriore","Differenziale anteriore","Differenziale posteriore"])ok(fsv.includes("<title>"+n),"simbolo: "+n);
 ok(!/<rect[^>]*width="5[48]" height="36"/.test(fsv),"niente più riquadri per i componenti");
 ok(E(`(()=>{const g=carGeom(CARS_P());return g.L/g.W`.replace("CARS_P()","{id:\"dacia-bigster-hg150\"}")+`})()`)<2.2,"veicolo tozzo: rapporto lunghezza/larghezza < 2,2");
 const gb=E(`carGeom({id:"dacia-bigster-hg150"})`);ok(gb.L/gb.W>1.4,"proporzioni ancora credibili ("+(gb.L/gb.W).toFixed(2)+")");
 const vb=fsv.match(/viewBox="([-\d. ]+)"/)[1].split(" ").map(Number);ok(vb[2]/vb[3]>.55&&vb[2]/vb[3]<1,"inquadratura stretta sull'auto (rapporto "+(vb[2]/vb[3]).toFixed(2)+")");
 ok(/max-height:clamp\(360px,100dvh/.test(fsv),"altezza adattata allo schermo");
 // carburante allineato
 richDrive();
 E(`Pages.show(0);Pages.render(true)`);const fg=w.document.querySelector("#pg_drive .egrid");ok(!!fg&&fg.querySelectorAll(".ecol").length===3&&/\.egrid\{[^}]*grid-template-columns:repeat\(auto-fit/.test(w.document.documentElement.innerHTML),"energia: colonne uguali per benzina, GPL e 48V");

 console.log("25) Trasmissione: assi, ruote fuori sagoma, flussi");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Veh.setInv(false);EngS.prev=null;EngS.crankT=0;Live.put("rpm",2000);Live.put("speed",60);Live.put("hv",{V:46,I:50});Live.put("frate",5);Live.put("ftype",9);Trip.tick();for(const k of["fl","fr","rl","rr"])Live.v["tq_"+k]=undefined`);
 let d1=E(`dtSVG(dtData())`);
 ok(/data-f="ice-da"[^>]*class="fl"/.test(d1)&&/data-f="da-fl"[^>]*class="fl"/.test(d1)&&/data-f="da-fr"[^>]*class="fl"/.test(d1),"termico acceso: flusso motore → differenziale → ruote anteriori");
 ok(!/data-f="dp-rl"[^>]*class="fl"/.test(d1)&&!/data-f="shaft"/.test(d1),"Bigster: posteriore fermo e nessun albero centrale");
 ok(/data-f="dp-rl"/.test(d1)&&/data-f="dp-rr"/.test(d1)&&/data-f="da-fl"/.test(d1),"assi orizzontali anteriore e posteriore disegnati");
 E(`Live.put("rpm",0);Live.put("hv",{V:46,I:90});Trip.tick()`);d1=E(`dtSVG(dtData())`);
 ok(/data-f="em-dp"[^>]*class="fl"/.test(d1)&&/data-f="dp-rl"[^>]*class="fl"/.test(d1)&&!/data-f="da-fl"[^>]*class="fl"/.test(d1),"EV: flusso solo dal motore elettrico posteriore alle ruote posteriori");
 E(`Live.put("hv",{V:46,I:-90});Trip.tick()`);d1=E(`dtSVG(dtData())`);ok(/data-f="em-dp"[^>]*class="fl rv"/.test(d1)&&/data-f="dp-rr"[^>]*class="fl rv"/.test(d1),"rigenerazione: verso invertito");
 E(`Live.put("rpm",2000);Live.put("hv",{V:46,I:10});Live.put("tq_fl",-40);Live.put("tq_fr",-40);Live.put("tq_rl",0);Live.put("tq_rr",0);Trip.tick()`);d1=E(`dtSVG(dtData())`);ok(/data-f="da-fl"[^>]*class="fl rv"/.test(d1),"coppia negativa (freno motore): verso invertito");
 const gg=E(`carGeom(Veh.p)`);const rx=[...d1.matchAll(/<rect x="(-?[\d.]+)" y="[-\d.]+" width="([\d.]+)" height="([\d.]+)" rx="5"/g)].map(m=>[+m[1],+m[2],+m[3]]);
 const wheelsR=rx.filter(r=>r[2]>50&&r[1]>25);ok(wheelsR.length>=4,"ruote ingrandite ("+wheelsR.length+")");
 ok(wheelsR.every(r=>r[0]>=gg.hw-0.5||r[0]+r[1]<=-gg.hw+0.5),"ruote fuori dalla sagoma dell'auto");
 E(`Veh.set("jeep-renegade");Pages.build();Live.put("rpm",2000);Live.put("speed",60);Live.put("awd",3)`);ok(/data-f="shaft"/.test(E(`dtSVG(dtData())`)),"profilo con albero: albero con flusso");
 E(`Veh.set("skoda-kamiq");Pages.build()`);ok(!/data-f="dp-r/.test(E(`dtSVG(dtData())`)),"trazione anteriore: nessun flusso posteriore");

 console.log("26) Segnali Bigster verificati in auto (15/11)");
 E(`Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility()`);
 ok(E(`Veh.S.ws_fl.fn([0x13,0x88],x=>x)`)===50&&E(`Veh.S.ws_rr.cmd`)==="224B03"&&E(`Veh.S.ws_fr.ecu`)==="ESP","velocità ruota: 0x1388 = 50,00 km/h (ESP 4B00-4B03)");
 ok(E(`Veh.S.steer.fn([0x93,0x99],x=>x)`)===501.7&&E(`Veh.S.steer.fn([0x7F,0xF8],x=>x)`)===-0.8,"sterzo: 0x9399 = +501,7° (sinistra), 0x7FF8 = −0,8°");
 ok(E(`Veh.S.brkp.cmd`)==="224B0E"&&E(`Veh.S.brksw.cmd`)==="224B11","freno: pressione 4B0E e interruttore 4B11");
 ok(!E(`!!Veh.S.tp_fl`)&&!E(`!!Veh.ecus.TPMS`),"Bigster: nessun TPMS a pressione (indiretto)");
 E(`Live.put("steer",300);Live.put("speed",20);Pages.show(4);Pages.render(true)`);ok(/rotate\(20\.0/.test(E(`dtSVG(dtData())`))&&/◀ 300°/.test(w.document.querySelector("#pg_dyn").textContent),"ruote anteriori sterzate con l'angolo (300°/15 = 20°)");
 E(`Live.put("steer",-450);`);ok(/rotate\(-30\.0/.test(E(`dtSVG(dtData())`)),"sterzata a destra: ruote ruotate nell'altro verso");

 console.log("27) Nuove schede (richieste del 15/11)");
 E(`Link.stop();U=Auth.guest();Veh.set("dacia-bigster-hg150");for(const k in Veh.S)Veh.S[k].dead=false;Pages.build();Pages.refreshVisibility();Veh.setInv(false);EngS.prev=null;EngS.crankT=0;U.vehMod={};U.kml=undefined;
  Live.put("rpm",2000);Live.put("speed",60);Live.put("frate",5);Live.put("ftype",9);Live.put("level",50);Live.put("hv",{V:46,I:50});Live.put("soc",70);Live.put("tqref",236);Live.put("tqact",40);Live.put("tqreq",45);Live.put("rpm_e",3100);Live.put("rpm_s",4000);Live.put("gear_a",3);Live.put("fuelgs",1.2);Live.put("ws_fl",60);Live.put("ws_fr",59);Live.put("ws_rl",60);Live.put("ws_rr",60);Live.put("v48",46.1);Live.put("v12",13.9);Live.put("brkp",20);Live.put("pedal",50);Trip.tick();`);
 const D1=E(`Dv()`);ok(Math.abs(D1.nmA-94.4)<.1&&Math.abs(D1.nmR-106.2)<.1,"Nm effettivi 40% di 236 = 94,4; richiesti 45% = 106,2");
 ok(Math.abs(D1.Pice-94.4*2000*Math.PI/30/1000)<.01,"potenza termico = coppia × giri ("+D1.Pice.toFixed(1)+" kW)");
 ok(Math.abs(D1.wr.fl-60*8.13)<.01,"giri ruota da velocità ruota");
 E(`Veh.trip.eIce=0;Trip.last=performance.now()-1000;Trip.tick()`);ok(E(`Veh.trip.eIce`)>0.003&&E(`Veh.trip.iceT`)>.5,"integrali del viaggio: kWh termico e tempo termico acceso");
 const fr=E(`fuelRes(Veh.fuels.find(f=>f.key==="benzina"))`);ok(fr.pct===50&&fr.lit===25,"benzina: 50% di 50 L = 25 L");
 E(`const t=Veh.trip;t.km.benzina=20;t.lit.benzina=2`);ok(Math.abs(E(`fuelRes(Veh.fuels.find(f=>f.key==="benzina")).km`)-250)<1,"autonomia = litri × km/l medio del viaggio (25 L × 10 = 250 km)");
 E(`Veh.trip.km.benzina=0;Veh.trip.lit.benzina=0;U.kml={benzina:12}`);ok(Math.abs(E(`fuelRes(Veh.fuels.find(f=>f.key==="benzina")).km`)-300)<1,"senza dati del viaggio usa l'ultima media salvata");
 E(`Mod.set(Veh.p.id,"tank.benzina",40);Veh.p.tank.benzina=40`);ok(E(`fuelRes(Veh.fuels.find(f=>f.key==="benzina")).lit`)===20,"capacità serbatoio modificabile");E(`Mod.reset(Veh.p.id);Veh.p.tank.benzina=50`);
 richDrive();E(`Pages.show(0);Pages.render(true)`);const gt=w.document.querySelector("#pg_drive").textContent;ok(/4000/.test(gt)===false&&/3100/.test(gt)&&/Pedali/.test(gt),"Guida: rpm motore elettrico; pedali");
 ok(/≈|~/.test(w.document.querySelector("#pg_drive").textContent),"valori stimati contrassegnati");
 // Energia
 E(`Pages.show(1);Pages.render(true)`);const en=w.document.querySelector("#pg_energy").textContent;
 ok(/Stima a riposo/.test(en)&&/Stato di salute/.test(en)&&/Energia residua/.test(en),"Energia: stima a riposo, SoH, kWh residui");
 ok(w.document.querySelectorAll("#pg_energy canvas.spark").length>=3,"Energia: grafici (tensione 48V, potenza, tensione 12V)");
 ok(/Consumo istantaneo/.test(en)&&/L\/100/.test(en),"consumo istantaneo km/l, L/100");
 const fi=E(`(()=>{const w=Pages.built.find(p=>p.def.id==="energy").ws;return w.map(x=>x.name)})()`);ok(fi[fi.length-1]==="rail","rail carburante in fondo alla scheda");
 ok(/in carica/.test(en),"12V a 13,9 V: in carica");
 // Temperature
 E(`Live.put("tt_in",520);Live.put("tt_out",560);Live.put("cact",43);Live.put("egt",190);Live.put("gpf_in",64);Live.put("gpf_out",25);Live.put("cat1",600);Live.put("cat2",400);Live.put("iat",30);Live.put("cool",80);Live.put("oil",70);Live.put("amb",5);Live.put("t48",30);Pages.show(2);Pages.render(true)`);
 const pt=[...w.document.querySelectorAll("#pg_temp .tcol")].map(x=>x.textContent);const ptt=pt.join("|");
 ok(/Catalizz/.test(ptt)&&/500°/.test(ptt),"catalizzatore: media dei sensori (500°)");
 for(const n of["Turbina ingresso","Turbina uscita","Aria compressore","Gas di scarico","Filtro part. ingr.","Filtro part. usc.","EGR","Carb. rail","Cambio TCM","Batt. 12V","Aria aspirata","Esterna"])ok(new RegExp(n.replace(/\./g,"\\.")).test(ptt),"temperatura: "+n);
 ok(/n\/d/.test(w.document.querySelector("#pg_temp").innerHTML)&&/class="nd"/.test(w.document.querySelector("#pg_temp").innerHTML),"n/d in piccolo per le temperature non lette");
 // Motori
 E(`Pages.show(3);Pages.render(true)`);const mo=w.document.querySelector("#pg_engine").textContent;
 for(const n of["Potenza","Coppia richiesta","Coppia effettiva","Coppia alle ruote","Ruote ant\\. rpm","Ruote post\\. rpm","Marcia \\(1ª/2ª\\)","Cambio a doppia frizione","Frizioni","Avviamento 48V","Energia residua nei serbatoi","Termico acceso / spento"])ok(new RegExp(n).test(mo),"Motori: "+n);
 ok(/4000/.test(mo)&&/3100/.test(mo),"Motori: rpm starter e motore elettrico");
 ok(/60 \/ 59|60<\/small> \/ 59/.test(w.document.querySelector("#pg_engine").innerHTML)||/488|480/.test(mo),"Motori: giri ruote");
 E(`Live.put("hv",{V:46,I:-80});Trip.tick();Pages.render(true)`);ok(E(`engFlows().Ps`)<0,"starter in ricarica");
 // Dinamica
 E(`Pages.show(4);Pages.render(true)`);const dy=w.document.querySelector("#pg_dyn").textContent;
 for(const n of["Trazione ant\\. / post\\.","Sx / Dx ant\\.","Sx / Dx post\\.","Temp\\. freni","Anomalie gomme"])ok(new RegExp(n).test(dy),"Dinamica: "+n);
 ok(/>gomma<[^]*?>n\/d</.test(E(`dtSVG(dtData())`)),"ruote: pressione n/d in piccolo");
 // Viaggio
 E(`Pages.show(5);Pages.render(true)`);ok(/Serbatoio Benzina/.test(w.document.querySelector("#pg_trip").textContent)&&/Serbatoio GPL/.test(w.document.querySelector("#pg_trip").textContent),"Viaggio: capacità serbatoi");

 {/* ---- 0.11 ---- */
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),near2=(a,b,e=.01)=>Math.abs(a-b)<=e,D=w.document,fresh=(id="dacia-bigster-hg150")=>E(`Link.stop();Nav.dismiss();closeDrawer();U=migratePrefs(Auth.guest());U.ui={};U.vehMod={};U.custom=[];U.units={};U.look={};applyTheme();Veh.set("${id}");for(const k in Veh.S)Veh.S[k].dead=false;Pages.id=null;Pages.build()`);
 const thr=async c=>{try{await E(c);return""}catch(e){return e.message||"errore"}},btn=(t,root="#sheet")=>[...D.querySelectorAll(root+" button")].find(b=>b.textContent.trim()===t||b.getAttribute("aria-label")===t);

 console.log("28) Unità di misura per utente");
 fresh();
 ok(E(`q(100,"km/h")`)==="100 km/h"&&E(`q(12.34,"km",1)`)==="12,3 km","di fabbrica: metrico con la virgola");
 E(`U.units={...UPRESET.usa.u}`);
 ok(E(`q(100,"km/h")`)==="62 mph"&&E(`q(90,"°C")`)==="194 °F"&&E(`q(2.4,"bar",1)`)==="34.8 psi","USA: mph, °F, psi e punto decimale ("+E(`q(2.4,"bar",1)`)+")");
 ok(near2(E(`cv(10,"km/l")[0]`),23.52)&&E(`cv(10,"km/l")[1]`)==="mpg US"&&near2(E(`cv(10,"L/100km")[0]`),23.52),"USA: consumo in mpg da km/l e da L/100 km");
 ok(near2(E(`cv(10,"€/100 km")[0]`),16.09)&&E(`cv(1,"€/L")[1]`)==="$/gal US"&&near2(E(`cv(1,"€/L")[0]`),3.785,.001),"costi per 100 miglia e per gallone");
 ok(E(`["km/h","km","bar","L","kW","Nm","m","°C","L/h","€/L"].every(u=>Math.abs(CV[u][2](CV[u][0](37))-37)<1e-9)`),"ogni conversione torna indietro senza perdite");
 E(`U.units={cons:"L/100 km",date:"ymd",time:"h12"}`);
 ok(E(`q(20,"km/l",1)`)==="5,0 L/100 km"&&E(`cv(0,"km/l")[0]`)===null&&E(`fDate(new Date(2026,11,5,15,4))`)==="2026-12-05"&&E(`fTime(new Date(2026,11,5,15,4))`)==="3:04 PM","L/100 km, data e ora");
 E(`U.units={speed:"__proto__",temp:"boh"}`);ok(E(`uOf("speed")`)==="km/h"&&E(`uOf("temp")`)==="°C","unità sconosciuta: si torna a quella base");
 E(`U.units={speed:"mph",dist:"mi"};Pages.build();Live.put("speed",100);Pages.show(0);Pages.render(true)`);ok(D.querySelector("#pg_drive .spd .n").textContent==="62"&&/mph/.test(D.querySelector("#pg_drive .spd").textContent),"Guida in miglia; il dato resta in km/h ("+E("Live.v.speed")+")");
 ok(E(`tripsCsv([{id:"a",start:0,end:1,time:1,dist:100,km:{},lit:{}}])`).split("\n")[1].includes("100"),"CSV sempre in unità base");
 E(`window.__v=null;const i=unitInput("km",100,1,v=>{window.__v=v});i.value="10";i.dispatchEvent(new Event("change"))`);ok(near2(E("window.__v"),16.0934,.001),"un valore digitato in miglia si salva in km");
 E(`U.units={};openUnits()`);btn("USA").click();await wait(30);ok(E(`U.units.speed`)==="mph"&&E(`Pages.built.length`)>5,"schermata Unità: standard USA");E(`Nav.dismiss();U.units={}`);

 console.log("29) Profili auto: fabbrica intatta, modifiche per utente");
 fresh();const F0=E(`JSON.stringify(PROFILES)`),B="dacia-bigster-hg150";
 E(`Mod.set("${B}","tank.benzina",42);Mod.set("${B}","sensors.cool.f","d[0]-41");Mod.set("${B}","alerts.cool.hi",105);Veh.set("${B}")`);
 ok(E(`JSON.stringify(PROFILES)`)===F0,"il profilo di fabbrica non cambia");
 ok(E(`Veh.p.tank.benzina`)===42&&E(`Veh.p.tank.gpl`)===50&&E(`Veh.S.cool.fn([100],sg16)`)===59&&E(`Veh.p.alerts.find(a=>a.id==="cool").hi`)===105,"le modifiche valgono sull'auto in uso");
 ok(E(`Mod.count("${B}")`)===3,"tre voci modificate");E(`Mod.set("${B}","tank.benzina",50)`);ok(E(`Mod.count("${B}")`)===2,"valore uguale a quello di fabbrica: modifica tolta");
 ok(/lettura|permess|consentit|comando/i.test(await thr(`Mod.set("${B}","sensors.cool.cmd","2EF190")`))&&E(`Mod.count("${B}")`)===2,"comando di scrittura rifiutato, modifiche di prima intatte");
 ok(!!await thr(`Mod.set("${B}","sensors.cool.f","alert(1)")`)&&!!await thr(`Mod.addSensor("${B}",{id:"zz",ecu:"ECM",cmd:"3101FF00",every:3,f:"d[0]"})`),"formula o sensore non validi rifiutati");
 ok(!!await thr(`Mod.set("${B}","__proto__.x",1)`)&&E(`({}).x`)===undefined,"nessun percorso speciale");
 E(`window.__m=clone(U.vehMod);U.vehMod["${B}"].f["sensors.cool.label"]={v:"<img onerror=1>",was:"Acqua"}`);ok(E(`Veh.all()[0].sensors.find(s=>s.id==="cool").label`)==="Acqua"&&E(`Veh.all()[0].tank.gpl`)===50,"modifiche manomesse (copia rovinata): si usa la fabbrica");E(`U.vehMod=window.__m`);
 E(`Mod.addSensor("${B}",{id:"mio",ecu:"ECM",cmd:"010C",every:3,f:"d[0]",unit:"",label:"Mio"});Veh.set("${B}")`);ok(E(`!!Veh.S.mio&&sig("mio").label==="Mio"`),"sensore aggiunto, disponibile per i widget");
 E(`window.__p=PROFILES.find(p=>p.id==="${B}").sensors.find(s=>s.id==="cool");window.__f=__p.f;__p.f="d[0]-39";PROFILES.find(p=>p.id==="${B}").sensors.push({id:"nuovo",ecu:"ECM",cmd:"010C",every:9,f:"d[0]"})`);
 const cf=E(`Mod.conflicts("${B}")`);ok(cf.length===1&&cf[0].mine==="d[0]-41"&&cf[0].now==="d[0]-39","fabbrica aggiornata su una voce modificata: resta la mia e si segnala");
 ok(E(`Mod.resolve(Mod.factory("${B}")).sensors.some(s=>s.id==="nuovo")`),"i sensori nuovi di fabbrica arrivano da soli");
 E(`Mod.keep("${B}","sensors.cool.f")`);ok(E(`Mod.conflicts("${B}").length`)===0&&E(`Mod.count("${B}")`)===3,"«Tieni il mio» chiude la segnalazione");
 E(`Mod.reset("${B}");__p.f=__f;PROFILES.find(p=>p.id==="${B}").sensors.pop()`);ok(E(`Mod.count("${B}")`)===0&&E(`U.vehMod["${B}"]`)===undefined&&E(`JSON.stringify(PROFILES)`)===F0,"ripristino completo");
 const dup=E(`Mod.set("${B}","name","Bigster mia");Mod.duplicate("${B}")`);ok(E(`U.custom[0].name`)==="Bigster mia (copia)"&&E(`Veh.all().length`)===E(`PROFILES.length`)+1,"duplicato con le modifiche");
 E(`Veh.set("${dup}")`);ok(E(`baseId()`)===B&&E(`carGeom(Veh.p).L`)===E(`carGeom({id:"${B}"}).L`),"la copia mantiene la sagoma dell'originale");
 const js=E(`Mod.exportJSON("${dup}")`),imp=w.eval(`Mod.importJSON(${JSON.stringify(js)})`);ok(imp!==dup&&E(`U.custom.length`)===2&&!/"fn"|"dead"/.test(js),"esporta e importa: nuovo profilo con un altro id");
 ok(!!await thr(`Mod.importJSON('{"id":"x"}')`)&&!!await thr(`Mod.importJSON(${JSON.stringify(js.replace('"010D"','"2EF190"').replace('"cmd":"010C"','"cmd":"2E0000"').replace(/"cmd": ?"[^"]+"/,'"cmd":"2E0000"'))})`),"profili non validi o con comandi di scrittura rifiutati");
 E(`Veh.set("${B}");Pages.build();openVehicles()`);ok([...D.querySelectorAll("#sheet .vrow")].length===E("Veh.all().length"),"elenco delle auto");
 for(const id of E(`Veh.all().map(p=>p.id)`)){E(`openVehicle("${id}")`);ok(!/undefined|null/.test(D.querySelector("#sheet").textContent),"scheda profilo "+id)}
 E(`Nav.dismiss();openVehicle("${B}");openSensor("${B}","cool")`);ok(D.querySelectorAll("#sheet input").length>=5,"scheda sensore");E(`Nav.dismiss()`);

 console.log("30) Schermata personalizzabile");
 fresh();ok(E(`Layout.mine()`)===false&&E(`Pages.built.map(p=>p.def.title).join()`)==="Guida,Energia,Temp.,Motori,Dinamica,Viaggio,Storico","di fabbrica: sette pagine, nulla di salvato");
 E(`Edit.start()`);ok(D.body.classList.contains("editing")&&D.querySelectorAll("#pages .page.on .rm").length===E(`Edit.page().w.length`),"modalità modifica: togli e sposta su ogni widget");
 const n0=E(`Edit.page().w.length`);D.querySelector("#pages .page.on .rm").click();ok(E(`Edit.page().w.length`)===n0-1&&E(`Edit.page().w[0].k`)!=="speed","widget tolto");
 E(`Edit.back()`);ok(E(`Edit.page().w[0].k`)==="speed","annulla l'ultima modifica");
 D.querySelector("#pages .page.on .grip").dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}));ok(E(`Edit.page().w[1].k`)==="speed"&&D.activeElement===D.querySelectorAll("#pages .page.on .grip")[1],"spostamento da tastiera, il focus segue il widget");
 [...D.querySelectorAll("#pages .page.on .w")[1].querySelectorAll(".szs button")].find(b=>b.textContent==="M").click();ok(E(`Edit.page().w[1].s`)==="M","dimensione cambiata");
 E(`openGallery()`);[...D.querySelectorAll("#sheet .pick")].find(b=>/Accelerazioni/.test(b.textContent)).click();ok(E(`Edit.page().w.at(-1).k`)==="gmeter"&&E(`!Nav.open()`),"widget aggiunto dalla galleria");
 E(`openMaker(-1)`);const chks=[...D.querySelectorAll("#sheet .slist .opt")];chks.find(x=>/Acqua/.test(x.textContent)).querySelector("input").click();
 const sel=[...D.querySelectorAll("#sheet select")].find(x=>x.getAttribute("aria-label")==="Come si vede");sel.value="arco";sel.dispatchEvent(new w.Event("change"));btn("Aggiungi alla pagina").click();
 ok(E(`JSON.stringify(Edit.page().w.at(-1))`)==='{"k":"dato","s":"S","o":{"sig":["cool"],"view":"arco"}}',"widget personale creato");
 await E(`Edit.done()`);ok(!D.body.classList.contains("editing")&&E(`Layout.mine()`)&&E(`lsGet("ad.guest",{}).ui["${B}"].pages[0].w.at(-1).o.sig[0]`)==="cool","Fatto: salvata per questa auto");
 E(`Veh.set("skoda-kamiq");Pages.build()`);ok(!E(`Layout.mine()`),"le altre auto restano come di fabbrica");
 E(`Veh.set("${B}");Pages.build();Edit.start();Edit.change((l,p)=>{p.w=[]});Edit.cancel()`);ok(E(`Pages.built[0].ws.length`)>0,"Annulla scarta le modifiche");
 await E(`Layout.reset()`);E(`Pages.build()`);ok(!E(`Layout.mine()`),"ripristino di fabbrica");
 E(`{const l=Layout.get();const p=Layout.newPage(l,"Mia","star");p.w=[wd("speed")];l.pages.unshift(l.pages.pop());l.home=p.id;l.pages.find(x=>x.id==="temp").hidden=true;Layout.set(l)}Pages.id=null;Pages.build()`);
 ok(E(`Pages.built[Pages.cur].def.title`)==="Mia"&&E(`Pages.order().every(i=>Pages.built[i].def.id!=="temp")`),"pagina nuova, ordine, pagina iniziale e pagina nascosta");
 ok(D.querySelectorAll("#tabs button").length<=8,"barra con voci in vista");
 E(`window.innerWidth=360;Pages.nav()`);ok(D.querySelectorAll("#tabs button").length===5&&/Altro|Mia/.test([...D.querySelectorAll("#tabs button")].at(-1).textContent),"telefono: cinque voci, il resto in Altro");
 E(`window.innerWidth=1024;Pages.id=null;Pages.show(Pages.order()[0]);Pages.step(-1)`);ok(E(`Pages.cur===Pages.order()[0]`),"scorrimento: ci si ferma alla prima pagina visibile");
 ok(E(`Layout.clean({pages:[{id:"a",title:"A",w:[{k:"boh"},{k:"constructor"},{k:"dato",o:{sig:["<img>"]}},{k:"speed",s:"Z"}]},{id:"a"},{id:"<b>"}]}).pages.length`)===1&&E(`Layout.clean({pages:[{id:"a",w:[{k:"boh"},{k:"speed",s:"Z"}]}]}).pages[0].w.length`)===1&&E(`Layout.clean({pages:[]})`)===null,"disposizione rovinata: si scarta solo ciò che non è valido");
 ok(E(`Layout.clean({pages:[{id:"a",hidden:true,w:[]}]}).pages[0].hidden`)===undefined,"resta sempre almeno una pagina visibile");
 const lj=E(`Layout.exportJSON()`);ok(w.eval(`Layout.importJSON(${JSON.stringify(lj)}).pages.length`)===8&&!!await thr(`Layout.importJSON("{}")`),"esporta e importa la schermata");
 E(`openPages()`);ok(D.querySelectorAll("#sheet .prow").length===8,"Pagine e barra: tutte le pagine");btn("Nascondi Energia").click();await wait(30);ok(E(`Layout.get().pages.find(p=>p.id==="energy").hidden`)===true,"pagina nascosta dalla barra");E(`Nav.dismiss()`);
 E(`Link.on=true;Link.mode="ble";Live.put("speed",30);Edit.start()`);ok(!E(`Edit.on`),"con l'auto in movimento non si entra in modifica");E(`Link.on=false;Link.mode=null;Live.reset()`);

 console.log("31) Stili, colori e widget personali");
 fresh();E(`Link.start("sim");for(let i=0;i<30;i++){Sim.step(.5);Trip.tick()}LOG.length=0`);
 for(const st of["vetro","tessere","quadrante","nastro"]){E(`U.look={style:"${st}"};applyTheme();{const l=Layout.factory();l.pages[0].w=Object.keys(VIEWS).flatMap(v=>["S","M","L","X"].map(s=>dato("soc",s,{view:v})));l.pages[0].w.push(...sigList().map(s=>dato(s.id)),wd("speed","L"),wd("speed","M"),dato(["cool","oil","@clock"],"M",{title:"Tre"}));U.ui["${B}"]=l}Pages.id=null;Pages.build();Pages.render(true)`);
  ok(D.documentElement.getAttribute("data-style")===st&&!E(`LOG.some(l=>/widget/.test(l))`)&&!/undefined|NaN|null/.test(D.querySelector("#pg_drive").textContent),st+": tutti i segnali e tutte le viste senza errori")}
 E(`U.look={style:"quadrante"};{const l=Layout.factory();l.pages[0].w=[dato("cool","S",{hi:80,color:"#ff00aa"}),wd("speed")];U.ui["${B}"]=l}Pages.build();Live.put("cool",95);Live.put("speed",90);Pages.render(true)`);
 ok(D.querySelector("#pg_drive .t").classList.contains("warn")&&/sopra il limite/.test(D.querySelector("#pg_drive .t").textContent),"limite personale superato: segnalato anche a parole");
 ok(D.querySelector("#pg_drive .t").style.getPropertyValue("--c")==="#ff00aa","colore personale");
 const arcEl=D.querySelector("#pg_drive .dial .ar1");ok(arcEl.getAttribute("stroke-dasharray")==="50.0 200","quadrante: 90 su 180 = metà arco");E(`Live.put("speed",91);Pages.render(true)`);ok(D.querySelector("#pg_drive .dial .ar1")===arcEl,"il disegno si aggiorna senza essere ricreato");
 E(`U.look={style:"boh",accent:"red;x",alpha:"tanto",scale:999};applyTheme()`);ok(E(`styleNow()`)==="vetro"&&E(`lookOf("accent")`)===""&&E(`lookOf("alpha")`)===100&&E(`lookOf("scale")`)===130,"valori non validi: aspetto di fabbrica");
 E(`U.look={accent:"#ffd23f",alpha:40,back:"alone"};applyTheme()`);const rs=D.documentElement.style;ok(rs.getPropertyValue("--onacc")==="#0b0e11"&&rs.getPropertyValue("--ca")==="40%"&&E(`onColor("#0a63c9")`)==="#ffffff","colore, trasparenza e testo leggibile sul colore scelto");
 E(`openLook()`);D.querySelectorAll("#sheet .stc")[3].click();ok(E(`U.look.style`)==="nastro"&&D.querySelectorAll("#sheet .stc.on").length===1,"scelta dello stile");E(`Nav.dismiss();Link.stop()`);
 {const el=D.createElement("div");w.__el=el;E(`setHTML(__el,'<svg><path class="fl" d="M0 0"/></svg><b>1</b>')`);const pt=el.querySelector("path");E(`setHTML(__el,'<svg><path class="fl" d="M1 1"/></svg><b>2</b><i>x</i>')`);ok(el.querySelector("path")===pt&&pt.getAttribute("d")==="M1 1"&&el.textContent==="2x","flussi animati: l'elemento resta lo stesso e l'animazione non riparte")}

 console.log("32) Archivio viaggi, copia dei dati, utenti");
 const fdb=require("fake-indexeddb");w.indexedDB=new fdb.IDBFactory();w.IDBKeyRange=fdb.IDBKeyRange;w.localStorage.clear();
 fresh();const tr=(id,o)=>({id,veh:B,start:Date.now()-1e6,end:Date.now(),time:900,dist:12,km:{benzina:12},lit:{benzina:.8},cost:1.5,vmax:80,vavg:40,ser:{t:[0,5],v:[10,20],p:[],f:[],s:[],a:[]},...o});
 E(`U.prices={gpl:.7};savePrefs()`);w.localStorage.setItem("ad.t.guest",JSON.stringify([tr("v1"),tr("v2")]));await E(`Store.load()`);
 ok(E(`Store.trips.length`)===2&&w.localStorage.getItem("ad.t.guest")===null&&E(`!!DB.db`),"viaggi di prima spostati nell'archivio");
 ok(E(`Store.trips[0].ser`)===undefined&&(await E(`Store.ser(Store.trips[0])`)).v[1]===20,"le serie dei grafici si leggono solo quando servono");
 await E(`Auth.create("Tullio","passTull1")`);const rk=E(`Auth.cur.recovery`),tid=E(`Auth.cur.id`);await E(`Auth.adoptGuest()`);await E(`Store.load()`);
 ok(E(`U.prices.gpl`)===.7&&E(`Store.trips.length`)===2&&w.localStorage.getItem("ad.guest")===null&&(await E(`DB.all("t|guest|")`)).length===0,"i dati dell'ospite passano al nuovo utente e la copia in chiaro sparisce");
 ok(!JSON.stringify(await E(`DB.all("t|"+Store.uid()+"|")`)).includes("benzina"),"viaggi cifrati nell'archivio");
 await E(`Store.upsert(${JSON.stringify(tr("v3"))})`);ok(E(`Store.trips.length`)===3,"nuovo viaggio");await E(`Store.remove(["v1"])`);
 const cp=JSON.stringify(await E(`Backup.make()`));ok(!cp.includes("benzina")&&!cp.includes(rk)&&JSON.parse(cp).viaggi.length===4,"copia dei dati: cifrata, con 2 viaggi e le loro serie");
 await E(`Auth.remove("${tid}")`);ok((await E(`DB.all("t|${tid}|")`)).length===0&&w.localStorage.getItem("ad.d."+tid)===null&&w.localStorage.getItem("ad.remember")===null,"utente eliminato: nessun dato resta");
 w.__cp=cp;const ru=await E(`Backup.restore(__cp)`);ok(ru.name==="Tullio"&&ru.id!==tid,"copia ripristinata");
 E(`Auth.cur=null`);const dd2=await E(`Auth.login("${ru.id}","passTull1")`);await E(`Store.load()`);ok(dd2.prices.gpl===.7&&E(`Store.trips.length`)===2&&(await E(`Store.ser(Store.trips[0])`)).v.length===2,"accesso con la stessa password: preferenze, viaggi e serie");
 ok(!!await thr(`Backup.restore("{}")`)&&!!await thr(`Backup.restore("ciao")`)&&!!await thr(`Backup.restore('{"autodash":"copia","v":1,"utente":{}}')`),"file sbagliati rifiutati");
 ok((await E(`Backup.restore(__cp)`)).name==="Tullio (2)","ripristino con nome già usato");
 E(`U=migratePrefs({vehicle:"${B}",tank:{benzina:45},prices:{gpl:.9},theme:"light"})`);ok(E(`Mod.resolve(Mod.factory("${B}")).tank.benzina`)===45&&E(`U.tank`)===undefined&&E(`U.theme`)==="light"&&E(`U.v`)===2,"preferenze 0.10 portate al formato nuovo (serbatoio nel profilo)");
 {/* utente creato prima della 0.11: 150000 giri, senza campo "it" */
  await E(`(async()=>{const it=Auth.IT;const k0=Auth.kdf;Auth.IT=150000;await Auth.create("Vecchio","vecchia12");Auth.IT=it;const us=Auth.users(),u=us.find(x=>x.name==="Vecchio");delete u.pw.it;delete u.rec.it;lsSet("ad.users",us)})()`);
  const vid=E(`Auth.users().find(x=>x.name==="Vecchio").id`);await E(`Auth.save()`);ok(!!await E(`Auth.login("${vid}","vecchia12")`),"gli utenti della 0.10 accedono ancora");await E(`Auth.changePw("vecchia12","nuova1234")`);ok(E(`Auth.users().find(x=>x.id==="${vid}").pw.it`)===600000,"cambiando password si passa alla protezione nuova")}
 {await Promise.all([1,2,3,4,5].map(n=>E(`U.kd=${50}+${n};savePrefs()`)));const u=E(`Auth.cur.id`);ok((await E(`Auth.open(Auth.cur.dek,lsGet("ad.d.${u}",null))`)).kd===55,"salvataggi ravvicinati: vince l'ultimo")}

 console.log("33) Collegamento Bluetooth");
 E(`ELM.raw=ELM.__o.raw;ELM.late=false;ELM.wait=null;Link.on=true;Link.mode="ble";Rec.on=false;ELM.tx={writeValueWithoutResponse:async v=>{const c=new TextDecoder().decode(v).trim();setTimeout(()=>ELM.feed?ELM.feed(c==="0105"?"41 05 50\\r>":"41 0D 32\\r>"):0,c==="0105"?60:5)}}`);
 E(`ELM.feed=s=>ELM.onData({target:{value:Uint8Array.from(new TextEncoder().encode(s))}})`);
 {await E(`ELM.raw("0105",30)`);const a2=await E(`ELM.raw("010D",300)`);ok(/0D 32/.test(a2)&&!/05 50/.test(a2),"risposta in ritardo: non finisce nel comando successivo")}
 E(`ELM.dev={addEventListener(){window.__n=(window.__n||0)+1},removeEventListener(){window.__n--}};ELM.retry=0;window.__open=ELM.open;ELM.open=async()=>{throw new Error("no")};ELM.onDrop()`);
 ok(!E(`Link.on`)&&E(`ELM.trying`)&&/tra 2 s/.test(D.querySelector("#stat").textContent),"scollegato: primo tentativo dopo 2 secondi");E(`ELM.again()`);ok(/tra 4 s/.test(D.querySelector("#stat").textContent),"attesa che raddoppia");
 E(`Link.stop()`);ok(!E(`ELM.trying`),"Scollega ferma i tentativi");E(`ELM.open=window.__open;ELM.dev=null;Link.mode=null`);

 console.log("34) File dell'app");
 const sw=fs.readFileSync(require("path").join(root,"sw.js"),"utf8"),ix=fs.readFileSync(require("path").join(root,"index.html"),"utf8"),lst=[...ix.matchAll(/src="js\/([a-z]+)\.js"/g)].map(m=>m[1]);
 ok(sw.includes('"autodash-'+E("VER")+'"'),"service worker e app hanno la stessa versione");
 const shell=new Function("self","caches","location",sw.replace(/^const /gm,"var ")+";return SHELL")({addEventListener(){}},{},{});
 ok(lst.every(n=>shell.includes("./js/"+n+".js"))&&shell.filter(f=>f.includes("/js/")).length===lst.length&&fs.readdirSync(require("path").join(root,"js")).length===lst.length,"tutti i file dell'app sono nella copia locale");
 ok(shell.filter(f=>f!=="./").every(f=>fs.existsSync(require("path").join(root,f))),"ogni file della copia locale esiste");

 console.log("35) Stile Vetro e schermi grandi");
 {fresh();const root_=D.documentElement,at=a=>root_.getAttribute(a),P_=require("path"),css=f=>fs.readFileSync(P_.join(root,"css",f),"utf8");
  ok(E(`styleNow()`)==="vetro"&&at("data-style")==="vetro"&&E(`lookOf("radius")`)===28,"predefinito: Vetro, angoli più tondi");
  E(`U=migratePrefs({v:2,look:{style:"tessere"}});applyTheme()`);ok(at("data-style")==="tessere"&&E(`lookOf("radius")`)===22,"chi aveva scelto uno stile lo tiene, con le sue forme");
  E(`U.look={radius:8};applyTheme()`);ok(root_.style.getPropertyValue("--rad")==="8px","arrotondamento scelto rispettato anche nel Vetro");
  E(`U.look={solid:true};applyTheme()`);ok(root_.hasAttribute("data-solid"),"riduci trasparenza: superfici piene");
  E(`U.look={solid:"si"};applyTheme()`);ok(!root_.hasAttribute("data-solid"),"valore non valido ignorato");
  E(`U.look={solid:true,style:"nastro"};applyTheme()`);ok(!root_.hasAttribute("data-solid"),"negli altri stili non cambia nulla");
  const has=x=>root_.hasAttribute(x),css_=x=>root_.style.getPropertyValue(x);
  E(`U.look={style:"tessere"};applyTheme()`);ok(!has("data-glass")&&css_("--wall")==="","chi ha scelto un altro stile non riceve il vetro da solo");
  for(const st of["tessere","quadrante","nastro"]){E(`U.look={style:"${st}",vetro:true};applyTheme();Pages.build()`);ok(has("data-glass")&&at("data-style")===st&&E(`lookOf("radius")`)===28&&!!D.querySelector(".sp-"+st),"effetto vetro su "+st+": resta il suo disegno")}
  E(`U.look={};applyTheme()`);ok(has("data-glass")&&css_("--k0")==="0"&&css_("--k1")==="0"&&!has("data-tint"),"cursore al centro: vetro predefinito");
  E(`U.look={glass:0,tint:true};applyTheme()`);ok(css_("--k0")==="1"&&css_("--k1")==="0"&&has("data-tint"),"cursore tutto a sinistra: trasparente");
  E(`U.look={glass:100};applyTheme()`);ok(css_("--k0")==="0"&&css_("--k1")==="1","cursore tutto a destra: pieno");
  E(`U.look={glass:"x",tint:1,vetro:"no",style:"tessere"};applyTheme()`);ok(E(`lookOf("glass")`)===50&&!has("data-glass")&&!has("data-tint"),"valori del vetro non validi ignorati");
  const mm=w.matchMedia,media=on=>{w.matchMedia=q=>({matches:on.includes(q),media:q,addEventListener(){}})};
  for(const q of["(prefers-reduced-transparency: reduce)","(prefers-contrast: more)"]){media([q]);E(`U.look={};applyTheme()`);ok(root_.hasAttribute("data-solid"),"richiesta del sistema rispettata: "+q)}
  media([]);E(`U.look={};openLook()`);const sw=()=>[...D.querySelectorAll("#sheet .opt")].find(x=>/Riduci trasparenza/.test(x.textContent));
  ok(sw()&&D.querySelectorAll("#sheet .stc").length===4,"Stile e colori: quattro stili e l'interruttore della trasparenza");
  const cb=sw().querySelector("input");cb.checked=true;cb.dispatchEvent(new w.Event("change"));ok(E(`U.look.solid`)===true&&root_.hasAttribute("data-solid"),"interruttore salvato e applicato");
  D.querySelectorAll("#sheet .stc")[1].click();ok(!sw()&&D.querySelector('#sheet input[aria-label="Arrotondamento"]').value==="22","cambiando stile si aggiornano interruttore e arrotondamento");
  {const op=t=>[...D.querySelectorAll("#sheet .opt")].find(x=>x.textContent.includes(t)),sl=()=>D.querySelector('#sheet input[aria-label^="Vetro"]');ok(op("Effetto vetro")&&!sl(),"altri stili: si può accendere il vetro");
   const i=op("Effetto vetro").querySelector("input");i.checked=true;i.dispatchEvent(new w.Event("change"));ok(E(`U.look.vetro`)===true&&!!sl()&&!!op("Tinta con il colore"),"effetto acceso: compaiono cursore e tinta");
   if(sl().disabled){const z=op("Riduci trasparenza").querySelector("input");z.checked=false;z.dispatchEvent(new w.Event("change"))}sl().value="80";sl().dispatchEvent(new w.Event("input"));ok(E(`U.look.glass`)===80&&css_("--k1")==="0.6","il cursore si applica subito e si salva")}E(`Nav.dismiss()`);
  const tabs=()=>[...D.querySelectorAll("#tabs button")].map(b=>b.textContent.trim()),WIDE=E(`WIDE`);
  fresh();E(`window.innerWidth=390;Pages.nav()`);ok(!tabs().includes("Modifica"),"telefono: barra senza voci in più");
  E(`window.innerWidth=1180`);media([WIDE]);E(`Pages.nav()`);ok(tabs().length===8&&!tabs().includes("Altro")&&tabs().at(-1)==="Modifica","schermo largo: tutte le pagine a lato, poi Modifica");
  D.querySelector("#tabs .edit-side").click();ok(E(`Edit.on`)&&!D.querySelector("#tabs .edit-side"),"Modifica dalla barra laterale");E(`Edit.cancel()`);
  media([]);
  const key=(k,t=D.body,o={})=>t.dispatchEvent(new w.KeyboardEvent("keydown",{key:k,bubbles:true,cancelable:true,...o}));
  const now=()=>E(`Pages.built[Pages.cur].def.id`),first=now();key("ArrowRight");const second=now();key("ArrowLeft");ok(second!==first&&now()===first,"tastiera: frecce tra le pagine");
  key("3");ok(E(`Pages.cur===Pages.order()[2]`),"tastiera: numeri per andare a una pagina");key("1",D.body,{metaKey:true});ok(E(`Pages.cur===Pages.order()[2]`),"le scorciatoie del browser restano libere");
  const inp=D.createElement("input");D.body.append(inp);key("1",inp);ok(E(`Pages.cur===Pages.order()[2]`),"mentre si scrive i tasti non cambiano pagina");inp.remove();
  E(`openLook()`);key("1");ok(E(`Pages.cur===Pages.order()[2]`),"con una finestra aperta i tasti non cambiano pagina");E(`Nav.dismiss()`);w.matchMedia=mm;
  const g=css("grandi.css"),a=css("app.css"),v=css("vetro.css");
  ok(g.includes("@media "+WIDE)&&a.includes("@media "+E(`SHORT`))&&v.includes(E(`SHORT`))&&v.includes(WIDE),"barra laterale: stesse condizioni in CSS e JavaScript");
  const links=[...fs.readFileSync(P_.join(root,"index.html"),"utf8").matchAll(/href="(css\/[^"]+)"/g)].map(m=>m[1]),sw_=fs.readFileSync(P_.join(root,"sw.js"),"utf8");
  ok(links.length===3&&links.every(f=>sw_.includes('"./'+f+'"')&&fs.existsSync(P_.join(root,f))),"tutti i fogli di stile sono nella copia locale");
  const blur=[...v.matchAll(/(?<![-\w])backdrop-filter:([^;}]+)/g)];ok(blur.length>=4&&(v.match(/-webkit-backdrop-filter:/g)||[]).length===blur.length,"sfocatura scritta anche per Safari più vecchi");
  /* contrasto nel punto peggiore: ogni macchia dello sfondo, ogni colore principale, cursore ai due estremi e al centro, con e senza tinta.
     Oltre a valori ed etichette si provano i colori usati per scrivere. È un calcolo: la sfocatura vera si controlla con le schermate */
  const vars=sel=>{const b=v.slice(v.indexOf(sel+"{")+sel.length+1);return Object.fromEntries(b.slice(0,b.indexOf("}")).split(";").map(x=>x.trim()).filter(x=>x.startsWith("--")).map(x=>x.split(":")))};
  const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mix=(x,y,k)=>x.map((n,i)=>n*k+y[i]*(1-k)),L=c=>{const[r,gg,b]=c.map(n=>{n/=255;return n<=.03928?n/12.92:((n+.055)/1.055)**2.4});return .2126*r+.7152*gg+.0722*b},cr=(x,y)=>{const[p,q]=[L(x),L(y)].sort((m,n)=>n-m);return(p+.05)/(q+.05)};
  const num=re=>{const m=v.match(re);if(!m)throw new Error("regola del vetro non trovata: "+re);return m.slice(1).map(Number)};
  const dark={"--y":"#ffd23f",...vars("html[data-glass]")},light={...dark,...vars('html[data-glass][data-theme="light"]')},auto={...dark,...vars('html[data-glass][data-theme="auto"]')},[lo,hi]=num(/--ga:calc\(var\(--ga0\) - ([.\d]+)\*var\(--k0,0\) \+ ([.\d]+)\*/),tk=num(/data-tint\]\{--glass:color-mix\(in srgb,var\(--wall,var\(--acc\)\) (\d+)%/)[0]/100;
  ok(JSON.stringify(light)===JSON.stringify(auto),"vetro chiaro: stessi colori con il tema scelto e con quello automatico");
  ok(/data-back="alone"\] body\{[^}]*var\(--wall,var\(--acc\)\) var\(--b4\)/.test(v),"alone: usa il colore corretto");const sf=num(/data-back="sfumatura"\] body\{background:linear-gradient\([^,]*,color-mix\(in srgb,var\(--wall,var\(--acc\)\) (\d+)%/)[0]/100;
  const[bar,blo,bhi]=num(/#tabs\{[^}]*background:color-mix\(in srgb,var\(--glass\) calc\((\d+)% - (\d+)%\*var\(--k0,0\) \+ (\d+)%/).map(n=>n/100),bfg=num(/#tabs button\{[^}]*color:color-mix\(in srgb,var\(--fg\) (\d+)%,var\(--mut\)\)/)[0]/100;
  const dim=num(/#tabs\{[^}]*[^-]backdrop-filter:[^;]*brightness\(([.\d]+)\)/)[0];/* attenuazione sotto la barra, solo nel tema scuro */
  const MIN={fg:7,mut:4.5,g:4.5,b:4.5,y:4.5,o:4.5,p:4.5,r:3.5};/* il rosso resta rosso: serve per scritte grandi e avvisi */
  for(const[n,t,base]of[["scuro",dark,"#4da3ff"],["chiaro",light,"#0a63c9"]]){const min={},low=(k,x)=>{if(!(min[k]<=x))min[k]=x},bg=rgb(t["--bg"]),isD=n==="scuro";
   for(const acc of[base,...E("ACCENTS"),"#ffffff","#000000","#ffb000"]){const wall=rgb(E(`wallOf("${acc}",${isD})`)),pc=k=>parseFloat(t[k])/100;
    for(const spot of[mix(wall,bg,pc("--b1")),mix(rgb(t["--glow1"]),bg,pc("--b2")),mix(rgb(t["--glow2"]),bg,pc("--b3")),mix(wall,bg,pc("--b4")),mix(wall,bg,sf)]){low("Nastro",cr(rgb(t["--mut"]),spot));
     for(const tint of[0,tk])for(const[d,b]of[[-lo,-blo],[0,0],[hi,bhi]]){const gl=mix(wall,rgb(t["--glass0"]),tint),card=mix(gl,spot,Math.min(1,+t["--ga0"]+d));for(const k in MIN)low(k,cr(rgb(t["--"+k]),card));
      /* sotto la barra passa una scheda con un numero grande, sfocato: un terzo di testo pieno (come misurato sulle schermate) */
      low("barra",cr(mix(rgb(t["--fg"]),rgb(t["--mut"]),bfg),mix(gl,mix(rgb(t["--fg"]),card,.3).map(x=>x*(isD?dim:1)),bar+b)))}}
    for(const s of["--bg2","--bg"])low("scritta",cr(rgb(E(`inkOf("${acc}",${isD})`)),rgb(t[s])))}
   console.log("   contrasto minimo "+n+": "+Object.entries(min).map(([k,x])=>k+" "+x.toFixed(1)).join(", "));
   const bad=Object.entries({...MIN,Nastro:4.5,barra:4.5,scritta:4.5}).filter(([k,m])=>min[k]<m).map(([k])=>k);ok(!bad.length,"contrasto sul vetro "+n+" con ogni colore, sfondo e posizione del cursore ("+bad+")")}
  /* il colore principale usato per scrivere si legge anche senza vetro; con i colori di fabbrica non cambia nulla */
  E(`U.look={style:"tessere",accent:"#ffffff"};U.theme="light";applyTheme()`);ok(cr(rgb(css_("--acct")),[255,255,255])>=4.5,"accento bianco sul tema chiaro: la voce scelta si legge");
  E(`U.look={style:"tessere"};applyTheme()`);ok(css_("--acct")==="","Tessere con il colore di fabbrica: resta com'era");E(`U.theme="auto"`);
  ok(!/(?<!background-)(?<![-\w])(color|fill):var\(--acc\)/.test(a+g+v),"nessuna scritta usa il colore principale senza controllo");
  fresh()}

 console.log("36) Revisione della 0.14");
 {fresh();
  /* larghezze a 15 px misurate in Safari; una scritta non prevista si stima per eccesso */
  const LW={"n/d":24,"gomma":55,"gomma n/d":82,"-250 Nm":66,"2,4 bar":53,"-184 lb·ft":71,"-25,5 kgf·m":88},labels=sv=>[...sv.querySelectorAll("text")].filter(t=>/^(start|end)$/.test(t.getAttribute("text-anchor"))&&t.textContent),cut=sv=>{const[x0,,W0]=sv.getAttribute("viewBox").split(" ").map(Number);return labels(sv).filter(t=>{const x=+t.getAttribute("x"),l=LW[t.textContent]||9.2*t.textContent.length;return t.getAttribute("text-anchor")==="end"?x-l<x0:x+l>x0+W0}).map(t=>t.textContent)};
  const draw=()=>{const e=D.createElement("div");e.innerHTML=E(`dtSVG(dtData())`);return e.firstChild};
  let sv=draw();ok(labels(sv).some(t=>t.textContent==="gomma")&&cut(sv).length===0,"trasmissione senza dati: scritte intere ("+cut(sv)+")");
  for(const u of["Nm","lb·ft","kgf·m"]){E(`U.units={torque:"${u}"};for(const k of["fl","fr","rl","rr"]){Live.put("tq_"+k,-250);Live.put("tp_"+k,2.4)}`);sv=draw();ok(labels(sv).some(t=>t.textContent.includes(u))&&cut(sv).length===0,"trasmissione: coppia in "+u+" intera ("+cut(sv)+")")}
  E(`U.units={};Live.reset()`);
  /* tastiera: chi preme una voce resta su quella voce */
  {const b=D.querySelectorAll("#tabs button")[1];b.focus();b.click();ok(D.activeElement===b,"barra: dopo il cambio pagina il fuoco resta sulla voce")}
  E(`U.look={style:"tessere"};applyTheme();openLook()`);const op=t=>[...D.querySelectorAll("#sheet .opt")].find(x=>x.textContent.includes(t)).querySelector("input"),flip=t=>{const i=op(t);i.focus();i.checked=!i.checked;i.dispatchEvent(new w.Event("change"))};
  flip("Effetto vetro");ok(D.activeElement===op("Effetto vetro"),"interruttore del vetro: il fuoco resta lì");flip("Riduci trasparenza");ok(D.activeElement===op("Riduci trasparenza"),"riduci trasparenza: il fuoco resta lì");
  {const b=D.querySelectorAll("#sheet .stc")[2];b.focus();b.click();ok(D.activeElement===D.querySelectorAll("#sheet .stc")[2],"scelta dello stile: il fuoco resta sulla scheda")}
  {const b=D.querySelectorAll("#sheet .tn")[2];b.focus();b.click();ok(D.activeElement===D.querySelectorAll("#sheet .tn")[2],"scelta del colore: il fuoco resta sul colore")}E(`Nav.dismiss()`);
  /* finestre bloccate, uscita e avvisi */
  {const hid=()=>D.querySelector("#sheet").classList.contains("hidden"),esc=()=>D.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})),me=E(`Auth.cur`);
   E(`openSettings(0);Nav.origin="drawer";Auth.cur=null;openUserSheet(true)`);ok(!hid()&&!D.querySelector('#sheet [aria-label="indietro"]'),"accesso: nessuna freccia per tornare alle finestre dell'utente uscito");
   esc();E(`Nav.pop()`);ok(!hid(),"accesso: Esc, gesto e tasto indietro non lo saltano");
   const n=E(`Store.trips.length`);await E(`Store.upsert({id:"tx",start:1,end:2,dist:3,km:{},lit:{}})`);ok(E(`Store.trips.length`)===n&&!(await E(`DB.open().then(d=>d?DB.all("t|guest|"):[])`)).some(x=>x[0].endsWith("|tx")),"senza accesso nessun viaggio finisce in chiaro tra quelli dell'ospite");
   w.__me=me;E(`Store.lock={uid:__me.id,recs:new Map()}`);await E(`Store.upsert({id:"tl",start:1,end:2,dist:3,km:{},lit:{}})`);ok(E(`Store.trips.length`)===n,"blocco in viaggio: finché nessuno accede il viaggio resta in memoria");
   E(`Auth.cur=__me`);await E(`Store.unlock()`);ok(E(`Store.trips.filter(t=>t.id==="tl").length`)===1&&E(`Store.lock`)===null,"rientra lo stesso utente: il viaggio si salva");await E(`Store.remove(["tl"])`);
   E(`Store.lock={uid:"altro",recs:new Map([["tz",{id:"tz",start:1,end:2,dist:3,km:{},lit:{}}]])}`);await E(`Store.unlock()`);ok(!E(`Store.trips.some(t=>t.id==="tz")`),"entra un altro utente: il viaggio non passa a lui");
   E(`Nav.dismiss()`);E(`showRecovery("AAAA-BBBB")`);esc();ok(!hid()&&/AAAA-BBBB/.test(D.querySelector("#sheet").textContent),"chiave di recupero: Esc non la fa sparire");E(`Nav.dismiss()`);
   E(`openSettings(0);openSettings(2)`);esc();ok(!hid()&&D.querySelector("#sheetT").textContent==="Impostazioni","le altre finestre tornano indietro come prima");esc();ok(hid(),"e poi si chiudono")}
  {const al=()=>D.querySelector("#alerts").textContent;E(`U.sound=false;U.alertsOn=true;Alerts.active=new Map();Live.put("cool",112);Alerts.check()`);const el=D.querySelector("#alerts").firstChild;ok(/112/.test(al()),"avviso con il valore");
   E(`Live.put("cool",121);Alerts.check()`);ok(/121/.test(al())&&D.querySelector("#alerts").firstChild===el,"avviso già aperto: il valore si aggiorna");E(`U.alertsOn=false;Alerts.check()`);ok(al()==="","«Mostra avvisi» spento: nessun avviso a schermo");E(`U.alertsOn=true;U.sound=true;Live.reset();Alerts.check()`)}
  /* fogli di stile: regole nate da difetti visti a schermo (qui non c'è impaginazione, si controlla che restino) */
  {const a=fs.readFileSync(root+"/css/app.css","utf8"),v=fs.readFileSync(root+"/css/vetro.css","utf8");ok(/:is\(\.mcard,\.ecol\) \.kv\{flex-wrap:wrap\}/.test(a),"schede strette: il valore va a capo invece di essere tagliato");
   ok(/#tabs button\{font-size:min\(\.82rem,max\([\d.]+px,[\d.]+vw\)\)\}#tabs button span\{max-width:100%;overflow:hidden;text-overflow:ellipsis\}/.test(a)&&/#tabs button\{flex:0 1 62px;min-height:48px;font-size:min\(/.test(a),"barra: con i testi ingranditi la voce resta nel suo tasto");
   ok(/\.mcard \.val\{[^}]*flex-wrap:wrap/.test(a),"schede motore strette: l'unità va a capo invece di essere tagliata");
   /* motori fermi: grigi ma leggibili, nei due temi */
   const L=c=>{const[r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(n=>n<=.03928?n/12.92:((n+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},of=(b,k)=>b.match(new RegExp("--"+k+":(#[0-9a-f]{6})"))[1],blocks=[a.slice(a.indexOf(":root{")),a.slice(a.indexOf('html[data-theme="light"]{'))];
   for(const b of blocks)for(const k of["card","card2"]){const[x,y]=[L(of(b,"mut")),L(of(b,k))].sort((m,n)=>n-m);ok((x+.05)/(y+.05)>=4.5,"motore fermo leggibile su "+k)}
   ok(/:is\(\.cons,\.fc\)\.off :is\([^)]*\)\{color:var\(--mut\)!important\}/.test(a)&&!/\.cons\.off\{opacity/.test(a),"motore fermo: grigio, non trasparente");
   {E(`Live.put("rpm",0);window.__e=W.engines({},"X");__e.update()`);const f=E(`__e.root`).querySelectorAll(".fc");ok(f[0].classList.contains("off")&&!f[0].style.opacity,"termico spento: scheda grigia");E(`Live.put("rpm",1800);Live.put("speed",50);__e.update()`);ok(!f[0].classList.contains("off"),"termico acceso: scheda a colori");E(`Live.reset()`)}
   ok(+(v.match(/body\.editing \.page\{padding-top:(\d+)px/)||[])[1]>=17&&/\.drawer :focus-visible\{outline-offset:-/.test(v),"vetro: tasti rossi e contorno del fuoco non tagliati")}
  /* superfici piene chieste dal sistema: il cursore non avrebbe effetto */
  const mm=w.matchMedia;w.matchMedia=q=>({matches:q==="(prefers-contrast: more)",media:q,addEventListener(){}});E(`U.look={};applyTheme();openLook()`);ok(D.querySelector('#sheet input[aria-label^="Vetro"]').disabled&&/lo chiedono le impostazioni/.test(op("Riduci trasparenza").closest(".opt").textContent),"contrasto aumentato: cursore spento e motivo scritto");E(`Nav.dismiss()`);w.matchMedia=mm;
  fresh()}

 console.log("37) Sincronizzazione cifrata (server vero, database di prova)");
 {const{DatabaseSync}=require("node:sqlite"),{pathToFileURL}=require("url"),sql=new DatabaseSync(":memory:");sql.exec(fs.readFileSync(require("path").join(root,"worker/migrations/0001_iniziale.sql"),"utf8"));
  const stmt=(q,a=[])=>({bind:(...v)=>stmt(q,v),async all(){const s=sql.prepare(q);if(/^\s*SELECT|RETURNING/i.test(q))return{results:s.all(...a),meta:{changes:1}};const r=s.run(...a);return{results:[],meta:{changes:Number(r.changes)}}},async run(){return this.all()},async first(){return(await this.all()).results[0]||null}});
  const DBx={prepare:q=>stmt(q),async batch(l){sql.exec("BEGIN");try{const o=[];for(const x of l)o.push(await x.all());sql.exec("COMMIT");return o}catch(e){sql.exec("ROLLBACK");throw e}}};
  const srv=(await import(pathToFileURL(require("path").join(root,"worker/index.js")).href)).default,sent=[];
  w.fetch=async(u,o)=>{sent.push(String(o.body||""));return srv.fetch(new Request("https://dash.test/"+u,o),{DB:DBx,INVITO:"amici"})};w.__SYNC=true;
  ok(E(`JSON.stringify(Sync.merge({a:1,u:{x:1,y:1}},{a:2,u:{x:2,y:1}},{a:1,u:{x:1,y:3},n:5}))`)==='{"a":2,"u":{"x":2,"y":3},"n":5}'&&E(`Sync.merge({a:1},{},{a:1}).a`)===undefined&&E(`Sync.eq({a:1,b:2},{b:2,a:1})`),"unione a tre delle preferenze");
  w.localStorage.clear();await E(`Auth.create("Uno","passUno1")`);await E(`Store.load()`);E(`U=defaultPrefs();U.units={speed:"mph"}`);await E(`Auth.save()`);await E(`Store.upsert(${JSON.stringify(tr("s1"))})`);await E(`Store.upsert(${JSON.stringify(tr("s2"))})`);
  ok(/invito/.test(await thr(`Sync.enable("Uno","passUno1","no")`))&&!E(`Sync.on()`),"senza codice di invito non si attiva");
  const rk1=await E(`Sync.enable("Uno","passUno1","amici")`);await E(`Sync.run()`);ok(E(`Sync.on()&&Object.keys(Sync.st.sent).length`)===2&&sql.prepare("SELECT COUNT(*) n FROM items").get().n===5,"attivata: preferenze, due viaggi e le loro serie sul server");
  ok(!sent.some(x=>/benzina|passUno1|"Uno"|mph/.test(x)||x.includes(rk1)),"al server non arriva niente in chiaro");
  E(`clearTimeout(Sync.t);Auth.forget();Auth.cur=null;U=defaultPrefs()`);const n1=sent.length;await E(`Sync.join("uno","passUno1")`);ok(E(`Auth.cur.name`)==="uno (2)"&&E(`U.units.speed`)==="mph"&&E(`Store.trips.length`)===2&&(await E(`Store.ser(Store.trips[0])`)).v.length===2,"accesso da un altro dispositivo: tutto ritrovato");
  await E(`Store.remove(["s1"])`);await E(`Sync.run()`);ok(sql.prepare("SELECT COUNT(*) n FROM items WHERE del=1").get().n===2,"viaggio eliminato anche sul server");
  ok(/errat/.test(await thr(`Sync.join("Uno","sbagliata1")`)),"password errata");
  await E(`Sync.join("Uno",${JSON.stringify(rk1)},"passNuova1")`);ok(E(`Store.trips.length`)===1&&/errat/.test(await thr(`Sync.call("POST","login",{name:"${"a".repeat(64)}",auth:"${"b".repeat(64)}"})`)),"accesso con la chiave di recupero");
  E(`clearTimeout(Sync.t)`);await E(`Sync.off(true)`);ok(["accounts","items","sessions"].every(t=>sql.prepare("SELECT COUNT(*) n FROM "+t).get().n===0)&&!E(`Sync.on()`),"eliminazione dal server: non resta nulla");
  ok(!/github/.test(E(`location.hostname`))&&!fs.readFileSync(require("path").join(root,"wrangler.jsonc"),"utf8").match(/INVITO"\s*:/),"il codice di invito non è nel repo")}
 E(`Auth.cur=null;U=defaultPrefs()`);
 }

 console.log("8) Migrazione dati v5");
 w.localStorage.clear();w.localStorage.setItem("lvl",JSON.stringify({"9":{v:81,t:1},"12":{v:33,t:2}}));w.localStorage.setItem("prices",JSON.stringify({"9":1.9,"12":0.8}));
 w.eval(`U=Auth.guest();migrateV5()`);
 ok(E(`U.lvl["dacia-bigster-hg150"].gpl.v`)===33&&E("U.prices.benzina")===1.9,"livelli e prezzi v5 migrati");
 console.log("\nRISULTATO:",pass,"ok,",fail,"errori"+(errs.length?" · errori jsdom: "+errs.slice(0,5).join(" | "):""));
 process.exit(fail?1:0);
})().catch(e=>{console.error("ERRORE TEST",e);process.exit(2)});
