import { ARGOMENTO_RITORNO, inviaPush } from '../push';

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

test("il ritorno va all'argomento cg4-ritorno con la corsa", async () => {
  const fetchFn = jest.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  await inviaPush([evento], '20261215', { projectId: 'p1', token: async () => 'tok' }, fetchFn, {
    argomento: ARGOMENTO_RITORNO,
    corsa: '14:10',
  });
  const { message } = JSON.parse(fetchFn.mock.calls[0][1].body);
  expect(message.topic).toBe('cg4-ritorno');
  expect(message.data.msg).toContain('"ritorno":true,"corsa":"14:10"');
  expect(JSON.parse(message.data.msg)).toEqual({ v: 1, data: '20261215', ritorno: true, corsa: '14:10', evento });
});

test('servizio giù del ritorno: corsa null', async () => {
  const fetchFn = jest.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  await inviaPush([{ tipo: 'servizio-giu', daMin: 12 } as const], '20261215', { projectId: 'p1', token: async () => 'tok' }, fetchFn, {
    argomento: ARGOMENTO_RITORNO,
    corsa: null,
  });
  expect(JSON.parse(JSON.parse(fetchFn.mock.calls[0][1].body).message.data.msg)).toMatchObject({ ritorno: true, corsa: null });
});
