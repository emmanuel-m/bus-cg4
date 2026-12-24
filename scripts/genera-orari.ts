// Genera src/logica/orari.json (andata) e src/logica/orari-ritorno.json (corse del ritorno) dal GTFS pubblico della rete UdR 4 (repo GitHub astral-spa/UDR4).
// Uso: npx tsx scripts/genera-orari.ts [AAAAMMGG] [--sentinella]
//   AAAAMMGG: sceglie il GTFS in vigore quel giorno (per preparare gli orari prima che entrino in vigore).
//   --sentinella: come lo lancia ogni notte .github/workflows/orari.yml (R043). Se gli orari cambiano in modo non
//     plausibile non scrive nulla ed esce con errore; guarda anche i GTFS con inizio futuro e prepara i preavvisi.
// I file si riscrivono solo se gli orari cambiano davvero (non per la sola data di generazione o il nome del GTFS).
// Dopo un cambio l'app va ricompilata.
import AdmZip from 'adm-zip';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { oraRoma } from '../src/logica/ora';
import { Fermata, Orari } from '../src/logica/tipi';
import { Generati, intestazioniPer, nonPlausibile, riassunto, stessiOrari } from './orari-confronto';

const REPO = 'astral-spa/UDR4';
const TRIP = 'Csgf4_A_SCOL_LU_VE_001'; // dal GTFS del 14/12/2026
// La stessa corsa nei GTFS precedenti: il tempo reale potrebbe usare ancora questi id.
const ALTRI_TRIP = ['Csgf4_SCOL_LU_VE_001'];
const LINEA = 'Castel Gandolfo 4';
const LINEA_RITORNO = 'Castel Gandolfo 4 ritorno';
const ROUTE = 'Csgf4';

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
  // Ritorno (dal GTFS del 14/12/2026): spesso le fermate dall'altro lato della strada.
  'MrnoLS_A-012': 'Via Romana (Liceo Amari Mercuri)',
  'LA5-010': 'Via Nettunense (lato Mole)',
  'LA5-011': 'Via Nettunense / Via Amendola',
  'Mrno1barr_DA-036': 'Via del Divino Amore 6',
  'Mrno1_DA-022_B': 'Divino Amore / Via Mezzamagna',
  'Mrno1barr_DA-038': 'Divino Amore (distributore)',
  'Mrno1_DA-024': 'Divino Amore (Cantine Sociali)',
  'Mrno1_DA-023': 'Via del Divino Amore 193',
  'Mrno1_DA-022': 'Via del Divino Amore 163',
  'Mrno1barr_DA-036_B': 'Via del Divino Amore 113',
  'LA5-014': 'Via Nettunense (Castelluccia)',
  'Albn1_sc_m-010': 'Via Colonnelle 77a',
  'LA1-035': 'Via Colonnelle (Albano)',
  'Albn3-011': 'Via Colonnelle 15',
  'Albn1-004': 'Via Olivella (Ospedale)',
  'Albn1-001': 'Piazza Mazzini (Albano)',
  'Csgf3-015': 'Via Giovanni Paolo II',
  'LA1-024': 'Largo Matteotti (Fontanile)',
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
  const r = await fetch(url, { headers: intestazioniPer(url, process.env.GH_TOKEN) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

const leggi = (zip: AdmZip, nome: string) => csv(zip.readAsText(nome, 'utf8'));

// Orari di una corsa del GTFS: fermate in ordine, giorni attivi (calendar.txt più le eccezioni) e periodo.
function orariDi(zip: AdmZip, trip: Riga, extra: { altriTripId: string[]; linea: string; fonte: string }): Orari {
  const fermateGtfs = new Map(leggi(zip, 'stops.txt').map((s) => [s.stop_id, s]));
  const fermate: Fermata[] = leggi(zip, 'stop_times.txt')
    .filter((s) => s.trip_id === trip.trip_id)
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

  return {
    tripId: trip.trip_id,
    altriTripId: extra.altriTripId,
    linea: extra.linea,
    fermate,
    giorni: [...giorni].sort(),
    periodo: { dal, al },
    fonte: extra.fonte,
    generato: new Date().toISOString(),
  };
}

const FILE_ANDATA = join(__dirname, '..', 'src', 'logica', 'orari.json');
const FILE_RITORNO = join(__dirname, '..', 'src', 'logica', 'orari-ritorno.json');

// Gli orari della CG4 in un GTFS: la corsa del mattino e tutte le corse del ritorno. Lancia se mancano.
function generaDa(zip: AdmZip, nome: string): Generati {
  const trips = leggi(zip, 'trips.txt');
  const trip = trips.find((t) => t.trip_id === TRIP);
  if (!trip) throw new Error(`Corsa ${TRIP} non trovata in ${nome}`);
  const fonte = `${REPO}/${nome}`;
  const andata = orariDi(zip, trip, { altriTripId: ALTRI_TRIP, linea: LINEA, fonte });
  // Ritorno: tutte le corse della linea CG4 in direzione 1 (dal liceo al capolinea), ordinate per partenza.
  const ritorno = trips
    .filter((t) => t.route_id === ROUTE && t.direction_id === '1')
    .map((t) => orariDi(zip, t, { altriTripId: [], linea: LINEA_RITORNO, fonte }))
    .sort((a, b) => a.fermate[0].orario.localeCompare(b.fermate[0].orario));
  if (ritorno.length === 0) throw new Error(`Nessuna corsa del ritorno (${ROUTE}, direzione 1) in ${nome}`);
  return { andata, ritorno };
}

function suDisco(): Generati | null {
  if (!existsSync(FILE_ANDATA) || !existsSync(FILE_RITORNO)) return null;
  return {
    andata: JSON.parse(readFileSync(FILE_ANDATA, 'utf8')) as Orari,
    ritorno: JSON.parse(readFileSync(FILE_RITORNO, 'utf8')) as Orari[],
  };
}

const senzaNomeBreve = (g: Generati): string[] => {
  const viste = new Map<string, string>();
  for (const f of [g.andata, ...g.ritorno].flatMap((o) => o.fermate)) if (!NOMI_BREVI[f.stopId]) viste.set(f.stopId, f.nome);
  return [...viste].map(([id, nome]) => `senza nome breve: ${id} ${nome}`);
};

type Preavviso = { nome: string; dal: string; testo: string };

async function main() {
  const args = process.argv.slice(2);
  const sentinella = args.includes('--sentinella');
  const arg = args.find((a) => a !== '--sentinella');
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
  if (candidati.length === 0) throw new Error(`Nessun GTFS (.zip) in ${REPO}`);
  // Il GTFS in vigore: inizio più recente non nel futuro; a parità, il nome più lungo (l'ultima correzione).
  const validi = candidati.filter((c) => c.inizio <= oggi);
  const scelta = (validi.length ? validi : candidati).sort(
    (a, b) => b.inizio.localeCompare(a.inizio) || b.nome.length - a.nome.length,
  )[0];

  const nuovi = generaDa(scelta.zip, scelta.nome);
  const vecchi = suDisco();
  const cambiato = !vecchi || !stessiOrari(vecchi, nuovi);
  if (cambiato && sentinella && vecchi) {
    const motivi = nonPlausibile(vecchi, nuovi, oggi);
    if (motivi.length) {
      console.error(`Orari di ${scelta.nome} non scritti: vanno guardati a mano.\n- ${motivi.join('\n- ')}`);
      console.error('Dopo averli guardati: npx tsx scripts/genera-orari.ts (senza --sentinella), poi i test.');
      process.exit(1);
    }
  }
  if (cambiato) {
    writeFileSync(FILE_ANDATA, JSON.stringify(nuovi.andata, null, 2) + '\n');
    writeFileSync(FILE_RITORNO, JSON.stringify(nuovi.ritorno, null, 2) + '\n');
  }
  const correnti = cambiato ? nuovi : vecchi!;
  const testo = [riassunto(correnti), ...senzaNomeBreve(correnti)].join('\n');
  console.log(`${scelta.nome}${cambiato ? '' : ' (nessun cambio: file non toccati)'}\n${testo}`);
  if (!sentinella) return;

  // GTFS già caricati ma con inizio nel futuro: se cambieranno gli orari, un preavviso ciascuno.
  const preavvisi: Preavviso[] = [];
  for (const c of candidati.filter((x) => x.inizio > oggi).sort((a, b) => a.inizio.localeCompare(b.inizio))) {
    try {
      const futuri = generaDa(c.zip, c.nome);
      if (stessiOrari(correnti, futuri)) continue;
      const motivi = nonPlausibile(correnti, futuri, c.inizio);
      preavvisi.push({
        nome: c.nome,
        dal: c.inizio,
        testo: motivi.length
          ? `Il cambio va guardato a mano prima di quella data: la sentinella non lo metterà in main da sola.\n- ${motivi.join('\n- ')}`
          : `Orari dal ${c.inizio}:\n${riassunto(futuri)}`,
      });
    } catch (e) {
      preavvisi.push({
        nome: c.nome,
        dal: c.inizio,
        testo: `In questo GTFS gli orari della CG4 non si generano: ${e instanceof Error ? e.message : String(e)}.\n` +
          'Se è cambiato l\'id della corsa va aggiornato in scripts/genera-orari.ts (TRIP e ALTRI_TRIP) prima di quella data.',
      });
    }
  }
  for (const p of preavvisi) console.log(`preavviso: ${p.nome} dal ${p.dal}`);

  // Uscite per il workflow.
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `cambiato=${cambiato}\ngtfs=${scelta.nome}\n`);
  if (process.env.RUNNER_TEMP) {
    writeFileSync(join(process.env.RUNNER_TEMP, 'riassunto.md'),
      `Gli orari della CG4 sono stati rigenerati dal GTFS \`${scelta.nome}\` e sono in \`main\`: il controllo li usa già.\n` +
      `L'app li mostra solo dopo una build nuova.\n\n\`\`\`\n${testo}\n\`\`\`\n`);
    writeFileSync(join(process.env.RUNNER_TEMP, 'preavvisi.json'), JSON.stringify(preavvisi, null, 2) + '\n');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
