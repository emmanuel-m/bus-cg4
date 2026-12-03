import AsyncStorage from '@react-native-async-storage/async-storage';

import { oraRoma } from '../../logica/ora';

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  onMessage: jest.fn(),
  setBackgroundMessageHandler: jest.fn(),
}));
const mostrate: string[] = [];
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async (r: { content: { title: string } }) => {
    mostrate.push(r.content.title);
    return 'id';
  }),
  AndroidImportance: { HIGH: 4 },
}));
jest.mock('../../sentry', () => ({ Sentry: { captureException: jest.fn() } }));

// eslint-disable-next-line import/first
import { gestisciMessaggio } from '../ricevi';

const oggi = () => oraRoma(new Date()).data;
const dati = (evento: object) => ({ msg: JSON.stringify({ v: 1, data: oggi(), evento }) });

beforeEach(async () => {
  mostrate.length = 0;
  await AsyncStorage.clear();
  await AsyncStorage.setItem('preferenze', JSON.stringify({ fermata: 9, notifiche: true }));
});

test('due messaggi arrivati insieme: entrambi ricordati, «sta arrivando» non si ripete', async () => {
  await Promise.all([
    gestisciMessaggio(dati({ tipo: 'posizione', prossima: 7, ritardoSec: 330 })),
    gestisciMessaggio(dati({ tipo: 'ritardo', ritardoSec: 330, prossima: 7 })),
  ]);
  await gestisciMessaggio(dati({ tipo: 'posizione', prossima: 8, ritardoSec: 330 }));
  expect(mostrate).toEqual(['Il bus sta arrivando', 'Bus in ritardo di 6 min']);
});
