import intera from '../../../test/fixtures/corse-intera.json';
import inViaggio from '../../../test/fixtures/corse-in-viaggio.json';
import senza from '../../../test/fixtures/corse-senza-cg4.json';
import orariJson from '../orari.json';
import { FormatoNonValido, idCorsa, leggiRisposta, trovaCorsa } from '../tempoReale';
import { Orari } from '../tipi';

const orari = orariJson as Orari;
const TRIP = 'Csgf4_SCOL_LU_VE_001';

test('la risposta intera reale si legge tutta', () => {
  const r = leggiRisposta(intera, orari);
  expect(r.corse.length).toBe(intera.corse.length);
  expect(r.aggiornato).toBe(intera.aggiornato);
});

test('trova la CG4 in viaggio con i suoi dati', () => {
  const c = trovaCorsa(leggiRisposta(inViaggio, orari), TRIP);
  expect(c).toEqual({
    trip: TRIP,
    stato: 'IN_SERVICE',
    ritardoSec: -694,
    prossima: 12,
    percentuale: 96,
    segnale: '2026-12-03T07:01:30Z',
    soppresse: [],
    targa: 'HF094GW',
  });
});

test('con un GTFS nuovo trova la corsa anche se il tempo reale usa ancora l\'id vecchio', () => {
  const nuovo = { tripId: 'Csgf4_A_SCOL_LU_VE_001', altriTripId: [TRIP] };
  expect(trovaCorsa(leggiRisposta(inViaggio, orari), idCorsa(nuovo))?.trip).toBe(TRIP);
});

test('l\'id in vigore vale prima di quelli vecchi', () => {
  const r = leggiRisposta(inViaggio, orari);
  const nuova = { ...r.corse.find((c) => c.trip === TRIP)!, trip: 'NUOVO', ritardoSec: 99 };
  const c = trovaCorsa({ ...r, corse: [...r.corse, nuova] }, idCorsa({ tripId: 'NUOVO', altriTripId: [TRIP] }));
  expect(c?.ritardoSec).toBe(99);
});

test('se la corsa non c\'è restituisce null', () => {
  expect(trovaCorsa(leggiRisposta(senza, orari), TRIP)).toBeNull();
});

const conSoppresse = (soppresse: unknown) => ({
  aggiornato: '2026-12-03T07:00:00Z',
  corse: [{ trip: TRIP, stato: 'IN_SERVICE', ritardo: 0, prossima: 3, soppresse }],
});

test('soppresse come stop_id diventano indici della corsa', () => {
  expect(trovaCorsa(leggiRisposta(conSoppresse(['Albn1_sc_m-010_B']), orari), TRIP)?.soppresse).toEqual([7]);
});

test('soppresse come indici restano indici', () => {
  expect(trovaCorsa(leggiRisposta(conSoppresse([7]), orari), TRIP)?.soppresse).toEqual([7]);
});

test('soppresse in una forma sconosciuta sono illeggibili', () => {
  expect(trovaCorsa(leggiRisposta(conSoppresse([{ x: 1 }]), orari), TRIP)?.soppresse).toBe('illeggibili');
});

test.each([[{}], ['<html>'], [{ corse: 'x' }], [{ aggiornato: 'x', corse: [{ stato: 'PENDING' }] }], [null]])(
  'una risposta non valida (%p) lancia FormatoNonValido',
  (json) => {
    expect(() => leggiRisposta(json, orari)).toThrow(FormatoNonValido);
  },
);

test('ritardo assente: resta sconosciuto, non diventa 0', () => {
  const r = leggiRisposta({ aggiornato: 'x', corse: [{ trip: 't', stato: 'IN_SERVICE', ritardo: null, prossima: 3 }] }, orari);
  expect(r.corse[0].ritardoSec).toBeNull();
});
