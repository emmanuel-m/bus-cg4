# Architettura – Bus CG4

Com'è fatto dentro il progetto. Il perché delle scelte sta in `requisiti.md`: qui si rimanda con l'id `Rnnn`.

## Le tre parti

```
 GTFS (astral-spa/UDR4) ──scripts/genera-orari.ts──▶ src/logica/orari.json (andata)
                                                      src/logica/orari-ritorno.json (ritorno) ──▶ incorporati in app e controllo

 servizio del tempo reale (/corse)
   │ ogni 30 s, app aperta                     │ ogni minuto: 06:40 → fine corsa (mattina)
   │                                           │              12:45 → fine delle corse del ritorno (pomeriggio)
   ▼                                           ▼
 APP (telefono)                              CONTROLLO (GitHub Actions)
 schermata + Impostazioni                    letture → log/<data>.jsonl, ritardi-cg4.csv
                                                       log/<data>-ritorno.jsonl, ritardi-cg4-ritorno.csv
   ▲                                           │ eventi (partito, ritardo, …), al ritorno con l'ora della corsa
   │ notifica mostrata solo se serve           ▼
   └──── messaggio «solo dati» ◀── Firebase Cloud Messaging, argomenti cg4-mattina e cg4-ritorno
```

1. **App** (`src/app`, `src/components`, `src/dati`, `src/notifiche`): mostra la corsa e decide quali notifiche
   mostrare su quel telefono.
2. **Logica condivisa** (`src/logica`): funzioni pure, senza rete né file, usate sia dall'app sia dal controllo.
3. **Controllo** (`controllo/`, `.github/workflows/controllo.yml`): gira su GitHub Actions ogni giorno di scuola,
   la mattina per l'andata e il pomeriggio per tutte le corse del ritorno, avviato da cron-job.org (R022).
   Un guardiano (`.github/workflows/guardiano.yml`) lo rilancia se è fermo (R044).

## Moduli

### Logica condivisa (`src/logica`)

| Modulo | Che cosa fa |
|---|---|
| `tipi.ts` | tipi `Fermata` e `Orari` |
| `orari.json` | fermate, orari e calendario della corsa, generati dal GTFS (R005) |
| `orari-ritorno.json` | le corse del ritorno dal liceo (stesso tipo `Orari`, una per corsa, in ordine di partenza) |
| `ritorno.ts` | corse del ritorno: del giorno, per ora di partenza (tolleranza 15 min), per giorno della settimana |
| `ora.ts` | data e ora sempre nel fuso di Roma: `oraRoma`, `minutiDa`, `hhmmDa` (R008) |
| `calendario.ts` | se oggi c'è la corsa, la prossima corsa, orari scaduti, giorno della settimana |
| `tempoReale.ts` | legge e controlla la risposta del tempo reale; `FormatoNonValido` se non torna (R006) |
| `stato.ts` | `calcolaVista`: che cosa mostrare, dati l'ultimo dato e l'ora (R013) |
| `testi.ts` | testi della schermata; soglia del ritardo evidenziato (R011) |
| `eventi.ts` | `valutaFoto`: a ogni lettura del controllo, quali eventi mandare (R024, R026) |
| `riepilogo.ts` | la riga giornaliera del file dei ritardi (R029) |

### App

