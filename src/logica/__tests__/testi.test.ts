import { avvisoOrarioRitorno, etaTesto, rigaRitardo, titoloRiquadro } from '../testi';

test('il ritardo si evidenzia da 5 minuti', () => {
  expect(rigaRitardo(4)).toEqual({ testo: 'in ritardo di 4 min', evidenza: false });
  expect(rigaRitardo(5)).toEqual({ testo: 'in ritardo di 5 min', evidenza: true });
});

test("l'anticipo è un testo neutro", () => {
  expect(rigaRitardo(-11)).toEqual({ testo: "11 min prima dell'orario", evidenza: false });
});

test('tra -1 e +1 è in orario', () => {
  expect(rigaRitardo(0).testo).toBe('in orario');
});

test('orario stimato con minuti mancanti', () => {
  expect(etaTesto('07:41', 6)).toBe('07:41 (tra 6 min)');
  expect(etaTesto('07:41', 0)).toBe('07:41 (adesso)');
});

test('ritardo sconosciuto: mai «in orario»', () => {
  expect(rigaRitardo(null)).toEqual({ testo: 'ritardo non disponibile', evidenza: false });
});

test('titolo prudente del ritorno quando il tempo reale non vede partire il bus', () => {
  expect(titoloRiquadro({ tipo: 'non-risulta-partito', dalle: '14:10' }, null, null, true)).toBe('Il tempo reale non lo vede partire');
  expect(titoloRiquadro({ tipo: 'non-risulta-partito', dalle: '14:10' }, null, null)).toBe('Non risulta partito');
});

test('avviso dell\'orario del ritorno: da impostare, oppure nessuna corsa scelta per oggi', () => {
  expect(avvisoOrarioRitorno(undefined)?.titolo).toBe("Imposta l'orario del ritorno nelle Impostazioni");
  expect(avvisoOrarioRitorno(null)?.titolo).toBe('Oggi nessuna corsa del ritorno scelta');
  expect(avvisoOrarioRitorno('14:10')).toBeNull();
});
