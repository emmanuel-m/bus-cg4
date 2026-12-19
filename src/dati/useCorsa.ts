// Hook delle schede Andata e Ritorno: scarica i dati all'avvio, ogni 30 s con l'app in primo piano e a comando
// («Aggiorna»), e calcola la vista della corsa data (orari).
// Dopo errori consecutivi riprova con pause crescenti; quando torna la rete riprova subito.
import * as Network from 'expo-network';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import orariJson from '../logica/orari.json';
import { oraRoma } from '../logica/ora';
import { calcolaVista, Vista } from '../logica/stato';
import { CorsaRT, idCorsa, leggiRisposta, RispostaRT, trovaCorsa } from '../logica/tempoReale';
import { Orari } from '../logica/tipi';
import { Sentry } from '../sentry';
import { ErroreDati, Freschezza, freschezza, INTERVALLO_MS, pausaDopoErrori } from './errori';
import { Prova } from './prova';
import { ErroreScarico, scaricaCorse } from './scarica';

export const orariAndata = orariJson as Orari;

async function connesso(): Promise<boolean> {
  try {
    const s = await Network.getNetworkStateAsync();
    return s.isConnected !== false && s.isInternetReachable !== false;
  } catch {
    return true; // se non si sa, si prova comunque
  }
}

export type StatoCorsa = {
  vista: Vista | null; // null finché non è arrivata nessuna risposta valida oggi
  corsa: CorsaRT | null;
  ultimoOk: Date | null;
  errore: ErroreDati | null;
  freschezza: Freschezza;
  caricando: boolean;
  aggiorna: () => void;
};

const OROLOGIO_MS = 15000;

// minutiNonPartito: dopo quanti minuti dalla partenza una corsa ancora in attesa «non risulta partita» (ritorno: 15).
export function useCorsa(
  orari: Orari, fermata: number | null, prova: Prova | null = null, minutiNonPartito?: number,
): StatoCorsa {
  const [risposta, setRisposta] = useState<RispostaRT | null>(null);
  const [ultimoOk, setUltimoOk] = useState<Date | null>(null);
  const [errore, setErrore] = useState<ErroreDati | null>(null);
  const [caricando, setCaricando] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // Ultimo dato «in viaggio» di oggi per ogni corsa: serve quando il bus perde il segnale e la corsa torna «in attesa».
  const [ultimeInViaggio, setUltimeInViaggio] = useState<{ data: string; corse: Record<string, CorsaRT> }>({ data: '', corse: {} });
  const caricaRef = useRef<() => Promise<void>>(async () => undefined);
  const orariRef = useRef(orari);
  useLayoutEffect(() => {
    orariRef.current = orari;
  }, [orari]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errori = 0;
    let inCorso = false;
    let attivo = true;

    const carica = async () => {
      if (inCorso || !attivo) return;
      inCorso = true;
      setCaricando(true);
      clearTimeout(timer);
      try {
        const r = await scaricaCorse(orariRef.current, { connesso });
        const data = oraRoma(new Date()).data;
        const inViaggio = Object.fromEntries(r.corse.filter((c) => c.stato === 'IN_SERVICE').map((c) => [c.trip, c]));
        setUltimeInViaggio((u) => ({ data, corse: { ...(u.data === data ? u.corse : {}), ...inViaggio } }));
        setRisposta(r);
        setUltimoOk(new Date());
        setErrore(null);
        errori = 0;
      } catch (e) {
        const err: ErroreDati = e instanceof ErroreScarico ? e.errore : { tipo: 'sconosciuto', quando: new Date() };
        if (err.tipo === 'formato' || err.tipo === 'sconosciuto') Sentry.captureException(e);
        setErrore(err);
        errori += 1;
      } finally {
        inCorso = false;
        setCaricando(false);
        setNow(new Date());
        if (attivo && AppState.currentState === 'active') {
          timer = setTimeout(carica, errori ? pausaDopoErrori(errori) : INTERVALLO_MS);
        }
      }
    };
    caricaRef.current = carica;
    carica();

    // L'orologio della schermata va avanti anche tra un download e l'altro: «tra N min» e «dati di N min fa»
    // restano giusti, e al ritorno in primo piano i dati vecchi si vedono subito come vecchi.
    let orologio: ReturnType<typeof setInterval> | undefined = setInterval(() => setNow(new Date()), OROLOGIO_MS);
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setNow(new Date());
        clearInterval(orologio);
        orologio = setInterval(() => setNow(new Date()), OROLOGIO_MS);
        carica();
      } else {
        clearTimeout(timer);
        clearInterval(orologio);
      }
    });
    const rete = Network.addNetworkStateListener((s) => {
      if (s.isConnected && errori > 0) carica();
    });
    return () => {
      attivo = false;
      clearTimeout(timer);
      clearInterval(orologio);
      app.remove();
      rete.remove();
    };
  }, []);

  const aggiorna = useCallback(() => {
    caricaRef.current();
  }, []);

  if (prova) return { ...statoDiProva(prova, orari, fermata, minutiNonPartito), aggiorna };

  const f = freschezza(ultimoOk, risposta?.aggiornato ?? null, now);
  const oggi = oraRoma(now).data;
  const datiValidi = risposta !== null && !f.diAltroGiorno;
  const corsa = datiValidi ? trovaCorsa(risposta, idCorsa(orari)) : null;
  const ultima = ultimeInViaggio.data === oggi
    ? idCorsa(orari).map((id) => ultimeInViaggio.corse[id]).find(Boolean) ?? null
    : null;
  const vista = datiValidi ? calcolaVista({ orari, corsa, vistaOggi: { ultimaInViaggio: ultima }, now, fermata, minutiNonPartito }) : null;

  return { vista, corsa, ultimoOk, errore, freschezza: f, caricando, aggiorna };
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
