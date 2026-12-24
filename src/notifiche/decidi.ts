// Su ogni telefono: dato un messaggio push del controllo, decide se e cosa mostrare (fermata scelta, già mostrate).
// I messaggi del ritorno (argomento cg4-ritorno) portano l'ora di partenza della corsa: si mostrano solo per la corsa
// scelta oggi nell'orario settimanale del ritorno, con la fermata del ritorno.
import { giornoSettimana } from '../logica/calendario';
import { EventoPush, PASSO_RITARDO_MIN, vistoInViaggio } from '../logica/eventi';
import orariJson from '../logica/orari.json';
import { hhmmDa, minutiDa, minutiRitardo } from '../logica/ora';
import { corsaPerPartenza, corseRitorno, stessaCorsa } from '../logica/ritorno';
import { Orari } from '../logica/tipi';
import { GiornoScuola, OrarioRitorno } from '../preferenze';

const orari = orariJson as Orari;
export const VERSIONE_MESSAGGIO = 1;
const ARRIVO_FERMATE_PRIMA = 2;

export type MessaggioPush = { v: number; data: string; evento: EventoPush; ritorno?: true; corsa?: string | null };
export type Notifica = { id: string; titolo: string; testo: string };
export type Contesto = {
  fermata: number | null;
  notifiche: boolean;
  oggi: string;
  giaMostrate: string[];
  fermataRitorno?: number | null;
  orarioRitorno?: OrarioRitorno;
};

// Le parole che cambiano fra andata e ritorno.
type Verso = { prefisso: string; da: string; sceglifermata: string; partenza: string };
const ANDATA: Verso = { prefisso: '', da: 'dal capolinea', sceglifermata: 'la tua fermata', partenza: '' };

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nome = (o: Orari, i: number) => o.fermate[Math.min(i, o.fermate.length - 1)].nomeBreve;
const eta = (o: Orari, fermata: number, ritardoSec: number | null) =>
  ritardoSec === null ? null : hhmmDa(minutiDa(o.fermate[fermata].orario) + minutiRitardo(ritardoSec));
const quando = (o: Orari, fermata: number, ritardoSec: number | null) => {
  const e = eta(o, fermata, ritardoSec);
  return e ? `a ${nome(o, fermata)} verso le ${e}` : `a ${nome(o, fermata)}: orario stimato non disponibile`;
};
// Partenza osservata rispetto all'orario programmato (letture ogni minuto: precisione di circa un minuto).
const scarto = (partenza: string, alle: string) => {
  const d = minutiDa(partenza) - minutiDa(alle);
  return d > 0 ? `${d} min in anticipo` : d < 0 ? `${-d} min in ritardo` : 'in orario';
};

