import { EventoPush } from '../../logica/eventi';
import { decidi } from '../decidi';

const msg = (evento: EventoPush, data = '20261203') => ({ v: 1, data, evento });
const ctx = (x: Partial<Parameters<typeof decidi>[1]> = {}) => ({
  fermata: 9 as number | null, notifiche: true, oggi: '20261203', giaMostrate: [] as string[], ...x,
});

test('partito: con l\'orario stimato alla mia fermata', () => {
  const n = decidi(msg({ tipo: 'partito', alle: '07:04', ritardoSec: -300 }), ctx());
  expect(n).toEqual({ id: '20261203:partito', titolo: 'Partito dal capolinea alle 07:04, 6 min in anticipo', testo: 'A Via Nettunense (La Nave) verso le 07:48' });
});

test('partito senza fermata scelta: solo l\'ora di partenza', () => {
  expect(decidi(msg({ tipo: 'partito', alle: '07:04', ritardoSec: 0 }), ctx({ fermata: null }))?.testo).toBe(
    'Scegli la tua fermata nell\'app per sapere quando arriva',
  );
});

test('sta arrivando vicino alla mia fermata, una volta sola', () => {
  const e: EventoPush = { tipo: 'posizione', prossima: 8, ritardoSec: 60 };
  const n = decidi(msg(e), ctx());
  expect(n).toEqual({ id: '20261203:arrivo', titolo: 'Il bus sta arrivando', testo: 'È verso Via Nettunense / Via dei Ceraseti: a Via Nettunense (La Nave) verso le 07:54' });
  expect(decidi(msg(e), ctx({ giaMostrate: [n!.id] }))).toBeNull();
});

test('posizione ancora lontana: niente', () => {
  expect(decidi(msg({ tipo: 'posizione', prossima: 3, ritardoSec: 0 }), ctx())).toBeNull();
});

test('salto oltre la mia fermata: niente «sta arrivando»', () => {
  expect(decidi(msg({ tipo: 'posizione', prossima: 10, ritardoSec: 0 }), ctx())).toBeNull();
});

test('ritardo dopo che il bus è passato dalla mia fermata: niente', () => {
  expect(decidi(msg({ tipo: 'ritardo', ritardoSec: 420, prossima: 10 }), ctx())).toBeNull();
});

test('ritardo prima della mia fermata', () => {
  expect(decidi(msg({ tipo: 'ritardo', ritardoSec: 420, prossima: 4 }), ctx())).toEqual({
    id: '20261203:ritardo:5', titolo: 'Bus in ritardo di 7 min', testo: 'A Via Nettunense (La Nave) verso le 08:00',
  });
});

test('ritardo senza fermata scelta: niente', () => {
  expect(decidi(msg({ tipo: 'ritardo', ritardoSec: 420, prossima: 4 }), ctx({ fermata: null }))).toBeNull();
});

test('non partito', () => {
  expect(decidi(msg({ tipo: 'non-partito', alle: '07:15' }), ctx())?.titolo).toBe('Il bus non risulta partito (07:15)');
});

test('servizio giù', () => {
  const n = decidi(msg({ tipo: 'servizio-giu', daMin: 10 }), ctx({ fermata: null }));
  expect(`${n?.titolo}: ${n?.testo}`).toBe('Il servizio del tempo reale non risponde da 10 min: le notifiche di oggi potrebbero mancare');
});

test('messaggio di ieri o di versione sconosciuta: niente', () => {
  expect(decidi(msg({ tipo: 'non-partito', alle: '07:15' }, '20261202'), ctx())).toBeNull();
  expect(decidi({ v: 2, data: '20261203', evento: { tipo: 'non-partito', alle: '07:15' } }, ctx())).toBeNull();
});

test('notifiche spente: niente', () => {
  expect(decidi(msg({ tipo: 'non-partito', alle: '07:15' }), ctx({ notifiche: false }))).toBeNull();
});

test('partito senza ritardo noto: niente orario stimato', () => {
  expect(decidi(msg({ tipo: 'partito', alle: '07:04', ritardoSec: null }), ctx())?.testo).toMatch(/orario stimato non disponibile/);
});

test('partito: confronto con orario del capolinea (07:10)', () => {
  const titolo = (alle: string) => decidi(msg({ tipo: 'partito', alle, ritardoSec: 0 }), ctx())?.titolo;
  expect(titolo('07:09')).toBe('Partito dal capolinea alle 07:09, 1 min in anticipo');
  expect(titolo('07:10')).toBe('Partito dal capolinea alle 07:10, in orario');
  expect(titolo('07:13')).toBe('Partito dal capolinea alle 07:13, 3 min in ritardo');
});
