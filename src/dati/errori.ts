// Errori dello scaricamento e freschezza dei dati: l'app non deve mai far passare dati vecchi per attuali.
import { oraRoma } from '../logica/ora';

export type ErroreDati = {
  tipo: 'offline' | 'timeout' | 'http' | 'formato' | 'sconosciuto';
  codice?: number;
  quando: Date;
};

export function messaggioErrore(e: ErroreDati): { titolo: string; consiglio: string } {
  switch (e.tipo) {
    case 'offline':
      return { titolo: 'Il telefono non è connesso a Internet', consiglio: "Riprova quando torna la rete: l'app riprova anche da sola." };
    case 'timeout':
      return { titolo: 'Il servizio non risponde (tempo scaduto)', consiglio: 'Riprova tra poco.' };
    case 'http':
      return {
        titolo: `Il servizio del tempo reale non è disponibile (errore ${e.codice})`,
        consiglio: 'Riprova tra qualche minuto. Gli orari programmati restano visibili.',
      };
    case 'formato':
      return {
        titolo: 'I dati ricevuti non sono nel formato atteso: il servizio potrebbe essere cambiato',
        consiglio: "Riprova; se continua, serve un aggiornamento dell'app.",
      };
    default:
      return { titolo: 'Errore imprevisto nel leggere i dati', consiglio: 'Riprova.' };
  }
}

export const INTERVALLO_MS = 30000;

export function pausaDopoErrori(n: number): number {
  return Math.min(INTERVALLO_MS * 2 ** Math.max(0, n - 1), 120000);
}

export type Freschezza = {
  vecchiMin: number | null;
  avviso: string | null;
  diAltroGiorno: boolean;
  orologioSbagliato: boolean;
};

const minDa = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / 60000);

// conCorse: false nei giorni senza corse, quando l'app non aggiorna più da sola e non c'è niente che possa invecchiare.
export function freschezza(ultimoOk: Date | null, aggiornatoProxy: string | null, now: Date, conCorse = true): Freschezza {
  const vecchiMin = ultimoOk ? minDa(ultimoOk, now) : null;
  const proxy = aggiornatoProxy ? new Date(aggiornatoProxy) : null;
  const proxyValido = proxy !== null && !Number.isNaN(proxy.getTime());
  const proxyMin = proxyValido ? minDa(proxy, now) : null;
  let avviso: string | null = null;
  if (!conCorse) avviso = null;
  else if (vecchiMin !== null && vecchiMin >= 2) avviso = `Dati di ${vecchiMin} min fa`;
  else if (proxyMin !== null && proxyMin > 3) avviso = `Il servizio dà dati di ${proxyMin} min fa`;
  return {
    vecchiMin,
    avviso,
    diAltroGiorno: ultimoOk !== null && oraRoma(ultimoOk).data !== oraRoma(now).data,
    orologioSbagliato: proxyMin !== null && proxyMin < -3,
  };
}

// L'etichetta del riquadro dice «Dati vecchi» sia dopo un errore sia quando i dati, pur senza errore, sono vecchi
// (lo stesso caso in cui BarraDati mostra l'avviso di freschezza): mai un'etichetta che sembri attuale (R014, R041).
export function datiVecchi(errore: ErroreDati | null, f: Freschezza, haVista: boolean): boolean {
  return haVista && (errore !== null || f.avviso !== null);
}
