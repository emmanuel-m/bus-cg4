# Bus CG4

## In breve

- **Che cosa fa.** Un'app Android segue la corsa scolastica del mattino della linea Castel Gandolfo 4 (rete UdR 4,
  Castelli Romani) e le corse del ritorno dal liceo. Mostra dove si trova il bus e fra quanto arriva alla fermata
  scelta. Un controllo automatico su GitHub Actions legge il tempo reale ogni minuto, la mattina e il pomeriggio, e
  manda le notifiche: partito, con quanto anticipo o ritardo; non risulta partito (al ritorno: «il tempo reale non
  lo vede partire»); in ritardo; sta arrivando. Al ritorno solo per la corsa scelta per quel giorno nell'orario
  settimanale. Registra ogni corsa nei file dei ritardi (`ritardi-cg4.csv` e `ritardi-cg4-ritorno.csv`).
- **Perché fidarsi.** Gli orari vengono dal GTFS pubblico di `astral-spa/UDR4` e il tempo reale dallo stesso servizio
  che usa il sito udr4.astralspa.it. La logica è fatta di funzioni pure coperte da test, che girano su risposte vere
  salvate.
- **Che cosa non fa.** Non segue altre linee. Non ha una mappa geografica, né uno storico dentro l'app. Non è un'app
  ufficiale: non è collegata ad Astral né a Schiaffini, e se il loro servizio si ferma l'app lo dice ma non può
  rimediare.
- **Che cosa serve.** Un telefono Android con i servizi Google, per le notifiche. Per svilupparla servono Node,
  JDK 17 e l'SDK Android: vedi `CLAUDE.md`.
- **Quanto costa.** Niente: GitHub Actions su repo pubblico, Firebase piano Spark, un avvio pianificato esterno
  gratuito.

**Versione 1.1.0** (orari dal 14/12/2026, con il ritorno), in uso in famiglia. L'APK si installa a mano e non è sul Play Store.

## Limiti noti

- Quando il bus perde il segnale, la corsa può tornare «in attesa» per qualche minuto.
- A volte il tempo reale non vede partire il bus: la corsa resta «in attesa» per tutto il viaggio (è successo il 7 e
  l'11/12/2026). Per questo al ritorno l'avviso non dice che il bus non è partito.
- Le letture sono ogni minuto: l'ora di partenza ha una precisione di circa un minuto.
- Gli orari valgono fino all'8/6/2027. Con un nuovo GTFS si rigenerano con `npx tsx scripts/genera-orari.ts`.

## Come è fatto, in breve

| Parte | Dove |
|---|---|
| App (Expo, React Native Paper) | `src/app` (schermate), `src/components`, `src/dati` (scarico dei dati) |
| Logica condivisa fra app e controllo | `src/logica` (orari, stato della corsa, eventi, testi), `src/notifiche` |
| Controllo e notifiche | `controllo/`, avviato da `.github/workflows/controllo.yml` e sorvegliato da `.github/workflows/guardiano.yml` |
| Attrezzi | `scripts/` (orari dal GTFS, controlli prima della build, copia dei ritardi) |

## Mappa dei documenti

| Documento | Che cosa risponde |
|---|---|
| `README.md` | che cos'è e da dove si parte (questo file) |
| `docs/requisiti.md` | che cosa deve fare e perché: voci `Rnnn` con alternative scartate e stato |
| `docs/requisiti.xlsx` | la stessa cosa in Excel, con la colonna «Commenti» per chiedere modifiche (`python scripts/requisiti-xlsx.py`) |
| `docs/architettura.md` | com'è fatto dentro: parti, moduli, invarianti, dati, test, come si aggiunge un pezzo |
| `CLAUDE.md` | per gli agenti: dove sta cosa e le regole del repo |
