# Pubblicare Auto Dash su Cloudflare

Serve solo per avere la sincronizzazione tra dispositivi e le intestazioni di sicurezza. Senza, l'app funziona lo stesso su GitHub Pages.
Tutto rientra nel piano gratuito di Workers e D1.

## Prima volta
```bash
npx wrangler login                                   # apre il browser: accedi a Cloudflare
npx wrangler deploy                                  # crea il Worker e il database D1; annota l'id in wrangler.jsonc
npx wrangler d1 migrations apply DB --remote         # crea le tabelle
npx wrangler secret put INVITO                       # codice che dovrà scrivere chi attiva la sincronizzazione
```
Il codice INVITO non va mai nel repo. Senza INVITO le nuove attivazioni sono chiuse, chi è già attivo continua a funzionare.

## Aggiornamenti
`npx wrangler deploy` (e `d1 migrations apply DB --remote` se c'è un file nuovo in `worker/migrations/`).

## Cosa vede il server
- Impronta SHA-256 del nome scelto e della chiave d'accesso. La chiave d'accesso si ricava dalla password sul telefono (PBKDF2, 600.000 giri) e non apre i dati.
- La chiave dei dati, chiusa due volte: con la password e con la chiave di recupero. Si consegna solo dopo un accesso riuscito.
- Preferenze, viaggi e serie, cifrati sul telefono (AES-GCM), con numero di versione e dimensione.
- Tentativi errati: impronta giornaliera dell'indirizzo di rete, cancellata ai tentativi errati successivi, passati 15 minuti.

Chi gestisce il server può cancellare i dati ma non leggerli. Se si perdono password e chiave di recupero, i dati non si recuperano.
Limiti: 25 MB e 8000 voci per utente, 10 tentativi errati ogni 15 minuti.

## Cambio di indirizzo
I dati salvati nel browser sono legati all'indirizzo. Dopo la pubblicazione si imposta `NEW_SITE` in `js/base.js`: il sito su github.io mostra
l'avviso con «Salva la copia», e nel sito nuovo si sceglie «Ho una copia da ripristinare».

## Prova in locale
```bash
npx wrangler d1 migrations apply DB --local
npx wrangler dev --var INVITO:prova                  # http://localhost:8787
```
In locale la sincronizzazione si accende dalla console con `window.__SYNC=true` prima dell'accesso (di norma serve https).
