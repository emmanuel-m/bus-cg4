import { Vista } from '../stato';
import { SOGLIA_RITARDO_MIN, avvisoOrarioRitorno, etaTesto, rigaRitardo, statoDellaVista, titoloRiquadro } from '../testi';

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

describe('statoDellaVista (etichetta in cima al riquadro, R041)', () => {
  const viaggio = (ritardoMin: number | null, eta: string | null = '07:41'): Vista => ({
    tipo: 'in-viaggio', prossima: 3, ritardoMin, eta, traMin: eta ? 6 : null, segnaleVecchioMin: null, segnalePerso: false, soppresse: [],
  });

  test('in viaggio sotto la soglia: verde «In viaggio», anche senza fermata scelta', () => {
    expect(statoDellaVista(viaggio(2), false)).toEqual({ tono: 'success', parola: 'In viaggio' });
    expect(statoDellaVista(viaggio(2, null), false)).toEqual({ tono: 'success', parola: 'In viaggio' });
  });

  test('segnale perso o vecchio: ambra, mai verde (R013)', () => {
    expect(statoDellaVista({ ...viaggio(0), segnalePerso: true } as Vista, false)).toEqual({ tono: 'warning', parola: 'Segnale perso' });
    expect(statoDellaVista({ ...viaggio(9), segnaleVecchioMin: 7 } as Vista, false)).toEqual({ tono: 'warning', parola: 'Posizione incerta' });
  });

  test('in viaggio dalla soglia in su: ambra «In ritardo»', () => {
    expect(statoDellaVista(viaggio(SOGLIA_RITARDO_MIN), false)).toEqual({ tono: 'warning', parola: 'In ritardo' });
  });

  test('non risulta partito: ambra; al ritorno «Non visto partire»', () => {
    const v: Vista = { tipo: 'non-risulta-partito', dalle: '13:10' };
    expect(statoDellaVista(v, false)).toEqual({ tono: 'warning', parola: 'Non risulta partito' });
    expect(statoDellaVista(v, false, true)).toEqual({ tono: 'warning', parola: 'Non visto partire' });
  });

  test('gli stati senza allarme sono grigi', () => {
    expect(statoDellaVista({ tipo: 'attesa', partenza: '07:05' }, false)).toEqual({ tono: 'neutro', parola: 'In attesa' });
    expect(statoDellaVista({ tipo: 'passato', eta: null, prossima: 4, ritardoMin: 0, segnaleVecchioMin: null }, false))
      .toEqual({ tono: 'neutro', parola: 'Già passato' });
    expect(statoDellaVista({ tipo: 'conclusa', ultimoRitardoMin: 1, prossima: null }, false)).toEqual({ tono: 'neutro', parola: 'Conclusa' });
    expect(statoDellaVista({ tipo: 'nessuna-corsa', prossima: null }, false)).toEqual({ tono: 'neutro', parola: 'Nessuna corsa' });
    expect(statoDellaVista({ tipo: 'stato-sconosciuto', stato: 'X' }, false)).toEqual({ tono: 'neutro', parola: 'Stato sconosciuto' });
  });

  test('corsa assente dai dati: ambra «Non nei dati»', () => {
    expect(statoDellaVista({ tipo: 'assente' }, false)).toEqual({ tono: 'warning', parola: 'Non nei dati' });
  });

  test('con dati vecchi vince sempre «Dati vecchi» grigio, anche su ritardo o corsa non partita', () => {
    const atteso = { tono: 'neutro', parola: 'Dati vecchi' };
    expect(statoDellaVista(viaggio(9), true)).toEqual(atteso);
    expect(statoDellaVista({ tipo: 'non-risulta-partito', dalle: '07:05' }, true, true)).toEqual(atteso);
    expect(statoDellaVista(viaggio(0), true)).toEqual(atteso);
  });
});
