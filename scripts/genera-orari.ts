// Genera src/logica/orari.json dal GTFS pubblico della rete UdR 4 (repo GitHub astral-spa/UDR4).
// Uso: npx tsx scripts/genera-orari.ts [AAAAMMGG]  (la data serve a scegliere un GTFS che entra in vigore dopo oggi)
// Va rilanciato (e l'app ricompilata) quando Astral pubblica un GTFS nuovo che cambia la corsa.
import AdmZip from 'adm-zip';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { oraRoma } from '../src/logica/ora';
import { Fermata, Orari } from '../src/logica/tipi';

const REPO = 'astral-spa/UDR4';
const TRIP = 'Csgf4_A_SCOL_LU_VE_001'; // dal GTFS del 14/12/2026
// La stessa corsa nei GTFS precedenti: il tempo reale potrebbe usare ancora questi id.
const ALTRI_TRIP = ['Csgf4_SCOL_LU_VE_001'];
const LINEA = 'Castel Gandolfo 4';

// Nomi brevi per lo schermo del telefono (il GTFS ha nomi lunghi con comune e numero civico).
const NOMI_BREVI: Record<string, string> = {
  'Csgf1-001': 'Piazzale Sandro Pertini (capolinea)',
  'Csgf1-003': 'Via Ercolano / Via del Fosso',
  'Csgf3-004': 'Via Ercolano / Via Ugo La Malfa',
  'LA1-027': 'Via Riccardo Lombardi (Cecchina)',
  'Albn1-004_B': 'Via Olivella 90',
  'Albn3-011_B': 'Via Colonnelle / Vicolo M. Di',
  'Csgf4-007': 'Via Colonnelle / Via Vaglia',
  'Albn1_sc_m-010_B': 'Via Colonnelle 26',
  'Csgf4-009': 'Via Nettunense / Via dei Ceraseti',
  'Csgf4-010': 'Via Nettunense (La Nave)',
  'Csgf4-011': 'Via Appia Nuova (Chiosco)',
  'CmpnS_1-021': 'Liceo V. Volterra',
  'MrnoLS_A-012_B': 'Via Romana (Liceo Amari Mercuri)',
};

type Riga = Record<string, string>;

function csv(testo: string): Riga[] {
  const righe = testo.replace(/^﻿/, '').split(/\r?\n/).filter((r) => r.length > 0);
  const campi = (r: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < r.length; i++) {
      const c = r[i];
      if (q) {
        if (c === '"' && r[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  };
  const testa = campi(righe[0]);
  return righe.slice(1).map((r) => Object.fromEntries(campi(r).map((v, i) => [testa[i], v])));
}

async function scarica(url: string): Promise<Buffer> {
  const r = await fetch(url, { headers: { 'User-Agent': 'bus-cg4' } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

const leggi = (zip: AdmZip, nome: string) => csv(zip.readAsText(nome, 'utf8'));

async function main() {
  const arg = process.argv[2];
  if (arg && !/^\d{8}$/.test(arg)) throw new Error(`Data non valida: ${arg} (serve AAAAMMGG)`);
  const oggi = arg ?? oraRoma(new Date()).data;
  const elenco = JSON.parse((await scarica(`https://api.github.com/repos/${REPO}/contents`)).toString()) as {
    name: string; download_url: string;
  }[];
  const candidati: { nome: string; zip: AdmZip; inizio: string }[] = [];
  for (const f of elenco.filter((x) => x.name.endsWith('.zip'))) {
    const zip = new AdmZip(await scarica(f.download_url));
    const inizio = leggi(zip, 'calendar.txt').map((c) => c.start_date).sort()[0];
    candidati.push({ nome: f.name, zip, inizio });
  }
  // Il GTFS in vigore: inizio più recente non nel futuro; a parità, il nome più lungo (l'ultima correzione).
  const validi = candidati.filter((c) => c.inizio <= oggi);
  const scelta = (validi.length ? validi : candidati).sort(
    (a, b) => b.inizio.localeCompare(a.inizio) || b.nome.length - a.nome.length,
  )[0];
  const { zip } = scelta;

  const trip = leggi(zip, 'trips.txt').find((t) => t.trip_id === TRIP);
  if (!trip) throw new Error(`Corsa ${TRIP} non trovata in ${scelta.nome}`);
  const fermateGtfs = new Map(leggi(zip, 'stops.txt').map((s) => [s.stop_id, s]));
  const fermate: Fermata[] = leggi(zip, 'stop_times.txt')
    .filter((s) => s.trip_id === TRIP)
    .sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence))
    .map((s, indice) => {
      const nome = fermateGtfs.get(s.stop_id)?.stop_name ?? s.stop_id;
      return { indice, stopId: s.stop_id, nome, nomeBreve: NOMI_BREVI[s.stop_id] ?? nome, orario: s.departure_time.slice(0, 5) };
    });

  // Giorni attivi: calendar.txt (giorni della settimana nel periodo) più le eccezioni di calendar_dates.txt.
  const cal = leggi(zip, 'calendar.txt').find((c) => c.service_id === trip.service_id);
  const eccezioni = leggi(zip, 'calendar_dates.txt').filter((c) => c.service_id === trip.service_id);
  const giorni = new Set<string>();
  const nomiGiorni = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  let dal = cal?.start_date ?? eccezioni.map((e) => e.date).sort()[0];
  let al = cal?.end_date ?? eccezioni.map((e) => e.date).sort().at(-1)!;
  if (cal) {
    const d = new Date(Date.UTC(+dal.slice(0, 4), +dal.slice(4, 6) - 1, +dal.slice(6), 12));
    for (;;) {
      const s = d.toISOString().slice(0, 10).replace(/-/g, '');
      if (s > al) break;
      if (cal[nomiGiorni[d.getUTCDay()]] === '1') giorni.add(s);
      d.setUTCDate(d.getUTCDate() + 1);
    }
  }
  for (const e of eccezioni) {
    if (e.exception_type === '1') giorni.add(e.date);
    if (e.exception_type === '2') giorni.delete(e.date);
    if (e.date < dal) dal = e.date;
    if (e.date > al) al = e.date;
  }

  const orari: Orari = {
    tripId: TRIP,
    altriTripId: ALTRI_TRIP,
    linea: LINEA,
    fermate,
    giorni: [...giorni].sort(),
    periodo: { dal, al },
    fonte: `${REPO}/${scelta.nome}`,
    generato: new Date().toISOString(),
  };
  writeFileSync(join(__dirname, '..', 'src', 'logica', 'orari.json'), JSON.stringify(orari, null, 2) + '\n');
  console.log(`${scelta.nome}: ${fermate.length} fermate, ${orari.giorni.length} giorni dal ${dal} al ${al}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