| Modulo | Che cosa fa |
|---|---|
| `index.ts` | avvio: Sentry per primo, poi il gestore dei messaggi in background, poi le schermate |
| `src/app/_layout.tsx` | tema, preferenze, navigazione, schermata d'errore con «Riparti»; a ogni avvio permesso e iscrizione alle notifiche |
| `src/app/(tabs)/_layout.tsx` | barra in basso: Andata, Ritorno, Impostazioni (R019); monta `DatiProvider` |
| `src/app/(tabs)/index.tsx` | scheda Andata: riquadro, stato dei dati, linea |
| `src/app/(tabs)/ritorno.tsx` | scheda Ritorno: selettore delle corse del giorno (di sola vista), riquadro con i titoli prudenti, linea con la fermata del ritorno (R036, R040) |
| `src/app/(tabs)/impostazioni.tsx` | fermata dell'andata, orario settimanale e fermata del ritorno, notifiche, stato dell'iscrizione, versione, fonte dei dati (R037) |
| `src/components/RiquadroCorsa.tsx` | il riquadro grande della fermata scelta (R010); `prudente` per il ritorno |
| `src/components/BarraDati.tsx` | ora dei dati e dell'ultimo segnale, con gli avvisi (R014) |
| `src/components/Linea.tsx` | la linea con tutte le fermate e la stella per scegliere (R012, R018) |
| `src/components/ErroreBox.tsx` | l'errore spiegato con «Riprova» (R015) |
| `src/components/theme.ts` | tema Material 3, colori, spaziature e angoli, come il modello di famiglia (R020) |
| `src/components/ui.tsx` | mattoncini del design system di famiglia: `Schermo`, `Sezione`, `Riquadro`, `Avviso`, `Stato`, `Vuoto` (R020, R041) |
| `src/components/contrasto.ts` | rapporto di contrasto WCAG, usato dal test dei colori del tema (R020) |
| `src/dati/scarica.ts` | scarica il tempo reale con timeout ed errori tipizzati; `scaricaGrezzo` dà la risposta senza controllarne la forma |
| `src/dati/scaricatore.ts` | il ritmo delle richieste, uno solo per tutta l'app: subito, poi ogni 30 s, pause crescenti dopo gli errori (R007); senza React né rete, provato con un orologio finto |
| `src/dati/ritmo.ts` | quando serve scaricare: nei giorni senza corse basta la prima risposta della giornata (R007) |
| `src/dati/DatiContext.tsx` | `DatiProvider` attorno alle schede: tiene lo scaricatore, lo ferma in background, lo riavvia in primo piano e quando torna la rete; `useDati` dà la risposta comune e l'ora |
| `src/dati/errori.ts` | messaggi d'errore, pause dopo gli errori, freschezza dei dati (R014, R015) |
| `src/dati/useCorsa.ts` | hook delle schede: legge la risposta comune (`useDati`) con gli orari della corsa data e ne calcola la vista (R016) |
| `src/dati/prova.ts` | solo sviluppo: situazioni simulate dell'andata (`PROVE`) e del ritorno (`PROVE_RITORNO`), sempre etichettate |
| `src/preferenze.ts`, `src/PreferenzeContext.tsx` | fermata scelta, notifiche accese, fermata e orario settimanale del ritorno, salvati sul telefono (R017) |
| `src/notifiche/iscrizione.ts` | iscrizione agli argomenti `cg4-mattina` e `cg4-ritorno` e permesso (R027) |
| `src/notifiche/ricevi.ts` | riceve i messaggi anche ad app chiusa e mostra la notifica |
| `src/notifiche/decidi.ts` | decide se e che cosa mostrare su questo telefono (R023, R024, R025); al ritorno solo la corsa scelta per oggi |
| `src/sentry.ts`, `src/sentryFilter.ts` | errori verso Sentry, filtrati per la privacy (R033) |

### Controllo

| Modulo | Che cosa fa |
|---|---|
| `.github/workflows/controllo.yml` | avvii, fascia (`mattina`/`ritorno`), `concurrency`, segreto FCM, commit mensile (R021, R022) |
| `.github/workflows/guardiano.yml` | guardiano del controllo: avvii alle 06:50 e alle 12:55, permesso di rilanciare `controllo.yml` (R044) |
| `controllo/main.ts` | collega il controllo a rete, file e git; `--ritorno` per il pomeriggio |
| `controllo/controllo.ts` | `eseguiControllo`: il ciclo della mattina, con le dipendenze iniettate per i test |
| `controllo/ritorno.ts` | `eseguiRitorno`: il giro del pomeriggio, una finestra e uno stato per corsa del ritorno, un solo «servizio giù» per giro |
| `controllo/guardiano.ts` | `eseguiGuardiano`: decide se il controllo è vivo, da rilanciare o da segnalare, con le dipendenze iniettate per i test |
| `controllo/guardiano-main.ts` | collega il guardiano a GitHub (`gh`) e alle notifiche; errore d'uscita quando è intervenuto |
| `controllo/push.ts` | manda un messaggio FCM per evento, all'argomento del mattino o del ritorno (R023, R032) |
| `controllo/prova-push.ts` | manda un evento finto a tutti i telefoni iscritti, per le prove |
| `.github/workflows/orari.yml` | sentinella degli orari: ogni notte rigenera gli orari dal GTFS in vigore, li controlla, li mette in `main` e apre una issue; preavviso per i GTFS in arrivo (R043) |

### Attrezzi (`scripts/`)

| Modulo | Che cosa fa |
|---|---|
| `genera-orari.ts` | genera `orari.json` e `orari-ritorno.json` dal GTFS (R005); riscrive i file solo se gli orari cambiano davvero; `--sentinella` per il workflow notturno |
| `orari-confronto.ts` | funzioni pure della sentinella: gli orari sono cambiati? il cambio è plausibile? il riassunto per la issue (R043) |
| `preflight-android.sh` | tipi, lint, test e build di prova prima di una build vera (R034) |
| `copia-ritardi.ps1`, `installa-attivita.ps1` | copia giornaliera del file dei ritardi su Drive (R030) |
| `requisiti-xlsx.py` | genera `docs/requisiti.xlsx` conservando i commenti |

