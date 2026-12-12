// Iscrive questo telefono agli argomenti delle notifiche, mattina e ritorno (a ogni avvio), e ricorda l'esito per le
// Impostazioni: «ok» solo se riescono tutti e due.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMessaging, subscribeToTopic } from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';

import { Sentry } from '../sentry';
import { preparaCanale } from './ricevi';

export const ARGOMENTO = 'cg4-mattina';
export const ARGOMENTO_RITORNO = 'cg4-ritorno';
const CHIAVE = 'iscrizione-notifiche';
export type EsitoIscrizione = 'ok' | 'errore';

export async function chiediPermesso(): Promise<void> {
  await preparaCanale(); // su Android 13+ il canale va creato prima della richiesta
  const p = await Notifications.getPermissionsAsync();
  if (p.status !== 'granted' && p.canAskAgain) await Notifications.requestPermissionsAsync();
}

export async function iscrivi(): Promise<EsitoIscrizione> {
  let esito: EsitoIscrizione;
  try {
    await subscribeToTopic(getMessaging(), ARGOMENTO);
    await subscribeToTopic(getMessaging(), ARGOMENTO_RITORNO);
    esito = 'ok';
  } catch (e) {
    Sentry.captureException(e);
    esito = 'errore';
  }
  await AsyncStorage.setItem(CHIAVE, esito).catch(() => {});
  return esito;
}

export async function leggiIscrizione(): Promise<EsitoIscrizione | null> {
  const v = await AsyncStorage.getItem(CHIAVE).catch(() => null);
  return v === 'ok' || v === 'errore' ? v : null;
}
