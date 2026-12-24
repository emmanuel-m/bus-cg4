// Corse del ritorno dal liceo (orari-ritorno.json, generato da scripts/genera-orari.ts).
// L'identità di una corsa è l'ora di partenza dal liceo "HH:MM": l'id GTFS cambia da un GTFS all'altro.
import { etichetta, giornoSettimana } from './calendario';
import { minutiDa, oraRoma } from './ora';
import { Orari } from './tipi';
import corse from './orari-ritorno.json';

export const corseRitorno = corse as Orari[];

// Distanza massima fra due ore di partenza per considerarle la stessa corsa (GTFS che sposta di poco l'orario).
export const TOLLERANZA_MIN = 15;

export const partenzaDi = (o: Orari): string => o.fermate[0].orario;

export function corseDelGiorno(corse: Orari[], data: string): Orari[] {
  return corse.filter((o) => o.giorni.includes(data));
}

export function stessaCorsa(a: string, b: string): boolean {
  return Math.abs(minutiDa(a) - minutiDa(b)) <= TOLLERANZA_MIN;
}

// La corsa con la partenza più vicina a hhmm, entro la tolleranza; null se nessuna.
export function corsaPerPartenza(corse: Orari[], hhmm: string, tolleranzaMin = TOLLERANZA_MIN): Orari | null {
  let migliore: Orari | null = null;
  let distanza = Infinity;
  for (const o of corse) {
    const d = Math.abs(minutiDa(partenzaDi(o)) - minutiDa(hhmm));
    if (d <= tolleranzaMin && d < distanza) {
      migliore = o;
      distanza = d;
    }
  }
  return migliore;
}

// Partenze che ricorrono almeno una volta in quel giorno della settimana (0 = domenica) nel calendario.
export function corseNelGiornoDellaSettimana(corse: Orari[], giorno: number): string[] {
  return corse.filter((o) => o.giorni.some((d) => giornoSettimana(d) === giorno)).map(partenzaDi);
}

// Dopo quanti minuti dall'arrivo programmato dell'ultima corsa la giornata è finita (la finestra del controllo, R038).
export const MINUTI_DOPO_ULTIMA_CORSA = 60;

// Il giorno da mostrare nella scheda Ritorno: oggi se ha corse e non è passata un'ora dall'arrivo dell'ultima,
// altrimenti il prossimo giorno con corse.
export function giornoRitorno(corse: Orari[], now: Date): { data: string; etichetta: string; corse: Orari[] } | null {
  const { data: oggi, minuti } = oraRoma(now);
  const arrivi = corseDelGiorno(corse, oggi).map((o) => minutiDa(o.fermate[o.fermate.length - 1].orario));
  const finita = arrivi.length > 0 && minuti > Math.max(...arrivi) + MINUTI_DOPO_ULTIMA_CORSA;
  const data = corse.flatMap((o) => o.giorni).filter((g) => (finita ? g > oggi : g >= oggi)).sort()[0];
  return data ? { data, etichetta: etichetta(data, oggi), corse: corseDelGiorno(corse, data) } : null;
}
