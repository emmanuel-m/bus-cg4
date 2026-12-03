// Riceve i messaggi push del controllo (anche ad app chiusa) e mostra la notifica giusta per questo telefono.
// Va importato in index.ts prima di expo-router: il gestore in background deve esistere già all'avvio senza schermata.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMessaging, onMessage, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { oraRoma } from '../logica/ora';
import { leggiPreferenze } from '../preferenze';
import { Sentry } from '../sentry';
import { decidi, leggiMessaggio } from './decidi';

const CANALE = 'bus';
const CHIAVE_MOSTRATE = 'notifiche-mostrate';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function preparaCanale() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CANALE, {
    name: 'Bus',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
}

async function leggiMostrate(oggi: string): Promise<string[]> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(CHIAVE_MOSTRATE)) ?? '{}') as { data?: string; ids?: string[] };
    return s.data === oggi && Array.isArray(s.ids) ? s.ids : [];
  } catch {
    return [];
  }
}

// I messaggi di una stessa lettura arrivano insieme: si gestiscono uno alla volta, così l'elenco
// delle notifiche già mostrate non perde voci.
let coda: Promise<void> = Promise.resolve();
export function gestisciMessaggio(dati: Record<string, unknown> | undefined): Promise<void> {
  coda = coda.then(() => gestisciUno(dati));
  return coda;
}

async function gestisciUno(dati: Record<string, unknown> | undefined) {
  try {
    const m = leggiMessaggio(dati);
    if (!m) return;
    const oggi = oraRoma(new Date()).data;
    const [pref, giaMostrate] = await Promise.all([leggiPreferenze(), leggiMostrate(oggi)]);
    const n = decidi(m, { ...pref, oggi, giaMostrate });
    if (!n) return;
    await AsyncStorage.setItem(CHIAVE_MOSTRATE, JSON.stringify({ data: oggi, ids: [...giaMostrate, n.id] }));
    await preparaCanale();
    await Notifications.scheduleNotificationAsync({
      content: { title: n.titolo, body: n.testo, sound: 'default' },
      trigger: Platform.OS === 'android' ? { channelId: CANALE } : null,
    });
  } catch (e) {
    Sentry.captureException(e);
  }
}

const messaging = getMessaging();
setBackgroundMessageHandler(messaging, (msg) => gestisciMessaggio(msg.data));
onMessage(messaging, (msg) => gestisciMessaggio(msg.data));
