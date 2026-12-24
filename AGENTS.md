# Auto Dash: istruzioni per gli agenti (opencode, Claude Code, ecc.)

Rispondi sempre in italiano. Il progetto e' una dashboard OBD-II che gira nel browser (Web Bluetooth,
usata in Bluefy su iPhone) con un adattatore ELM327 BLE. Auto principale: Dacia Bigster Hybrid-G 150 4x4.
Versione attuale: 0.14b (non stabile). Sito: https://auto-dash.bartolomeo902.workers.dev (Cloudflare, si pubblica con `npx wrangler deploy`); il vecchio https://bartolomeo902.github.io/auto-dash/ si aggiorna con il push su `main` e segnala il nuovo indirizzo. Il fork ha un indirizzo proprio.

## Struttura
Nessuna build e nessuna libreria: `index.html` carica i fogli di `css/` e i file di `js/` come script normali, **nell'ordine scritto lì**
(tutto è globale: un file può usare solo ciò che è definito prima, o dentro funzioni chiamate dopo).

| File | Contenuto |
|---|---|
| `css/app.css` · `css/grandi.css` · `css/vetro.css` | base e stili Tessere, Quadrante, Nastro · schermi grandi (vale per tutti gli stili) · effetto vetro (`data-glass`) |
| `js/base.js` | `VER`, `$`, `h()`, `svg()`, `addTo()`, `toast`, `lsGet/lsSet` |
| `js/unita.js` | `UNITS`, `cv`, `q`, `fmt`, `fDate`, `unitInput`: conversioni solo a video |
| `js/profili.js` | `PROFILES` (fabbrica: `ecus`, `sensors`, `alerts`, `tank`...), `STD`, `std()` |
| `js/sicurezza.js` | `Safe` (comandi ammessi), `Formula`, `checkProfile` |
| `js/profiliutente.js` | `Mod`: modifiche dell'utente ai profili come differenze, duplica, esporta, importa |
| `js/archivio.js` | `DB` (IndexedDB), `Store` (viaggi cifrati), `Backup` (copia completa) |
| `js/utenti.js` | `Auth`, `U` (preferenze), `defaultPrefs`, `migratePrefs` |
| `js/elm.js` · `js/motore.js` | `ELM` (Bluetooth, ISO-TP) · `Veh`, `Live`, `Hist`, `Sched`, `Link`, `Trip` |
| `js/simulatore.js` · `js/servizi.js` | `Sim` (oggetto `ch`) · `Rec`, `Term`, `Nav`, `Alerts` |
| `js/aspetto.js` | `STYLES`, `applyTheme`, `lookOf`: stile, colori, trasparenza (`U.look`) |
| `js/widget.js` · `js/widgetbase.js` | `W`: schede ricche e disegni · `W.speed` e `W.dato` (segnale qualsiasi, `VIEWS`) |
| `js/segnali.js` | `CALC`, `sig(id)`: sensori e valori calcolati (`@kml`, `@dist`...) usabili nei widget |
| `js/pagine.js` | `META` (nome, categoria, dimensioni), `factoryPages()`, `Layout`, `USES`, `Pages` |
| `js/storico.js` · `js/finestre.js` | storico ed esportazioni · `openSheet`, menu, impostazioni, accesso |
| `js/personalizza.js` · `js/profiloauto.js` | `Edit` (modalità modifica), galleria, pagine, stile, unità · editor dei profili |
| `js/sync.js` · `worker/` | sincronizzazione cifrata facoltativa (client) · server Cloudflare Workers + D1 |
| `js/avvio.js` · `sw.js` | collegamento, gesti, avvio · copia locale dell'app |

- `tests/run.js`: suite jsdom (oltre 700 controlli). Si lancia con `npm install` (una volta) e `npm test`.
- `docs/CLOUDFLARE.md`, `wrangler.jsonc`, `_headers`, `.assetsignore`: pubblicazione su Cloudflare. Su github.io la sincronizzazione è nascosta.
- `docs/MAPPATURA_*.md`: segnali di Bigster, Clio e Kamiq, con DID, formule e stato di verifica.
- `.claude/commands/`: comandi rapidi per Claude Code (`/prova`, `/nuovo-profilo`, `/nuovo-sensore`).

