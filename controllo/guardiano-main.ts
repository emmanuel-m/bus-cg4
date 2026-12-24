// Avvio del guardiano su GitHub Actions: collega eseguiGuardiano a GitHub (comando gh) e alle notifiche.
// Uso: npx tsx controllo/guardiano-main.ts [--ritorno] [--prova]   (serve GH_TOKEN)
// Esce con errore quando ha dovuto intervenire: così GitHub manda la mail.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import { oraRoma } from '../src/logica/ora';
import { eseguiGuardiano, Fascia } from './guardiano';
import { ARGOMENTO, ARGOMENTO_RITORNO, credenzialiDaJson, inviaPush } from './push';

const REPO = process.env.GITHUB_REPOSITORY ?? 'emmanuel-m/bus-cg4';
const dormi = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function gh(...args: string[]): string {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
  } catch (e) {
    const stderr = (e as { stderr?: string }).stderr?.trim();
    throw new Error(stderr || (e instanceof Error ? e.message : String(e)));
  }
}

// Solo per le letture: un singhiozzo di GitHub non deve fermare il guardiano.
async function leggiGh<T>(lettura: () => T): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return lettura();
    } catch (e) {
      if (i === 2) throw e;
      await dormi(5000);
    }
  }
}

async function main() {
  const prova = process.argv.includes('--prova');
  const fascia: Fascia = process.argv.includes('--ritorno') ? 'ritorno' : 'mattina';
  const { esito, righe } = await eseguiGuardiano(
    {
      ora: () => new Date(),
      dormi,
      leggi: (percorso) => leggiGh(() => {
        try {
          return gh('api', `repos/${REPO}/contents/${percorso}?ref=main`, '-H', 'Accept: application/vnd.github.raw+json');
        } catch (e) {
          if (e instanceof Error && e.message.includes('HTTP 404')) return null;
          throw e;
        }
      }),
      inCorso: () => leggiGh(() => {
        const giri = gh('run', 'list', '-R', REPO, '--workflow', 'controllo.yml', '--status', 'in_progress', '--limit', '5', '--json', 'databaseId');
        return (JSON.parse(giri) as unknown[]).length > 0;
      }),
      rilancia: async (f) => {
        gh('workflow', 'run', 'controllo.yml', '-R', REPO, '--ref', 'main', '-f', 'prova=false', '-f', `fascia=${f}`);
      },
      invia: async (eventi, f) => {
        const cred = await credenzialiDaJson(process.env.FCM_SERVICE_ACCOUNT);
        if (!cred) throw new Error('FCM_SERVICE_ACCOUNT assente');
        const dest = f === 'ritorno' ? { argomento: ARGOMENTO_RITORNO, corsa: null } : { argomento: ARGOMENTO };
        await inviaPush(eventi, oraRoma(new Date()).data, cred, fetch, dest);
      },
    },
    fascia,
    { prova },
  );
  console.log([`Guardiano: ${esito}`, ...righe].join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Guardiano: ${esito}\n\n${righe.map((r) => `- ${r}`).join('\n')}\n`);
  }
  if (esito === 'rilanciato' || esito === 'fermo') process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
