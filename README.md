# Auto Dash 0.14a (versione di sviluppo)

Dashboard OBD-II in tempo reale per l'auto, pensata per il telefono. Funziona nel browser con **Web Bluetooth**
(su iPhone con [Bluefy](https://apps.apple.com/app/bluefy-web-ble-browser/id1492822055)) e un adattatore **ELM327 BLE**
(testato con Vgate iCar Pro 2S, nome "IOS-Vlink"). Auto principale: Dacia Bigster Hybrid-G 150 4x4.

Sito: https://auto-dash.bartolomeo902.workers.dev (il vecchio, https://bartolomeo902.github.io/auto-dash/, resta attivo ma senza sincronizzazione)

## Cosa fa
- Pagine: Guida, Energia, Temperature, Motori, Dinamica, Viaggio, Storico. Ogni utente può cambiarle del tutto: widget da aggiungere, togliere, spostare e ridimensionare, pagine nuove, ordine della barra, pagina iniziale (tieni premuta una pagina, oppure Menu → Modifica questa pagina).
- Widget personali: si scelgono segnali, aspetto (numero, barra, arco, grafico, colonnina), colore, limiti e dimensione.
- Quattro stili (Vetro, predefinito; Tessere, Quadrante, Nastro), tema chiaro e scuro, colore, trasparenza, dimensione dei testi. L'effetto vetro si può accendere con ogni stile e regolare con un cursore, da trasparente a pieno; si può anche tingere con il colore principale o togliere del tutto la trasparenza.
- Tablet e PC: barra laterale in orizzontale, più colonne e testi più grandi, pagine con frecce o numeri da tastiera.
- Unità e formati a scelta: metrico, USA, Regno Unito o voce per voce.
- Ponte locale opzionale `tools/bridge.py` (Python, solo lettura): tiene lui la connessione Bluetooth e la condivide tra la dash (`index.html?bridge=ws://127.0.0.1:8777/ws`) e gli script di mappatura. Vedi `docs/MAPPATURA_CLIO.md`.
- Profili auto (Bigster verificata; Kamiq, Clio V, Renegade, XC90, Atto 2 DM-i e generico da verificare), con modifiche personali: il profilo di fabbrica resta intatto e si può sempre ripristinare, duplicare, esportare e importare.
- Profili utente con password (dati cifrati sul dispositivo), storico viaggi con filtri ed esportazione CSV/JSON, copia completa dei dati per cambiare telefono o indirizzo.
- Simulatore integrato (pulsante **Demo**): si prova tutto senza auto.
- Per esperti: terminale ELM327/UDS (scrittura bloccata) e logging avanzato esportabile.
- Funziona offline dopo la prima apertura.
- Facoltativo: sincronizzazione cifrata tra dispositivi, per chi pubblica l'app su Cloudflare (`docs/CLOUDFLARE.md`).

## Struttura del repository
| Percorso | Contenuto |
|---|---|
| `index.html`, `css/`, `js/` | l'app, nessuna build (mappa dei file in `AGENTS.md`) |
| `sw.js`, `manifest.webmanifest` | service worker e manifest |
| `assets/` | icone |
| `worker/`, `wrangler.jsonc`, `_headers` | server facoltativo per la sincronizzazione (Cloudflare) |
| `tests/run.js` | test automatici (jsdom) |
| `docs/` | mappature dei segnali, prompt di avvio |
| `AGENTS.md`, `CLAUDE.md`, `.claude/` | istruzioni per OpenCode e Claude Code |

## Provarlo in locale
```bash
npm install      # una volta sola (serve solo ai test)
npm test         # test automatici
npm run serve    # poi apri http://localhost:8000 e premi Demo
```
Web Bluetooth funziona solo su https o localhost.

## Farsi una copia (fork) e modificarla
Vedi `docs/PROMPT_FEDERICO.md`: con Claude Code basta incollare quel prompt in una cartella vuota.
Manualmente: Fork su GitHub, Settings → Pages → branch `main`, cartella `/`.

## Avvertenze
L'app **legge soltanto** dall'auto. Non usarla alla guida guardando lo schermo. Le mappature non ancora verificate sono marcate "sperimentali".

Licenza: MIT.
