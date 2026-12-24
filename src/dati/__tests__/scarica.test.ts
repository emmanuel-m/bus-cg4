import orariJson from '../../logica/orari.json';
import { Orari } from '../../logica/tipi';
import { leggiRisposta } from '../../logica/tempoReale';
import { ErroreScarico, scaricaCorse, scaricaGrezzo } from '../scarica';

const orari = orariJson as Orari;
const risposta = (status: number, body: string) =>
  Promise.resolve(new Response(body, { status, headers: { 'Content-Type': 'application/json' } }));
const connesso = async () => true;

async function errore(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    if (e instanceof ErroreScarico) return e.errore;
    throw e;
  }
  throw new Error('nessun errore');
}

test('risposta valida: corse lette', async () => {
  const r = await scaricaCorse(orari, { fetchFn: () => risposta(200, '{"aggiornato":"x","corse":[]}'), connesso });
  expect(r).toEqual({ aggiornato: 'x', corse: [] });
});

test('errore 503: http con codice', async () => {
  expect(await errore(scaricaCorse(orari, { fetchFn: () => risposta(503, 'no'), connesso }))).toMatchObject({
    tipo: 'http', codice: 503,
  });
});

test('pagina HTML: formato', async () => {
  expect(await errore(scaricaCorse(orari, { fetchFn: () => risposta(200, '<html>'), connesso }))).toMatchObject({
    tipo: 'formato',
  });
});

test('JSON con forma sbagliata: formato', async () => {
  expect(await errore(scaricaCorse(orari, { fetchFn: () => risposta(200, '{"a":1}'), connesso }))).toMatchObject({
    tipo: 'formato',
  });
});

test('nessuna risposta in 15 s: timeout', async () => {
  jest.useFakeTimers();
  const p = errore(scaricaCorse(orari, { fetchFn: () => new Promise<Response>(() => {}), connesso }));
  await jest.advanceTimersByTimeAsync(15000);
  expect(await p).toMatchObject({ tipo: 'timeout' });
  jest.useRealTimers();
});

test('errore di rete: offline', async () => {
  const fetchFn = () => Promise.reject(new TypeError('Network request failed'));
  expect(await errore(scaricaCorse(orari, { fetchFn, connesso }))).toMatchObject({ tipo: 'offline' });
});

test('telefono non connesso: offline senza nemmeno provare', async () => {
  const fetchFn = jest.fn();
  expect(await errore(scaricaCorse(orari, { fetchFn, connesso: async () => false }))).toMatchObject({ tipo: 'offline' });
  expect(fetchFn).not.toHaveBeenCalled();
});

test('scaricaGrezzo con il controllo della forma: una risposta 200 dalla forma sbagliata è un errore «formato»', async () => {
  const controlla = (j: unknown) => { leggiRisposta(j, orari); };
  expect(await errore(scaricaGrezzo({ fetchFn: () => risposta(200, '{"error":"boh"}'), connesso, controlla }))).toMatchObject({ tipo: 'formato' });
  expect(await scaricaGrezzo({ fetchFn: () => risposta(200, '{"aggiornato":"x","corse":[]}'), connesso, controlla })).toEqual({ aggiornato: 'x', corse: [] });
});
