# Mappatura Škoda Kamiq (immatricolata ad aprile 2021)

**Stato: nessun valore è verificato.** Documento preparato il 24/12/2026 senza collegare l'auto, da fonti pubbliche.
Il profilo `skoda-kamiq` resta `verified:false` e i segnali aggiunti sono sperimentali. Motore e cambio non sono noti.

CAN a 11 bit, 500 kbit/s (`ATSP6`). Solo lettura: servizi 01 e 22 in sessione normale, mai `10 03`.

## Centraline

| Centralina | Richiesta → risposta | Fonti |
|---|---|---|
| Motore | `7E0` → `7E8` | OBDb, openpilot, Habr |
| Cambio automatico | `7E1` → `7E9` | OBDb, openpilot, MQB-sniffer. Con il cambio manuale non risponde |
| ABS/ESC | `713` → `77D` | OBDb |
| Servosterzo | `712` → `77C` | OBDb, openpilot |
| Gateway / batteria 12V | `710` → `77A` | OBDb |
| Clima, quadro | `746` → `7B0`, `714` → `77E` | OBDb (non usate nel profilo) |

Fuori da `7E0`-`7E7` la risposta arriva da richiesta + `6A`, non + 8. Le risposte lunghe (ruote, freno) hanno bisogno del flusso
di controllo (`ATFCSH`, `ATFCSD300000`, `ATFCSM1`): il ponte lo imposta già, l'app ora lo fa per le centraline con `fc:1`.

## Segnali nel profilo

`d[0]`, `d[1]`... = byte dopo l'eco del DID. «Auto» = auto MQB-A0 diverse che hanno risposto secondo OBDb: più auto **non** sono più fonti.
«Indip.» = fonti indipendenti che concordano sul DID.

| Segnale (`id`) | Comando | Formula | Auto | Indip. | Affidabilità |
|---|---|---|---|---|---|
| Olio motore (`oil`) | `7E0 22 11BD` | `(d0·256+d1)/10 − 273,1` °C | 9 | 2 [1][3] | alta, se la centralina lo ha |
| Marcia DSG (`gear_a`) | `7E1 22 3816` | 0 = nessuna, 2-8 = 1ª-7ª, 12 = R | 5 | 2 [1][4] | alta con DSG |
| Marcia dal motore (`gear_e`) | `7E0 22 14CB` | `d0`; FF = non valida | 6 | 1 | media, utile col manuale |
| Frizioni DSG (`clu1`, `clu2`) | `7E1 22 102B`, `102C` | `d0` °C | 2 | 1 | media |
| Marcia, altro automatico (`gear`) | `7E1 22 210F` | 1 = R, 3-9 = 1ª-7ª | 5 | 1 | bassa: vedi «Errori corretti» |
| Olio cambio, altro automatico (`atf`) | `7E1 22 2104` | `d0 − 40` °C | 5 | 2 [1][5], formule diverse | bassa: vedi «Errori corretti» |
| Ruote (`ws_fl/fr/rl/rr`) | `713 22 1800`-`1803` | `(d0·256+d1)/10` km/h | 6 | 1 | media: in OBDb Skoda c'è anche /100 |
| Pressione freno (`brkp`) | `713 22 1816` | `(d1·256+d2 − 4240)/102,4` bar | 8 | 1 + indizio [2] | media, scala ricalcolata qui |
| Sterzo (`steer`) | `712 22 1812` | `(d0·256+d1)/8 − 750` ° | 6 | 1 | media, segno ignoto |
| Carica 12V (`soc12`) | `710 22 2A0C` | `d0` % | 10 | 1 | media |
| Temperatura 12V (`t12`) | `710 22 2A0B` | `d0 − 40` °C; 00 = assente | 10 | 1 | media |
| Corrente 12V (`i12`) | `710 22 2A09` | 32 bit con segno / 1000 A | 6 | 1 | media, segno da confermare |
| Rail (`rail`) | `01 6D` | `(d3·256+d4)/10` bar se `d0&2` | 2 Kamiq | 1 | media |
| Coppia (`tqact`, `tqref`) | `01 62`, `01 63` | `d0 − 125` %, `d0·256+d1` Nm | 2 Kamiq | standard | alta |
| Carburante (`fuelgs`) | `01 9D` | `(d0·256+d1)/50` g/s | 1 Kamiq (2021) | standard | alta |

PID standard: OBDb riporta l'elenco letto da due Kamiq reali. Quella del 2021 ha acqua, giri, velocità, pedale (49), farfalla,
12V (42), livello (2F), esterna (46), carburante (51), consumo (5E e 9D), coppia (62, 63), rail (6D), pressione turbo (70).
**Non** ha 10 (portata aria), 23 (rail), 5C (olio) né 61 (coppia richiesta). Quella del 2020 non ha 5E né 9D, ma ha A4 (marcia).

