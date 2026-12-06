# Mappatura Renault Clio V (1.0 TCe, cambio manuale)

Solo lettura (servizi 01, 02, 03, 07, 09, 0A, 19, 21, 22). Fatta il 6/12/2026 con il ponte `tools/bridge.py`
e un adattatore ELM327 BLE. Auto accesa e ferma, quindi i dati dinamici (ruote, sterzo, accelerazioni) vanno ancora confermati in marcia.

## Cosa si raggiunge dalla presa OBD

| Centralina | Indirizzo (CAN 29 bit, 500 kbit/s) | Nota |
|---|---|---|
| Motore (ECM) | `18DA15F1` → `18DAF115` | Continental, SW 237103707S |
| ESP / ABS | `18DA2DF1` → `18DAF12D` | Bosch 476607421R |
| «D2» | `18DAD2F1` → `18DAF1D2` | non identificata |

Il gateway lascia passare le sole letture; scritture, sessioni e codici sono bloccati dall'auto e dal ponte.
Il multimediale (EasyLink) e le altre centraline **non** si raggiungono da OBD.
A 11 bit risponde solo `7F1`.

## PID standard (ECM)

Supportati: 03 04 05 06 07 0B 0C 0D 0E 0F 11 13 15 1C 1E 1F 21 24 2E 2F 30 31 33 3C 41 42 43 44 45 46 47 49 4A 4C 4F 51 55 5C 5D 61 62 63 65 67 68 6C 70 72 75 77 78 87 8E 9D 9E A2.

Non ci sono: 0110 (portata aria), 015E (consumo), 015B/019A (ibrido). Il consumo si ricava dal PID **019D**
(g/s, ÷50) diviso per la densità della benzina (745 g/L).

## DID letti con successo (ESP, a motore acceso, auto ferma)

| DID | Significato | Formula (OBDb/Bigster) | Verificato |
|---|---|---|---|
| 4B00–4B03 | velocità ruote ant. sx/dx, post. sx/dx | `raw/100` km/h | risponde 0, da confermare in marcia |
| 0100 | angolo sterzo | `(raw-32768)/10` ° (+ = sinistra) | risponde 4,7° |
| 4B07 | accelerazione longitudinale | `raw-127` | risponde |
| 4B0B | accelerazione laterale | `raw-127` | risponde 0 |
| 4B0E | pressione freno | `raw` | risponde 0 |
| 4B11 | pedale freno | `raw` | risponde 0 |
| 4B06 | chilometri | `raw/100` | 72129,32 km |

L'ESP della Clio **non** ha lo stesso 4B35 della Bigster (ESC/ABS): gli otto byte hanno un'altra struttura, quindi non è usato.

## DID letti con successo (ECM)

Circa 300 dei 425 DID candidati ricavati da OBDb (Clio, Captur II, Sandero) rispondono. Usati nel profilo:

| DID | Significato | Formula |
|---|---|---|
| 2958 | carica batteria 12V | `raw/2` % |

Altri DID rispondono ma non sono usati dall'interfaccia (iniezione, detonazione, contatori di avviamenti, pressioni di sovralimentazione, sonde lambda…):
restano utili nel terminale.

## Cosa resta n/d

Temperatura freni, anomalie gomme/TPMS (indiretto, solo spia), coppia per ruota, ABS attivo.

## Ancora da fare

- Guidare con il ponte attivo per confermare ruote, sterzo, accelerazioni (e la scala `esp.lon.k`/`lat.k`, per ora presa da OBDb).
- Identificare la centralina `D2`.
