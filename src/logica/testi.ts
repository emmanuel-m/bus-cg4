// Testi della schermata. Il ritardo si evidenzia; l'anticipo resta neutro (scelta dell'utente).
import { Vista } from './stato';

export const SOGLIA_RITARDO_MIN = 5;

export function rigaRitardo(ritardoMin: number): { testo: string; evidenza: boolean } {
  if (ritardoMin >= 1) return { testo: `in ritardo di ${ritardoMin} min`, evidenza: ritardoMin >= SOGLIA_RITARDO_MIN };
  if (ritardoMin <= -1) return { testo: `${-ritardoMin} min prima dell'orario`, evidenza: false };
  return { testo: 'in orario', evidenza: false };
}

export function etaTesto(eta: string, traMin: number): string {
  return traMin <= 0 ? `${eta} (adesso)` : `${eta} (tra ${traMin} min)`;
}

// Titolo del riquadro grande. nomeFermata = fermata scelta (null se non scelta); nomeProssima = prossima fermata.
export function titoloRiquadro(v: Vista, nomeFermata: string | null, nomeProssima: string | null): string {
  switch (v.tipo) {
    case 'nessuna-corsa': return "Oggi la corsa non c'è";
    case 'attesa': return `Non ancora partito · parte alle ${v.partenza}`;
    case 'non-risulta-partito': return 'Non risulta partito';
    case 'in-viaggio':
      return v.eta && nomeFermata ? `A ${nomeFermata}` : `In viaggio verso ${nomeProssima ?? '…'}`;
    case 'passato': return `Già passato da ${nomeFermata} (stimato alle ${v.eta})`;
    case 'conclusa': return 'Corsa conclusa';
    case 'assente': return 'La corsa non compare nei dati di oggi';
    case 'stato-sconosciuto': return `Stato della corsa: ${v.stato}`;
  }
}
