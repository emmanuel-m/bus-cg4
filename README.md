# Bus CG4

## In breve

- **Che cosa fa.** Un'app Android segue la corsa scolastica del mattino della linea Castel Gandolfo 4 (rete UdR 4,
  Castelli Romani). Mostra dove si trova il bus e fra quanto arriva alla fermata scelta. Un controllo automatico su
  GitHub Actions legge il tempo reale ogni minuto e manda le notifiche: partito dal capolinea, con quanto anticipo
  o ritardo; non risulta partito; in ritardo; sta arrivando. Registra anche ogni corsa in un file dei ritardi
  (`ritardi-cg4.csv`).
- **Perché fidarsi.** Gli orari vengono dal GTFS pubblico di `astral-spa/UDR4` e il tempo reale dallo stesso servizio
  che usa il sito udr4.astralspa.it. La logica è fatta di funzioni pure coperte da test, che girano su risposte vere
  salvate.
- **Che cosa non fa.** Non segue altre linee né la corsa del ritorno. Non ha una mappa geografica. Non è un'app
  ufficiale: non è collegata ad Astral né a Schiaffini, e se il loro servizio si ferma l'app lo dice ma non può
  rimediare.
- **Che cosa serve.** Un telefono Android con i servizi Google, per le notifiche. Per svilupparla servono Node,
  JDK 17 e l'SDK Android: vedi `CLAUDE.md`.
- **Quanto costa.** Niente: GitHub Actions su repo pubblico, Firebase piano Spark, un avvio pianificato esterno
  gratuito.

**Versione 1.0.2** (orari dal 14/12/2026), in uso in famiglia. L'APK si installa a mano e non è sul Play Store.

## Limiti noti

- Quando il bus perde il segnale, la corsa può tornare «in attesa» per qualche minuto.
- Le letture sono ogni minuto: l'ora di partenza ha una precisione di circa un minuto.
- Gli orari valgono fino all'8/6/2027. Con un nuovo GTFS si rigenerano con `npx tsx scripts/genera-orari.ts`.

## Come è fatto, in breve

| Parte | Dove |
|---|---|
| App (Expo, React Native Paper) | `src/app` (schermate), `src/components`, `src/dati` (scarico dei dati) |
| Logica condivisa fra app e controllo | `src/logica` (orari, stato della corsa, eventi, testi), `src/notifiche` |
| Controllo e notifiche | `controllo/`, avviato da `.github/workflows/controllo.yml` |
| Attrezzi | `scripts/` (orari dal GTFS, controlli prima della build, copia dei ritardi) |

## Mappa dei documenti

| Documento | Che cosa risponde |
|---|---|
| `README.md` | che cos'è e da dove si parte (questo file) |
| `docs/requisiti.md` | che cosa deve fare e perché: voci `Rnnn` con alternative scartate e stato |
| `docs/requisiti.xlsx` | la stessa cosa in Excel, con la colonna «Commenti» per chiedere modifiche (`python scripts/requisiti-xlsx.py`) |
| `docs/architettura.md` | com'è fatto dentro: parti, moduli, invarianti, dati, test, come si aggiunge un pezzo |
| `CLAUDE.md` | per gli agenti: dove sta cosa e le regole del repo |
