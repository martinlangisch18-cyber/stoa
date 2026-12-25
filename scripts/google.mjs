// Gemeinsame Helfer. Geheimnisse liegen in ~/.stoa, nie im Projekt.
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const DIR = join(homedir(), '.stoa');
export const SCOPES = [
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
];
// In GitHub Actions kommen die Zugangsdaten aus Secrets, lokal aus ~/.stoa.
export const loadClient = async () => JSON.parse(process.env.STOA_CLIENT || await readFile(join(DIR, 'client.json'), 'utf8')).installed;
export const saveToken = t => writeFile(join(DIR, 'token.json'), JSON.stringify(t, null, 2), { mode: 0o600 });

export async function tokenRequest(client, params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(20_000),
    body: new URLSearchParams({ client_id: client.client_id, client_secret: client.client_secret, ...params }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Token-Anfrage: ${r.status} ${j.error} ${j.error_description ?? ''}`);
  return j;
}
export async function accessToken() {
  const refresh_token = process.env.STOA_REFRESH_TOKEN?.trim() || JSON.parse(await readFile(join(DIR, 'token.json'), 'utf8')).refresh_token;
  return (await tokenRequest(await loadClient(), { grant_type: 'refresh_token', refresh_token })).access_token;
}
