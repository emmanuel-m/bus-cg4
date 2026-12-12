import { corsaOggi, orariScaduti, prossimaCorsa } from '../calendario';
import { Orari } from '../tipi';

const orari: Orari = {
  tripId: 'T',
  altriTripId: [],
  linea: 'L',
  fermate: [
    { indice: 0, stopId: 'a', nome: 'A', nomeBreve: 'A', orario: '07:10' },
    { indice: 1, stopId: 'b', nome: 'B', nomeBreve: 'B', orario: '08:15' },
  ],
  giorni: ['20261203', '20261204', '20261209'],
  periodo: { dal: '20261130', al: '20261210' },
  fonte: 'prova',
  generato: '2026-12-03T00:00:00Z',
};

// Ore in UTC: d'inverno Roma = UTC+1.
const roma = (data: string, hhmm: string) =>
  new Date(`${data.slice(0, 4)}-${data.slice(4, 6)}-${data.slice(6)}T${hhmm}:00+01:00`);

test('giovedì 3/12 alle 06:00 la corsa c\'è ed è oggi', () => {
  expect(corsaOggi(orari, roma('20261203', '06:00'))).toBe(true);
  expect(prossimaCorsa(orari, roma('20261203', '06:00'))).toEqual({ data: '20261203', etichetta: 'oggi' });
});

test('giovedì 3/12 alle 09:00 la prossima è domani', () => {
  expect(prossimaCorsa(orari, roma('20261203', '09:00'))).toEqual({ data: '20261204', etichetta: 'domani' });
});

test('venerdì 4/12 alle 10:00 la prossima è mercoledì 9', () => {
  expect(prossimaCorsa(orari, roma('20261204', '10:00'))).toEqual({
    data: '20261209',
    etichetta: 'mercoledì 9 dicembre',
  });
});

test('sabato 5/12 la corsa non c\'è', () => {
  expect(corsaOggi(orari, roma('20261205', '07:00'))).toBe(false);
});

test('dopo la fine del periodo gli orari sono scaduti e non c\'è prossima corsa', () => {
  const dopo = roma('20261211', '07:00');
  expect(orariScaduti(orari, dopo)).toBe(true);
  expect(prossimaCorsa(orari, dopo)).toBeNull();
  expect(orariScaduti(orari, roma('20261210', '07:00'))).toBe(false);
});
