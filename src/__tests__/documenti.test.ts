// Legami fra documenti e codice: l'architettura nomina ogni modulo, i documenti nominano file che esistono,
// ogni riferimento Rnnn punta a una voce di docs/requisiti.md.
import { existsSync, readdirSync, readFileSync } from 'fs';
import { basename, join } from 'path';

const RADICE = join(__dirname, '..', '..');
const leggi = (p: string) => readFileSync(join(RADICE, p), 'utf8');

// File fuori dal repo o esclusi da git, o creati dal controllo al primo giro, che i documenti possono nominare.
const ESTERNI = new Set(['LEZIONI-APP-ANDROID.md', 'DESIGN.md', 'google-services.json', 'fcm-service-account.json',
  'ritardi-cg4-ritorno.csv', 'prova-ritorno-grezzo.jsonl']); // i log di prova nascono alla prima prova su GitHub

function file(cartella: string): string[] {
  return readdirSync(join(RADICE, cartella), { withFileTypes: true }).flatMap((e) => {
    const p = `${cartella}/${e.name}`;
    if (e.isDirectory()) return e.name === '__tests__' ? [] : file(p);
    return /\.test\.tsx?$/.test(e.name) ? [] : [p];
  });
}

const moduli = [...file('src'), ...file('controllo'), ...file('scripts'), 'index.ts', '.github/workflows/controllo.yml'];
const documenti = ['README.md', 'CLAUDE.md', ...readdirSync(join(RADICE, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
const nomiNelRepo = new Set([...moduli, ...documenti, ...readdirSync(join(RADICE, 'docs'))].map((p) => basename(p)));

describe('documenti', () => {
  test("architettura.md nomina ogni modulo", () => {
    const arch = leggi('docs/architettura.md');
    const mancanti = moduli.filter((m) => !arch.includes(`\`${m}\``) && !arch.includes(`\`${basename(m)}\``));
    expect(mancanti).toEqual([]);
  });

  test('i file nominati nei documenti esistono', () => {
    const rotti: string[] = [];
    for (const doc of documenti) {
      for (const [, nome] of leggi(doc).matchAll(/`([\w./-]+\.(?:tsx?|md|py|sh|ps1|ya?ml|json|jsonl|xlsx|csv))`/g)) {
        const trovato = existsSync(join(RADICE, nome)) || (!nome.includes('/') && (nomiNelRepo.has(nome) || existsSync(join(RADICE, nome))));
        if (!trovato && !ESTERNI.has(basename(nome))) rotti.push(`${doc}: ${nome}`);
      }
    }
    expect(rotti).toEqual([]);
  });

  test('ogni Rnnn citato esiste in requisiti.md, e gli id non si ripetono', () => {
    const ids = [...leggi('docs/requisiti.md').matchAll(/^### (R\d{3}) /gm)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    const definiti = new Set(ids);
    const rotti: string[] = [];
    for (const p of [...documenti, ...moduli]) {
      for (const [id] of leggi(p).matchAll(/\bR\d{3}\b/g)) if (!definiti.has(id)) rotti.push(`${p}: ${id}`);
    }
    expect(rotti).toEqual([]);
  });
});
