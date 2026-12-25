// Quando ha senso scaricare il tempo reale: nei giorni senza corse basta la prima risposta della giornata (R007).
import orariJson from '../logica/orari.json';
import { corsaOggi, orariScaduti } from '../logica/calendario';
import { oraRoma } from '../logica/ora';
import { corseRitorno } from '../logica/ritorno';
import { Orari } from '../logica/tipi';

export const tutteLeCorse: Orari[] = [orariJson as Orari, ...corseRitorno];

// Oggi c'è almeno una corsa, di andata o di ritorno. Con gli orari scaduti il calendario non lo sa: si considera di sì.
export function giornataConCorse(corse: Orari[], now: Date): boolean {
  return corse.some((o) => corsaOggi(o, now) || orariScaduti(o, now));
}

export function serveScaricare(corse: Orari[], ultimoOk: Date | null, now: Date): boolean {
  return ultimoOk === null || oraRoma(ultimoOk).data !== oraRoma(now).data || giornataConCorse(corse, now);
}
