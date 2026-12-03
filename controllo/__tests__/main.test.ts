import { EventoPush } from '../../src/logica/eventi';
import { Dipendenze, eseguiControllo } from '../controllo';

type Scena = (hhmm: string) => unknown; // risposta del servizio a una certa ora (Roma)

function finto(inizio: string, scena: Scena, file: Record<string, string> = {}) {
  let t = new Date(inizio).getTime();
  const inviati: EventoPush[][] = [];
  const commit: string[] = [];
  const hhmm = () => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const dip: Dipendenze = {
    ora: () => new Date(t),
    dormi: async (ms) => { t += ms; },
    scarica: async () => {
      const r = scena(hhmm());
      if (r instanceof Error) throw r;
      return r;
    },
    invia: async (e) => { inviati.push(e); },
    salva: async (p, testo) => { file[p] = testo; },
    leggi: async (p) => file[p] ?? null,
    commit: async (m) => { commit.push(m); },
  };
  return { dip, inviati, commit, file, adesso: () => new Date(t) };
}

const corsa = (x: Record<string, unknown>) => ({ trip: 'Csgf4_SCOL_LU_VE_001', stato: 'IN_SERVICE', ritardo: 0, prossima: 0, ...x });
const risp = (...corse: unknown[]) => ({ aggiornato: '2026-12-03T06:00:00Z', corse });

// PENDING fino alle 07:05, in viaggio fino alle 08:15, poi sparisce.
const mattina: Scena = (h) =>
  h < '07:05' ? risp(corsa({ stato: 'PENDING', prossima: null })) : h < '08:15' ? risp(corsa({ prossima: 5, ritardo: 120 })) : risp();

test('partito alle 06:20: aspetta le 06:40, registra la mattina e finisce', async () => {
  const f = finto('2026-12-03T06:20:00+01:00', mattina);
  expect(await eseguiControllo(f.dip)).toBe('finito');
  const righe = f.file['log/20261203.jsonl'].trim().split('\n').map((l) => JSON.parse(l));
  expect(new Date(righe[0].ora).toISOString()).toBe(new Date('2026-12-03T06:40:00+01:00').toISOString());
  expect(f.file['log/20261203.fine']).toBeDefined();
  expect(f.file['ritardi-cg4.csv'].startsWith('﻿data;')).toBe(true);
  expect(f.file['ritardi-cg4.csv'].trim().split('\n')).toHaveLength(2);
  expect(f.inviati.flat().map((e) => e.tipo)).toEqual(['partito', 'posizione']);
  expect(f.commit.length).toBeGreaterThan(1);
});

test('giorno senza corsa: non fa niente', async () => {
  const f = finto('2026-12-05T06:35:00+01:00', mattina);
  expect(await eseguiControllo(f.dip)).toBe('nessuna-corsa');
  expect(Object.keys(f.file)).toEqual([]);
});

test('secondo avvio nello stesso giorno (doppio cron col cambio d\'ora): già fatto', async () => {
  const f = finto('2026-12-03T07:35:00+01:00', mattina, { 'log/20261203.fine': 'x' });
  expect(await eseguiControllo(f.dip)).toBe('gia-fatto');
});

test('corsa che non finisce mai: si ferma alle 09:30', async () => {
  const f = finto('2026-12-03T06:35:00+01:00', () => risp(corsa({ prossima: 3 })));
  expect(await eseguiControllo(f.dip)).toBe('finito');
  expect(f.adesso().getTime()).toBeLessThanOrEqual(new Date('2026-12-03T09:31:00+01:00').getTime());
});

test('ripartito a metà mattina dopo un crash: non rimanda le notifiche già inviate', async () => {
  const f = finto('2026-12-03T06:20:00+01:00', mattina);
  await eseguiControllo(f.dip);
  const log = f.file['log/20261203.jsonl'];
  const meta = log.split('\n').slice(0, 40).join('\n') + '\n'; // fino alle 07:19 circa
  const g = finto('2026-12-03T07:20:00+01:00', mattina, { 'log/20261203.jsonl': meta });
  await eseguiControllo(g.dip);
  expect(g.inviati.flat().map((e) => e.tipo)).not.toContain('partito');
});

test("con l'ora legale (aprile) la finestra è in ora di Roma", async () => {
  const f = finto('2027-04-01T06:20:00+02:00', mattina);
  await eseguiControllo(f.dip);
  const prima = JSON.parse(f.file['log/20270401.jsonl'].split('\n')[0]);
  expect(new Date(prima.ora).toISOString()).toBe(new Date('2027-04-01T06:40:00+02:00').toISOString());
});

test('errori del servizio: registrati nel log, il controllo continua', async () => {
  const f = finto('2026-12-03T06:35:00+01:00', (h) => (h < '07:00' ? new Error('HTTP 503') : mattina(h)));
  expect(await eseguiControllo(f.dip)).toBe('finito');
  expect(f.file['log/20261203.jsonl']).toContain('"esito":"errore"');
  expect(f.inviati.flat().map((e) => e.tipo)).toContain('servizio-giu');
});

test("avviato alle 05:35 (riga cron dell'ora legale, in inverno): esce subito senza aspettare", async () => {
  const f = finto('2026-12-03T05:35:00+01:00', mattina);
  expect(await eseguiControllo(f.dip)).toBe('fuori-orario');
  expect(f.adesso().toISOString()).toBe(new Date('2026-12-03T05:35:00+01:00').toISOString());
  expect(Object.keys(f.file)).toEqual([]);
});

test('una sola risposta vuota a metà viaggio non chiude la corsa', async () => {
  const f = finto('2026-12-03T06:35:00+01:00', (h) => (h === '07:30' ? risp() : mattina(h)));
  expect(await eseguiControllo(f.dip)).toBe('finito');
  const ore = f.file['log/20261203.jsonl'].trim().split('\n').map((l) => JSON.parse(l).ora as string);
  expect(new Date(ore[ore.length - 1]).getTime()).toBeGreaterThanOrEqual(new Date('2026-12-03T08:15:00+01:00').getTime());
});

test('un commit che non riesce a metà mattina non ferma il controllo', async () => {
  const f = finto('2026-12-03T06:35:00+01:00', mattina);
  let volte = 0;
  const commit = f.dip.commit;
  f.dip.commit = async (m) => {
    if (++volte === 1) throw new Error('git pull --rebase: conflitto');
    return commit(m);
  };
  expect(await eseguiControllo(f.dip)).toBe('finito');
  expect(f.file['log/20261203.fine']).toBeDefined();
  expect(f.commit.at(-1)).toContain('fine corsa');
});
