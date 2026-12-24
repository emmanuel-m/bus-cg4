// Giro del pomeriggio: tutte le corse del ritorno del giorno (orari congelati del 14/12, vedi package.json).
import fixtureAttesa from '../../test/fixtures/corse-ritorno-attesa.json';
import fixtureInViaggio from '../../test/fixtures/corse-ritorno-in-viaggio.json';
import { EventoPush } from '../../src/logica/eventi';
import { DipendenzeRitorno, eseguiRitorno } from '../ritorno';

type Scena = (hhmm: string) => unknown; // risposta del servizio a una certa ora (Roma)
type Inviato = { corsa: string | null; eventi: EventoPush[] };

function finto(inizio: string, scena: Scena, file: Record<string, string> = {}) {
  let t = new Date(inizio).getTime();
  const inviati: Inviato[] = [];
  const commit: string[] = [];
  const hhmm = () => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const dip: DipendenzeRitorno = {
    ora: () => new Date(t),
    dormi: async (ms) => { t += ms; },
    scarica: async () => {
      const r = scena(hhmm());
      if (r instanceof Error) throw r;
      return r;
    },
    invia: async (eventi, corsa) => { inviati.push({ corsa, eventi }); },
    salva: async (p, testo) => { file[p] = testo; },
    leggi: async (p) => file[p] ?? null,
    commit: async (m) => { commit.push(m); },
  };
  const tipi = (corsa: string | null) => inviati.filter((i) => i.corsa === corsa).flatMap((i) => i.eventi.map((e) => e.tipo));
  return { dip, inviati, tipi, commit, file, adesso: () => new Date(t) };
}

const T1310 = 'Csgf4_R_SCOL_LU_VE_001';
const T1410 = 'Csgf4_R_SCOL_LU_VE_002';
const T1535 = 'Csgf4_R_SCOL_LUN_VEN_001';
const corsa = (trip: string, x: Record<string, unknown> = {}) => ({ trip, stato: 'IN_SERVICE', ritardo: 0, prossima: 2, ...x });
const attesa = (trip: string) => corsa(trip, { stato: 'PENDING', prossima: null });
const risp = (...corse: unknown[]) => ({ aggiornato: '2026-12-15T12:00:00Z', corse });

// Pomeriggio normale: ogni corsa in attesa prima della partenza, in viaggio da un minuto o due dopo, sparisce all'arrivo.
const normale: Scena = (h) => {
  const c: unknown[] = [];
  if (h < '13:11') c.push(attesa(T1310)); else if (h < '14:00') c.push(corsa(T1310, { prossima: 5, ritardo: 60 }));
  if (h < '14:12') c.push(attesa(T1410)); else if (h < '15:05') c.push(corsa(T1410, { prossima: 8, ritardo: 120 }));
  if (h < '15:36') c.push(attesa(T1535)); else if (h < '16:45') c.push(corsa(T1535, { prossima: 3 }));
  return risp(...c);
};

const righeCsv = (f: ReturnType<typeof finto>) => f.file['ritardi-cg4-ritorno.csv'].trim().split('\n');

test('martedì: segue la 13:10 e la 14:10, una riga per corsa, non aspetta la 15:35', async () => {
  const f = finto('2026-12-15T13:00:00+01:00', normale);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  expect(f.tipi('13:10')).toContain('partito');
  expect(f.tipi('14:10')).toContain('partito');
  expect(f.tipi('15:35')).toEqual([]);
  expect(f.file['ritardi-cg4-ritorno.csv'].startsWith('﻿data;corsa;')).toBe(true);
  const righe = righeCsv(f);
  expect(righe).toHaveLength(3);
  expect(righe[1].startsWith('2026-12-15;13:10;si;si;;;')).toBe(true);
  expect(righe[2].startsWith('2026-12-15;14:10;si;si;;;')).toBe(true);
  expect(f.file['log/20261215-ritorno.fine']).toBeDefined();
  expect(f.commit.at(-1)).toBe('Ritardi CG4 ritorno 20261215: fine corse');
  // finisce poco dopo la chiusura della 14:10 (3 letture senza la corsa dalle 15:05), molto prima della 15:35
  expect(f.adesso().getTime()).toBeLessThan(new Date('2026-12-15T15:10:00+01:00').getTime());
});

test('lunedì: tre corse, tre righe', async () => {
  const f = finto('2026-12-14T13:00:00+01:00', normale);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  const righe = righeCsv(f);
  expect(righe.map((r) => r.slice(0, 16))).toEqual(['data;corsa;corsa', '2026-12-14;13:10', '2026-12-14;14:10', '2026-12-14;15:35']);
  expect(f.tipi('15:35')).toContain('partito');
});

