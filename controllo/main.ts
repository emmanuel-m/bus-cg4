// Avvio del controllo su GitHub Actions: collega eseguiControllo a rete, file e git.
// Uso: npx tsx controllo/main.ts [--prova]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { URL_CORSE } from '../src/dati/scarica';
import { oraRoma } from '../src/logica/ora';
import { eseguiControllo, FILE_CSV } from './controllo';
import { credenzialiDaJson, inviaPush } from './push';

const git = (...args: string[]) => execFileSync('git', args, { stdio: 'inherit' });

async function commit(msg: string) {
  git('add', 'log', FILE_CSV);
  try {
    execFileSync('git', ['diff', '--cached', '--quiet']);
    return; // niente da salvare
  } catch {
    /* ci sono modifiche */
  }
  git('commit', '-q', '-m', msg);
  for (let i = 0; i < 3; i++) {
    try {
      git('push', '-q');
      return;
    } catch {
      try {
        git('pull', '--rebase', '-q');
      } catch (e) {
        execFileSync('git', ['rebase', '--abort'], { stdio: 'ignore' });
        throw e;
      }
    }
  }
  console.error('Push non riuscito dopo 3 tentativi: riprovo al prossimo commit');
}

async function main() {
  const prova = process.argv.includes('--prova');
  const cred = prova ? null : await credenzialiDaJson(process.env.FCM_SERVICE_ACCOUNT);
  const esito = await eseguiControllo(
    {
      ora: () => new Date(),
      dormi: (ms) => new Promise((r) => setTimeout(r, ms)),
      scarica: async () => {
        const r = await fetch(URL_CORSE, { headers: { 'User-Agent': 'bus-cg4 (github.com/emmanuel-m/bus-cg4)' }, signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      },
      invia: (eventi) => inviaPush(eventi, oraRoma(new Date()).data, cred),
      salva: async (p, testo) => {
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(p, testo);
      },
      leggi: async (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null),
      commit,
    },
    { prova },
  );
  console.log(`Controllo: ${esito}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
