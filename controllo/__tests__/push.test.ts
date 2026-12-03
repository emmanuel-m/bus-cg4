import { inviaPush } from '../push';

const evento = { tipo: 'partito' as const, alle: '07:04', ritardoSec: -360 };

test('senza credenziali non manda niente', async () => {
  const fetchFn = jest.fn();
  await inviaPush([evento], '20261203', null, fetchFn);
  expect(fetchFn).not.toHaveBeenCalled();
});

test("manda un messaggio solo dati all'argomento cg4-mattina", async () => {
  const fetchFn = jest.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  await inviaPush([evento], '20261203', { projectId: 'p1', token: async () => 'tok' }, fetchFn);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe('https://fcm.googleapis.com/v1/projects/p1/messages:send');
  expect(init.headers.Authorization).toBe('Bearer tok');
  const { message } = JSON.parse(init.body);
  expect(message.topic).toBe('cg4-mattina');
  expect(message.notification).toBeUndefined();
  expect(JSON.parse(message.data.msg)).toEqual({ v: 1, data: '20261203', evento });
  expect(message.android.priority).toBe('HIGH');
});

test('un rifiuto di FCM diventa un errore', async () => {
  const fetchFn = jest.fn().mockResolvedValue(new Response('no', { status: 401 }));
  await expect(inviaPush([evento], '20261203', { projectId: 'p1', token: async () => 'tok' }, fetchFn)).rejects.toThrow('401');
});