test('13:10 sempre in attesa: un solo «non partito» alle 13:25 (15 min, R036), riga non_visto, chiusa alle 14:55', async () => {
  const scena: Scena = (h) => (h < '14:00' ? risp(attesa(T1310), attesa(T1410)) : normale(h));
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  expect(f.tipi('13:10')).toEqual(['non-partito']);
  const np = f.inviati.find((i) => i.corsa === '13:10')!.eventi[0];
  expect(np).toEqual({ tipo: 'non-partito', alle: '13:25' });
  expect(righeCsv(f)[1].startsWith('2026-12-15;13:10;si;non_visto;;')).toBe(true);
  // la finestra della 13:10 finisce all'arrivo (13:55) + 60: il giro non finisce prima delle 14:55
  expect(f.adesso().getTime()).toBeGreaterThanOrEqual(new Date('2026-12-15T14:55:00+01:00').getTime());
});

test('13:10 vista in viaggio solo alle 13:23 (come dal 14 al 18/12): niente «non partito»', async () => {
  const scena: Scena = (h) => {
    const c: unknown[] = [];
    if (h < '13:23') c.push(attesa(T1310)); else if (h < '14:00') c.push(corsa(T1310, { prossima: 3, ritardo: -200 }));
    if (h < '14:12') c.push(attesa(T1410)); else if (h < '15:05') c.push(corsa(T1410, { prossima: 8 }));
    return risp(...c);
  };
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  expect(f.tipi('13:10')).not.toContain('non-partito');
  expect(f.tipi('13:10')).toContain('partito');
});

test('13:10 in forte ritardo mentre parte la 14:10: eventi separati per corsa', async () => {
  const scena: Scena = (h) => {
    const c: unknown[] = [];
    if (h < '13:11') c.push(attesa(T1310)); else if (h < '14:40') c.push(corsa(T1310, { prossima: 4, ritardo: 3600 }));
    if (h < '14:12') c.push(attesa(T1410)); else if (h < '15:05') c.push(corsa(T1410, { prossima: 1, ritardo: 0 }));
    return risp(...c);
  };
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  expect(f.tipi('13:10')).toEqual(['partito', 'posizione']); // visto già in viaggio: il ritardo lo dice «partito»
  expect(f.tipi('14:10')).toEqual(['partito', 'posizione']);
  const p1410 = f.inviati.find((i) => i.corsa === '14:10')!.eventi[0];
  expect(p1410).toMatchObject({ tipo: 'partito', alle: '14:12', ritardoSec: 0 });
  const righe = righeCsv(f);
  expect(righe[1]).toContain('2026-12-15;13:10;si;si;;;');
  expect(righe[2]).toContain('2026-12-15;14:10;si;si;14:12;');
});

test('servizio giù: uno solo per giro, senza corsa', async () => {
  const scena: Scena = (h) => (h >= '13:05' && h < '13:20' ? new Error('HTTP 503') : normale(h));
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  expect(f.tipi(null)).toEqual(['servizio-giu']);
  expect(f.inviati.flatMap((i) => i.eventi).filter((e) => e.tipo === 'servizio-giu')).toHaveLength(1);
  expect(f.file['log/20261215-ritorno.jsonl']).toContain('"esito":"errore"');
});

test('ripartito a metà pomeriggio: non rimanda le notifiche già inviate, una riga per corsa', async () => {
  const f = finto('2026-12-15T13:00:00+01:00', normale);
  await eseguiRitorno(f.dip);
  const log = f.file['log/20261215-ritorno.jsonl'];
  const fino1330 = log.split('\n').filter((l) => l && new Date(JSON.parse(l).ora) < new Date('2026-12-15T13:30:00+01:00')).join('\n') + '\n';
  const g = finto('2026-12-15T13:30:00+01:00', normale, { 'log/20261215-ritorno.jsonl': fino1330 });
  expect(await eseguiRitorno(g.dip)).toBe('finito');
  expect(g.tipi('13:10')).toEqual([]);
  expect(g.tipi('14:10')).toContain('partito');
  expect(righeCsv(g)).toHaveLength(3);
});

test('avviato alle 12:00 (riga cron dell\'altra stagione): esce subito', async () => {
  const f = finto('2026-12-15T12:00:00+01:00', normale);
  expect(await eseguiRitorno(f.dip)).toBe('fuori-orario');
  expect(f.adesso().toISOString()).toBe(new Date('2026-12-15T12:00:00+01:00').toISOString());
  expect(Object.keys(f.file)).toEqual([]);
});

test('giorno senza corse del ritorno e giro già fatto', async () => {
  expect(await eseguiRitorno(finto('2026-12-26T13:00:00+01:00', normale).dip)).toBe('nessuna-corsa');
  const f = finto('2026-12-15T13:00:00+01:00', normale, { 'log/20261215-ritorno.fine': 'x' });
  expect(await eseguiRitorno(f.dip)).toBe('gia-fatto');
});

test('prova: tre letture in log/prova-ritorno.jsonl, niente notifiche', async () => {
  const f = finto('2026-12-12T10:00:00+01:00', normale);
  expect(await eseguiRitorno(f.dip, { prova: true })).toBe('finito');
  expect(f.file['log/prova-ritorno.jsonl'].trim().split('\n')).toHaveLength(3);
  expect(f.inviati).toEqual([]);
});

