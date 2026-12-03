// Riga giornaliera del file dei ritardi (ritardi-cg4.csv), ricavata dalle foto della mattina.
// Il ritardo è registrato per tutte le fermate, così il file non indica la fermata di nessuno.
import { Foto } from './eventi';
import { minutiDa, oraRoma } from './ora';
import { Orari } from './tipi';

export type RigaRitardi = {
  data: string; // AAAAMMGG
  corsaNelCalendario: boolean;
  partito: 'si' | 'no' | 'sconosciuto';
  partenzaOsservata: string | null; // HH:MM della prima foto in viaggio
  anticipoPartenzaMin: number | null; // orario di partenza - partenza osservata (positivo = partito prima)
  ritardoPartenzaMin: number | null; // ritardo dichiarato dal servizio alla prima foto in viaggio
  ritardiFermate: (number | null)[]; // ritardo (min) all'ultima foto con quella fermata come prossima
  ritardoMaxMin: number | null;
  anticipoMaxMin: number | null;
  fotoRiuscite: number;
  note: string;
};

const min1 = (sec: number) => Math.round(sec / 6) / 10; // minuti con una cifra decimale

export function rigaGiornaliera(foto: Foto[], orari: Orari, data: string): RigaRitardi {
  const riuscite = foto.filter((f) => f.esito === 'ok');
  const inViaggio = riuscite.filter((f) => f.corsa?.stato === 'IN_SERVICE');
  const prima = inViaggio[0];
  const ritardiFermate: (number | null)[] = orari.fermate.map(() => null);
  for (const f of inViaggio) {
    const p = f.corsa!.prossima;
    const r = f.corsa!.ritardoSec;
    if (p !== null && r !== null && p >= 0 && p < ritardiFermate.length) ritardiFermate[p] = min1(r);
  }
  const ritardi = inViaggio.map((f) => f.corsa!.ritardoSec).filter((r): r is number => r !== null);
  const note: string[] = [];
  if (foto.length && oraRoma(new Date(foto[0].ora)).minuti > minutiDa('06:45')) {
    note.push(`controllo iniziato alle ${oraRoma(new Date(foto[0].ora)).hhmm}`);
  }
  const errori = foto.length - riuscite.length;
  if (errori) note.push(`${errori} letture non riuscite`);
  const perso = inViaggio.length > 0 && riuscite.some((f) => f.corsa?.stato === 'PENDING' && new Date(f.ora) > new Date(prima.ora));
  if (perso) note.push('segnale perso durante il viaggio');
  note.push('ritardi alle fermate stimati con letture ogni minuto');

  const partenza = prima ? oraRoma(new Date(prima.ora)) : null;
  return {
    data,
    corsaNelCalendario: orari.giorni.includes(data),
    partito: inViaggio.length ? 'si' : riuscite.length ? 'no' : 'sconosciuto',
    partenzaOsservata: partenza?.hhmm ?? null,
    anticipoPartenzaMin: partenza ? minutiDa(orari.fermate[0].orario) - partenza.minuti : null,
    ritardoPartenzaMin: prima && prima.corsa!.ritardoSec !== null ? min1(prima.corsa!.ritardoSec) : null,
    ritardiFermate,
    ritardoMaxMin: ritardi.length ? min1(Math.max(0, ...ritardi)) : null,
    anticipoMaxMin: ritardi.length ? min1(Math.max(0, ...ritardi.map((r) => -r))) : null,
    fotoRiuscite: riuscite.length,
    note: note.join(', '),
  };
}

export function intestazioneCsv(orari: Orari): string {
  return ['data', 'corsa_nel_calendario', 'partito', 'partenza_osservata', 'anticipo_partenza_min', 'ritardo_partenza_min',
    ...orari.fermate.map((f) => `ritardo_fermata_${f.indice}`), 'ritardo_max_min', 'anticipo_max_min', 'foto_riuscite', 'note'].join(';');
}

const num = (n: number | null) => (n === null ? '' : n.toFixed(1).replace('.', ','));
const dataIso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;

export function formattaRiga(r: RigaRitardi): string {
  return [dataIso(r.data), r.corsaNelCalendario ? 'si' : 'no', r.partito, r.partenzaOsservata ?? '',
    num(r.anticipoPartenzaMin), num(r.ritardoPartenzaMin), ...r.ritardiFermate.map(num), num(r.ritardoMaxMin),
    num(r.anticipoMaxMin), String(r.fotoRiuscite), r.note.replace(/;/g, ',')].join(';');
}

// Sostituisce (o aggiunge) la riga del giorno e tiene le righe in ordine di data. Il BOM lo aggiunge chi scrive il file.
export function aggiornaCsv(csvEsistente: string, riga: RigaRitardi, orari: Orari): string {
  const righe = csvEsistente.replace(/^﻿/, '').split(/\r?\n/).filter((r) => r.trim().length > 0).slice(1);
  const giorno = dataIso(riga.data);
  const altre = righe.filter((r) => !r.startsWith(`${giorno};`));
  return [intestazioneCsv(orari), ...[...altre, formattaRiga(riga)].sort()].join('\n') + '\n';
}
