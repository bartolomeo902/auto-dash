# Attribuzioni

I profili auto non verificati (Škoda Kamiq, Renault Clio V, Jeep Renegade, Volvo XC90, BYD Atto 2 DM-i)
usano indirizzi di centraline, identificativi di dati (DID) e formule ricavati dal progetto **OBDb**
(https://github.com/OBDb), distribuito con licenza **Creative Commons Attribution-ShareAlike 4.0**
(CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/).

In particolare per la Clio V: Renault-Clio, Renault-Captur, Dacia-Sandero e Renault (OBDb). I valori sono stati
poi riletti in sola lettura su una Clio V reale; quelli confermati sono indicati nelle note del profilo.

Per la Škoda Kamiq: Volkswagen-T-Cross, Volkswagen-Polo, Volkswagen-Taigo, Seat-Arona, Seat-Ibiza, Audi-A1, Skoda,
Skoda-Kamiq e SAEJ1979 (OBDb), consultati il 24/12/2026: indirizzi, DID, formule e risposte di esempio usate nei test.
Modifiche rispetto a OBDb: la scala della pressione freno (`22 1816`) è stata ricalcolata dalle risposte pubblicate;
la marcia `22 3816` è tradotta in numero di rapporto. Le altre fonti elencate in `docs/MAPPATURA_KAMIQ.md`
(openpilot/opendbc, MQB-sniffer, Golf7_GTD_Torque_Custom_PIDS, Habr, dati tecnici Škoda) sono servite solo come
confronto: non ne è stato copiato codice.

I dati derivati da OBDb restano sotto CC BY-SA 4.0; il resto del codice è MIT (vedi `LICENSE`).
