// Preferenze condivise tra le schermate (fermata scelta, notifiche).
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { leggiPreferenze, Preferenze, salvaFermata, salvaNotifiche } from './preferenze';

type Valore = Preferenze & {
  caricate: boolean;
  scegliFermata: (i: number) => void;
  impostaNotifiche: (on: boolean) => void;
};

const Ctx = createContext<Valore | null>(null);

export function PreferenzeProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Preferenze>({ fermata: null, notifiche: true });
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

  return <Ctx.Provider value={{ ...p, caricate, scegliFermata, impostaNotifiche }}>{children}</Ctx.Provider>;
}

export function usePreferenze(): Valore {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePreferenze fuori da PreferenzeProvider');
  return v;
}
