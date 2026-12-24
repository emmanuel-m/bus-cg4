import { Foto } from '../eventi';
import orariJson from '../orari.json';
import orariRitornoJson from '../orari-ritorno.json';
import { aggiornaCsv, formattaRiga, intestazioneCsv, rigaGiornaliera } from '../riepilogo';
import { CorsaRT } from '../tempoReale';
import { Orari } from '../tipi';

const orari = orariJson as Orari;
const ora = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00+01:00`).toISOString();
const corsa = (x: Partial<CorsaRT>): CorsaRT => ({
  trip: orari.tripId, stato: 'IN_SERVICE', ritardoSec: 0, prossima: 0, percentuale: 0,
  segnale: null, soppresse: [], targa: 'X', ...x,
});
const ok = (hhmm: string, c: CorsaRT | null): Foto => ({ ora: ora(hhmm), esito: 'ok', corsa: c });

const viaggio: Foto[] = [
  ok('06:58', corsa({ stato: 'PENDING', prossima: null })),
  ok('07:02', corsa({ prossima: 1, ritardoSec: -480 })),
  ok('07:24', corsa({ prossima: 7, ritardoSec: -600 })),
  ok('07:25', corsa({ prossima: 7, ritardoSec: -540 })),
  ok('07:40', corsa({ prossima: 9, ritardoSec: 90 })),
  ok('08:20', null),
];

test('riga di un giorno con partenza anticipata', () => {
  const r = rigaGiornaliera(viaggio, orari, '20261203');
  expect(r).toMatchObject({
    data: '20261203', corsaNelCalendario: true, partito: 'si', partenzaOsservata: '07:02',
    anticipoPartenzaMin: 8, ritardoPartenzaMin: -8, ritardoMaxMin: 1.5, anticipoMaxMin: 10, fotoRiuscite: 6,
  });
  expect(r.ritardiFermate[7]).toBe(-9);
  expect(r.ritardiFermate[1]).toBe(-8);
  expect(r.ritardiFermate[0]).toBeNull();
  expect(r.ritardiFermate).toHaveLength(13);
});

test('formattazione: virgola decimale, vuoto per i dati mancanti', () => {
  const testo = formattaRiga(rigaGiornaliera(viaggio, orari, '20261203'));
  expect(testo.startsWith('2026-12-03;si;si;07:02;8,0;-8,0;;-8,0;')).toBe(true);
});

test('giorno senza foto riuscite: partito sconosciuto', () => {
  const foto: Foto[] = [{ ora: ora('07:00'), esito: 'errore', errore: 'x', corsa: null }];
  expect(rigaGiornaliera(foto, orari, '20261203')).toMatchObject({ partito: 'sconosciuto', fotoRiuscite: 0 });
});

test('intestazione con 13 colonne di fermata', () => {
  const h = intestazioneCsv(orari).split(';');
  expect(h.filter((c) => c.startsWith('ritardo_fermata_'))).toHaveLength(13);
  expect(h[0]).toBe('data');
});

test('aggiornare due volte lo stesso giorno lascia una sola riga, in ordine di data', () => {
  const r = rigaGiornaliera(viaggio, orari, '20261203');
  const ieri = { ...r, data: '20261202' };
  let csv = aggiornaCsv('', r, orari);
  csv = aggiornaCsv(csv, r, orari);
  csv = aggiornaCsv(csv, ieri, orari);
  const righe = csv.trim().split('\n');
  expect(righe).toHaveLength(3);
  expect(righe[1].startsWith('2026-12-02')).toBe(true);
  expect(righe[2].startsWith('2026-12-03')).toBe(true);
});

describe('più corse al giorno (ritorno)', () => {
  const orariRitorno = (orariRitornoJson as Orari[])[1];
  const oraR = (hhmm: string) => new Date(`2026-12-14T${hhmm}:00+01:00`).toISOString();
  const corsaR = (x: Partial<CorsaRT>): CorsaRT => corsa({ trip: orariRitorno.tripId, ...x });

  test('nessuna foto in viaggio: partito non_visto, senza nota sull\'ora di inizio', () => {
    const foto: Foto[] = [
      { ora: oraR('14:00'), esito: 'ok', corsa: corsaR({ stato: 'PENDING', prossima: null }) },
      { ora: oraR('14:15'), esito: 'ok', corsa: corsaR({ stato: 'PENDING', prossima: null }) },
    ];
    const r = rigaGiornaliera(foto, orariRitorno, '20261214', { corsa: '14:10', senzaPartenza: 'non_visto' });
    expect(r).toMatchObject({ corsa: '14:10', partito: 'non_visto' });
    expect(r.ritardiFermate).toHaveLength(20);
    expect(r.note).not.toContain('controllo iniziato');
  });

  test('una riga per corsa, colonna corsa dopo data; riscrivere una corsa lascia l\'altra', () => {
    const foto: Foto[] = [{ ora: oraR('13:12'), esito: 'ok', corsa: corsaR({ prossima: 1, ritardoSec: 60 }) }];
    const r1310 = rigaGiornaliera(foto, orariRitorno, '20261214', { corsa: '13:10', senzaPartenza: 'non_visto' });
    const r1410 = rigaGiornaliera([], orariRitorno, '20261214', { corsa: '14:10', senzaPartenza: 'non_visto' });
    let csv = aggiornaCsv('', [r1410, r1310], orariRitorno);
    const righe = csv.trim().split('\n');
    expect(righe[0].startsWith('data;corsa;corsa_nel_calendario;partito;')).toBe(true);
    expect(righe[0]).toContain(';ritardo_fermata_19;');
    expect(righe).toHaveLength(3);
    expect(righe[1].startsWith('2026-12-14;13:10;si;si;13:12;')).toBe(true);
    expect(righe[2].startsWith('2026-12-14;14:10;si;sconosciuto;')).toBe(true);

    csv = aggiornaCsv(csv, { ...r1410, partito: 'non_visto' }, orariRitorno);
    const dopo = csv.trim().split('\n');
    expect(dopo).toHaveLength(3);
    expect(dopo[1]).toBe(righe[1]);
    expect(dopo[2].startsWith('2026-12-14;14:10;si;non_visto;')).toBe(true);
  });
});

test('bus visto già oltre le prime fermate: nessuna partenza osservata, lo dice la nota', () => {
  const foto = [ok('07:05', corsa({ stato: 'PENDING', prossima: null })), ok('07:12', corsa({ prossima: 3, ritardoSec: -279 })), ok('07:30', null)];
  const r = rigaGiornaliera(foto, orari, '20261203');
  expect(r).toMatchObject({ partito: 'si', partenzaOsservata: null, anticipoPartenzaMin: null, ritardoPartenzaMin: -4.6 });
  expect(r.note).toContain('visto in viaggio alle 07:12 verso la fermata 3');
  expect(formattaRiga(r).split(';').slice(2, 6)).toEqual(['si', '', '', '-4,6']);
});

test('bus visto alla prima fermata: la partenza osservata resta', () => {
  const r = rigaGiornaliera([ok('07:12', corsa({ prossima: 1, ritardoSec: 100 }))], orari, '20261203');
  expect(r).toMatchObject({ partenzaOsservata: '07:12', anticipoPartenzaMin: -2 });
  expect(r.note).not.toContain('visto in viaggio');
});
