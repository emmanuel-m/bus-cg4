import AsyncStorage from '@react-native-async-storage/async-storage';

import { leggiPreferenze, salvaFermata, salvaFermataRitorno, salvaNotifiche, salvaOrarioRitorno } from '../preferenze';

beforeEach(() => AsyncStorage.clear());

test('senza niente salvato: nessuna fermata e notifiche accese', async () => {
  expect(await leggiPreferenze()).toEqual({ fermata: null, notifiche: true, fermataRitorno: null, orarioRitorno: {} });
});

test('la fermata salvata si rilegge', async () => {
  await salvaFermata(3);
  await salvaNotifiche(false);
  expect(await leggiPreferenze()).toMatchObject({ fermata: 3, notifiche: false });
});

test('un valore non valido torna al predefinito', async () => {
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: '99', notifiche: 'si' }));
  expect(await leggiPreferenze()).toMatchObject({ fermata: null, notifiche: true });
});

test('una fermata fuori dalla corsa torna al predefinito', async () => {
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: 99, notifiche: true }));
  expect((await leggiPreferenze()).fermata).toBeNull();
});

test('preferenze di un\'app vecchia, senza il ritorno: predefiniti', async () => {
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: 3, notifiche: true }));
  expect(await leggiPreferenze()).toEqual({ fermata: 3, notifiche: true, fermataRitorno: null, orarioRitorno: {} });
});

test('ritorno: fermata e orario salvati si rileggono, quelli non validi tornano ai predefiniti', async () => {
  await salvaFermataRitorno(19);
  await salvaOrarioRitorno({ '1': '13:10', '3': null });
  expect(await leggiPreferenze()).toMatchObject({ fermataRitorno: 19, orarioRitorno: { '1': '13:10', '3': null } });
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermataRitorno: 20, orarioRitorno: { '1': 'x' } }));
  expect(await leggiPreferenze()).toMatchObject({ fermataRitorno: null, orarioRitorno: {} });
  await AsyncStorage.setItem('preferenze', JSON.stringify({ orarioRitorno: { '6': '13:10', '2': 1410 } }));
  expect((await leggiPreferenze()).orarioRitorno).toEqual({});
  await AsyncStorage.setItem('preferenze', '{rotto');
  expect((await leggiPreferenze()).orarioRitorno).toEqual({});
});
