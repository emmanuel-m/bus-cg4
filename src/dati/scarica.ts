// Scarica le corse di oggi dal servizio del tempo reale e le legge.
import { FormatoNonValido, leggiRisposta, RispostaRT } from '../logica/tempoReale';
import { Orari } from '../logica/tipi';
import { ErroreDati } from './errori';

export const URL_CORSE = 'https://udr-realtime.antonini1971.workers.dev/corse';

export class ErroreScarico extends Error {
  constructor(public errore: ErroreDati) {
    super(`Scaricamento non riuscito: ${errore.tipo}${errore.codice ? ` ${errore.codice}` : ''}`);
    this.name = 'ErroreScarico';
  }
}

type Opzioni = {
  fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  connesso?: () => Promise<boolean>;
  // Controlla la forma della risposta (scaricaGrezzo): se lancia FormatoNonValido lo scarico fallisce con «formato».
  controlla?: (json: unknown) => void;
};

const fallisci = (tipo: ErroreDati['tipo'], codice?: number): never => {
  throw new ErroreScarico({ tipo, codice, quando: new Date() });
};

// La risposta del servizio così com'è (JSON): ogni scheda la legge poi con i suoi orari. Con `controlla` una risposta
// dalla forma sbagliata è un errore come gli altri: i dati di prima restano e le pause crescono (R014, R015).
export async function scaricaGrezzo(o: Opzioni = {}): Promise<unknown> {
  const fetchFn = o.fetchFn ?? fetch;
  const timeoutMs = o.timeoutMs ?? 15000;
  if (o.connesso && !(await o.connesso())) fallisci('offline');

  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scaduto = new Promise<never>((_, rifiuta) => {
    timer = setTimeout(() => {
      ctrl.abort();
      rifiuta(new ErroreScarico({ tipo: 'timeout', quando: new Date() }));
    }, timeoutMs);
  });
  try {
    const r = await Promise.race([
      fetchFn(URL_CORSE, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-store' } }).catch((e: unknown) => {
        if (e instanceof ErroreScarico) throw e;
        return fallisci(e instanceof TypeError ? 'offline' : 'sconosciuto');
      }),
      scaduto,
    ]);
    if (!r.ok) fallisci('http', r.status);
    let json: unknown;
    try {
      json = JSON.parse(await r.text());
    } catch {
      fallisci('formato');
    }
    try {
      o.controlla?.(json);
    } catch (e) {
      if (e instanceof FormatoNonValido) fallisci('formato');
      throw e;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

export async function scaricaCorse(orari: Orari, o: Opzioni = {}): Promise<RispostaRT> {
  const json = await scaricaGrezzo(o);
  try {
    return leggiRisposta(json, orari);
  } catch (e) {
    if (e instanceof FormatoNonValido) fallisci('formato');
    throw e;
  }
}
