// Su ogni telefono: dato un messaggio push del controllo, decide se e cosa mostrare (fermata scelta, già mostrate).
import { EventoPush, PASSO_RITARDO_MIN } from '../logica/eventi';
import orariJson from '../logica/orari.json';
import { hhmmDa, minutiDa } from '../logica/ora';
import { Orari } from '../logica/tipi';

const orari = orariJson as Orari;
export const VERSIONE_MESSAGGIO = 1;
const ARRIVO_FERMATE_PRIMA = 2;

export type MessaggioPush = { v: number; data: string; evento: EventoPush };
export type Notifica = { id: string; titolo: string; testo: string };
export type Contesto = { fermata: number | null; notifiche: boolean; oggi: string; giaMostrate: string[] };

const eta = (fermata: number, ritardoSec: number | null) =>
  ritardoSec === null ? null : hhmmDa(minutiDa(orari.fermate[fermata].orario) + Math.round(ritardoSec / 60));
const quando = (fermata: number, ritardoSec: number | null) => {
  const e = eta(fermata, ritardoSec);
  return e ? `a ${nome(fermata)} verso le ${e}` : `a ${nome(fermata)}: orario stimato non disponibile`;
};
// Partenza osservata rispetto all'orario del capolinea (letture ogni minuto: precisione di circa un minuto).
const scarto = (alle: string) => {
  const d = minutiDa(orari.fermate[0].orario) - minutiDa(alle);
  return d > 0 ? `${d} min in anticipo` : d < 0 ? `${-d} min in ritardo` : 'in orario';
};
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nome = (i: number) => orari.fermate[Math.min(i, orari.fermate.length - 1)].nomeBreve;

function testoDi(m: MessaggioPush, fermata: number | null): Omit<Notifica, 'id'> & { chiave: string } | null {
  const e = m.evento;
  switch (e.tipo) {
    case 'partito':
      return {
        chiave: 'partito',
        titolo: `Partito dal capolinea alle ${e.alle}, ${scarto(e.alle)}`,
        testo: fermata === null ? "Scegli la tua fermata nell'app per sapere quando arriva" : maiuscola(quando(fermata, e.ritardoSec)),
      };
    case 'non-partito':
      return { chiave: 'non-partito', titolo: `Il bus non risulta partito (${e.alle})`, testo: `La corsa delle ${orari.fermate[0].orario} risulta ancora in attesa` };
    case 'ritardo': {
      if (fermata === null || e.prossima > fermata) return null;
      const min = Math.round(e.ritardoSec / 60);
      return {
        chiave: `ritardo:${Math.floor(min / PASSO_RITARDO_MIN) * PASSO_RITARDO_MIN}`,
        titolo: `Bus in ritardo di ${min} min`,
        testo: maiuscola(quando(fermata, e.ritardoSec)),
      };
    }
    case 'posizione': {
      if (fermata === null) return null;
      const mancano = fermata - e.prossima;
      if (mancano < 0 || mancano > ARRIVO_FERMATE_PRIMA) return null;
      return {
        chiave: 'arrivo',
        titolo: 'Il bus sta arrivando',
        testo: `È verso ${nome(e.prossima)}: ${quando(fermata, e.ritardoSec)}`,
      };
    }
    case 'servizio-giu':
      return { chiave: 'servizio-giu', titolo: `Il servizio del tempo reale non risponde da ${e.daMin} min`, testo: 'le notifiche di oggi potrebbero mancare' };
    default:
      return null;
  }
}

export function decidi(m: MessaggioPush, ctx: Contesto): Notifica | null {
  if (m.v !== VERSIONE_MESSAGGIO || m.data !== ctx.oggi || !ctx.notifiche) return null;
  const t = testoDi(m, ctx.fermata);
  if (!t) return null;
  const id = `${m.data}:${t.chiave}`;
  if (ctx.giaMostrate.includes(id)) return null;
  return { id, titolo: t.titolo, testo: t.testo };
}

export function leggiMessaggio(data: Record<string, unknown> | undefined): MessaggioPush | null {
  try {
    const m = JSON.parse(String(data?.msg ?? '')) as MessaggioPush;
    return typeof m?.v === 'number' && typeof m.data === 'string' && typeof m.evento?.tipo === 'string' ? m : null;
  } catch {
    return null;
  }
}
