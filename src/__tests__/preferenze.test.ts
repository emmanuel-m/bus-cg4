import AsyncStorage from '@react-native-async-storage/async-storage';

import { leggiPreferenze, salvaFermata, salvaNotifiche } from '../preferenze';

beforeEach(() => AsyncStorage.clear());

test('senza niente salvato: nessuna fermata e notifiche accese', async () => {
  expect(await leggiPreferenze()).toEqual({ fermata: null, notifiche: true });
});

test('la fermata salvata si rilegge', async () => {
  await salvaFermata(3);
  await salvaNotifiche(false);
  expect(await leggiPreferenze()).toEqual({ fermata: 3, notifiche: false });
});

test('un valore non valido torna al predefinito', async () => {
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: '99', notifiche: 'si' }));
  expect(await leggiPreferenze()).toEqual({ fermata: null, notifiche: true });
});

test('una fermata fuori dalla corsa torna al predefinito', async () => {
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: 99, notifiche: true }));
  expect((await leggiPreferenze()).fermata).toBeNull();
});