## Errori corretti nel profilo precedente

1. **Pressione freno**: la formula di OBDb (`/100`) segna circa 42 bar a pedale rilasciato. In 23 risposte a freno rilasciato il grezzo sta
   tra 4219 e 4262; il secondo canale (`d4`) vale 29-30 a riposo, come lo scostamento di −30 bar del segnale CAN `ESP_Bremsdruck` [2].
   La nuova scala segue quel canale entro 1 bar in 44 risposte su 51 (scarto massimo 2,5 bar).
2. **Marcia e olio cambio**: `210F` e `2104` rispondono su T-Cross il cui cambio espone anche slittamento e blocco del
   convertitore di coppia, e le marce viste arrivano alla 6ª. Una Ibiza che arriva alla 7ª e una A1 li rifiutano. Il DSG della Kamiq è il DQ200
   a 7 marce [2][6], quindi serve `3816`. I due vecchi segnali restano come riserva: se non rispondono si spengono da soli.
3. **Rail**: il PID 23 non c'è sulle due Kamiq note; sostituito con il 6D.
4. **Risposte lunghe**: via Bluetooth l'app non impostava il flusso di controllo per la centralina `713`.
5. Tolti i segnali da ibrida (PID 5B e 9A) e i relativi avvisi.

## Da non usare

| DID | Perché |
|---|---|
| `7E0 22 105C` pressione freno | OBDb lo dichiara in sessione estesa (`10 03`): **non usabile** |
| `7E0 22 11BE` «olio, variante» | sulle MQB-A0 dà valori intorno a zero: non è una temperatura. È l'olio solo sulla Golf 7 GTD [5] |
| `713 22 1804` angolo sterzo | con la formula pubblicata dà migliaia di gradi |
| `713 22 1821` stato gomme | è l'indiretto, senza pressioni; la posizione dei byte cambia da un'auto all'altra |

## Candidati fuori dal profilo (scala non affidabile)

- **Temperatura freni stimata** `713 22 180C`: `d1-d2`, `d3-d4`, `d5-d6`, `d7-d8` = ant. sx, ant. dx, post. sx, post. dx. A freddo tutte valgono
  600 (`0258`), dopo le frenate le anteriori salgono di più (fino a 3046). La formula di OBDb (`/2`) darebbe 1523 °C: sbagliata.
  Ipotesi: `/10` (60 °C a freddo) oppure `/10 − 40` (20 °C a freddo).
- Olio, se `11BD` manca: `7E0 22 20A1` (`d0 − 40`, visto su una Polo), poi `714 22 202F` (`d0 − 58`).
- Clima: `746 22 2609` esterna (`d0/2 − 50`), `746 22 2613` abitacolo (`/10`).

---

# Prove in auto

Regole: solo lettura; il guidatore non guarda mai il telefono o il Mac; le prove in marcia si fanno su un tratto sicuro e legale con un
passeggero. **Non chiedere il VIN** (`09 02`, `22 F190`): non serve, e il ponte scrive ogni risposta in `logs/`. Se proprio serve, leggerlo
a occhio sul parabrezza; mai copiarlo in questo repo.

Prima di salire: sul libretto, P.1 (cilindrata) e P.2 (kW); in auto, leva e pedali. Bastano per scegliere la riga giusta:

| Versione 2021 [6] | P.1 | P.2 | Coppia max | Cambio |
|---|---|---|---|---|
| 1.0 TSI | 999 | 70 | 175 Nm | manuale 5 |
| 1.0 TSI | 999 | 81 | 200 Nm | manuale 6 o DSG 7 |
| 1.5 TSI | 1498 | 110 | 250 Nm | manuale 6 o DSG 7 |
| 1.0 G-TEC (metano) | 999 | 66 | 160 Nm | manuale 6, serbatoio benzina 9 L |

