// Corse del ritorno (orari congelati del GTFS del 14/12/2026, vedi package.json).
import { giornoSettimana } from '../calendario';
import {
  corsaPerPartenza,
  corseDelGiorno,
  corseNelGiornoDellaSettimana,
  corseRitorno,
  giornoRitorno,
  partenzaDi,
  stessaCorsa,
} from '../ritorno';

test('le corse del ritorno sono ordinate per partenza', () => {
  expect(corseRitorno.map(partenzaDi)).toEqual(['13:10', '14:10', '15:35']);
});

test('corsaPerPartenza: la più vicina entro 15 minuti', () => {
  expect(partenzaDi(corsaPerPartenza(corseRitorno, '13:12')!)).toBe('13:10');
  expect(partenzaDi(corsaPerPartenza(corseRitorno, '14:05')!)).toBe('14:10');
  expect(corsaPerPartenza(corseRitorno, '13:40')).toBeNull();
});

test('corseDelGiorno: lunedì 3, martedì 2, Santo Stefano nessuna', () => {
  expect(corseDelGiorno(corseRitorno, '20261214').map(partenzaDi)).toEqual(['13:10', '14:10', '15:35']);
  expect(corseDelGiorno(corseRitorno, '20261215').map(partenzaDi)).toEqual(['13:10', '14:10']);
  expect(corseDelGiorno(corseRitorno, '20261226')).toEqual([]);
});

test('corseNelGiornoDellaSettimana: la 15:35 solo lunedì e venerdì', () => {
  expect(corseNelGiornoDellaSettimana(corseRitorno, 2)).toEqual(['13:10', '14:10']);
  expect(corseNelGiornoDellaSettimana(corseRitorno, 5)).toEqual(['13:10', '14:10', '15:35']);
  expect(corseNelGiornoDellaSettimana(corseRitorno, 1)).toEqual(['13:10', '14:10', '15:35']);
});

test('stessaCorsa: entro 15 minuti', () => {
  expect(stessaCorsa('14:10', '14:25')).toBe(true);
  expect(stessaCorsa('14:10', '14:26')).toBe(false);
  expect(stessaCorsa('14:10', '13:55')).toBe(true);
});

test('giornoSettimana', () => {
  expect(giornoSettimana('20261214')).toBe(1);
  expect(giornoSettimana('20261213')).toBe(0);
});

test('giornoRitorno: oggi se ci sono corse, anche dopo l\'ultima; altrimenti il prossimo giorno con corse', () => {
  const g = giornoRitorno(corseRitorno, new Date('2026-12-15T16:00:00+01:00'));
  expect(g).toMatchObject({ data: '20261215', etichetta: 'oggi' });
  expect(g!.corse.map(partenzaDi)).toEqual(['13:10', '14:10']);
  const sab = giornoRitorno(corseRitorno, new Date('2026-12-12T10:00:00+01:00'));
  expect(sab).toMatchObject({ data: '20261214', etichetta: 'lunedì 14 dicembre' });
  expect(sab!.corse.map(partenzaDi)).toEqual(['13:10', '14:10', '15:35']);
  expect(giornoRitorno(corseRitorno, new Date('2026-12-18T20:00:00+01:00'))?.data).toBe('20261218');
  expect(giornoRitorno(corseRitorno, new Date('2027-07-01T10:00:00+02:00'))).toBeNull();
});
