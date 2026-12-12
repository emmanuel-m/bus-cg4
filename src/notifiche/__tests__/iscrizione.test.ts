import AsyncStorage from '@react-native-async-storage/async-storage';
import { subscribeToTopic } from '@react-native-firebase/messaging';

import { iscrivi, leggiIscrizione } from '../iscrizione';

jest.mock('@react-native-firebase/messaging', () => ({ getMessaging: () => ({}), subscribeToTopic: jest.fn() }));
jest.mock('expo-notifications', () => ({}));
jest.mock('../ricevi', () => ({ preparaCanale: jest.fn() }));
jest.mock('../../sentry', () => ({ Sentry: { captureException: jest.fn() } }));

const iscriviA = subscribeToTopic as jest.Mock;
beforeEach(async () => {
  iscriviA.mockReset();
  await AsyncStorage.clear();
});

test('si iscrive al mattino e al ritorno', async () => {
  iscriviA.mockResolvedValue(undefined);
  expect(await iscrivi()).toBe('ok');
  expect(iscriviA.mock.calls.map((c) => c[1])).toEqual(['cg4-mattina', 'cg4-ritorno']);
  expect(await leggiIscrizione()).toBe('ok');
});

test('se il ritorno non riesce, esito errore', async () => {
  iscriviA.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('rete'));
  expect(await iscrivi()).toBe('errore');
  expect(await leggiIscrizione()).toBe('errore');
});
