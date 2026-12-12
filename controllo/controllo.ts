// Il controllo della mattina: una foto al minuto della corsa, notifiche, log e riga del file dei ritardi.
// Tutto ciò che tocca rete, file e git arriva da fuori (Dipendenze), così si prova senza rete.
import { corsaOggi } from '../src/logica/calendario';
import { EventoPush, Foto, statoIniziale, StatoControllo, valutaFoto } from '../src/logica/eventi';
import orariJson from '../src/logica/orari.json';
import { minutiDa, oraRoma } from '../src/logica/ora';
import { aggiornaCsv, rigaGiornaliera } from '../src/logica/riepilogo';
import { idCorsa, leggiRisposta, trovaCorsa } from '../src/logica/tempoReale';
import { Orari } from '../src/logica/tipi';

const orari = orariJson as Orari;

export const INIZIO = '06:40';
export const FINE = '09:30';
const PAUSA_MS = 60000;
const COMMIT_OGNI = 10;
// Avviato più di così prima delle 06:40 = la riga cron dell'altra stagione (05:35 in inverno): esce subito.
export const MAX_ANTICIPO_MIN = 30;
export const FILE_CSV = 'ritardi-cg4.csv';

export type Dipendenze = {
  ora(): Date;
  dormi(ms: number): Promise<void>;
  scarica(): Promise<unknown>;
  invia(eventi: EventoPush[]): Promise<void>;
  salva(percorso: string, testo: string): Promise<void>;
  leggi(percorso: string): Promise<string | null>;
  commit(msg: string): Promise<void>;
};

export type Esito = 'fuori-orario' | 'nessuna-corsa' | 'gia-fatto' | 'finito';

async function fotografa(dip: Dipendenze): Promise<Foto> {
  const ora = dip.ora().toISOString();
  try {
    const r = leggiRisposta(await dip.scarica(), orari);
    return { ora, esito: 'ok', corsa: trovaCorsa(r, idCorsa(orari)) };
  } catch (e) {
    return { ora, esito: 'errore', errore: e instanceof Error ? e.message : String(e), corsa: null };
  }
}

export async function eseguiControllo(dip: Dipendenze, opz: { prova?: boolean } = {}): Promise<Esito> {
  const oggi = oraRoma(dip.ora()).data;
  const fileLog = opz.prova ? 'log/prova.jsonl' : `log/${oggi}.jsonl`;
  const fileFine = `log/${oggi}.fine`;

  if (opz.prova) {
    let testo = (await dip.leggi(fileLog)) ?? '';
    for (let i = 0; i < 3; i++) {
      if (i) await dip.dormi(PAUSA_MS);
      testo += JSON.stringify(await fotografa(dip)) + '\n';
    }
    await dip.salva(fileLog, testo);
    await dip.commit('Controllo di prova');
    return 'finito';
  }

  if (!corsaOggi(orari, dip.ora())) return 'nessuna-corsa';
  if ((await dip.leggi(fileFine)) !== null) return 'gia-fatto';
  if (oraRoma(dip.ora()).minuti >= minutiDa(FINE)) return 'fuori-orario';

  const attesa = minutiDa(INIZIO) - oraRoma(dip.ora()).minuti;
  if (attesa > MAX_ANTICIPO_MIN) return 'fuori-orario';
  if (attesa > 0) await dip.dormi(attesa * 60000);

  // Se il controllo riparte nello stesso giorno, rigioca le foto già registrate senza rimandare le notifiche.
  let testo = (await dip.leggi(fileLog)) ?? '';
  const foto: Foto[] = testo.split('\n').filter(Boolean).map((l) => JSON.parse(l) as Foto);
  let stato: StatoControllo = statoIniziale(oggi);
  for (const f of foto) stato = valutaFoto(stato, f, orari).stato;

  let nuove = 0;
  while (!stato.conclusa && oraRoma(dip.ora()).minuti < minutiDa(FINE)) {
    const f = await fotografa(dip);
    const r = valutaFoto(stato, f, orari);
    stato = r.stato;
    foto.push(f);
    testo += JSON.stringify(f) + '\n';
    await dip.salva(fileLog, testo);
    if (r.eventi.length) {
      try {
        await dip.invia(r.eventi);
      } catch (e) {
        console.error('Invio notifiche non riuscito:', e);
      }
    }
    if (++nuove % COMMIT_OGNI === 0) {
      try {
        await dip.commit(`Ritardi CG4 ${oggi}: ${foto.length} letture`);
      } catch (e) {
        console.error('Commit intermedio non riuscito, riprovo più avanti:', e instanceof Error ? e.message : e);
      }
    }
    if (stato.conclusa) break;
    await dip.dormi(PAUSA_MS);
  }

  const riga = rigaGiornaliera(foto, orari, oggi);
  const csv = aggiornaCsv((await dip.leggi(FILE_CSV)) ?? '', riga, orari);
  await dip.salva(FILE_CSV, '﻿' + csv);
  await dip.salva(fileFine, dip.ora().toISOString() + '\n');
  await dip.commit(`Ritardi CG4 ${oggi}: fine corsa`);
  return 'finito';
}