test('la riga del CSV non conta la lettura che chiude la finestra', async () => {
  // 13:10 sempre in attesa: la finestra va dalle 13:00 alle 14:55 escluse; letture dalle 13:00 alle 14:54 = 115
  const scena: Scena = (h) => (h < '14:00' ? risp(attesa(T1310), attesa(T1410)) : normale(h));
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  await eseguiRitorno(f.dip);
  const riga1310 = righeCsv(f)[1].split(';');
  const fotoRiuscite = riga1310[riga1310.length - 2];
  expect(fotoRiuscite).toBe('115');
});

// Risposte originali del servizio (solo le voci della CG4), salvate quando cambia lo stato di una corsa CG4.
const grezze = (f: ReturnType<typeof finto>, p = 'log/20261215-ritorno-grezzo.jsonl') =>
  (f.file[p] ?? '').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { ora: string; risposta: { aggiornato: string; corse: { trip: string; stato: string }[] } });
const altraLinea = { trip: 'Albn1_SCOL_LU_SA_002', linea: 'UdR4Schiaffini_Albn1', stato: 'IN_SERVICE', targa: 'XX000XX' };

test('salva la risposta originale, solo CG4, a ogni cambio di stato di una corsa', async () => {
  const f = finto('2026-12-15T13:00:00+01:00', (h) => {
    const r = normale(h) as { aggiornato: string; corse: unknown[] };
    return { ...r, corse: [altraLinea, ...r.corse] };
  });
  await eseguiRitorno(f.dip);
  const g = grezze(f);
  // 13:00 tutte in attesa, 13:11 la 13:10 parte, 14:00 sparisce, 14:12 parte la 14:10, 15:05 sparisce
  expect(g.map((x) => new Date(x.ora).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })))
    .toEqual(['13:00', '13:11', '14:00', '14:12', '15:05']);
  expect(g.every((x) => x.risposta.corse.every((c) => c.trip.startsWith('Csgf4')))).toBe(true);
  expect(g[0].risposta.aggiornato).toBe('2026-12-15T12:00:00Z');
  expect(g[1].risposta.corse.find((c) => c.trip === T1310)!.stato).toBe('IN_SERVICE');
  expect(f.commit.at(-1)).toBe('Ritardi CG4 ritorno 20261215: fine corse');
});

test('le letture non riuscite non si salvano; alla ripartenza non ripete lo stato già salvato', async () => {
  const scena: Scena = (h) => (h >= '13:20' && h < '13:25' ? new Error('giù') : normale(h));
  const f = finto('2026-12-15T13:00:00+01:00', scena);
  await eseguiRitorno(f.dip);
  expect(grezze(f)).toHaveLength(5);
  const log = f.file['log/20261215-ritorno.jsonl'];
  const prima = (l: string) => l && new Date(JSON.parse(l).ora) < new Date('2026-12-15T13:30:00+01:00');
  const grezzo = f.file['log/20261215-ritorno-grezzo.jsonl'].split('\n').filter(prima).join('\n') + '\n';
  const g = finto('2026-12-15T13:30:00+01:00', normale, {
    'log/20261215-ritorno.jsonl': log.split('\n').filter(prima).join('\n') + '\n',
    'log/20261215-ritorno-grezzo.jsonl': grezzo,
  });
  await eseguiRitorno(g.dip);
  expect(grezze(g)).toHaveLength(5);
});

test('prova: salva anche le tre risposte originali', async () => {
  const f = finto('2026-12-12T10:00:00+01:00', normale);
  await eseguiRitorno(f.dip, { prova: true });
  expect(grezze(f, 'log/prova-ritorno-grezzo.jsonl')).toHaveLength(3);
});

// Risposte vere del tempo reale, salvate dal controllo il 22/12/2026 (R042) e tenute in test/fixtures: la prima corsa
// in attesa alle 12:57 e in viaggio alle 13:14, già oltre la fermata 2 e senza orari alle fermate.
test('risposte vere del ritorno: «partito» quando la corsa compare in viaggio, nessun «non visto partire»', async () => {
  const f = finto('2026-12-22T12:57:00+01:00', (h) => (h < '13:14' ? fixtureAttesa : h < '14:00' ? fixtureInViaggio : risp()));
  expect(await eseguiRitorno(f.dip)).toBe('finito');
  // La stessa risposta ripetuta per 45 minuti fa nascere anche «ritardo» e «posizione»: qui conta solo la partenza.
  expect(f.tipi('13:10')[0]).toBe('partito');
  expect(f.tipi('13:10')).not.toContain('non-partito');
  const riga = righeCsv(f)[1];
  expect(riga.startsWith('2026-12-22;13:10;si;si;;;')).toBe(true);
  expect(riga).toContain('visto in viaggio alle 13:14 verso la fermata');
  const salvate = grezze(f, 'log/20261222-ritorno-grezzo.jsonl');
  expect(salvate[0].risposta).toEqual(fixtureAttesa);
  expect(salvate[1].risposta).toEqual(fixtureInViaggio);
});
