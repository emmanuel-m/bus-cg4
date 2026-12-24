// Cosa mostrare sulla schermata, dato l'ultimo dato del tempo reale e l'ora (di Roma).
import { corsaOggi, ProssimaCorsa, prossimaCorsa } from './calendario';
import { hhmmDa, minutiDa, minutiRitardo, oraRoma } from './ora';
import { CorsaRT } from './tempoReale';
import { Orari } from './tipi';

export const MINUTI_NON_PARTITO = 5; // dopo la partenza programmata + 5 min, ancora in attesa = non risulta partito
// Ritorno: dal 14 al 18/12 il tempo reale ha mostrato in viaggio le corse dal liceo 7–13 min dopo la partenza (R036).
export const MINUTI_NON_PARTITO_RITORNO = 15;
export const MINUTI_SEGNALE_VECCHIO = 5;
const MINUTI_DOPO_ARRIVO = 30; // corsa mai vista e assente oltre l'arrivo + 30 min = conclusa

export type Vista =
  | { tipo: 'nessuna-corsa'; prossima: ProssimaCorsa | null }
  | { tipo: 'attesa'; partenza: string }
  | { tipo: 'non-risulta-partito'; dalle: string }
  | {
      tipo: 'in-viaggio';
      prossima: number | null;
      ritardoMin: number | null;
      eta: string | null;
      traMin: number | null;
      segnaleVecchioMin: number | null;
      segnalePerso: boolean;
      soppresse: number[] | 'illeggibili';
    }
  | { tipo: 'passato'; eta: string | null; prossima: number; ritardoMin: number | null; segnaleVecchioMin: number | null }
  | { tipo: 'conclusa'; ultimoRitardoMin: number | null; prossima: ProssimaCorsa | null }
  | { tipo: 'assente' }
  | { tipo: 'stato-sconosciuto'; stato: string };

export type VistaOggi = { ultimaInViaggio: CorsaRT | null };

export type InputVista = {
  orari: Orari;
  corsa: CorsaRT | null;
  vistaOggi: VistaOggi;
  now: Date;
  fermata: number | null;
  minutiNonPartito?: number; // default MINUTI_NON_PARTITO; il ritorno usa MINUTI_NON_PARTITO_RITORNO
};

const ritardoMin = (sec: number | null) => (sec === null ? null : minutiRitardo(sec));

function segnaleVecchio(segnale: string | null, now: Date): number | null {
  if (!segnale) return null;
  const min = Math.floor((now.getTime() - new Date(segnale).getTime()) / 60000);
  return min > MINUTI_SEGNALE_VECCHIO ? min : null;
}

function inViaggio(c: CorsaRT, a: InputVista, perso: boolean): Vista {
  const prossima = c.prossima;
  const rit = ritardoMin(c.ritardoSec);
  const vecchio = segnaleVecchio(c.segnale, a.now);
  if (a.fermata === null) {
    return { tipo: 'in-viaggio', prossima, ritardoMin: rit, eta: null, traMin: null, segnaleVecchioMin: vecchio,
      segnalePerso: perso, soppresse: c.soppresse };
  }
  const etaMin = rit === null ? null : minutiDa(a.orari.fermate[a.fermata].orario) + rit;
  const eta = etaMin === null ? null : hhmmDa(etaMin);
  if (prossima !== null && prossima > a.fermata) {
    return { tipo: 'passato', eta, prossima, ritardoMin: rit, segnaleVecchioMin: vecchio };
  }
  return { tipo: 'in-viaggio', prossima, ritardoMin: rit, eta,
    traMin: etaMin === null ? null : Math.max(0, etaMin - oraRoma(a.now).minuti), segnaleVecchioMin: vecchio, segnalePerso: perso,
    soppresse: c.soppresse };
}

export function calcolaVista(a: InputVista): Vista {
  const { orari, corsa, now } = a;
  const ultima = a.vistaOggi.ultimaInViaggio;
  if (!corsaOggi(orari, now)) return { tipo: 'nessuna-corsa', prossima: prossimaCorsa(orari, now) };

  const partenza = orari.fermate[0].orario;
  const arrivo = minutiDa(orari.fermate[orari.fermate.length - 1].orario);
  const minuti = oraRoma(now).minuti;

  if (corsa?.stato === 'IN_SERVICE') return inViaggio(corsa, a, false);
  if (corsa?.stato === 'PENDING') {
    if (ultima) return inViaggio(ultima, a, true);
    return minuti < minutiDa(partenza) + (a.minutiNonPartito ?? MINUTI_NON_PARTITO)
      ? { tipo: 'attesa', partenza }
      : { tipo: 'non-risulta-partito', dalle: partenza };
  }
  if (corsa) return { tipo: 'stato-sconosciuto', stato: corsa.stato };

  if (ultima) return { tipo: 'conclusa', ultimoRitardoMin: ritardoMin(ultima.ritardoSec), prossima: prossimaCorsa(orari, now) };
  if (minuti > arrivo + MINUTI_DOPO_ARRIVO) return { tipo: 'conclusa', ultimoRitardoMin: null, prossima: prossimaCorsa(orari, now) };
  return { tipo: 'assente' };
}
