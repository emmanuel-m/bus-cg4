import { datiVecchi, freschezza, messaggioErrore, pausaDopoErrori } from '../errori';

const now = new Date('2026-12-03T07:00:00+01:00');
const prima = (sec: number) => new Date(now.getTime() - sec * 1000);

test('pausa crescente dopo errori consecutivi', () => {
  expect([1, 2, 3, 4].map(pausaDopoErrori)).toEqual([30000, 60000, 120000, 120000]);
});

test('dati di 90 secondi fa: nessun avviso', () => {
  expect(freschezza(prima(90), prima(90).toISOString(), now)).toMatchObject({ vecchiMin: 1, avviso: null });
});

test('dati di 150 secondi fa: avviso', () => {
  expect(freschezza(prima(150), prima(150).toISOString(), now).avviso).toBe('Dati di 2 min fa');
});

test('dati di ieri sera: di un altro giorno', () => {
  const ieri = new Date('2026-12-02T23:59:00+01:00');
  expect(freschezza(ieri, ieri.toISOString(), now).diAltroGiorno).toBe(true);
});

test('il servizio stesso dà dati di 4 minuti fa', () => {
  expect(freschezza(now, prima(240).toISOString(), now).avviso).toBe('Il servizio dà dati di 4 min fa');
});

test('dati del servizio 10 minuti nel futuro: orologio del telefono sbagliato', () => {
  const futuro = new Date(now.getTime() + 600000).toISOString();
  expect(freschezza(now, futuro, now).orologioSbagliato).toBe(true);
});

test('messaggi in italiano semplice', () => {
  expect(messaggioErrore({ tipo: 'offline', quando: now }).titolo).toBe('Il telefono non è connesso a Internet');
  expect(messaggioErrore({ tipo: 'http', codice: 503, quando: now }).titolo).toBe(
    'Il servizio del tempo reale non è disponibile (errore 503)',
  );
});

describe('datiVecchi (etichetta «Dati vecchi» del riquadro, R014/R041)', () => {
  const fr = (avviso: string | null) => ({ vecchiMin: 0, avviso, diAltroGiorno: false, orologioSbagliato: false });
  const err = { tipo: 'offline' as const, quando: new Date('2026-12-15T06:30:00Z') };

  test('dati vecchi senza errore (avviso di freschezza): vecchi', () => {
    expect(datiVecchi(null, fr('Dati di 3 min fa'), true)).toBe(true);
  });
  test('errore con dati precedenti: vecchi', () => {
    expect(datiVecchi(err, fr(null), true)).toBe(true);
  });
  test('dati freschi senza errore: non vecchi', () => {
    expect(datiVecchi(null, fr(null), true)).toBe(false);
  });
  test('senza vista non c\'è niente da marcare', () => {
    expect(datiVecchi(err, fr('Dati di 3 min fa'), false)).toBe(false);
  });
});

test('giorno senza corse: nessun avviso di dati vecchi, non c\'è niente da aggiornare (R014)', () => {
  const f = freschezza(prima(3600), prima(3600).toISOString(), now, false);
  expect(f).toMatchObject({ vecchiMin: 60, avviso: null });
  expect(datiVecchi(null, f, true)).toBe(false);
});
