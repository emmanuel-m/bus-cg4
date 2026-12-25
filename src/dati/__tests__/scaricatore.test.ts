import { ErroreScarico } from '../scarica';
import { creaScaricatore, StatoDati } from '../scaricatore';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Uno scaricatore con uno scarico finto: `esiti` dice, chiamata per chiamata, se riesce ('ok') o con quale errore fallisce.
function prova(esiti: ('ok' | 'offline' | 'boh')[] = []) {
  const stati: StatoDati[] = [];
  let n = 0;
  const scarica = jest.fn(async () => {
    const esito = esiti[n++] ?? 'ok';
    if (esito === 'offline') throw new ErroreScarico({ tipo: 'offline', quando: new Date() });
    if (esito === 'boh') throw new Error('boh');
    return { risposta: n };
  });
  const s = creaScaricatore({ scarica, ora: () => new Date(), onStato: (x) => stati.push(x) });
  return { s, scarica, stati, ultimo: () => stati[stati.length - 1] };
}
const passano = (ms: number) => jest.advanceTimersByTimeAsync(ms);

test('dopo avvia scarica subito e poi una volta ogni 30 secondi', async () => {
  const p = prova();
  p.s.avvia();
  await passano(95000);
  expect(p.scarica).toHaveBeenCalledTimes(4); // a 0, 30, 60 e 90 secondi
  expect(p.ultimo()).toMatchObject({ grezzo: { risposta: 4 }, errore: null, caricando: false });
  expect(p.ultimo().ultimoOk).toBeInstanceOf(Date);
});

test('avvia due volte (due schede) non raddoppia le richieste', async () => {
  const p = prova();
  p.s.avvia();
  p.s.avvia();
  await passano(65000);
  expect(p.scarica).toHaveBeenCalledTimes(3);
});

test('aggiorna durante uno scaricamento in corso non ne fa partire un altro, e dopo resta un solo timer', async () => {
  let sblocca: (v: unknown) => void = () => undefined;
  const scarica = jest.fn(() => new Promise<unknown>((r) => { sblocca = r; }));
  const s = creaScaricatore({ scarica, ora: () => new Date(), onStato: () => undefined });
  s.avvia();
  s.aggiorna();
  s.aggiorna();
  expect(scarica).toHaveBeenCalledTimes(1);
  sblocca({});
  await passano(29000);
  expect(scarica).toHaveBeenCalledTimes(1);
  await passano(1000);
  expect(scarica).toHaveBeenCalledTimes(2);
});

test('aggiorna a riposo scarica subito e fa ripartire i 30 secondi da lì', async () => {
  const p = prova();
  p.s.avvia();
  await passano(10000);
  p.s.aggiorna();
  await passano(0);
  expect(p.scarica).toHaveBeenCalledTimes(2);
  await passano(29000); // a 39 s dall'avvio: il vecchio timer dei 30 s non deve scattare
  expect(p.scarica).toHaveBeenCalledTimes(2);
  await passano(1000);
  expect(p.scarica).toHaveBeenCalledTimes(3);
});

test('dopo gli errori le pause crescono (30, 60, 120 s al massimo) e un successo riporta a 30 s', async () => {
  const p = prova(['offline', 'offline', 'offline', 'offline', 'ok']);
  p.s.avvia();
  await passano(0);
  expect(p.s.erroriDiFila()).toBe(1);
  await passano(30000);
  expect(p.scarica).toHaveBeenCalledTimes(2);
  await passano(59000);
  expect(p.scarica).toHaveBeenCalledTimes(2);
  await passano(1000);
  expect(p.scarica).toHaveBeenCalledTimes(3);
  await passano(120000);
  expect(p.scarica).toHaveBeenCalledTimes(4);
  await passano(120000);
  expect(p.scarica).toHaveBeenCalledTimes(5); // riuscita
  expect(p.s.erroriDiFila()).toBe(0);
  await passano(30000);
  expect(p.scarica).toHaveBeenCalledTimes(6);
});

test('un errore dice il suo tipo e conserva i dati di prima', async () => {
  const p = prova(['ok', 'offline', 'boh']);
  p.s.avvia();
  await passano(30000);
  expect(p.ultimo()).toMatchObject({ grezzo: { risposta: 1 }, errore: { tipo: 'offline' }, caricando: false });
  await passano(30000);
  expect(p.ultimo()).toMatchObject({ grezzo: { risposta: 1 }, errore: { tipo: 'sconosciuto' } });
});

