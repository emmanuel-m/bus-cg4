// Preferenze condivise tra le schermate (fermata scelta, notifiche, fermata e orario del ritorno).
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import {
  GiornoScuola,
  leggiPreferenze,
  Preferenze,
  salvaFermata,
  salvaFermataRitorno,
  salvaNotifiche,
  salvaOrarioRitorno,
} from './preferenze';

type Valore = Preferenze & {
  caricate: boolean;
  scegliFermata: (i: number) => void;
  impostaNotifiche: (on: boolean) => void;
  scegliFermataRitorno: (i: number) => void;
  impostaOrarioRitorno: (giorno: GiornoScuola, partenza: string | null) => void;
};

const Ctx = createContext<Valore | null>(null);

export function PreferenzeProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Preferenze>({ fermata: null, notifiche: true, fermataRitorno: null, orarioRitorno: {} });
  const [caricate, setCaricate] = useState(false);

  useEffect(() => {
    leggiPreferenze().then((x) => {
      setP(x);
      setCaricate(true);
    });
  }, []);

  const scegliFermata = useCallback((fermata: number) => {
    setP((x) => ({ ...x, fermata }));
    salvaFermata(fermata);
  }, []);
  const impostaNotifiche = useCallback((notifiche: boolean) => {
    setP((x) => ({ ...x, notifiche }));
    salvaNotifiche(notifiche);
  }, []);
  const scegliFermataRitorno = useCallback((fermataRitorno: number) => {
    setP((x) => ({ ...x, fermataRitorno }));
    salvaFermataRitorno(fermataRitorno);
  }, []);
  const impostaOrarioRitorno = useCallback((giorno: GiornoScuola, partenza: string | null) => {
    setP((x) => {
      const orarioRitorno = { ...x.orarioRitorno, [giorno]: partenza };
      salvaOrarioRitorno(orarioRitorno);
      return { ...x, orarioRitorno };
    });
  }, []);

  return <Ctx.Provider value={{ ...p, caricate, scegliFermata, impostaNotifiche, scegliFermataRitorno, impostaOrarioRitorno }}>{children}</Ctx.Provider>;
}

export function usePreferenze(): Valore {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePreferenze fuori da PreferenzeProvider');
  return v;
}
