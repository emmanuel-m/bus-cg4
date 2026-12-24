import { EventoPush, Foto, statoIniziale, StatoControllo, valutaFoto } from '../eventi';
import orariJson from '../orari.json';
import { CorsaRT } from '../tempoReale';
import { Orari } from '../tipi';

const orari = orariJson as Orari;
const ora = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00+01:00`).toISOString();
const corsa = (x: Partial<CorsaRT>): CorsaRT => ({
  trip: orari.tripId, stato: 'IN_SERVICE', ritardoSec: 0, prossima: 0, percentuale: 0,
  segnale: null, soppresse: [], targa: 'X', ...x,
});
const ok = (hhmm: string, c: CorsaRT | null): Foto => ({ ora: ora(hhmm), esito: 'ok', corsa: c });

// Applica una sequenza di foto e restituisce gli eventi di ciascuna.
function giro(foto: Foto[], s: StatoControllo = statoIniziale('20261203')) {
  const eventi: EventoPush[][] = [];
  for (const f of foto) {
    const r = valutaFoto(s, f, orari);
    s = r.stato;
    eventi.push(r.eventi);
  }
  return { eventi, stato: s };
}
const tipi = (e: EventoPush[]) => e.map((x) => x.tipo);

test('primo IN_SERVICE alle 07:04: «partito» una volta sola', () => {
  const { eventi } = giro([ok('07:03', corsa({ stato: 'PENDING', prossima: null })), ok('07:04', corsa({ prossima: 1, ritardoSec: -360 })), ok('07:05', corsa({ prossima: 1 }))]);
  expect(eventi[1]).toContainEqual({ tipo: 'partito', alle: '07:04', ritardoSec: -360, prossima: 1 });
  expect(tipi(eventi[2])).not.toContain('partito');
});

test('ancora in attesa alle 07:15: «non partito» una volta sola', () => {
  const p = corsa({ stato: 'PENDING', prossima: null });
  const { eventi } = giro([ok('07:14', p), ok('07:15', p), ok('07:16', p)]);
  expect(tipi(eventi[0])).toEqual([]);
  expect(eventi[1]).toEqual([{ tipo: 'non-partito', alle: '07:15' }]);
  expect(eventi[2]).toEqual([]);
});

test('corsa assente alle 07:15: «non partito»', () => {
  expect(giro([ok('07:15', null)]).eventi[0]).toEqual([{ tipo: 'non-partito', alle: '07:15' }]);
});

test('controllo partito tardi (07:25) con il bus già in viaggio: «partito», niente «non partito»', () => {
  const { eventi } = giro([ok('07:25', corsa({ prossima: 5 }))]);
  expect(tipi(eventi[0])).toContain('partito');
  expect(tipi(eventi[0])).not.toContain('non-partito');
});

test('ritardo: evento da 4 min 30 s (5 min arrotondati, come l\'app) e poi a ogni +5 min', () => {
  const { eventi } = giro([
    ok('07:20', corsa({ prossima: 3, ritardoSec: 269 })),
    ok('07:21', corsa({ prossima: 3, ritardoSec: 270 })),
    ok('07:22', corsa({ prossima: 3, ritardoSec: 400 })),
    ok('07:23', corsa({ prossima: 3, ritardoSec: 569 })),
    ok('07:24', corsa({ prossima: 3, ritardoSec: 570 })),
  ]);
  const ritardi = eventi.map((e) => e.filter((x) => x.tipo === 'ritardo'));
  expect(ritardi.map((r) => r.length)).toEqual([0, 1, 0, 0, 1]);
  expect(ritardi[1][0]).toEqual({ tipo: 'ritardo', ritardoSec: 270, prossima: 3 });
});

test('salto da 4 a 8: un solo evento posizione con prossima 8', () => {
  const { eventi } = giro([ok('07:22', corsa({ prossima: 4 })), ok('07:27', corsa({ prossima: 8, ritardoSec: 60 }))]);
  expect(eventi[1].filter((e) => e.tipo === 'posizione')).toEqual([{ tipo: 'posizione', prossima: 8, ritardoSec: 60 }]);
});

test('10 errori consecutivi: «servizio giù» una volta sola', () => {
  const errori: Foto[] = Array.from({ length: 12 }, (_, i) => ({
    ora: new Date(new Date(ora('07:00')).getTime() + i * 60000).toISOString(), esito: 'errore', errore: 'HTTP 503', corsa: null,
  }));
  const { eventi } = giro(errori);
  expect(eventi.flat()).toEqual([{ tipo: 'servizio-giu', daMin: 10 }]);
  expect(eventi[9]).toEqual([{ tipo: 'servizio-giu', daMin: 10 }]);
});

test('una foto riuscita azzera il conto degli errori', () => {
  const err = (hhmm: string): Foto => ({ ora: ora(hhmm), esito: 'errore', errore: 'x', corsa: null });
  const foto = [...['06:50', '06:51', '06:52', '06:53', '06:54'].map(err), ok('06:55', corsa({ stato: 'PENDING', prossima: null })),
    ...['06:56', '06:57', '06:58', '06:59', '07:00'].map(err)];
  expect(giro(foto).eventi.flat()).toEqual([]);
});

test('corsa tornata in attesa dopo il viaggio: segnale perso, né «non partito» né conclusa', () => {
  const { eventi, stato } = giro([ok('07:12', corsa({ prossima: 1 })), ok('07:16', corsa({ stato: 'PENDING', prossima: 1 }))]);
  expect(eventi[1]).toEqual([]);
  expect(stato.conclusa).toBe(false);
});

test('sparita per una sola foto durante il viaggio: non conclusa', () => {
  const { stato } = giro([ok('07:20', corsa({ prossima: 3 })), ok('07:21', null), ok('07:22', corsa({ prossima: 4 }))]);
  expect(stato.conclusa).toBe(false);
});

test('sparita per 3 foto di fila dopo il viaggio: conclusa', () => {
  const { stato } = giro([ok('08:10', corsa({ prossima: 12 })), ok('08:11', null), ok('08:12', null), ok('08:13', null)]);
  expect(stato.conclusa).toBe(true);
});

test('in viaggio senza ritardo noto: «partito» senza ritardo e nessun evento ritardo', () => {
  const { eventi } = giro([ok('07:10', corsa({ prossima: 1, ritardoSec: null }))]);
  expect(eventi[0]).toContainEqual({ tipo: 'partito', alle: '07:10', ritardoSec: null, prossima: 1 });
  expect(tipi(eventi[0])).not.toContain('ritardo');
});

test('«partito» porta la prossima fermata della prima lettura in viaggio', () => {
  const { eventi } = giro([ok('07:12', corsa({ prossima: 3, ritardoSec: -279 }))]);
  expect(eventi[0]).toContainEqual({ tipo: 'partito', alle: '07:12', ritardoSec: -279, prossima: 3 });
});

test('visto già in viaggio e in ritardo: lo dice «partito», niente «ritardo» doppio finché non cresce di altri 5 min', () => {
  const { eventi } = giro([
    ok('07:30', corsa({ prossima: 3, ritardoSec: 300 })),
    ok('07:31', corsa({ prossima: 3, ritardoSec: 330 })),
    ok('07:32', corsa({ prossima: 3, ritardoSec: 610 })),
  ]);
  expect(tipi(eventi[0])).toEqual(['partito', 'posizione']);
  expect(tipi(eventi[1])).toEqual([]);
  expect(tipi(eventi[2])).toEqual(['ritardo']);
});

test('visto partire dal capolinea già in ritardo: «partito» e «ritardo», come prima', () => {
  const { eventi } = giro([ok('07:16', corsa({ prossima: 1, ritardoSec: 300 }))]);
  expect(tipi(eventi[0])).toEqual(['partito', 'ritardo', 'posizione']);
});