test('dopo ferma nessuna richiesta; avvia di nuovo scarica subito', async () => {
  const p = prova();
  p.s.avvia();
  await passano(0);
  p.s.ferma();
  await passano(300000);
  expect(p.scarica).toHaveBeenCalledTimes(1);
  p.s.avvia();
  await passano(0);
  expect(p.scarica).toHaveBeenCalledTimes(2);
});

test('risposta dalla forma sbagliata: restano i dati e l\'ora di prima, le pause crescono, e si segnala', async () => {
  const stati: StatoDati[] = [];
  const segnalati: unknown[] = [];
  let n = 0;
  const scarica = jest.fn(async () => {
    if (n++ === 0) return { buona: true };
    throw new ErroreScarico({ tipo: 'formato', quando: new Date() });
  });
  const s = creaScaricatore({ scarica, ora: () => new Date(), onStato: (x) => stati.push(x), onImprevisto: (e) => segnalati.push(e) });
  s.avvia();
  await passano(0);
  const primaOra = stati[stati.length - 1].ultimoOk;
  await passano(30000);
  expect(stati[stati.length - 1]).toMatchObject({ grezzo: { buona: true }, ultimoOk: primaOra, errore: { tipo: 'formato' } });
  expect(segnalati).toHaveLength(1);
  await passano(30000);
  expect(scarica).toHaveBeenCalledTimes(3);
  await passano(59000);
  expect(scarica).toHaveBeenCalledTimes(3); // dopo due errori la pausa è 60 s
});

test('telefono senza rete: non è un errore da segnalare', async () => {
  const segnalati: unknown[] = [];
  const s = creaScaricatore({
    scarica: async () => { throw new ErroreScarico({ tipo: 'offline', quando: new Date() }); },
    ora: () => new Date(), onStato: () => undefined, onImprevisto: (e) => segnalati.push(e),
  });
  s.avvia();
  await passano(0);
  expect(segnalati).toHaveLength(0);
});

describe('giorni senza corse (R007)', () => {
  // Uno scaricatore a cui si dice, con `serve`, se c'è qualcosa da aggiornare.
  function conServe(esiti: ('ok' | 'offline')[] = []) {
    const giorno = { serve: false };
    let n = 0;
    const scarica = jest.fn(async () => {
      if (esiti[n++] === 'offline') throw new ErroreScarico({ tipo: 'offline', quando: new Date() });
      return {};
    });
    const s = creaScaricatore({ scarica, ora: () => new Date(), onStato: () => undefined, serve: () => giorno.serve });
    return { s, scarica, giorno };
  }

  test('scarica all\'apertura, poi più niente finché non si tocca «Aggiorna»', async () => {
    const p = conServe();
    p.s.avvia();
    await passano(3600000);
    expect(p.scarica).toHaveBeenCalledTimes(1);
    p.s.aggiorna();
    await passano(3600000);
    expect(p.scarica).toHaveBeenCalledTimes(2);
  });

  test('un errore all\'apertura si ritenta finché non riesce, poi basta', async () => {
    const p = conServe(['offline', 'offline', 'ok']);
    p.s.avvia();
    await passano(3600000);
    expect(p.scarica).toHaveBeenCalledTimes(3);
  });

  test('app aperta a mezzanotte: quando torna un giorno con corse riparte da sola', async () => {
    const p = conServe();
    p.s.avvia();
    await passano(300000);
    expect(p.scarica).toHaveBeenCalledTimes(1);
    p.giorno.serve = true;
    await passano(30000);
    expect(p.scarica).toHaveBeenCalledTimes(2);
    await passano(30000);
    expect(p.scarica).toHaveBeenCalledTimes(3);
  });

  test('dopo ferma neanche il controllo del giorno resta acceso', async () => {
    const p = conServe();
    p.s.avvia();
    await passano(60000);
    p.s.ferma();
    p.giorno.serve = true;
    await passano(300000);
    expect(p.scarica).toHaveBeenCalledTimes(1);
  });
});
