// Il controllo del pomeriggio: in un solo giro segue tutte le corse del ritorno del giorno (una lettura al minuto),
// manda le notifiche di ciascuna con la sua ora di partenza e scrive una riga per corsa in ritardi-cg4-ritorno.csv.
// Ogni corsa si guarda da 10 minuti prima della partenza finché si chiude come la mattina (sparita dopo il
// viaggio) o, al più tardi, 60 minuti dopo l'arrivo programmato. Le dipendenze sono quelle di controllo.ts.
// Quando cambia lo stato di una corsa della CG4 salva anche la risposta originale del servizio, ridotta alle voci della
// CG4, in log/<data>-ritorno-grezzo.jsonl (R042): servono per i test e per capire i casi strani.
import { EventoPush, ERRORI_SERVIZIO_GIU, Foto, statoIniziale, StatoControllo, valutaFoto } from '../src/logica/eventi';
import { minutiDa, oraRoma } from '../src/logica/ora';
import { aggiornaCsv, rigaGiornaliera } from '../src/logica/riepilogo';
import { MINUTI_NON_PARTITO_RITORNO } from '../src/logica/stato';
import { corseDelGiorno, corseRitorno, partenzaDi } from '../src/logica/ritorno';
import { CorsaRT, idCorsa, leggiRisposta, trovaCorsa } from '../src/logica/tempoReale';
import { Orari } from '../src/logica/tipi';
import { Dipendenze, Esito, MAX_ANTICIPO_MIN } from './controllo';

export const MINUTI_PRIMA = 10;
export const MINUTI_DOPO_ARRIVO = 60;
export const FILE_CSV_RITORNO = 'ritardi-cg4-ritorno.csv';
const PAUSA_MS = 60000;
const COMMIT_OGNI = 10;

export type DipendenzeRitorno = Omit<Dipendenze, 'invia'> & {
  invia(eventi: EventoPush[], corsa: string | null): Promise<void>;
};

// Una riga del log per lettura: le corse del ritorno di oggi trovate nel tempo reale, per ora di partenza.
export type FotoRitorno = { ora: string; esito: 'ok' | 'errore'; errore?: string; corse: Record<string, CorsaRT | null> };

// Le voci della risposta originale che riguardano la CG4 (stesso prefisso degli id delle corse); null se illeggibile.
const PREFISSO_CG4 = corseRitorno[0].tripId.split('_')[0] + '_';
type Grezza = { ora: string; risposta: Record<string, unknown> & { corse: unknown[] } };
function soloCg4(json: unknown): Grezza['risposta'] | null {
  if (typeof json !== 'object' || json === null || !Array.isArray((json as { corse?: unknown }).corse)) return null;
  const corse = ((json as { corse: unknown[] }).corse).filter(
    (c) => typeof (c as { trip?: unknown })?.trip === 'string' && (c as { trip: string }).trip.startsWith(PREFISSO_CG4),
  );
  return { ...(json as Record<string, unknown>), corse };
}
// Che cosa conta come «cambio»: quali corse CG4 ci sono e in che stato.
const firma = (r: Grezza['risposta']): string =>
  r.corse.map((c) => `${(c as { trip: string }).trip}:${String((c as { stato?: unknown }).stato)}`).sort().join('|');

type Seguita = {
  orari: Orari;
  partenza: string;
  inizio: number; // minuti del giorno da cui si guarda
  fine: number; // minuti del giorno a cui si chiude comunque
  stato: StatoControllo;
  chiusaAlle: string | null; // ISO della lettura che l'ha chiusa
  ultimaValutata: string | null; // ISO dell'ultima lettura valutata per questa corsa (fine della sua riga nel CSV)
};

