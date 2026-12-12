// Tipi condivisi tra app e controllo su GitHub.

export type Fermata = {
  indice: number;
  stopId: string;
  nome: string;
  nomeBreve: string;
  orario: string; // "HH:MM", ora di Roma
};

export type Orari = {
  tripId: string;
  altriTripId: string[]; // id della stessa corsa in GTFS precedenti: il tempo reale può usarli ancora
  linea: string;
  fermate: Fermata[];
  giorni: string[]; // "AAAAMMGG" in cui la corsa c'è
  periodo: { dal: string; al: string };
  fonte: string;
  generato: string;
};
