import { EventoPush } from '../../logica/eventi';
import { decidi, leggiMessaggio } from '../decidi';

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

describe('partito visto già oltre le prime fermate (prossima ≥ 2): «Bus in viaggio»', () => {
  // senza secondo argomento la prossima fermata è la 3; 'assente' = messaggio del controllo di prima della 1.3.0
  const visto = (ritardoSec: number | null, prossima: number | null | 'assente' = 3): EventoPush =>
    ({ tipo: 'partito', alle: '07:12', ritardoSec, ...(prossima === 'assente' ? {} : { prossima }) });

  test('scarto dal ritardo dichiarato, non dall\'ora di osservazione', () => {
    expect(decidi(msg(visto(-279)), ctx())).toEqual({
      id: '20261203:partito',
      titolo: 'Bus in viaggio, 5 min in anticipo',
      testo: 'Visto alle 07:12 verso Via Riccardo Lombardi (Cecchina). A Via Nettunense (La Nave) verso le 07:48.',
    });
    expect(decidi(msg(visto(120)), ctx())?.titolo).toBe('Bus in viaggio, 2 min in ritardo');
    expect(decidi(msg(visto(20)), ctx())?.titolo).toBe('Bus in viaggio, in orario');
  });

  test('senza ritardo noto: niente scarto e niente orario stimato', () => {
    expect(decidi(msg(visto(null)), ctx())).toMatchObject({
      titolo: 'Bus in viaggio',
      testo: 'Visto alle 07:12 verso Via Riccardo Lombardi (Cecchina). A Via Nettunense (La Nave): orario stimato non disponibile.',
    });
  });

  test('fermata scelta già superata', () => {
    expect(decidi(msg(visto(-279)), ctx({ fermata: 1 }))?.testo).toBe(
      'Visto alle 07:12 verso Via Riccardo Lombardi (Cecchina), già oltre la tua fermata.',
    );
  });

  test('senza fermata scelta: invito a sceglierla', () => {
    expect(decidi(msg(visto(-279)), ctx({ fermata: null }))?.testo).toBe(
      'Visto alle 07:12 verso Via Riccardo Lombardi (Cecchina). Scegli la tua fermata nell\'app per sapere quando arriva',
    );
  });

  test('prossima 0, 1, nulla o assente: resta «Partito dal capolinea alle…»', () => {
    for (const p of [0, 1, null, 'assente'] as const) {
      expect(decidi(msg(visto(0, p)), ctx())).toMatchObject({
        titolo: 'Partito dal capolinea alle 07:12, 2 min in ritardo', testo: 'A Via Nettunense (La Nave) verso le 07:53',
      });
    }
  });

  test('una volta sola al giorno, qualunque forma abbia', () => {
    expect(decidi(msg(visto(-279)), ctx({ giaMostrate: ['20261203:partito'] }))).toBeNull();
  });

  test('il messaggio con il campo «prossima» si legge, come quello senza (telefoni con la 1.2.0)', () => {
    expect(leggiMessaggio({ msg: JSON.stringify(msg(visto(-279))) })?.evento).toMatchObject({ tipo: 'partito', prossima: 3 });
    expect(leggiMessaggio({ msg: JSON.stringify(msg(visto(-279, 'assente'))) })?.evento).toMatchObject({ tipo: 'partito' });
  });
});

