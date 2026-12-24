// Riga giornaliera del file dei ritardi (ritardi-cg4.csv), ricavata dalle foto della mattina; per il ritorno
// (ritardi-cg4-ritorno.csv) una riga per corsa, con la colonna `corsa` (ora di partenza) dopo la data.
// Il ritardo è registrato per tutte le fermate, così il file non indica la fermata di nessuno.
import { Foto, vistoInViaggio } from './eventi';
import { minutiDa, oraRoma } from './ora';
import { Orari } from './tipi';

export type RigaRitardi = {
  data: string; // AAAAMMGG
  corsa?: string; // HH:MM di partenza, solo per il ritorno
  corsaNelCalendario: boolean;
  partito: 'si' | 'no' | 'non_visto' | 'sconosciuto';
  partenzaOsservata: string | null; // HH:MM della prima foto in viaggio, se il bus era ancora alle prime fermate
  anticipoPartenzaMin: number | null; // orario di partenza - partenza osservata (positivo = partito prima)
  ritardoPartenzaMin: number | null; // ritardo dichiarato dal servizio alla prima foto in viaggio
  ritardiFermate: (number | null)[]; // ritardo (min) all'ultima foto con quella fermata come prossima
  ritardoMaxMin: number | null;
  anticipoMaxMin: number | null;
  fotoRiuscite: number;
  note: string;
};

const min1 = (sec: number) => Math.round(sec / 6) / 10; // minuti con una cifra decimale

// opz.corsa: riga di una corsa del ritorno; opz.senzaPartenza: come si scrive «mai vista in viaggio» (predefinito 'no').
export function rigaGiornaliera(
  foto: Foto[],
  orari: Orari,
  data: string,
  opz: { corsa?: string; senzaPartenza?: 'no' | 'non_visto' } = {},
): RigaRitardi {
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
  if (opz.corsa === undefined && foto.length && oraRoma(new Date(foto[0].ora)).minuti > minutiDa('06:45')) {
    note.push(`controllo iniziato alle ${oraRoma(new Date(foto[0].ora)).hhmm}`);
  }
  const errori = foto.length - riuscite.length;
  if (errori) note.push(`${errori} letture non riuscite`);
  const perso = inViaggio.length > 0 && riuscite.some((f) => f.corsa?.stato === 'PENDING' && new Date(f.ora) > new Date(prima.ora));
  if (perso) note.push('segnale perso durante il viaggio');
  note.push('ritardi alle fermate stimati con letture ogni minuto');

  // Prima lettura in viaggio già oltre le prime fermate: l'ora della lettura non è una partenza osservata (R029).
  const vista = prima ? oraRoma(new Date(prima.ora)) : null;
  const tardi = prima ? vistoInViaggio(prima.corsa!.prossima) : false;
  if (vista && tardi) note.unshift(`visto in viaggio alle ${vista.hhmm} verso la fermata ${prima.corsa!.prossima}`);
  const partenza = tardi ? null : vista;
  return {
    data,
    ...(opz.corsa !== undefined ? { corsa: opz.corsa } : {}),
    corsaNelCalendario: orari.giorni.includes(data),
    partito: inViaggio.length ? 'si' : riuscite.length ? (opz.senzaPartenza ?? 'no') : 'sconosciuto',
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

export function intestazioneCsv(orari: Orari, conCorsa = false): string {
  return ['data', ...(conCorsa ? ['corsa'] : []), 'corsa_nel_calendario', 'partito', 'partenza_osservata', 'anticipo_partenza_min', 'ritardo_partenza_min',
    ...orari.fermate.map((f) => `ritardo_fermata_${f.indice}`), 'ritardo_max_min', 'anticipo_max_min', 'foto_riuscite', 'note'].join(';');
}

const num = (n: number | null) => (n === null ? '' : n.toFixed(1).replace('.', ','));
const dataIso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;

export function formattaRiga(r: RigaRitardi): string {
  return [dataIso(r.data), ...(r.corsa !== undefined ? [r.corsa] : []), r.corsaNelCalendario ? 'si' : 'no', r.partito, r.partenzaOsservata ?? '',
    num(r.anticipoPartenzaMin), num(r.ritardoPartenzaMin), ...r.ritardiFermate.map(num), num(r.ritardoMaxMin),
    num(r.anticipoMaxMin), String(r.fotoRiuscite), r.note.replace(/;/g, ',')].join(';');
}

// Sostituisce (o aggiunge) le righe date, con chiave data più corsa, e tiene le righe in ordine di data e corsa.
// Il BOM lo aggiunge chi scrive il file.
export function aggiornaCsv(csvEsistente: string, righe: RigaRitardi | RigaRitardi[], orari: Orari): string {
  const nuove = Array.isArray(righe) ? righe : [righe];
  const conCorsa = nuove.some((r) => r.corsa !== undefined);
  const esistenti = csvEsistente.replace(/^﻿/, '').split(/\r?\n/).filter((r) => r.trim().length > 0).slice(1);
  const chiave = (r: RigaRitardi) => `${dataIso(r.data)};${r.corsa !== undefined ? `${r.corsa};` : ''}`;
  const altre = esistenti.filter((e) => !nuove.some((r) => e.startsWith(chiave(r))));
  return [intestazioneCsv(orari, conCorsa), ...[...altre, ...nuove.map(formattaRiga)].sort()].join('\n') + '\n';
}
