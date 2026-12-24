/* Auto Dash · copia locale dell'app. Tutti i file di una versione si salvano insieme e si servono da qui, così in auto
   l'app parte subito anche con poca o nessuna rete e non mescola mai file di versioni diverse.
   Cambia C (insieme a VER in js/base.js) a ogni pubblicazione. */
const C="autodash-0.14b";
const SHELL=["./","./manifest.webmanifest","./assets/icon.svg","./assets/icon-192.png","./css/app.css","./css/grandi.css","./css/vetro.css",
 ...["base","unita","profili","sicurezza","profiliutente","archivio","utenti","elm","motore","simulatore","servizi","aspetto","widget","segnali","widgetbase","pagine","storico","finestre","personalizza","profiloauto","sync","avvio"].map(n=>"./js/"+n+".js")];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"}))))));
self.addEventListener("message",e=>{if(e.data==="aggiorna")self.skipWaiting()});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("autodash-")).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.includes("/api/"))return;
 e.respondWith(caches.open(C).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==="navigate"&&await c.match("./"))||fetch(e.request)))});
