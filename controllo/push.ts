// Notifiche push: un messaggio «solo dati» per evento all'argomento FCM della corsa.
// Ogni telefono è iscritto all'argomento e decide da sé cosa mostrare (fermata scelta, già mostrate).
import { EventoPush } from '../src/logica/eventi';

export const ARGOMENTO = 'cg4-mattina';
// Il ritorno ha un argomento suo: le app vecchie, iscritte solo al mattino, non ne ricevono i messaggi (R039).
export const ARGOMENTO_RITORNO = 'cg4-ritorno';

export type Destinazione = { argomento: string; corsa?: string | null };

export type CredenzialiFcm = { projectId: string; token: () => Promise<string> };
type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<Response>;

export async function inviaPush(
  eventi: EventoPush[],
  data: string,
  cred: CredenzialiFcm | null,
  fetchFn: FetchFn = fetch,
  dest: Destinazione = { argomento: ARGOMENTO },
): Promise<void> {
  if (!cred) {
    console.log('FCM_SERVICE_ACCOUNT assente: notifiche non inviate', eventi.map((e) => e.tipo).join(','));
    return;
  }
  const token = await cred.token();
  for (const evento of eventi) {
    const msg = dest.argomento === ARGOMENTO_RITORNO
      ? { v: 1, data, ritorno: true, corsa: dest.corsa ?? null, evento }
      : { v: 1, data, evento };
    const message = {
      topic: dest.argomento,
      data: { msg: JSON.stringify(msg) },
      android: { priority: 'HIGH', ttl: '600s' },
      apns: {
        headers: { 'apns-priority': '5', 'apns-push-type': 'background' },
        payload: { aps: { 'content-available': 1 } },
      },
    };
    const r = await fetchFn(`https://fcm.googleapis.com/v1/projects/${cred.projectId}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    if (!r.ok) throw new Error(`FCM ha rifiutato il messaggio ${evento.tipo}: HTTP ${r.status} ${await r.text()}`);
  }
}

// Credenziali dal JSON del service account Firebase (segreto FCM_SERVICE_ACCOUNT dell'Action).
export async function credenzialiDaJson(json: string | undefined): Promise<CredenzialiFcm | null> {
  if (!json || !json.trim()) return null;
  let sa: { project_id: string; client_email: string; private_key: string };
  try {
    sa = JSON.parse(json);
  } catch {
    // Messaggio fisso: l'errore di JSON.parse può citare un pezzo della chiave, e i log delle Action sono pubblici
    throw new Error('FCM_SERVICE_ACCOUNT non è un JSON valido');
  }
  const { JWT } = await import('google-auth-library');
  const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
  return {
    projectId: sa.project_id,
    token: async () => {
      const t = await jwt.getAccessToken();
      if (!t.token) throw new Error('Token OAuth di Firebase non ottenuto');
      return t.token;
    },
  };
}
