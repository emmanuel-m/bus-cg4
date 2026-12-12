// Gli altri test usano gli orari congelati del 3/12 (test/fixtures/orari-20261203.json, vedi package.json):
// questo controlla il file vero che va nell'app e nel controllo.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Orari } from '../tipi';

const orari = JSON.parse(readFileSync(join(__dirname, '..', 'orari.json'), 'utf8')) as Orari;

test('orari in vigore: corsa, id vecchi, fermate in ordine e giorni', () => {
  expect(orari.tripId).toMatch(/^Csgf4_/);
  expect(Array.isArray(orari.altriTripId)).toBe(true);
  expect(orari.altriTripId).not.toContain(orari.tripId);
  expect(orari.fermate.length).toBeGreaterThan(5);
  orari.fermate.forEach((f, i) => {
    expect(f.indice).toBe(i);
    expect(f.orario).toMatch(/^\d\d:\d\d$/);
    if (i > 0) expect(f.orario >= orari.fermate[i - 1].orario).toBe(true);
  });
  expect(orari.giorni.length).toBeGreaterThan(0);
  expect([...orari.giorni].sort()).toEqual(orari.giorni);
});

test('orari del ritorno in vigore: corse in ordine, fermate in ordine, stesso numero di fermate', () => {
  const ritorno = JSON.parse(readFileSync(join(__dirname, '..', 'orari-ritorno.json'), 'utf8')) as Orari[];
  expect(ritorno.length).toBeGreaterThan(0);
  const partenze = ritorno.map((o) => o.fermate[0].orario);
  expect([...partenze].sort()).toEqual(partenze);
  for (const o of ritorno) {
    expect(o.tripId).toMatch(/^Csgf4_/);
    expect(o.fermate.length).toBe(ritorno[0].fermate.length);
    o.fermate.forEach((f, i) => {
      expect(f.indice).toBe(i);
      expect(f.orario).toMatch(/^\d\d:\d\d$/);
      if (i > 0) expect(f.orario >= o.fermate[i - 1].orario).toBe(true);
    });
    expect(o.giorni.length).toBeGreaterThan(0);
  }
});
