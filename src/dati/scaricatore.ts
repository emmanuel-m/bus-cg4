// Lo scaricamento del tempo reale, uno solo per tutta l'app: subito all'avvio, poi ogni 30 secondi (R007), con
// pause crescenti dopo gli errori; se non serve (giorno senza corse, ritmo.ts) resta in attesa senza scaricare.
// Qui non c'è né React né rete: chi lo usa (DatiContext) gli dà lo scarico e riceve lo stato; così il ritmo delle
// richieste si prova con un orologio finto.
import { ErroreDati, INTERVALLO_MS, pausaDopoErrori } from './errori';
import { ErroreScarico } from './scarica';

export type StatoDati = {
  grezzo: unknown | null; // l'ultima risposta riuscita, così com'è arrivata: ogni scheda la legge con i suoi orari
  ultimoOk: Date | null;
  errore: ErroreDati | null; // dell'ultimo tentativo; i dati di prima restano
  caricando: boolean;
};

export const STATO_INIZIALE: StatoDati = { grezzo: null, ultimoOk: null, errore: null, caricando: false };

type Dipendenze = {
  scarica: () => Promise<unknown>;
  ora: () => Date;
  onStato: (s: StatoDati) => void;
  serve?: (ultimoOk: Date | null) => boolean; // c'è qualcosa da aggiornare? Senza, sempre sì
  onImprevisto?: (e: unknown) => void; // forma della risposta cambiata o errore non previsto: da segnalare
};

export function creaScaricatore(dip: Dipendenze) {
  let stato = STATO_INIZIALE;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let errori = 0;
  let inCorso = false;
  let attivo = false;

  const emetti = (p: Partial<StatoDati>) => {
    stato = { ...stato, ...p };
    dip.onStato(stato);
  };

  // Allo scadere dell'intervallo: si scarica se serve o se l'ultimo tentativo è fallito, altrimenti si riguarda dopo.
  const prossimo = () => {
    if (errori > 0 || (dip.serve?.(stato.ultimoOk) ?? true)) void carica();
    else timer = setTimeout(prossimo, INTERVALLO_MS);
  };

  const carica = async () => {
    if (inCorso) return;
    inCorso = true;
    clearTimeout(timer);
    emetti({ caricando: true });
    try {
      const grezzo = await dip.scarica();
      errori = 0;
      emetti({ grezzo, ultimoOk: dip.ora(), errore: null, caricando: false });
    } catch (e) {
      errori += 1;
      // Rete assente, tempo scaduto ed errori HTTP sono normali; forma cambiata ed errori imprevisti si segnalano.
      if (!(e instanceof ErroreScarico) || e.errore.tipo === 'formato' || e.errore.tipo === 'sconosciuto') dip.onImprevisto?.(e);
      emetti({ errore: e instanceof ErroreScarico ? e.errore : { tipo: 'sconosciuto', quando: dip.ora() }, caricando: false });
    } finally {
      inCorso = false;
      if (attivo) timer = setTimeout(prossimo, errori ? pausaDopoErrori(errori) : INTERVALLO_MS);
    }
  };

  return {
    // Comincia a scaricare (subito, poi a intervalli). Chiamarlo di nuovo mentre è attivo non fa nulla.
    avvia() {
      if (attivo) return;
      attivo = true;
      void carica();
    },
    // Smette (app in background): uno scaricamento già partito finisce, ma non ne seguono altri.
    ferma() {
      attivo = false;
      clearTimeout(timer);
    },
    // Scarica adesso («Aggiorna», rete tornata), se non c'è già uno scaricamento in corso.
    aggiorna() {
      void carica();
    },
    erroriDiFila: () => errori,
  };
}

export type Scaricatore = ReturnType<typeof creaScaricatore>;
