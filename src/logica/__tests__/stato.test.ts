import orariJson from '../orari.json';
import { calcolaVista, MINUTI_NON_PARTITO_RITORNO } from '../stato';
import { CorsaRT } from '../tempoReale';
import { Orari } from '../tipi';

const orari = orariJson as Orari;
const roma = (hhmm: string, data = '2026-12-03') => new Date(`${data}T${hhmm}:00+01:00`);
const corsa = (x: Partial<CorsaRT>): CorsaRT => ({
  trip: orari.tripId, stato: 'IN_SERVICE', ritardoSec: 0, prossima: 0, percentuale: 0,
  segnale: null, soppresse: [], targa: 'X', ...x,
});
const vista = (now: Date, c: CorsaRT | null, fermata: number | null = 9, ultima: CorsaRT | null = null) =>
  calcolaVista({ orari, corsa: c, vistaOggi: { ultimaInViaggio: ultima }, now, fermata });

test('giorno senza corsa', () => {
  const v = vista(roma('07:00', '2026-12-05'), null);
  expect(v).toEqual({ tipo: 'nessuna-corsa', prossima: { data: '20261207', etichetta: 'lunedì 7 dicembre' } });
});

test('alle 06:50 in attesa', () => {
  expect(vista(roma('06:50'), corsa({ stato: 'PENDING', prossima: null }))).toEqual({ tipo: 'attesa', partenza: '07:10' });
});

test('alle 07:16 ancora in attesa: non risulta partito', () => {
  expect(vista(roma('07:16'), corsa({ stato: 'PENDING', prossima: null }))).toEqual({
    tipo: 'non-risulta-partito', dalle: '07:10',
  });
});

test('con la soglia del ritorno (15 min): alle 07:24 ancora in attesa, alle 07:25 non risulta partito', () => {
  const p = corsa({ stato: 'PENDING', prossima: null });
  const v = (hhmm: string) =>
    calcolaVista({ orari, corsa: p, vistaOggi: { ultimaInViaggio: null }, now: roma(hhmm), fermata: 9, minutiNonPartito: MINUTI_NON_PARTITO_RITORNO });
  expect(v('07:24')).toEqual({ tipo: 'attesa', partenza: '07:10' });
  expect(v('07:25')).toEqual({ tipo: 'non-risulta-partito', dalle: '07:10' });
});

test('in viaggio prima delle 07:10 con 5 minuti di anticipo: orario stimato alla fermata scelta', () => {
  const v = vista(roma('07:05'), corsa({ prossima: 2, ritardoSec: -300, segnale: '2026-12-03T06:04:30Z' }));
  expect(v).toMatchObject({ tipo: 'in-viaggio', prossima: 2, ritardoMin: -5, eta: '07:48', traMin: 43,
    segnaleVecchioMin: null, segnalePerso: false });
});

test('segnale di 7 minuti fa: segnale vecchio', () => {
  const v = vista(roma('07:20'), corsa({ prossima: 4, segnale: '2026-12-03T06:13:00Z' }));
  expect(v).toMatchObject({ tipo: 'in-viaggio', segnaleVecchioMin: 7 });
});

test('prossima oltre la fermata scelta: già passato', () => {
  const v = vista(roma('07:58'), corsa({ prossima: 10, ritardoSec: 120 }));
  expect(v).toMatchObject({ tipo: 'passato', eta: '07:55', prossima: 10, ritardoMin: 2 });
});

test('corsa sparita dopo averla vista in viaggio: conclusa con ultimo ritardo', () => {
  const v = vista(roma('08:20'), null, 9, corsa({ prossima: 12, ritardoSec: -694 }));
  expect(v).toEqual({ tipo: 'conclusa', ultimoRitardoMin: -12, prossima: { data: '20261204', etichetta: 'domani' } });
});

test('corsa tornata in attesa dopo il viaggio: segnale perso, restano gli ultimi dati', () => {
  const ultima = corsa({ prossima: 5, ritardoSec: 60, segnale: '2026-12-03T06:25:00Z' });
  const v = vista(roma('07:33'), corsa({ stato: 'PENDING', prossima: 5, targa: null }), 9, ultima);
  expect(v).toMatchObject({ tipo: 'in-viaggio', prossima: 5, segnalePerso: true, segnaleVecchioMin: 8 });
});

test('elenco vuoto alle 07:40 e corsa mai vista: la corsa non compare, mai «in orario»', () => {
  expect(vista(roma('07:40'), null)).toEqual({ tipo: 'assente' });
});

test('la sera, corsa mai vista: conclusa senza ritardo noto', () => {
  expect(vista(roma('20:00'), null)).toMatchObject({ tipo: 'conclusa', ultimoRitardoMin: null });
});

test('fermata Via Appia Nuova con 7 minuti di ritardo: stimato 08:02', () => {
  expect(vista(roma('07:50'), corsa({ prossima: 9, ritardoSec: 420 }), 10)).toMatchObject({ eta: '08:02' });
});

test('senza fermata scelta niente orario personale', () => {
  expect(vista(roma('07:20'), corsa({ prossima: 4 }), null)).toMatchObject({ tipo: 'in-viaggio', eta: null, traMin: null });
});

test('stato sconosciuto mostrato com\'è', () => {
  expect(vista(roma('07:20'), corsa({ stato: 'CANCELED' }))).toEqual({ tipo: 'stato-sconosciuto', stato: 'CANCELED' });
});

test('in viaggio senza ritardo né prossima fermata: niente orario stimato e niente fermata inventata', () => {
  const v = vista(roma('07:20'), corsa({ ritardoSec: null, prossima: null }));
  expect(v).toMatchObject({ tipo: 'in-viaggio', ritardoMin: null, eta: null, traMin: null, prossima: null });
});
