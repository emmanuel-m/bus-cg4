// Lettura della risposta del servizio del tempo reale (proxy non ufficiale delle API Astral).
// Il formato non è documentato e può cambiare: tutto quello che non torna diventa FormatoNonValido.
import { Orari } from './tipi';

export type StatoRT = 'PENDING' | 'IN_SERVICE' | string;

export type CorsaRT = {
  trip: string;
  stato: StatoRT;
  ritardoSec: number | null; // negativo = anticipo; null = non fornito dal servizio
  prossima: number | null; // indice (da 0) della prossima fermata
  percentuale: number | null;
  segnale: string | null; // ISO dell'ultimo segnale del veicolo
  soppresse: number[] | 'illeggibili';
  targa: string | null;
};

export type RispostaRT = { aggiornato: string; corse: CorsaRT[] };

export class FormatoNonValido extends Error {
  constructor(motivo: string) {
    super(`Dati del tempo reale non nel formato atteso: ${motivo}`);
    this.name = 'FormatoNonValido';
  }
}

const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const testo = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

function leggiSoppresse(v: unknown, orari: Orari): number[] | 'illeggibili' {
  if (v == null) return [];
  if (!Array.isArray(v)) return 'illeggibili';
  const out: number[] = [];
  for (const x of v) {
    if (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < orari.fermate.length) out.push(x);
    else if (typeof x === 'string') {
      const f = orari.fermate.find((f) => f.stopId === x || f.nome === x);
      if (!f) return 'illeggibili';
      out.push(f.indice);
    } else return 'illeggibili';
  }
  return out;
}

export function leggiRisposta(json: unknown, orari: Orari): RispostaRT {
  if (typeof json !== 'object' || json === null) throw new FormatoNonValido('non è un oggetto');
  const { aggiornato, corse } = json as { aggiornato?: unknown; corse?: unknown };
  if (typeof aggiornato !== 'string') throw new FormatoNonValido('manca "aggiornato"');
  if (!Array.isArray(corse)) throw new FormatoNonValido('manca l\'elenco delle corse');
  return {
    aggiornato,
    corse: corse.map((c: Record<string, unknown>) => {
      if (typeof c !== 'object' || c === null || typeof c.trip !== 'string' || typeof c.stato !== 'string') {
        throw new FormatoNonValido('corsa senza "trip" o "stato"');
      }
      return {
        trip: c.trip,
        stato: c.stato,
        ritardoSec: numero(c.ritardo),
        prossima: numero(c.prossima),
        percentuale: numero(c.percentuale),
        segnale: testo(c.segnale),
        soppresse: leggiSoppresse(c.soppresse, orari),
        targa: testo(c.targa),
      };
    }),
  };
}

// Gli id con cui la corsa può comparire nel tempo reale: quello del GTFS in vigore, poi quelli vecchi.
export const idCorsa = (o: Pick<Orari, 'tripId' | 'altriTripId'>): string[] => [o.tripId, ...(o.altriTripId ?? [])];

export function trovaCorsa(r: RispostaRT, tripId: string | string[]): CorsaRT | null {
  const ids = typeof tripId === 'string' ? [tripId] : tripId;
  for (const id of ids) {
    const c = r.corse.find((x) => x.trip === id);
    if (c) return c;
  }
  return null;
}
