// Date e orari sempre nel fuso di Roma: il controllo gira su GitHub in UTC e il telefono potrebbe essere altrove.

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export type OraRoma = { data: string; minuti: number; hhmm: string };

export function oraRoma(d: Date): OraRoma {
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(d)) p[x.type] = x.value;
  const minuti = Number(p.hour) * 60 + Number(p.minute);
  return { data: `${p.year}${p.month}${p.day}`, minuti, hhmm: hhmmDa(minuti) };
}

export function minutiDa(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Ritardo in minuti, arrotondato al più vicino: lo stesso numero per schermata, notifiche e soglie (R011, R024).
export function minutiRitardo(sec: number): number {
  return Math.round(sec / 60);
}

export function hhmmDa(minuti: number): string {
  const t = Math.round(minuti);
  const h = Math.floor(t / 60);
  const m = t - h * 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
