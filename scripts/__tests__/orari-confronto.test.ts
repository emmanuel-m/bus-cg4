import { Orari } from '../../src/logica/tipi';
import { Generati, intestazioniPer, nonPlausibile, riassunto, stessiOrari } from '../orari-confronto';

// Orari congelati (letti dai file, non dai moduli dell'app): corsa del mattino del 3/12 e ritorno del 14/12.
const base = (): Generati => ({
  andata: structuredClone(require('../../test/fixtures/orari-20261203.json')) as Orari,
  ritorno: structuredClone(require('../../test/fixtures/orari-ritorno-20261214.json')) as Orari[],
});
const con = (cambia: (g: Generati) => void): Generati => {
  const g = base();
  cambia(g);
  return g;
};
const OGGI = '20261224';

describe('stessiOrari', () => {
  test('uguali se cambiano solo la data di generazione e il nome del file GTFS', () => {
    const g = con((x) => {
      x.andata.generato = '2027-01-01T00:00:00.000Z';
      x.andata.fonte = 'astral-spa/UDR4/altro-nome.zip';
      for (const r of x.ritorno) { r.generato = '2027-01-01T00:00:00.000Z'; r.fonte = 'astral-spa/UDR4/altro-nome.zip'; }
    });
    expect(stessiOrari(base(), g)).toBe(true);
  });

  test.each<[string, (g: Generati) => void]>([
    ['un orario del mattino', (g) => { g.andata.fermate[3].orario = '07:21'; }],
    ['un giorno del calendario', (g) => { g.andata.giorni.pop(); }],
    ['il periodo', (g) => { g.andata.periodo.al = '20270630'; }],
    ['l\'id della corsa', (g) => { g.andata.tripId = 'NUOVO'; }],
    ['un orario del ritorno', (g) => { g.ritorno[0].fermate[0].orario = '13:00'; }],
    ['una corsa del ritorno in più', (g) => { g.ritorno.push(structuredClone(g.ritorno[1])); }],
  ])('diversi se cambia %s', (_nome, cambia) => {
    expect(stessiOrari(base(), con(cambia))).toBe(false);
  });
});

describe('nonPlausibile', () => {
  test('nessun cambio: va bene', () => {
    expect(nonPlausibile(base(), base(), OGGI)).toEqual([]);
  });

  test('cambi normali passano: corsa del ritorno aggiunta o tolta, orari spostati di poco, calendario diverso', () => {
    const nuovi = con((g) => {
      const nuova = structuredClone(g.ritorno[1]);
      nuova.fermate.forEach((f) => { f.orario = f.orario.replace(/^14:|^15:/, (h) => (h === '14:' ? '16:' : '17:')); });
      g.ritorno = [g.ritorno[0], g.ritorno[1], nuova]; // tolta la 15:35, aggiunta una alle 16:10
      g.ritorno[0].fermate[0].orario = '13:00'; // 13:10 → 13:00
      g.andata.fermate[0].orario = '07:20'; // 07:10 → 07:20
      g.andata.giorni = g.andata.giorni.filter((d) => d !== '20270107');
      g.andata.periodo.al = '20270630';
    });
    expect(nonPlausibile(base(), nuovi, OGGI)).toEqual([]);
  });

  test('mattino: una fermata in meno', () => {
    const m = nonPlausibile(base(), con((g) => { g.andata.fermate.pop(); }), OGGI);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/mattino.*fermate/i);
  });

  test('mattino: stesso numero di fermate ma una fermata diversa', () => {
    const m = nonPlausibile(base(), con((g) => { g.andata.fermate[5].stopId = 'ALTRA-001'; }), OGGI);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/mattino.*fermate/i);
  });

  test('mattino: partenza spostata di più di 15 minuti', () => {
    expect(nonPlausibile(base(), con((g) => { g.andata.fermate[0].orario = '07:25'; }), OGGI)).toEqual([]);
    const m = nonPlausibile(base(), con((g) => { g.andata.fermate[0].orario = '07:26'; }), OGGI);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/07:10.*07:26/);
  });

  test('mattino: calendario senza giorni futuri', () => {
    const m = nonPlausibile(base(), con((g) => { g.andata.giorni = g.andata.giorni.filter((d) => d <= OGGI); }), OGGI);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/calendario/i);
  });

  test('ritorno: una corsa che resta cambia fermate', () => {
    const m = nonPlausibile(base(), con((g) => { g.ritorno[1].fermate.splice(4, 1); }), OGGI);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/14:10.*fermate/i);
  });

  test('più regole insieme: un motivo per ciascuna', () => {
    const m = nonPlausibile(base(), con((g) => { g.andata.fermate.pop(); g.andata.fermate[0].orario = '08:00'; }), OGGI);
    expect(m).toHaveLength(2);
  });
});

test('riassunto: una riga per corsa, con partenza, fermate, giorni e periodo', () => {
  const righe = riassunto(base()).split('\n');
  expect(righe).toHaveLength(4);
  expect(righe[0]).toMatch(/^andata .* 07:10: 13 fermate, \d+ giorni dal \d{8} al \d{8}$/);
  expect(righe[1]).toMatch(/^ritorno .* 13:10: /);
});

describe('intestazioniPer', () => {
  test('il token va solo all\'API di GitHub, mai agli altri indirizzi', () => {
    expect(intestazioniPer('https://api.github.com/repos/x/y/contents', 'T')).toEqual({ 'User-Agent': 'bus-cg4', Authorization: 'Bearer T' });
    expect(intestazioniPer('https://raw.githubusercontent.com/x/y/main/a.zip', 'T')).toEqual({ 'User-Agent': 'bus-cg4' });
    expect(intestazioniPer('https://api.github.com.esempio.it/x', 'T')).toEqual({ 'User-Agent': 'bus-cg4' });
  });
  test('senza token (in locale): nessuna autorizzazione', () => {
    expect(intestazioniPer('https://api.github.com/repos/x/y/contents', undefined)).toEqual({ 'User-Agent': 'bus-cg4' });
    expect(intestazioniPer('https://api.github.com/repos/x/y/contents', '')).toEqual({ 'User-Agent': 'bus-cg4' });
  });
});