describe('ritorno', () => {
  // martedì 15/12/2026; orari del ritorno congelati del 14/12 (vedi package.json)
  const rit = (evento: EventoPush, corsa: string | null = '14:10', data = '20261215') => ({ v: 1, data, ritorno: true as const, corsa, evento });
  const ctxR = (x: Partial<Parameters<typeof decidi>[1]> = {}) =>
    ctx({ oggi: '20261215', fermataRitorno: 15, orarioRitorno: { '2': '14:10' }, ...x });

  test('partito dal liceo, con l\'orario stimato alla fermata del ritorno', () => {
    expect(decidi(rit({ tipo: 'partito', alle: '14:11', ritardoSec: 60 }), ctxR())).toEqual({
      id: '20261215:ritorno:14:10:partito',
      titolo: 'Ritorno: partito dal liceo alle 14:11, 1 min in ritardo',
      testo: 'A Via Olivella (Ospedale) verso le 14:52',
    });
  });

  test('visto in viaggio oltre le prime fermate: «Ritorno: bus in viaggio»', () => {
    expect(decidi(rit({ tipo: 'partito', alle: '14:23', ritardoSec: -240, prossima: 3 }), ctxR())).toEqual({
      id: '20261215:ritorno:14:10:partito',
      titolo: 'Ritorno: bus in viaggio, 4 min in anticipo',
      testo: 'Visto alle 14:23 verso Via Nettunense / Via Amendola. A Via Olivella (Ospedale) verso le 14:47.',
    });
  });

  test('una corsa che oggi non prende: niente', () => {
    expect(decidi(rit({ tipo: 'partito', alle: '13:11', ritardoSec: 60 }, '13:10'), ctxR())).toBeNull();
    expect(decidi(rit({ tipo: 'non-partito', alle: '13:15' }, '13:10'), ctxR())).toBeNull();
  });

  test('orario spostato da un GTFS nuovo: riconosciuta entro 15 minuti', () => {
    expect(decidi(rit({ tipo: 'partito', alle: '14:21', ritardoSec: 60 }, '14:20'), ctxR())).not.toBeNull();
    expect(decidi(rit({ tipo: 'partito', alle: '14:31', ritardoSec: 60 }, '14:30'), ctxR())).toBeNull();
  });

  test('non visto partire: testo prudente', () => {
    const n = decidi(rit({ tipo: 'non-partito', alle: '14:15' }), ctxR());
    expect(n?.titolo).toBe('Ritorno: il tempo reale non vede partire il bus delle 14:10');
    expect(n?.testo).toBe('Può viaggiare senza segnale: chiedete a chi è sul bus');
  });

  test('nessuna corsa scelta per oggi: niente, neanche il servizio giù', () => {
    for (const orarioRitorno of [{}, { '2': null }, { '1': '14:10' }]) {
      expect(decidi(rit({ tipo: 'partito', alle: '14:11', ritardoSec: 0 }), ctxR({ orarioRitorno }))).toBeNull();
      expect(decidi(rit({ tipo: 'servizio-giu', daMin: 10 }, null), ctxR({ orarioRitorno }))).toBeNull();
    }
    expect(decidi(rit({ tipo: 'partito', alle: '14:11', ritardoSec: 0 }), ctxR({ orarioRitorno: undefined }))).toBeNull();
  });

  test('servizio giù del ritorno: mostrato se oggi c\'è una corsa scelta', () => {
    expect(decidi(rit({ tipo: 'servizio-giu', daMin: 10 }, null), ctxR())?.titolo).toBe(
      'Ritorno: il servizio del tempo reale non risponde da 10 min',
    );
  });

  test('ritardo e sta arrivando rispetto alla fermata del ritorno', () => {
    expect(decidi(rit({ tipo: 'ritardo', ritardoSec: 600, prossima: 5 }), ctxR())?.titolo).toBe('Ritorno: bus in ritardo di 10 min');
    expect(decidi(rit({ tipo: 'ritardo', ritardoSec: 600, prossima: 5 }), ctxR({ fermataRitorno: null }))).toBeNull();
    const e: EventoPush = { tipo: 'posizione', prossima: 14, ritardoSec: 0 };
    const n = decidi(rit(e), ctxR());
    expect(n?.titolo).toBe('Ritorno: il bus sta arrivando');
    expect(decidi(rit(e), ctxR({ giaMostrate: [n!.id] }))).toBeNull();
  });

  test('partito senza fermata del ritorno: invito a sceglierla', () => {
    expect(decidi(rit({ tipo: 'partito', alle: '14:11', ritardoSec: 0 }), ctxR({ fermataRitorno: null }))?.testo).toBe(
      'Scegli la tua fermata del ritorno nell\'app per sapere quando arriva',
    );
  });

  test('un messaggio del mattino resta del mattino anche con un orario del ritorno', () => {
    const n = decidi(msg({ tipo: 'partito', alle: '07:04', ritardoSec: -300 }), ctx({ orarioRitorno: { '4': '14:10' }, fermataRitorno: 3 }));
    expect(n?.id).toBe('20261203:partito');
    expect(n?.titolo).toBe('Partito dal capolinea alle 07:04, 6 min in anticipo');
  });

  test('leggiMessaggio conserva ritorno e corsa', () => {
    expect(leggiMessaggio({ msg: JSON.stringify(rit({ tipo: 'non-partito', alle: '14:15' })) })).toMatchObject({ ritorno: true, corsa: '14:10' });
  });
});