// o: orari della corsa (null se il telefono non la conosce: niente orari stimati né fermate).
function testoDi(m: MessaggioPush, fermata: number | null, o: Orari | null, v: Verso): Omit<Notifica, 'id'> & { chiave: string } | null {
  const e = m.evento;
  const partenza = o ? o.fermate[0].orario : v.partenza;
  const f = o && fermata !== null && fermata < o.fermate.length ? fermata : null;
  // «Ritorno: il bus…» al ritorno, «Il bus…» all'andata.
  const titolo = (s: string) => (v.prefisso ? v.prefisso + s : maiuscola(s));
  switch (e.tipo) {
    case 'partito': {
      if (vistoInViaggio(e.prossima)) {
        // Visto già oltre le prime fermate: l'ora della lettura non è l'ora di partenza, quindi niente «partito alle».
        const min = e.ritardoSec === null ? null : minutiRitardo(e.ritardoSec);
        const scostamento = min === null ? '' : min > 0 ? `, ${min} min in ritardo` : min < 0 ? `, ${-min} min in anticipo` : ', in orario';
        const visto = `Visto alle ${e.alle} verso ${o ? nome(o, e.prossima) : `la fermata ${e.prossima}`}`;
        return {
          chiave: 'partito',
          titolo: titolo(`bus in viaggio${scostamento}`),
          testo: !o
            ? `${visto}. Orario stimato non disponibile`
            : f === null
              ? `${visto}. Scegli ${v.sceglifermata} nell'app per sapere quando arriva`
              : e.prossima > f
                ? `${visto}, già oltre la tua fermata.`
                : `${visto}. ${maiuscola(quando(o, f, e.ritardoSec))}.`,
        };
      }
      return {
        chiave: 'partito',
        titolo: titolo(`partito ${v.da} alle ${e.alle}, ${scarto(partenza, e.alle)}`),
        testo: !o
          ? 'Orario stimato non disponibile'
          : f === null
            ? `Scegli ${v.sceglifermata} nell'app per sapere quando arriva`
            : maiuscola(quando(o, f, e.ritardoSec)),
      };
    }
    case 'non-partito':
      if (v.prefisso) {
        return {
          chiave: 'non-partito',
          titolo: `Ritorno: il tempo reale non vede partire il bus delle ${partenza}`,
          testo: 'Può viaggiare senza segnale: chiedete a chi è sul bus',
        };
      }
      return { chiave: 'non-partito', titolo: `Il bus non risulta partito (${e.alle})`, testo: `La corsa delle ${partenza} risulta ancora in attesa` };
    case 'ritardo': {
      if (!o || f === null || e.prossima > f) return null;
      const min = minutiRitardo(e.ritardoSec);
      return {
        chiave: `ritardo:${Math.floor(min / PASSO_RITARDO_MIN) * PASSO_RITARDO_MIN}`,
        titolo: titolo(`bus in ritardo di ${min} min`),
        testo: maiuscola(quando(o, f, e.ritardoSec)),
      };
    }
    case 'posizione': {
      if (!o || f === null) return null;
      const mancano = f - e.prossima;
      if (mancano < 0 || mancano > ARRIVO_FERMATE_PRIMA) return null;
      return {
        chiave: 'arrivo',
        titolo: titolo('il bus sta arrivando'),
        testo: `È verso ${nome(o, e.prossima)}: ${quando(o, f, e.ritardoSec)}`,
      };
    }
    case 'servizio-giu':
      return {
        chiave: 'servizio-giu',
        titolo: titolo(`il servizio del tempo reale non risponde da ${e.daMin} min`),
        testo: 'le notifiche di oggi potrebbero mancare',
      };
    default:
      return null;
  }
}

function decidiRitorno(m: MessaggioPush, ctx: Contesto): (Omit<Notifica, 'id'> & { chiave: string }) | null {
  const scelta = ctx.orarioRitorno?.[String(giornoSettimana(ctx.oggi)) as GiornoScuola] ?? null;
  if (!scelta) return null;
  const corsa = m.corsa ?? null;
  if (corsa === null) {
    // Senza corsa arriva solo il «servizio giù», che vale per tutte le corse del giorno.
    if (m.evento.tipo !== 'servizio-giu') return null;
  } else if (!stessaCorsa(corsa, scelta)) return null;
  const o = corsa === null ? null : corsaPerPartenza(corseRitorno, corsa);
  const verso: Verso = { prefisso: 'Ritorno: ', da: 'dal liceo', sceglifermata: 'la tua fermata del ritorno', partenza: corsa ?? scelta };
  const t = testoDi(m, ctx.fermataRitorno ?? null, o, verso);
  return t && { ...t, chiave: `ritorno:${corsa ?? 'tutte'}:${t.chiave}` };
}

export function decidi(m: MessaggioPush, ctx: Contesto): Notifica | null {
  if (m.v !== VERSIONE_MESSAGGIO || m.data !== ctx.oggi || !ctx.notifiche) return null;
  const t = m.ritorno ? decidiRitorno(m, ctx) : testoDi(m, ctx.fermata, orari, ANDATA);
  if (!t) return null;
  const id = `${m.data}:${t.chiave}`;
  if (ctx.giaMostrate.includes(id)) return null;
  return { id, titolo: t.titolo, testo: t.testo };
}

export function leggiMessaggio(data: Record<string, unknown> | undefined): MessaggioPush | null {
  try {
    const m = JSON.parse(String(data?.msg ?? '')) as MessaggioPush;
    if (typeof m?.v !== 'number' || typeof m.data !== 'string' || typeof m.evento?.tipo !== 'string') return null;
    if (m.ritorno !== undefined && (m.ritorno !== true || (m.corsa !== null && typeof m.corsa !== 'string'))) return null;
    return m;
  } catch {
    return null;
  }
}
