// I dati del tempo reale, scaricati una volta sola per tutte le schede (R007): uno scaricatore, fermo quando l'app
// è in background, che riparte subito quando torna in primo piano o torna la rete dopo un errore.
import * as Network from 'expo-network';
import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import orariJson from '../logica/orari.json';
import { leggiRisposta } from '../logica/tempoReale';
import { Orari } from '../logica/tipi';
import { Sentry } from '../sentry';
import { serveScaricare, tutteLeCorse } from './ritmo';
import { scaricaGrezzo } from './scarica';
import { creaScaricatore, Scaricatore, STATO_INIZIALE, StatoDati } from './scaricatore';

async function connesso(): Promise<boolean> {
  try {
    const s = await Network.getNetworkStateAsync();
    return s.isConnected !== false && s.isInternetReachable !== false;
  } catch {
    return true; // se non si sa, si prova comunque
  }
}

export type Dati = StatoDati & { now: Date; aggiorna: () => void };

const OROLOGIO_MS = 15000;
const DatiContext = createContext<Dati | null>(null);

export function DatiProvider({ children }: { children: ReactNode }) {
  const [stato, setStato] = useState<StatoDati>(STATO_INIZIALE);
  const [now, setNow] = useState(() => new Date());
  const scaricatore = useRef<Scaricatore | null>(null);

  useEffect(() => {
    const s = creaScaricatore({
      // La forma si controlla qui, una volta per tutte le schede (quello che la rende non valida non dipende dagli orari).
      scarica: () => scaricaGrezzo({ connesso, controlla: (j) => { leggiRisposta(j, orariJson as Orari); } }),
      ora: () => new Date(),
      serve: (ultimoOk) => serveScaricare(tutteLeCorse, ultimoOk, new Date()),
      onStato: (x) => {
        setStato(x);
        if (!x.caricando) setNow(new Date());
      },
      onImprevisto: (e) => Sentry.captureException(e),
    });
    scaricatore.current = s;

    // L'orologio della schermata va avanti anche tra un download e l'altro: «tra N min» e «dati di N min fa»
    // restano giusti, e al ritorno in primo piano i dati vecchi si vedono subito come vecchi.
    let orologio: ReturnType<typeof setInterval> | undefined;
    const accendi = () => {
      setNow(new Date());
      clearInterval(orologio);
      orologio = setInterval(() => setNow(new Date()), OROLOGIO_MS);
      s.avvia();
    };
    const spegni = () => {
      clearInterval(orologio);
      s.ferma();
    };
    if (AppState.currentState === 'active') accendi();
    const app = AppState.addEventListener('change', (a) => {
      if (a === 'active') {
        accendi();
        s.aggiorna(); // se era già attivo, avvia non fa nulla: i dati si rinfrescano comunque subito
      } else spegni();
    });
    const rete = Network.addNetworkStateListener((r) => {
      if (r.isConnected && s.erroriDiFila() > 0) s.aggiorna();
    });
    return () => {
      spegni();
      app.remove();
      rete.remove();
      scaricatore.current = null;
    };
  }, []);

  const dati = useMemo<Dati>(() => ({ ...stato, now, aggiorna: () => scaricatore.current?.aggiorna() }), [stato, now]);
  return <DatiContext.Provider value={dati}>{children}</DatiContext.Provider>;
}

export function useDati(): Dati {
  const d = useContext(DatiContext);
  if (!d) throw new Error('useDati va usato dentro DatiProvider');
  return d;
}