## Invarianti

- Il controllo non conosce la fermata di nessuno: manda eventi a tutti, e il telefono decide (R023).
- Mai dati vecchi presentati come attuali; mai «in orario» senza dati (R013, R014).
- Una lettura vuota isolata non chiude la corsa: ce ne vogliono 3 di fila (R009).
- Un solo controllo al giorno, anche con più avvii, grazie a `log/<data>.fine` e `concurrency` (R022).
- Se il controllo riparte, rilegge il log del giorno e non rimanda le notifiche già mandate (R021).

## Dati

- `log/<data>.jsonl`: una lettura per riga; `log/<data>.fine`: il controllo di quel giorno è finito.
- `log/<data>-ritorno.jsonl` (per lettura, le corse del ritorno trovate, per ora di partenza) e
  `log/<data>-ritorno.fine`: lo stesso per il pomeriggio.
- `log/<data>-ritorno-grezzo.jsonl`: le risposte originali del tempo reale, ridotte alla CG4, quando cambia lo stato
  di una corsa (R042).
- `ritardi-cg4.csv`: una riga per giorno di scuola (R029). `ritardi-cg4-ritorno.csv`: una riga per corsa del ritorno
  per giorno, con la colonna `corsa` (ora di partenza) e `partito` = `si` | `non_visto` | `sconosciuto`.
- Sul telefono (AsyncStorage): fermata scelta, notifiche accese, fermata e orario settimanale del ritorno, notifiche
  già mostrate oggi, esito dell'iscrizione.

## Test

Jest (`npm test`). La logica condivisa, il controllo e le decisioni sulle notifiche hanno test unitari che usano
risposte vere del servizio salvate in `test/fixtures/`. Quelle risposte sono del 3/12, quindi i test leggono gli
orari congelati di quel giorno (`test/fixtures/orari-20261203.json`, collegati al posto di `orari.json` da
`moduleNameMapper` in `package.json`; per il ritorno `test/fixtures/orari-ritorno-20261214.json`);
`src/logica/__tests__/orari-in-vigore.test.ts` controlla i file veri. Il controllo si prova
senza rete, con dipendenze finte. Per il ritorno ci sono due risposte vere del 22/12 (`test/fixtures/corse-ritorno-attesa.json`,
`test/fixtures/corse-ritorno-in-viaggio.json`), prese dal log delle risposte originali (R042).
Il ritmo delle richieste (`scaricatore.ts`) ha i suoi test con un orologio finto; `DatiProvider`, l'hook `useCorsa`
e le schermate si verificano a mano sull'emulatore.
`src/__tests__/documenti.test.ts` controlla i legami fra documenti e codice: questo documento nomina ogni modulo,
i file nominati nei documenti esistono, ogni `Rnnn` citato è una voce di `requisiti.md`.

## Come si aggiunge un pezzo

- **Una regola nuova** (soglia, stato, evento): in `src/logica`, con il test; poi, se serve, il testo in `testi.ts` o
  in `decidi.ts`. Se cambia il formato dei messaggi push, alzare `VERSIONE_MESSAGGIO` in `decidi.ts`: i telefoni
  con l'app vecchia ignorano i messaggi nuovi invece di leggerli male.
- **Una schermata**: un file in `src/app/(tabs)` se è una scheda della barra in basso, altrimenti in `src/app` (Expo
  Router); i componenti in `src/components`, fatti con i mattoncini di `ui.tsx`.
- **Un modulo nuovo**: aggiungerlo a questo documento, altrimenti il test dei documenti fallisce; se nasce da una
  decisione, una voce in `requisiti.md` e poi `python scripts/requisiti-xlsx.py`.
- **Orari nuovi**: di norma li porta in `main` la sentinella (R043), che apre una issue: resta da fare la build.
  A mano, o quando la sentinella si ferma perché il cambio va guardato: `npx tsx scripts/genera-orari.ts` (con `AAAAMMGG` se il GTFS entra in vigore più avanti); se
  cambia l'id della corsa, il nuovo in `TRIP` e il vecchio in `ALTRI_TRIP`; poi una build. Le corse del ritorno si
  trovano da sole (linea `Csgf4`, direzione 1); una fermata nuova senza nome breve è segnalata dallo script e va
  aggiunta a `NOMI_BREVI`.
