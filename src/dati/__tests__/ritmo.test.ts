import { Orari } from '../../logica/tipi';
import { giornataConCorse, serveScaricare } from '../ritmo';

const corsa = (...giorni: string[]) => ({ giorni, periodo: { dal: '20261221', al: '20270608' } }) as Orari;
const corse = [corsa('20261222', '20270107'), corsa('20270108')];
const roma = (s: string) => new Date(`${s}+01:00`);

test('giornata con corse: basta una corsa qualsiasi, andata o ritorno', () => {
  expect(giornataConCorse(corse, roma('2027-01-07T10:00:00'))).toBe(true);
  expect(giornataConCorse(corse, roma('2027-01-08T10:00:00'))).toBe(true);
  expect(giornataConCorse(corse, roma('2026-12-25T10:00:00'))).toBe(false);
});

test('il giorno è quello di Roma, non UTC', () => {
  expect(giornataConCorse(corse, roma('2027-01-07T00:10:00'))).toBe(true); // in UTC è ancora il 6
});

test('orari scaduti: il calendario non sa più niente, si continua a scaricare', () => {
  expect(giornataConCorse(corse, roma('2027-06-09T10:00:00'))).toBe(true);
});

test('giorno senza corse: serve scaricare solo se non ci sono ancora dati di oggi', () => {
  const now = roma('2026-12-25T10:00:00');
  expect(serveScaricare(corse, null, now)).toBe(true);
  expect(serveScaricare(corse, roma('2026-12-24T23:59:00'), now)).toBe(true);
  expect(serveScaricare(corse, roma('2026-12-25T00:01:00'), now)).toBe(false);
});

test('giorno con corse: serve sempre', () => {
  const now = roma('2027-01-07T10:00:00');
  expect(serveScaricare(corse, now, now)).toBe(true);
});
