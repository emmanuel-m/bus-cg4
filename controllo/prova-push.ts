// Manda un evento finto, con la data di oggi, all'argomento delle notifiche: serve a provare i telefoni.
// Uso: npx tsx controllo/prova-push.ts [partito|non-partito|ritardo|posizione|servizio-giu]
// La chiave sta in fcm-service-account.json nella cartella del progetto (esclusa da git) e non viene stampata.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EventoPush } from '../src/logica/eventi';
import { oraRoma } from '../src/logica/ora';
import { credenzialiDaJson, inviaPush } from './push';

const PROVE: Record<string, EventoPush> = {
  partito: { tipo: 'partito', alle: oraRoma(new Date()).hhmm, ritardoSec: -420 },
  'non-partito': { tipo: 'non-partito', alle: oraRoma(new Date()).hhmm },
  ritardo: { tipo: 'ritardo', ritardoSec: 400, prossima: 2 },
  posizione: { tipo: 'posizione', prossima: 5, ritardoSec: 120 },
  'servizio-giu': { tipo: 'servizio-giu', daMin: 10 },
};

async function main() {
  const tipo = process.argv[2] ?? 'partito';
  const evento = PROVE[tipo];
  if (!evento) throw new Error(`Tipo sconosciuto: ${tipo}. Usa uno di: ${Object.keys(PROVE).join(', ')}`);
  const cred = await credenzialiDaJson(readFileSync(join(__dirname, '..', 'fcm-service-account.json'), 'utf8'));
  await inviaPush([evento], oraRoma(new Date()).data, cred);
  console.log(`Inviato ${tipo} all'argomento`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