async function fotografa(dip: DipendenzeRitorno, corse: Orari[]): Promise<{ foto: FotoRitorno; grezza: Grezza | null }> {
  const ora = dip.ora().toISOString();
  try {
    const json = await dip.scarica();
    const r = leggiRisposta(json, corse[0]);
    const risposta = soloCg4(json);
    return {
      foto: { ora, esito: 'ok', corse: Object.fromEntries(corse.map((o) => [partenzaDi(o), trovaCorsa(r, idCorsa(o))])) },
      grezza: risposta && { ora, risposta },
    };
  } catch (e) {
    return { foto: { ora, esito: 'errore', errore: e instanceof Error ? e.message : String(e), corse: {} }, grezza: null };
  }
}

// La foto vista da una corsa sola, nel formato del mattino.
const fotoDi = (f: FotoRitorno, partenza: string): Foto =>
  f.esito === 'ok' ? { ora: f.ora, esito: 'ok', corsa: f.corse[partenza] ?? null } : { ora: f.ora, esito: 'errore', errore: f.errore, corsa: null };

export async function eseguiRitorno(dip: DipendenzeRitorno, opz: { prova?: boolean } = {}): Promise<Esito> {
  const oggi = oraRoma(dip.ora()).data;
  const fileLog = opz.prova ? 'log/prova-ritorno.jsonl' : `log/${oggi}-ritorno.jsonl`;
  const fileFine = `log/${oggi}-ritorno.fine`;
  const fileGrezzo = opz.prova ? 'log/prova-ritorno-grezzo.jsonl' : `log/${oggi}-ritorno-grezzo.jsonl`;
  const corse = corseDelGiorno(corseRitorno, oggi);

  if (opz.prova) {
    let testo = (await dip.leggi(fileLog)) ?? '';
    let grezzo = (await dip.leggi(fileGrezzo)) ?? '';
    for (let i = 0; i < 3; i++) {
      if (i) await dip.dormi(PAUSA_MS);
      const { foto, grezza } = await fotografa(dip, corse.length ? corse : corseRitorno);
      testo += JSON.stringify(foto) + '\n';
      if (grezza) grezzo += JSON.stringify(grezza) + '\n';
    }
    await dip.salva(fileLog, testo);
    await dip.salva(fileGrezzo, grezzo);
    await dip.commit('Controllo di prova (ritorno)');
    return 'finito';
  }

  if (corse.length === 0) return 'nessuna-corsa';
  if ((await dip.leggi(fileFine)) !== null) return 'gia-fatto';

  const seguite: Seguita[] = corse.map((o) => ({
    orari: o,
    partenza: partenzaDi(o),
    inizio: minutiDa(partenzaDi(o)) - MINUTI_PRIMA,
    fine: minutiDa(o.fermate[o.fermate.length - 1].orario) + MINUTI_DOPO_ARRIVO,
    stato: statoIniziale(oggi),
    chiusaAlle: null,
    ultimaValutata: null,
  }));
  const primoInizio = Math.min(...seguite.map((s) => s.inizio));
  const ultimaFine = Math.max(...seguite.map((s) => s.fine));
  const adesso = () => oraRoma(dip.ora()).minuti;
  if (adesso() >= ultimaFine) return 'fuori-orario';
  const attesa = primoInizio - adesso();
  if (attesa > MAX_ANTICIPO_MIN) return 'fuori-orario';
  if (attesa > 0) await dip.dormi(attesa * 60000);

  // Errori di fila del servizio: un solo «servizio giù» per giro, valido per tutte le corse.
  let erroriDiFila = 0;
  let servizioGiuInviato = false;

  // Valuta una lettura per ogni corsa nella sua finestra; restituisce gli eventi da mandare, per corsa.
  const valuta = (f: FotoRitorno): { corsa: string | null; eventi: EventoPush[] }[] => {
    const out: { corsa: string | null; eventi: EventoPush[] }[] = [];
    erroriDiFila = f.esito === 'errore' ? erroriDiFila + 1 : 0;
    if (erroriDiFila >= ERRORI_SERVIZIO_GIU && !servizioGiuInviato) {
      servizioGiuInviato = true;
      out.push({ corsa: null, eventi: [{ tipo: 'servizio-giu', daMin: ERRORI_SERVIZIO_GIU }] });
    }
    const minuti = oraRoma(new Date(f.ora)).minuti;
    for (const s of seguite) {
      if (s.chiusaAlle || minuti < s.inizio) continue;
      if (minuti >= s.fine) {
        s.chiusaAlle = f.ora;
        continue;
      }
      const r = valutaFoto(s.stato, fotoDi(f, s.partenza), s.orari, MINUTI_NON_PARTITO_RITORNO);
      s.stato = r.stato;
      s.ultimaValutata = f.ora;
      const eventi = r.eventi.filter((e) => e.tipo !== 'servizio-giu');
      if (eventi.length) out.push({ corsa: s.partenza, eventi });
      if (s.stato.conclusa) s.chiusaAlle = f.ora;
    }
    return out;
  };
  // Chiude le corse la cui finestra è finita anche senza una lettura (es. ripartenza tardi).
  const chiudiScadute = (ora: string) => {
    const minuti = oraRoma(new Date(ora)).minuti;
    for (const s of seguite) if (!s.chiusaAlle && minuti >= s.fine) s.chiusaAlle = ora;
  };
  const tutteChiuse = () => seguite.every((s) => s.chiusaAlle !== null);

  // Se il controllo riparte nello stesso giorno, rigioca le letture già registrate senza rimandare le notifiche.
  let testo = (await dip.leggi(fileLog)) ?? '';
  const foto: FotoRitorno[] = testo.split('\n').filter(Boolean).map((l) => JSON.parse(l) as FotoRitorno);
  for (const f of foto) valuta(f);
  let grezzo = (await dip.leggi(fileGrezzo)) ?? '';
  const ultimaGrezza = grezzo.trim().split('\n').filter(Boolean).at(-1);
  let ultimaFirma = ultimaGrezza ? firma((JSON.parse(ultimaGrezza) as Grezza).risposta) : null;

  let nuove = 0;
  for (;;) {
    chiudiScadute(dip.ora().toISOString());
    if (tutteChiuse()) break;
    const { foto: f, grezza } = await fotografa(dip, corse);
    const gruppi = valuta(f);
    foto.push(f);
    testo += JSON.stringify(f) + '\n';
    await dip.salva(fileLog, testo);
    if (grezza && firma(grezza.risposta) !== ultimaFirma) {
      ultimaFirma = firma(grezza.risposta);
      grezzo += JSON.stringify(grezza) + '\n';
      await dip.salva(fileGrezzo, grezzo);
    }
    for (const g of gruppi) {
      try {
        await dip.invia(g.eventi, g.corsa);
      } catch (e) {
        console.error('Invio notifiche non riuscito:', e);
      }
    }
    if (++nuove % COMMIT_OGNI === 0) {
      try {
        await dip.commit(`Ritardi CG4 ritorno ${oggi}: ${foto.length} letture`);
      } catch (e) {
        console.error('Commit intermedio non riuscito, riprovo più avanti:', e instanceof Error ? e.message : e);
      }
    }
    if (tutteChiuse()) break;
    await dip.dormi(PAUSA_MS);
  }

  // Una riga per corsa, con le sole letture valutate per quella corsa (la sua finestra).
  const righe = seguite.map((s) => {
    const fine = s.ultimaValutata;
    const sue = foto
      .filter((f) => fine !== null && oraRoma(new Date(f.ora)).minuti >= s.inizio && f.ora <= fine)
      .map((f) => fotoDi(f, s.partenza));
    return rigaGiornaliera(sue, s.orari, oggi, { corsa: s.partenza, senzaPartenza: 'non_visto' });
  });
  const csv = aggiornaCsv((await dip.leggi(FILE_CSV_RITORNO)) ?? '', righe, seguite[0].orari);
  await dip.salva(FILE_CSV_RITORNO, '﻿' + csv);
  await dip.salva(fileFine, dip.ora().toISOString() + '\n');
  await dip.commit(`Ritardi CG4 ritorno ${oggi}: fine corse`);
  return 'finito';
}
