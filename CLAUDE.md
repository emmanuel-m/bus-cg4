# Bus CG4 – per gli agenti

Rispondi in italiano. Che cos'è il progetto: `README.md`.

## Regole
- **Repo PUBBLICO.** Niente dati personali nei file tracciati: niente fermata dell'utente, nomi, scuole, organizzazione
  Sentry. Le chiavi (`google-services.json`, `*service-account*.json`, `.env*`) sono escluse da git: non toglierle.
- Il lavoro interno (HANDOFF, roadmap, piani, storia) sta nella cartella privata `..\bus-cg4-lavoro`: a ogni ripresa
  leggi prima `..\bus-cg4-lavoro\HANDOFF.md`.
- La documentazione si aggiorna nello stesso commit del codice che descrive.
- Prima di una build: `npm run typecheck`, `npm run lint`, `npm test`. Le lezioni Android valgono come requisiti:
  `C:\Users\zazzu\dev\LEZIONI-APP-ANDROID.md`.
- `controllo/prova-push.ts` manda notifiche a **tutti** i telefoni iscritti: chiedi prima all'utente.