## Personalizzazione: come è fatta
- Tutto sta in `U`, per utente: `U.units`, `U.look`, `U.ui[idAuto]={pages:[{id,title,icon,hidden,w:[{k,s,o}]}],home}`, `U.vehMod[idAuto]={f:{percorso:{v,was}},add:[]}`, `U.custom`.
- Stili: `vetro` (predefinito dalla 0.13), `tessere`, `quadrante`, `nastro`. Chi ne aveva scelto uno lo tiene (`U.look.style`).
- Effetto vetro separato dallo stile: `glassNow()` → `data-glass`. In `vetro` c'è sempre, negli altri si accende (`U.look.vetro`, spento di partenza). Cursore `U.look.glass` 0-100, 50 = predefinito (`--k0` verso trasparente, `--k1` verso pieno); tinta `U.look.tint`. In `css/vetro.css` usare `[data-glass]`, mai `[data-style="vetro"]`.
- Il colore principale usato per scrivere, per le icone o per il contorno del fuoco è `var(--acct,var(--acc))` (`inkOf`), mai `--acc` da solo: un test lo controlla. Col vetro i colori dei testi (`--g --b --y --o --r --p`) sono ridefiniti in `css/vetro.css`.
- Per ridisegnare un gruppo di pulsanti usare `swap(box,...)` e non `replaceChildren`: chi usa la tastiera resta sulla voce premuta.
- `wallOf` corregge il colore principale usato per sfondo e tinta: un test calcola il contrasto con ogni colore, ai due estremi del cursore (valori ≥ 7, etichette ≥ 4,5). Se cambi trasparenze o colori del vetro, deve restare verde.
- Vetro: sfocatura vera (`backdrop-filter`, sempre con `-webkit-`) solo su barra, menu, finestre e avvisi brevi; dietro le schede lo sfondo è fermo e sfumato, basta la trasparenza. In WebKit una sfocatura dentro un'altra non agisce e i filtri SVG nel `backdrop-filter` non disegnano. Safari non ha `prefers-reduced-transparency`: c'è l'interruttore «Riduci trasparenza» (`U.look.solid` → `data-solid`).
- Barra laterale su tablet orizzontale e PC: condizione `WIDE` di `js/pagine.js`, identica in `css/grandi.css` e `css/vetro.css` (i test lo controllano). Le colonne dipendono dalla larghezza della pagina (container query), non dello schermo.
- Si salva solo ciò che è diverso dalla fabbrica. `Layout.clean` e `checkProfile` controllano tutto ciò che arriva da file o memoria.
- `PROFILES` non si modifica mai a runtime. Se un valore di fabbrica cambia, chi non l'ha toccato lo riceve; chi l'ha toccato tiene il suo e vede la scelta.
- Dati, viaggi e CSV restano sempre in unità base (km/h, km, °C, bar, L, kW, Nm). A video si usano `q`, `valHTML`, `nv`: mai scrivere a mano "km/h" accanto a un numero.
- Un widget: `W.nome=(opzioni,dimensione)=>({root,need,always,update})`, una voce in `META`, eventuali `USES`. Niente colori o misure fisse: variabili CSS (`--c`, `--card`, `--rad`...) e `rem`. Dove il disegno cambia con lo stile usare `styleNow()`.
- Leggibilità in auto: valori principali da 35 px in su, etichette da 15 px, tocchi da 44 px. Nessuna animazione decorativa; `prefers-reduced-motion` sempre rispettato.

## Come si aggiunge un sensore
1. Nel profilo: `{id:"x",ecu:"ECM",cmd:"22AABB",every:3,f:"(d[0]*256+d[1])/10",unit:"°C",label:"..."}`
   (`f` e' una formula letta da `Formula.compile`, non JavaScript: `d[n]` = byte dei dati, `d.length`, `sg16(hi,lo)` per i
   16 bit con segno, `Math.min/max/abs/round...`, operatori, `?:`, `null`, `{V:..,I:..}`; `every` = quanto spesso).
   Per un sensore ancora da verificare aggiungi `exp:true` (usa `X({...})`): si puo' spegnere dalle impostazioni.
2. È subito disponibile nei widget personali. Per usarlo in una scheda: `V("x")` e inseriscilo in `need`; metti un valore finto nel `Sim` (oggetto `ch`).
3. Aggiungi un test in `tests/run.js` e lancia `npm test`.
## Come si aggiunge un'auto
Nuovo oggetto in `PROFILES` + una riga in `CARS` (L, W, wb, of in metri, `style`, `drv`: fwd|shaft|emotor).
Usa PID standard OBD-II e marca `verified:false` finche' non e' provata sull'auto.

## Regole
- L'app deve solo LEGGERE dall'auto. Mai servizi di scrittura/controllo UDS (10, 11, 14, 27, 28, 2E, 2F, 31, 34-37, 85):
  `ELM.raw` lascia passare solo l'elenco `Safe` (servizi 01 02 03 07 09 0A 19 21 22 e pochi AT): non allargarlo.
- Niente `eval` o `new Function`. I profili non di fabbrica passano sempre da `checkProfile`.
- Valori non disponibili: mostra `n/d` in piccolo (`NDH`), non togliere spazio alle schede.
- Colori: benzina verde + pompa, GPL blu + fiamma, elettrico giallo + saetta; batterie con verde >=60, giallo >=30, arancio >=15, rosso.
- Tutta l'interfaccia e i testi in italiano.
- Le schermate di Playwright non disegnano il `backdrop-filter` in WebKit: per controllare il vetro serve la cattura di una finestra vera (Safari o una `WKWebView` con `screencapture -l`).
- A ogni pubblicazione cambia insieme `VER` in `js/base.js` e `C` in `sw.js`; un file nuovo in `js/` va aggiunto a `index.html` e a `sw.js` (i test lo controllano).
- `el.append(null)` scrive «null»: con elementi facoltativi usare `addTo(el,...)`.
- Mai password, chiavi o dati personali nel repo.
- Al server vanno solo impronte e dati già cifrati: mai nomi, password, chiavi di recupero o contenuti in chiaro. Il codice INVITO sta nei segreti di Cloudflare.
- L'adattatore accetta un solo collegamento alla volta (Bluefy OR altre app).
- Prima di chiudere un lavoro: `npm test` senza errori e prova a mano con il pulsante Demo
  (`npm run serve`, poi http://localhost:8000). Web Bluetooth funziona solo su https o localhost.
- Commit piccoli, messaggi in italiano. Non fare `git push --force`.
