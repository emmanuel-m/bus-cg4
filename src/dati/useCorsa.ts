// Hook delle schede Andata e Ritorno: legge i dati comuni (DatiContext, un solo scaricamento per tutta l'app) con
// gli orari della corsa data e ne calcola la vista.
import { useEffect, useMemo, useRef, useState } from 'react';

import orariJson from '../logica/orari.json';
import { oraRoma } from '../logica/ora';
import { calcolaVista, Vista } from '../logica/stato';
import { CorsaRT, FormatoNonValido, idCorsa, leggiRisposta, RispostaRT, trovaCorsa } from '../logica/tempoReale';
import { Orari } from '../logica/tipi';
import { Sentry } from '../sentry';
import { useDati } from './DatiContext';
import { ErroreDati, Freschezza, freschezza } from './errori';
import { Prova } from './prova';
import { giornataConCorse, tutteLeCorse } from './ritmo';

export const orariAndata = orariJson as Orari;

export type StatoCorsa = {
  vista: Vista | null; // null finché non è arrivata nessuna risposta valida oggi
  corsa: CorsaRT | null;
  ultimoOk: Date | null;
  errore: ErroreDati | null;
  freschezza: Freschezza;
  caricando: boolean;
  aggiorna: () => void;
};

type Letta = { risposta: RispostaRT | null; formato: unknown | null };

// minutiNonPartito: dopo quanti minuti dalla partenza una corsa ancora in attesa «non risulta partita» (ritorno: 15).
export function useCorsa(
  orari: Orari, fermata: number | null, prova: Prova | null = null, minutiNonPartito?: number,
): StatoCorsa {
  const { grezzo, ultimoOk, errore, caricando, now, aggiorna } = useDati();
  // La risposta comune letta con gli orari di questa corsa: se la forma non torna, qui è un errore «formato».
  const letta = useMemo<Letta>(() => {
    if (grezzo === null) return { risposta: null, formato: null };
    try {
      return { risposta: leggiRisposta(grezzo, orari), formato: null };
    } catch (e) {
      if (e instanceof FormatoNonValido) return { risposta: null, formato: e };
      throw e;
    }
  }, [grezzo, orari]);
  const { risposta } = letta;

  // Una risposta dalla forma sbagliata si segnala una volta sola, non a ogni ridisegno.
  const segnalata = useRef<unknown>(null);
  useEffect(() => {
    if (letta.formato && segnalata.current !== grezzo) {
      segnalata.current = grezzo;
      Sentry.captureException(letta.formato);
    }
  }, [letta, grezzo]);

  // Ultimo dato «in viaggio» di oggi per ogni corsa: serve quando il bus perde il segnale e la corsa torna «in attesa».
  // Si aggiorna quando arriva una risposta nuova (stato derivato durante il disegno, come consiglia React).
  const [ultimeInViaggio, setUltimeInViaggio] = useState<{ per: RispostaRT | null; data: string; corse: Record<string, CorsaRT> }>(
    { per: null, data: '', corse: {} },
  );
  if (risposta && ultimoOk && ultimeInViaggio.per !== risposta) {
    const data = oraRoma(ultimoOk).data;
    const inViaggio = Object.fromEntries(risposta.corse.filter((c) => c.stato === 'IN_SERVICE').map((c) => [c.trip, c]));
    setUltimeInViaggio({ per: risposta, data, corse: { ...(ultimeInViaggio.data === data ? ultimeInViaggio.corse : {}), ...inViaggio } });
  }

  if (prova) return { ...statoDiProva(prova, orari, fermata, minutiNonPartito), aggiorna };

  const erroreVisto: ErroreDati | null = errore ?? (letta.formato && ultimoOk ? { tipo: 'formato', quando: ultimoOk } : null);
  const f = freschezza(ultimoOk, risposta?.aggiornato ?? null, now, giornataConCorse(tutteLeCorse, now));
  const oggi = oraRoma(now).data;
  const datiValidi = risposta !== null && !f.diAltroGiorno;
  const corsa = datiValidi ? trovaCorsa(risposta, idCorsa(orari)) : null;
  const ultima = ultimeInViaggio.data === oggi
    ? idCorsa(orari).map((id) => ultimeInViaggio.corse[id]).find(Boolean) ?? null
    : null;
  const vista = datiValidi ? calcolaVista({ orari, corsa, vistaOggi: { ultimaInViaggio: ultima }, now, fermata, minutiNonPartito }) : null;

  return { vista, corsa, ultimoOk, errore: erroreVisto, freschezza: f, caricando, aggiorna };
}

// Solo sviluppo: la schermata calcolata da una situazione simulata, con ora finta.
function statoDiProva(p: Prova, orari: Orari, fermata: number | null, minutiNonPartito?: number): Omit<StatoCorsa, 'aggiorna'> {
  const now = new Date(p.now);
  if (p.errore) {
    const errore: ErroreDati = { tipo: p.errore, codice: p.errore === 'http' ? 503 : undefined, quando: now };
    return { vista: null, corsa: null, ultimoOk: null, errore, freschezza: freschezza(null, null, now), caricando: false };
  }
  const r = leggiRisposta(p.json, orari);
  const corsa = trovaCorsa(r, idCorsa(orari));
  const vista = calcolaVista({ orari, corsa, vistaOggi: { ultimaInViaggio: null }, now, fermata, minutiNonPartito });
  return { vista, corsa, ultimoOk: now, errore: null, freschezza: freschezza(now, r.aggiornato, now), caricando: false };
}
