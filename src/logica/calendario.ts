// Giorni in cui c'è la corsa, presi dal calendario del GTFS (orari.json).
import { minutiDa, oraRoma } from './ora';
import { Orari } from './tipi';

export type ProssimaCorsa = { data: string; etichetta: string };

const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre',
  'ottobre', 'novembre', 'dicembre'];

export function corsaOggi(o: Orari, now: Date): boolean {
  return o.giorni.includes(oraRoma(now).data);
}

export function orariScaduti(o: Orari, now: Date): boolean {
  return oraRoma(now).data > o.periodo.al;
}

// Data "AAAAMMGG" come giorno di calendario (a mezzogiorno UTC, così il giorno della settimana non scivola).
const giorno = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6), 12));

// Giorno della settimana di una data "AAAAMMGG" (0 = domenica).
export function giornoSettimana(data: string): number {
  return giorno(data).getUTCDay();
}

export function etichetta(d: string, oggi: string): string {
  const diff = Math.round((giorno(d).getTime() - giorno(oggi).getTime()) / 86400000);
  if (diff === 0) return 'oggi';
  if (diff === 1) return 'domani';
  const g = giorno(d);
  return `${GIORNI[g.getUTCDay()]} ${g.getUTCDate()} ${MESI[g.getUTCMonth()]}`;
}

// La prossima corsa non ancora partita: oggi se c'è ed è prima della partenza, altrimenti il primo giorno dopo.
export function prossimaCorsa(o: Orari, now: Date): ProssimaCorsa | null {
  const { data, minuti } = oraRoma(now);
  const partenza = minutiDa(o.fermate[0].orario);
  const d = o.giorni.find((g) => g > data || (g === data && minuti < partenza));
  return d ? { data: d, etichetta: etichetta(d, data) } : null;
}
