// Holt die letzten Tage aller Datentypen und fuehrt sie mit dem bisherigen Verlauf zusammen.
import { accessToken } from './google.mjs';
import { merge, night, nights, nightDay, HR_STEP, DAILY } from './transform.mjs';

const BASE = 'https://health.googleapis.com/v4/users/me/dataTypes/', types = ['sleep', ...Object.keys(DAILY)];
const date = off => new Date(Date.now() + off * 86_400_000).toISOString().slice(0, 10);

async function get(url, token, body) {
  for (let n = 0; ; n++) {
    const r = await fetch(url, { ...(body && { method: 'POST', body: JSON.stringify(body) }), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (r.ok) return r.json();
    if (n < 3 && (r.status === 429 || r.status >= 500)) { await r.body?.cancel(); await new Promise(f => setTimeout(f, 1000 * 2 ** n + Math.random() * 500)); continue; }
    const j = await r.json().catch(() => ({}));
    throw new Error(`${new URL(url).pathname.split('/')[5]}: ${r.status} ${j.error?.status ?? ''} ${j.error?.message ?? ''}`);
  }
}
async function all(type, days, token) {
  const sleep = type === 'sleep', field = sleep ? 'sleep.interval.civil_end_time' : `${type.replaceAll('-', '_')}.date`;
  const from = date(-days), to = date(2); // bis uebermorgen, damit keine Zeitzone den heutigen Tag abschneidet
  const out = []; let pageToken = '';
  do {
    const q = new URLSearchParams({ filter: `${field} >= "${from}" AND ${field} < "${to}"`, pageSize: '25' });
    if (pageToken) q.set('pageToken', pageToken);
    const j = await get(`${BASE}${type}/dataPoints${sleep ? ':reconcile' : ''}?${q}`, token);
    out.push(...(j.dataPoints ?? [])); pageToken = j.nextPageToken;
  } while (pageToken);
  return out;
}

// Puls je Nacht. Fertige Naechte werden nicht noch einmal geholt, nur die letzten 3 Tage und geaenderte.
async function pulse(old, sleep, token) {
  const have = new Map(old.map(x => [x.d, x])), fresh = date(-3);
  const todo = sleep.map(p => p.sleep).filter(s => {
    const n = night(s), o = have.get(n.d);
    return n.d >= fresh || !o?.hr || o.bed !== n.bed || o.len !== n.len;
  });
  const worker = async () => {
    for (let s; (s = todo.pop());) {
      const { startTime, endTime } = s.interval, hr = []; let pageToken;
      do {
        const j = await get(`${BASE}heart-rate/dataPoints:rollUp`, token, { range: { startTime, endTime }, windowSize: `${HR_STEP * 60}s`, pageSize: 2000, ...(pageToken && { pageToken }) });
        hr.push(...(j.rollupDataPoints ?? [])); pageToken = j.nextPageToken;
      } while (pageToken);
      s.hr = hr;
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
}

// Schlaegt ein Datentyp fehl, bricht alles ab und der alte Stand bleibt unveraendert.
export async function pull(old, days) {
  const token = await accessToken();
  const raw = Object.fromEntries(await Promise.all(types.map(async t => [t, await all(t, days + (t === 'sleep'), token)])));
  // Einen Tag mehr holen, damit der aeltesten Nacht kein Abschnitt vor Mitternacht fehlt.
  raw.sleep = nights(raw.sleep).filter(p => nightDay(p.sleep) >= date(-days));
  await pulse(old, raw.sleep, token);
  return merge(old, raw);
}
