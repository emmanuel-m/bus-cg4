// Il guardiano del controllo (R044): pochi minuti dopo l'avvio previsto guarda se il controllo della fascia è vivo.
// Se è fermo lo rilancia; se dopo 10 minuti non è ancora partito, avvisa i telefoni che le notifiche mancheranno.
// Come in controllo.ts, tutto ciò che tocca rete, file e orologio arriva da fuori, così si prova senza rete.
import { corsaOggi } from '../src/logica/calendario';
import { EventoPush } from '../src/logica/eventi';
import orariJson from '../src/logica/orari.json';
import { hhmmDa, minutiDa, oraRoma } from '../src/logica/ora';
import { corseDelGiorno, corseRitorno, partenzaDi } from '../src/logica/ritorno';
import { Orari } from '../src/logica/tipi';
import { FINE, INIZIO } from './controllo';
import { MINUTI_DOPO_ARRIVO, MINUTI_PRIMA } from './ritorno';

const orari = orariJson as Orari;

export type Fascia = 'mattina' | 'ritorno';
export type EsitoGuardiano = 'nessuna-corsa' | 'fuori-finestra' | 'finito' | 'in-corso' | 'rilanciato' | 'fermo' | 'prova';

export type DipGuardiano = {
  ora(): Date;
  dormi(ms: number): Promise<void>;
  leggi(percorso: string): Promise<string | null>; // da main com'è adesso, non dalla copia scaricata all'avvio
  inCorso(fascia: Fascia): Promise<boolean>; // c'è un giro vero del controllo di quella fascia in corso su GitHub
  rilancia(fascia: Fascia): Promise<void>;
  invia(eventi: EventoPush[], fascia: Fascia): Promise<void>;
};

export const ATTESA_MS = 10 * 60000;
export const MARGINE_MATTINA_MIN = 5;
export const INIZIO_RITORNO = '12:50'; // dopo l'avvio previsto del controllo del ritorno (12:45)
const TENTATIVI = 3;
const PAUSA_TENTATIVI_MS = 5000;

// I nomi dei giri li dà il run-name di controllo.yml. Quelli dell'altra fascia e le prove non contano: i cron di
// riserva arrivano con ore di ritardo, e un giro del mattino alle 12:55 farebbe credere vivo quello del ritorno.
export const giroVivo = (titoli: string[], fascia: Fascia): boolean => titoli.includes(`Controllo CG4 ${fascia}`);

// Minuti del giorno: da quando il controllo dovrebbe leggere (atteso), e la finestra in cui il guardiano serve.
type Finestra = { atteso: number; da: number; a: number };

function finestra(fascia: Fascia, now: Date): Finestra | null {
  if (fascia === 'mattina') {
    if (!corsaOggi(orari, now)) return null;
    const atteso = minutiDa(INIZIO);
    return { atteso, da: atteso + MARGINE_MATTINA_MIN, a: minutiDa(FINE) };
  }
  const corse = corseDelGiorno(corseRitorno, oraRoma(now).data);
  if (corse.length === 0) return null;
  const atteso = Math.min(...corse.map((o) => minutiDa(partenzaDi(o)))) - MINUTI_PRIMA;
  const ultimoArrivo = Math.max(...corse.map((o) => minutiDa(o.fermate[o.fermate.length - 1].orario)));
  // Se la prima corsa si sposta un po' più avanti, l'avvio delle 12:55 resta comunque in finestra.
  return { atteso, da: Math.min(atteso, minutiDa(INIZIO_RITORNO)), a: ultimoArrivo + MINUTI_DOPO_ARRIVO };
}

const testoErrore = (e: unknown) => (e instanceof Error ? e.message : String(e));

// Un errore passeggero di GitHub non deve costare la mattina. Ripetere il rilancio è innocuo: il giro in più resta in
// coda, trova il segno di fine ed esce.
async function ritenta<T>(dip: DipGuardiano, azione: () => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await azione();
    } catch (e) {
      if (i === TENTATIVI) throw e;
      await dip.dormi(PAUSA_TENTATIVI_MS);
    }
  }
}

export async function eseguiGuardiano(
  dip: DipGuardiano,
  fascia: Fascia,
  opz: { prova?: boolean } = {},
): Promise<{ esito: EsitoGuardiano; righe: string[] }> {
  const adesso = oraRoma(dip.ora());
  const righe = [`Fascia ${fascia}, ${adesso.data} alle ${adesso.hhmm}.`];
  const chiudi = (esito: EsitoGuardiano, riga: string) => ({ esito, righe: [...righe, riga] });

  const f = finestra(fascia, dip.ora());
  if (!opz.prova) {
    if (!f) return chiudi('nessuna-corsa', 'Oggi non ci sono corse: niente da sorvegliare.');
    if (adesso.minuti < f.da || adesso.minuti >= f.a) {
      return chiudi('fuori-finestra', `Il guardiano serve dalle ${hhmmDa(f.da)} alle ${hhmmDa(f.a)}.`);
    }
  }

  const fileFine = `log/${adesso.data}${fascia === 'ritorno' ? '-ritorno' : ''}.fine`;
  // Se GitHub non risponde alle letture il controllo «non risulta vivo»: meglio un rilancio o un avviso di troppo.
  const guarda = async (che: string, lettura: () => Promise<boolean>) => {
    try {
      return await ritenta(dip, lettura);
    } catch (e) {
      righe.push(`Non riesco a leggere ${che}: ${testoErrore(e)}`);
      return false;
    }
  };
  const finito = () => guarda('il segno di fine', async () => (await dip.leggi(fileFine)) !== null);
  const inCorso = () => guarda('i giri in corso', () => dip.inCorso(fascia));
  if (await finito()) return chiudi('finito', 'Il controllo di oggi ha già finito.');
  if (await inCorso()) return chiudi('in-corso', 'Il controllo è in corso.');
  if (opz.prova || !f) {
    return chiudi('prova', 'Nessun controllo in corso. In un giorno con corse lo rilancerei e, se dopo 10 minuti fosse ancora fermo, avviserei i telefoni.');
  }

  righe.push('Il controllo non risulta in corso: lo rilancio.');
  try {
    await ritenta(dip, () => dip.rilancia(fascia));
  } catch (e) {
    righe.push(`Rilancio non riuscito: ${testoErrore(e)}`);
  }
  await dip.dormi(ATTESA_MS);
  if (await inCorso()) return chiudi('rilanciato', 'Dopo 10 minuti il controllo è in corso.');
  if (await finito()) return chiudi('rilanciato', 'Il controllo rilanciato ha già finito.');

  righe.push('Dopo 10 minuti il controllo è ancora fermo.');
  const minuti = oraRoma(dip.ora()).minuti;
  if (minuti >= f.a) return chiudi('fermo', 'È tardi perché un avviso ai telefoni serva: non lo mando.');
  const daMin = Math.max(1, minuti - f.atteso);
  try {
    // Le app installate non conoscono un messaggio apposta: «servizio giù» dice già che gli avvisi potrebbero mancare.
    await dip.invia([{ tipo: 'servizio-giu', daMin }], fascia);
  } catch (e) {
    return chiudi('fermo', `Avviso ai telefoni non inviato: ${testoErrore(e)}`);
  }
  return chiudi('fermo', 'Avviso mandato ai telefoni.');
}