Preparazione, sul Mac (Bluefy chiuso: l'adattatore accetta un solo collegamento):

1. in un terminale `python3 tools/bridge.py`;
2. in un altro `npm run serve`, poi aprire `http://localhost:8000/?bridge=ws://127.0.0.1:8777/ws` con il profilo Kamiq;
3. in un terzo, la funzione usata da tutte le prove:

```sh
q(){ curl -s 127.0.0.1:8777/cmd -d "{\"h\":\"$1\",\"p\":\"6\",\"c\":\"$2\"}"; echo "  <- $1 $2"; }
```

Lettura delle risposte: `62…` = il DID c'è; `7F2231` = non c'è; `7F227F` = esiste solo in un'altra sessione, **non usabile**;
`7F2222` = condizioni non adatte (riprovare a motore acceso); `NO DATA` = la centralina non risponde.

## A. Quadro acceso, motore spento (a freddo, meglio dopo una notte)

**A1. Che cosa risponde.** È la prova che dice di più: decide quali righe del profilo restano.

```sh
for x in 7E1:0100 7E1:223816 7E1:22210F 7E1:222104 7E1:22102B 7E1:22102C 7E0:2211BD 7E0:2220A1 7E0:2214CB \
  713:221800 713:221801 713:221802 713:221803 713:221816 713:22180C 712:221812 \
  710:222A07 710:222A09 710:222A0B 710:222A0C 710:222A0E 714:22202F; do q ${x%%:*} ${x##*:}; done
```

- `7E1` risponde → automatico; `NO DATA` a tutto → manuale (togliere `gear_a`, `clu1`, `clu2`, `gear`, `atf`).
- `3816` positivo e `210F`/`2104` rifiutati → DQ200, come previsto. Il contrario → tenere i vecchi segnali e togliere i nuovi.
- `11BD` rifiutato, o con un solo byte (visto su una Taigo: non è l'olio) → provare come olio `20A1`, poi `202F`.

**A2. Chi sono le centraline.** Testo ASCII: F187 = codice ricambio, F189 = software, F191 = hardware, F197 = nome del sistema.

```sh
for h in 7E0 7E1 713 712 710; do for d in F187 F189 F191 F197; do q $h 22$d; done; done
```

- Attesi (Kamiq note a openpilot [2]): motore `04C906025..`, `05C906032..` o `05E906013..`; cambio `0CW300...` (DQ200); servosterzo `2Q1909144..`.
- Probabile, da confermare con il libretto: `04C`/`05C` = 1.0, `05E` = 1.5. Un codice diverso non è un errore: annotarlo.

**A3. PID standard.** `for c in 0100 0120 0140 0160 0180 01A0 0151 0163; do q 7E0 $c; done`

- In `4140…` il 4° byte dice olio 5C (`10`) e consumo 5E (`04`); in `4180…` il 4° byte dice 9D (`08`); in `41A0…` il 1° byte dice marcia A4 (`10`).
- `0151`: 1 = benzina. Un altro valore → controllare se è una G-TEC. `0163`: confrontare con la coppia massima in tabella (può non coincidere).

**A4. Freno**, ripetendo `q 713 221816`: rilasciato, premuto piano, premuto forte.

- Rilasciato: `d0` = 00, `d1 d2` vicino a `1090`, `d4` = `1E`. Premuto: `d0` = 01 e gli altri salgono.
- Confermato se la formula dà 0 a riposo e resta vicina a `d4 − 30`. Se a riposo non è 0, correggere solo il 4240.

**A5. Temperature a freddo.** `11BD`, `0105`, `010F`, `0146` e `2A0B` devono stare entro pochi gradi. Annotare `180C`: atteso `0258` su tutte le ruote.

**A6. Batteria.** `2A07` = `(d0·256+d1)/1000 + 4` V deve coincidere con `0142`. Accendere gli abbaglianti: `2A09` deve cambiare di alcuni ampere; attesa più negativa.
Se `2A0B` = 00 e `2A0E` = FF il sensore di batteria non c'è: anche il 100% di `2A0C` è finto e va tolto.

## B. Motore al minimo, auto ferma (all'aperto, freno a mano tirato)

**B1. Marcia da fermo** (solo DSG; piede sul freno). P, R, N, D, leggendo `7E1 223816` e `7E0 2214CB`: atteso `3816` = `0C` in R, `02` in D, `00` in P e N.

**B2. Sterzo.** Volante dritto, un giro a sinistra, un giro a destra, leggendo `712 221812`: atteso circa `1770` al centro e ±360° per giro.
Il profilo vuole positivo = sinistra: se è il contrario, la formula diventa `750-(d[0]*256+d[1])/8`.

**B3. Consumo e coppia.** `015E`/20 (L/h) deve valere circa `019D`/50 × 3600 / 745. Se mancano entrambi il consumo resta n/d. Rail `016D`: con un'accelerata deve salire.

**B4. Alternatore.** Appena avviato, `2A09` deve essere positivo (batteria in carica). L'olio `11BD` deve salire più lentamente dell'acqua.

## C. In marcia (guida uno, l'altro guarda; logging avanzato acceso)

**C1. Ruote.** Velocità costante, dritto: le quattro ruote uguali tra loro e vicine a `010D` e al GPS. Se leggono 10 volte tanto, la scala è /100.
In una curva larga a sinistra le ruote sinistre devono essere più lente: conferma i lati. Avanti e dietro si confermano in curva stretta a bassa velocità: le anteriori girano più in fretta.

**C2. Marcia.** A marcia inserita e velocità costante, giri / (km/h) riconosce il rapporto e anche la versione. Calcolato dai rapporti ufficiali [6]
con gomme 205/55 R16 (altre misure: qualche punto percentuale):

| Versione | 1ª | 2ª | 3ª | 4ª | 5ª | 6ª | 7ª |
|---|---|---|---|---|---|---|---|
| 1.0 70 kW manuale | 138 | 72 | 47 | 32 | 25 | – | – |
| 1.0 81 kW manuale | 138 | 71 | 47 | 36 | 28 | 24 | – |
| 1.0 81 kW DSG | 152 | 92 | 62 | 46 | 34 | 28 | 23 |
| 1.5 manuale | 116 | 65 | 42 | 32 | 25 | 20 | – |
| 1.5 DSG | 141 | 84 | 54 | 38 | 28 | 23 | 19 |

Confermato se `gear_a` (o `gear_e`) cambia insieme al salto del rapporto.

**C3. Frizioni.** Con qualche partenza, `102B`/`102C` devono salire e poi scendere. Se restano a 0 e si muove il secondo byte, la formula è `d[1]`.

**C4. Freni.** Dopo alcune frenate normali rileggere `713 22180C`: le anteriori devono superare le posteriori. Per scegliere la scala serve un
termometro a infrarossi sul disco, ad auto ferma; il valore è un modello, quindi basta l'ordine di grandezza.

**C5. Pedale freno in marcia.** Una frenata leggera e una decisa: `brkp` deve seguire la decelerazione e tornare a 0.

## Dopo le prove

Per ogni segnale: tenere, correggere o togliere, e annotare qui la risposta grezza (senza VIN né numeri di serie). Se `3816` è confermato, si può
usarlo anche per la scritta «Marcia» della pagina Guida al posto di `210F`.

# Che cosa resta ignoto

- Motore, cambio, codici delle centraline e quindi quali DID rispondono: delle due Kamiq in OBDb si conoscono solo i PID standard.
- Se il gateway di quest'auto lascia passare `713`, `712` e `710`. Su alcune auto MQB-A0 le ruote `1800`-`1803` sono state rifiutate.
- Scala delle temperature freni, segno di sterzo e corrente, scala reale della pressione freno.
- Coppia per ruota, ABS attivo e accelerazioni: nessuna fonte affidabile trovata per l'ABS di questa piattaforma.

# Fonti

- [1] OBDb, CC BY-SA 4.0, consultato il 24/12/2026: [T-Cross](https://github.com/OBDb/Volkswagen-T-Cross), [Polo](https://github.com/OBDb/Volkswagen-Polo),
  [Taigo](https://github.com/OBDb/Volkswagen-Taigo), [Arona](https://github.com/OBDb/Seat-Arona), [Ibiza](https://github.com/OBDb/Seat-Ibiza), [A1](https://github.com/OBDb/Audi-A1),
  [Skoda](https://github.com/OBDb/Skoda), [Kamiq](https://github.com/OBDb/Skoda-Kamiq), [SAEJ1979](https://github.com/OBDb/SAEJ1979). File `signalsets/v3/default.json` e `tests/test_cases/`.
  Il campo `din` = sessione richiesta: [manuale](https://pelican.clutch.engineering/handbook/obd/extended-pids/command).
- [2] openpilot/opendbc: [codici delle centraline della Kamiq](https://github.com/commaai/opendbc/blob/master/opendbc/car/volkswagen/fingerprints.py),
  [indirizzi](https://github.com/commaai/opendbc/blob/master/opendbc/car/volkswagen/values.py), [segnali CAN MQB](https://github.com/commaai/opendbc/blob/master/opendbc/dbc/vw_mqb.dbc).
- [3] Habr, traccia CAN di una Octavia A7: [articolo](https://habr.com/ru/articles/544144/). `11BD` = `0B74` con olio a 20,1 °C.
- [4] MQB-sniffer, Golf 7 con DSG: [README](https://github.com/mrfixpl/MQB-sniffer). `3816`: 02 = 1ª, 0C = retromarcia.
- [5] Golf 7 GTD: [Golf7_GTD_Torque_Custom_PIDS](https://github.com/SaulGoodman1337/Golf7_GTD_Torque_Custom_PIDS). Letture in sessione estesa, che qui non si usa.
- [6] Dati tecnici Škoda: [Kamiq 2021](https://www.skoda-media.de/model_motor/genpdf/23612), [Kamiq, rapporti e serbatoio](https://cdn.skoda-storyboard.com/2022/03/TD-KAMIQ-en.pdf).

I profili veicolo di WiCAN (Karoq, Golf 7, Leon, A3) contengono solo chilometri e livello carburante: nessun segnale utile qui.
