// Testi della schermata. Il ritardo si evidenzia; l'anticipo resta neutro (scelta dell'utente).
import { Vista } from './stato';

export const SOGLIA_RITARDO_MIN = 5;

export function rigaRitardo(ritardoMin: number | null): { testo: string; evidenza: boolean } {
  if (ritardoMin === null) return { testo: 'ritardo non disponibile', evidenza: false };
  if (ritardoMin >= 1) return { testo: `in ritardo di ${ritardoMin} min`, evidenza: ritardoMin >= SOGLIA_RITARDO_MIN };
  if (ritardoMin <= -1) return { testo: `${-ritardoMin} min prima dell'orario`, evidenza: false };
  return { testo: 'in orario', evidenza: false };
}

export function etaTesto(eta: string, traMin: number): string {
  return traMin <= 0 ? `${eta} (adesso)` : `${eta} (tra ${traMin} min)`;
}

// Titolo del riquadro grande. nomeFermata = fermata scelta (null se non scelta); nomeProssima = prossima fermata.
// prudente: per il ritorno, dove il tempo reale a volte non vede partire un bus che invece viaggia (R036).
export function titoloRiquadro(v: Vista, nomeFermata: string | null, nomeProssima: string | null, prudente = false): string {
  switch (v.tipo) {
    case 'nessuna-corsa': return "Oggi la corsa non c'è";
    case 'attesa': return `Non ancora partito · parte alle ${v.partenza}`;
    case 'non-risulta-partito': return prudente ? 'Il tempo reale non lo vede partire' : 'Non risulta partito';
    case 'in-viaggio':
      return v.eta && nomeFermata ? `A ${nomeFermata}` : nomeProssima ? `In viaggio verso ${nomeProssima}` : 'In viaggio';
    case 'passato': return v.eta ? `Già passato da ${nomeFermata} (stimato alle ${v.eta})` : `Già passato da ${nomeFermata}`;
    case 'conclusa': return 'Corsa conclusa';
    case 'assente': return 'La corsa non compare nei dati di oggi';
    case 'stato-sconosciuto': return `Stato della corsa: ${v.stato}`;
  }
}
