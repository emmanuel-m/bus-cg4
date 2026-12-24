// Confronto fra gli orari su disco e quelli appena generati dal GTFS, per la sentinella (R043): sono cambiati
// davvero? il cambio è plausibile, o va guardato da una persona prima che entri in main? Funzioni pure, senza rete.
import { minutiDa } from '../src/logica/ora';
import { Orari } from '../src/logica/tipi';

export type Generati = { andata: Orari; ritorno: Orari[] };

// Di quanto può spostarsi una partenza restando «la stessa corsa» (come TOLLERANZA_MIN del ritorno).
export const SPOSTAMENTO_MAX_MIN = 15;

// Tutto tranne la data di generazione e il nome del file GTFS: un GTFS ricaricato con un altro nome non è un cambio.
const senzaContorno = (o: Orari) => ({ ...o, generato: undefined, fonte: undefined });

export function stessiOrari(a: Generati, b: Generati): boolean {
  const forma = (g: Generati) => JSON.stringify({ andata: senzaContorno(g.andata), ritorno: g.ritorno.map(senzaContorno) });
  return forma(a) === forma(b);
}

const partenza = (o: Orari) => o.fermate[0].orario;
const codici = (o: Orari) => o.fermate.map((f) => f.stopId).join(' ');

// I motivi per cui gli orari nuovi non vanno messi in main senza che una persona li guardi; [] = vanno bene.
export function nonPlausibile(vecchi: Generati, nuovi: Generati, oggi: string): string[] {
  const motivi: string[] = [];
  if (codici(vecchi.andata) !== codici(nuovi.andata)) {
    motivi.push(
      `Corsa del mattino: le fermate sono cambiate (da ${vecchi.andata.fermate.length} a ${nuovi.andata.fermate.length}, o con codici diversi). ` +
      'I telefoni salvano la fermata come posizione nell\'elenco e il file dei ritardi ha una colonna per fermata.',
    );
  }
  const spostamento = Math.abs(minutiDa(partenza(nuovi.andata)) - minutiDa(partenza(vecchi.andata)));
  if (spostamento > SPOSTAMENTO_MAX_MIN) {
    motivi.push(`Corsa del mattino: la partenza passa da ${partenza(vecchi.andata)} a ${partenza(nuovi.andata)} (più di ${SPOSTAMENTO_MAX_MIN} minuti).`);
  }
  if (!nuovi.andata.giorni.some((g) => g > oggi)) {
    motivi.push('Corsa del mattino: il calendario non ha nessun giorno dopo oggi.');
  }
  for (const v of vecchi.ritorno) {
    // La stessa corsa nel GTFS nuovo: quella con la partenza più vicina, entro lo spostamento ammesso.
    const stessa = nuovi.ritorno
      .map((n) => ({ n, d: Math.abs(minutiDa(partenza(n)) - minutiDa(partenza(v))) }))
      .filter((x) => x.d <= SPOSTAMENTO_MAX_MIN)
      .sort((a, b) => a.d - b.d)[0]?.n;
    if (stessa && codici(stessa) !== codici(v)) {
      motivi.push(`Ritorno delle ${partenza(v)}: le fermate sono cambiate (da ${v.fermate.length} a ${stessa.fermate.length}, o con codici diversi).`);
    }
  }
  return motivi;
}

const riga = (verso: string, o: Orari) =>
  `${verso} ${o.tripId} ${partenza(o)}: ${o.fermate.length} fermate, ${o.giorni.length} giorni dal ${o.periodo.dal} al ${o.periodo.al}`;

export function riassunto(g: Generati): string {
  return [riga('andata', g.andata), ...g.ritorno.map((o) => riga('ritorno', o))].join('\n');
}

// Intestazioni delle richieste dello script: il token di GitHub (nel workflow, per non incappare nel limite delle
// richieste anonime dai runner condivisi) va solo all'API di GitHub, mai agli altri indirizzi.
export function intestazioniPer(url: string, token: string | undefined): Record<string, string> {
  const base = { 'User-Agent': 'bus-cg4' };
  return token && new URL(url).hostname === 'api.github.com' ? { ...base, Authorization: `Bearer ${token}` } : base;
}
