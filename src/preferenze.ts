// Preferenze salvate solo su questo telefono: fermata scelta, notifiche accese/spente e, per il ritorno, la fermata
// e l'orario settimanale (per ogni giorno da lunedì a venerdì la partenza dal liceo "HH:MM", o null = nessuna).
import AsyncStorage from '@react-native-async-storage/async-storage';

import orariJson from './logica/orari.json';
import orariRitornoJson from './logica/orari-ritorno.json';

export type GiornoScuola = '1' | '2' | '3' | '4' | '5'; // lunedì … venerdì, come Date.getDay()
export type OrarioRitorno = Partial<Record<GiornoScuola, string | null>>;
export type Preferenze = {
  fermata: number | null;
  notifiche: boolean;
  fermataRitorno: number | null;
  orarioRitorno: OrarioRitorno;
};

const CHIAVE = 'preferenze';
const PREDEFINITE: Preferenze = { fermata: null, notifiche: true, fermataRitorno: null, orarioRitorno: {} };
const NUMERO_FERMATE = orariJson.fermate.length;
const NUMERO_FERMATE_RITORNO = orariRitornoJson[0]?.fermate.length ?? 0;
export const GIORNI_SCUOLA: GiornoScuola[] = ['1', '2', '3', '4', '5'];

const indice = (v: unknown, n: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : null;

// Tiene solo i giorni da lunedì a venerdì con un'ora "HH:MM" o null; il resto si scarta.
function leggiOrario(v: unknown): OrarioRitorno {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  const out: OrarioRitorno = {};
  for (const g of GIORNI_SCUOLA) {
    const x = (v as Record<string, unknown>)[g];
    if (x === null || (typeof x === 'string' && /^\d\d:\d\d$/.test(x))) out[g] = x;
  }
  return out;
}

export async function leggiPreferenze(): Promise<Preferenze> {
  try {
    const p = JSON.parse((await AsyncStorage.getItem(CHIAVE)) ?? '{}') as Record<string, unknown>;
    return {
      fermata: indice(p.fermata, NUMERO_FERMATE),
      notifiche: typeof p.notifiche === 'boolean' ? p.notifiche : PREDEFINITE.notifiche,
      fermataRitorno: indice(p.fermataRitorno, NUMERO_FERMATE_RITORNO),
      orarioRitorno: leggiOrario(p.orarioRitorno),
    };
  } catch {
    return { ...PREDEFINITE, orarioRitorno: {} };
  }
}

async function salva(cambio: Partial<Preferenze>) {
  const p = await leggiPreferenze();
  await AsyncStorage.setItem(CHIAVE, JSON.stringify({ ...p, ...cambio }));
}

export const salvaFermata = (fermata: number) => salva({ fermata });
export const salvaNotifiche = (notifiche: boolean) => salva({ notifiche });
export const salvaFermataRitorno = (fermataRitorno: number) => salva({ fermataRitorno });
export const salvaOrarioRitorno = (orarioRitorno: OrarioRitorno) => salva({ orarioRitorno });
