// Regole delle notifiche del controllo su GitHub: a ogni foto (una al minuto) decide quali eventi mandare.
// La fermata dei telefoni qui non c'è: è l'app a scegliere cosa mostrare (vedi src/notifiche/decidi.ts).
import { minutiDa, minutiRitardo, oraRoma } from './ora';
import { MINUTI_NON_PARTITO } from './stato';
import { CorsaRT } from './tempoReale';
import { Orari } from './tipi';

export type Foto = { ora: string; esito: 'ok' | 'errore'; errore?: string; corsa: CorsaRT | null };

export type StatoControllo = {
  data: string;
  partitoAlle: string | null; // ISO della prima foto IN_SERVICE
  nonPartitoInviato: boolean;
  ultimaSogliaRitardo: number; // 0, 5, 10… minuti
  ultimaProssima: number | null;
  erroriConsecutivi: number;
  servizioGiuInviato: boolean;
  assentiConsecutivi: number; // foto riuscite di fila senza la corsa, dopo averla vista in viaggio
  conclusa: boolean;
};

export type EventoPush =
  // prossima: la prossima fermata alla prima lettura in viaggio (dalla 1.3.0; i telefoni con la 1.2.0 la ignorano).
  | { tipo: 'partito'; alle: string; ritardoSec: number | null; prossima?: number | null }
  | { tipo: 'non-partito'; alle: string }
  | { tipo: 'ritardo'; ritardoSec: number; prossima: number }
  | { tipo: 'posizione'; prossima: number; ritardoSec: number | null }
  | { tipo: 'servizio-giu'; daMin: number };

export const ERRORI_SERVIZIO_GIU = 10;
export const PASSO_RITARDO_MIN = 5;
// La partenza è osservata solo se alla prima lettura in viaggio la prossima fermata è al più questa (o non si sa):
// oltre, il bus è stato visto quando era già in viaggio, e l'ora della lettura non è l'ora di partenza (R025).
export const PROSSIMA_MAX_PARTENZA = 1;
export const vistoInViaggio = (prossima: number | null | undefined): prossima is number =>
  typeof prossima === 'number' && prossima > PROSSIMA_MAX_PARTENZA;

export const ASSENZE_PER_CONCLUDERE = 3; // una risposta vuota isolata non chiude la corsa

export function statoIniziale(data: string): StatoControllo {
  return { data, partitoAlle: null, nonPartitoInviato: false, ultimaSogliaRitardo: 0, ultimaProssima: null,
    erroriConsecutivi: 0, servizioGiuInviato: false, assentiConsecutivi: 0, conclusa: false };
}

export function valutaFoto(
  s: StatoControllo, f: Foto, orari: Orari, minutiNonPartito = MINUTI_NON_PARTITO,
): { stato: StatoControllo; eventi: EventoPush[] } {
  const stato = { ...s };
  const eventi: EventoPush[] = [];

  if (f.esito === 'errore') {
    stato.erroriConsecutivi += 1;
    if (stato.erroriConsecutivi >= ERRORI_SERVIZIO_GIU && !stato.servizioGiuInviato) {
      stato.servizioGiuInviato = true;
      eventi.push({ tipo: 'servizio-giu', daMin: ERRORI_SERVIZIO_GIU });
    }
    return { stato, eventi };
  }
  stato.erroriConsecutivi = 0;

  const c = f.corsa;
  const { hhmm, minuti } = oraRoma(new Date(f.ora));
  if (c?.stato === 'IN_SERVICE') {
    stato.assentiConsecutivi = 0;
    const soglia = c.ritardoSec === null ? 0 : Math.floor(Math.max(0, minutiRitardo(c.ritardoSec)) / PASSO_RITARDO_MIN) * PASSO_RITARDO_MIN;
    if (!stato.partitoAlle) {
      stato.partitoAlle = f.ora;
      eventi.push({ tipo: 'partito', alle: hhmm, ritardoSec: c.ritardoSec, prossima: c.prossima });
      // Visto già in viaggio: la notifica «Bus in viaggio, N min in ritardo» dice già il ritardo di adesso, quindi
      // «in ritardo» parte solo se cresce ancora (R024: niente avvisi doppi).
      if (vistoInViaggio(c.prossima)) stato.ultimaSogliaRitardo = Math.max(stato.ultimaSogliaRitardo, soglia);
    }
    if (c.ritardoSec !== null && soglia >= PASSO_RITARDO_MIN && soglia > stato.ultimaSogliaRitardo) {
      stato.ultimaSogliaRitardo = soglia;
      eventi.push({ tipo: 'ritardo', ritardoSec: c.ritardoSec, prossima: c.prossima ?? 0 });
    }
    if (c.prossima !== null && c.prossima !== stato.ultimaProssima) {
      stato.ultimaProssima = c.prossima;
      eventi.push({ tipo: 'posizione', prossima: c.prossima, ritardoSec: c.ritardoSec });
    }
    return { stato, eventi };
  }

  if (stato.partitoAlle) {
    // Già vista in viaggio: se sparisce per qualche foto di fila è finita; se torna «in attesa» ha solo perso il segnale.
    stato.assentiConsecutivi = c ? 0 : stato.assentiConsecutivi + 1;
    if (stato.assentiConsecutivi >= ASSENZE_PER_CONCLUDERE) stato.conclusa = true;
    return { stato, eventi };
  }
  if (!stato.nonPartitoInviato && minuti >= minutiDa(orari.fermate[0].orario) + minutiNonPartito) {
    stato.nonPartitoInviato = true;
    eventi.push({ tipo: 'non-partito', alle: hhmm });
  }
  return { stato, eventi };
}
