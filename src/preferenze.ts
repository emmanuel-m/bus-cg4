// Preferenze salvate solo su questo telefono: fermata scelta e notifiche accese/spente.
import AsyncStorage from '@react-native-async-storage/async-storage';

import orariJson from './logica/orari.json';

export type Preferenze = { fermata: number | null; notifiche: boolean };

const CHIAVE = 'preferenze';
const PREDEFINITE: Preferenze = { fermata: null, notifiche: true };
const NUMERO_FERMATE = orariJson.fermate.length;

export async function leggiPreferenze(): Promise<Preferenze> {
  try {
    const p = JSON.parse((await AsyncStorage.getItem(CHIAVE)) ?? '{}') as Record<string, unknown>;
    const fermata =
      typeof p.fermata === 'number' && Number.isInteger(p.fermata) && p.fermata >= 0 && p.fermata < NUMERO_FERMATE
        ? p.fermata
        : PREDEFINITE.fermata;
    const notifiche = typeof p.notifiche === 'boolean' ? p.notifiche : PREDEFINITE.notifiche;
    return { fermata, notifiche };
  } catch {
    return { ...PREDEFINITE };
  }
}

async function salva(cambio: Partial<Preferenze>) {
  const p = await leggiPreferenze();
  await AsyncStorage.setItem(CHIAVE, JSON.stringify({ ...p, ...cambio }));
}

export const salvaFermata = (fermata: number) => salva({ fermata });
export const salvaNotifiche = (notifiche: boolean) => salva({ notifiche });
