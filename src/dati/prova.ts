// Solo sviluppo: situazioni simulate per vedere la schermata quando il bus non è in viaggio.
// Si accendono a mano dal menu «Dati di prova» (visibile solo in __DEV__) e sono sempre etichettate.
export type Prova = { nome: string; now: string; json: unknown; errore?: 'offline' | 'http' };

const corsa = (x: Record<string, unknown>) => ({
  trip: 'Csgf4_A_SCOL_LU_VE_001', linea: 'UdR4Schiaffini_Csgf4', stato: 'IN_SERVICE', ritardo: 0, prossima: 0,
  percentuale: 0, segnale: null, fermate: [], soppresse: [], targa: 'AB123CD', ...x,
});

export const PROVE: Prova[] = [
  { nome: 'In attesa (06:55)', now: '2026-12-03T06:55:00+01:00',
    json: { aggiornato: '2026-12-03T05:54:50Z', corse: [corsa({ stato: 'PENDING', prossima: null, targa: null })] } },
  { nome: 'In viaggio con ritardo (07:30)', now: '2026-12-03T07:30:00+01:00',
    json: { aggiornato: '2026-12-03T06:29:50Z', corse: [corsa({ prossima: 4, ritardo: 420, percentuale: 30, segnale: '2026-12-03T06:29:30Z' })] } },
  { nome: 'In viaggio in anticipo (07:20)', now: '2026-12-03T07:20:00+01:00',
    json: { aggiornato: '2026-12-03T06:19:50Z', corse: [corsa({ prossima: 5, ritardo: -480, percentuale: 40, segnale: '2026-12-03T06:19:40Z' })] } },
  { nome: 'Non risulta partito (07:20)', now: '2026-12-03T07:20:00+01:00',
    json: { aggiornato: '2026-12-03T06:19:50Z', corse: [corsa({ stato: 'PENDING', prossima: null, targa: null })] } },
  { nome: 'Segnale vecchio (07:40)', now: '2026-12-03T07:40:00+01:00',
    json: { aggiornato: '2026-12-03T06:39:50Z', corse: [corsa({ prossima: 6, ritardo: 120, segnale: '2026-12-03T06:31:00Z' })] } },
  { nome: 'Già passato (07:50)', now: '2026-12-03T07:50:00+01:00',
    json: { aggiornato: '2026-12-03T06:49:50Z', corse: [corsa({ prossima: 9, ritardo: 60, segnale: '2026-12-03T06:49:30Z' })] } },
  { nome: 'Senza rete', now: '2026-12-03T07:30:00+01:00', json: null, errore: 'offline' },
  { nome: 'Servizio giù (503)', now: '2026-12-03T07:30:00+01:00', json: null, errore: 'http' },
];
