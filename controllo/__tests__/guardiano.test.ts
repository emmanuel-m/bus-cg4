import { EventoPush } from '../../src/logica/eventi';
// Nei test gli orari sono quelli congelati in test/fixtures: il 22/12 il ritorno ha corse alle 13:10 e 14:10.
import { DipGuardiano, eseguiGuardiano, Fascia } from '../guardiano';

// Orologio finto: «dormi» lo fa avanzare. inCorso risponde con i valori dati, uno per chiamata (l'ultimo si ripete).
function finto(inizio: string, opz: { file?: Record<string, string>; inCorso?: boolean[]; rilanciaErr?: Error; inviaErr?: Error } = {}) {
  let t = new Date(inizio).getTime();
  const partenza = t;
  const risposte = [...(opz.inCorso ?? [false])];
  const rilanci: Fascia[] = [];
  const inviati: [EventoPush[], Fascia][] = [];
  let chiesto = 0;
  const dip: DipGuardiano = {
    ora: () => new Date(t),
    dormi: async (ms) => { t += ms; },
    leggi: async (p) => opz.file?.[p] ?? null,
    inCorso: async () => {
      chiesto++;
      return risposte.length > 1 ? risposte.shift()! : risposte[0];
    },
    rilancia: async (f) => {
      rilanci.push(f);
      if (opz.rilanciaErr) throw opz.rilanciaErr;
    },
    invia: async (e, f) => {
      inviati.push([e, f]);
      if (opz.inviaErr) throw opz.inviaErr;
    },
  };
  return { dip, rilanci, inviati, chiesto: () => chiesto, passatiMin: () => (t - partenza) / 60000 };
}

// A dicembre Roma = UTC+1. Il 22/12/2026 ci sono corse (mattina e ritorno), il 24/12 no (vacanze).
const ALLE = (giorno: string, hhmmUtc: string) => `2026-12-${giorno}T${hhmmUtc}:00Z`;

describe('guardiano del controllo', () => {
  test('giorno senza corse: non fa nulla, mattina e ritorno', async () => {
    const m = finto(ALLE('24', '05:50'));
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('nessuna-corsa');
    const r = finto(ALLE('24', '11:55'));
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('nessuna-corsa');
    expect([...m.rilanci, ...r.rilanci]).toEqual([]);
    expect([...m.inviati, ...r.inviati]).toEqual([]);
    expect(m.chiesto() + r.chiesto()).toBe(0);
  });

  test("avvio di riserva dell'altra stagione, un'ora prima: fuori finestra, nessun rilancio", async () => {
    const m = finto(ALLE('22', '04:50')); // 05:50 a Roma
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('fuori-finestra');
    const r = finto(ALLE('22', '10:55')); // 11:55 a Roma
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('fuori-finestra');
    expect([...m.rilanci, ...r.rilanci]).toEqual([]);
  });

  test('troppo tardi per servire: fuori finestra', async () => {
    const m = finto(ALLE('22', '08:30')); // 09:30 a Roma
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('fuori-finestra');
    const r = finto(ALLE('22', '19:00')); // 20:00 a Roma
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('fuori-finestra');
    expect([...m.rilanci, ...r.rilanci]).toEqual([]);
  });

  test('controllo già finito: esce senza guardare i giri', async () => {
    const m = finto(ALLE('22', '06:50'), { file: { 'log/20261222.fine': 'x\n' } });
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('finito');
    const r = finto(ALLE('22', '12:55'), { file: { 'log/20261222-ritorno.fine': 'x\n' } });
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('finito');
    expect(m.chiesto() + r.chiesto()).toBe(0);
  });

  test('il «fine» della mattina non vale per il ritorno', async () => {
    const r = finto(ALLE('22', '11:55'), { file: { 'log/20261222.fine': 'x\n' }, inCorso: [true] });
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('in-corso');
  });

  test('controllo in corso: tutto bene', async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [true] });
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('in-corso');
    expect(m.rilanci).toEqual([]);
    expect(m.passatiMin()).toBe(0);
  });

  test('controllo fermo e rilancio riuscito: nessun avviso ai telefoni', async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [false, true] });
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('rilanciato');
    expect(m.rilanci).toEqual(['mattina']);
    expect(m.inviati).toEqual([]);
    expect(m.passatiMin()).toBe(10);
  });

  test('controllo fermo anche dopo il rilancio: un avviso «servizio giù» ai telefoni', async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [false, false] });
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('fermo');
    expect(m.rilanci).toEqual(['mattina']);
    expect(m.inviati).toEqual([[[{ tipo: 'servizio-giu', daMin: 20 }], 'mattina']]); // dalle 06:40 alle 07:00
  });

  test("ritorno fermo: l'avviso va alla fascia del ritorno", async () => {
    const r = finto(ALLE('22', '11:55'), { inCorso: [false, false] });
    expect((await eseguiGuardiano(r.dip, 'ritorno')).esito).toBe('fermo');
    expect(r.rilanci).toEqual(['ritorno']);
    expect(r.inviati).toEqual([[[{ tipo: 'servizio-giu', daMin: 5 }], 'ritorno']]); // dalle 13:00 alle 13:05
  });

  test('il controllo rilanciato finisce durante l\'attesa: rilanciato, nessun avviso', async () => {
    const file: Record<string, string> = {};
    const m = finto(ALLE('22', '08:22'), { file, inCorso: [false, false] }); // 09:22 a Roma
    const dormi = m.dip.dormi;
    m.dip.dormi = async (ms) => { await dormi(ms); file['log/20261222.fine'] = 'x\n'; };
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('rilanciato');
    expect(m.inviati).toEqual([]);
  });

  test('il rilancio fallisce: aspetta lo stesso, riguarda e avvisa', async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [false, false], rilanciaErr: new Error('HTTP 403') });
    const r = await eseguiGuardiano(m.dip, 'mattina');
    expect(r.esito).toBe('fermo');
    expect(m.passatiMin()).toBe(10);
    expect(m.inviati).toHaveLength(1);
    expect(r.righe.join('\n')).toContain('HTTP 403');
  });

  test('il rilancio fallisce ma il controllo intanto è partito: rilanciato, nessun avviso', async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [false, true], rilanciaErr: new Error('HTTP 500') });
    expect((await eseguiGuardiano(m.dip, 'mattina')).esito).toBe('rilanciato');
    expect(m.inviati).toEqual([]);
  });

  test("l'invio dell'avviso fallisce: l'esito resta «fermo» e l'errore è nel racconto", async () => {
    const m = finto(ALLE('22', '05:50'), { inCorso: [false, false], inviaErr: new Error('FCM 500') });
    const r = await eseguiGuardiano(m.dip, 'mattina');
    expect(r.esito).toBe('fermo');
    expect(r.righe.join('\n')).toContain('FCM 500');
  });

  test('prova in un giorno senza corse, controllo fermo: dice che cosa farebbe e non fa nulla', async () => {
    const m = finto(ALLE('24', '09:00'));
    const r = await eseguiGuardiano(m.dip, 'mattina', { prova: true });
    expect(r.esito).toBe('prova');
    expect(m.rilanci).toEqual([]);
    expect(m.inviati).toEqual([]);
    expect(m.passatiMin()).toBe(0);
    expect(r.righe.join('\n')).toMatch(/rilancerei/i);
  });

  test('prova con il controllo in corso: lo dice', async () => {
    const m = finto(ALLE('24', '09:00'), { inCorso: [true] });
    expect((await eseguiGuardiano(m.dip, 'ritorno', { prova: true })).esito).toBe('in-corso');
  });
});
