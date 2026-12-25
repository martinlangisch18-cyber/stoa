// Zeigt nur den Aufbau der API-Antworten (Feldnamen, Typen, Anzahl), keine Messwerte.
// Rohdaten landen in ~/.stoa/raw.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { accessToken, DIR } from './google.mjs';

const TYPES = ['sleep', 'daily-heart-rate-variability', 'daily-resting-heart-rate', 'daily-oxygen-saturation',
  'daily-respiratory-rate', 'daily-sleep-temperature-derivations'];
const shape = v => Array.isArray(v) ? (v.length ? [`${v.length}x`, shape(v[0])] : [])
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
  : typeof v === 'string' && /^[A-Z][A-Z_]+$/.test(v) ? `enum ${v}`
  : typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? 'string(Zahl)' : typeof v;

const token = await accessToken();
await mkdir(join(DIR, 'raw'), { recursive: true });
for (const t of TYPES) {
  const r = await fetch(`https://health.googleapis.com/v4/users/me/dataTypes/${t}/dataPoints?pageSize=25`, { signal: AbortSignal.timeout(20_000), headers: { authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.log(`\n## ${t}: ${r.status} ${j.error?.status ?? ''} ${j.error?.message ?? ''}`); continue; }
  await writeFile(join(DIR, 'raw', `${t}.json`), JSON.stringify(j, null, 2));
  const p = j.dataPoints ?? [];
  console.log(`\n## ${t}: ${p.length} Eintraege, weitere Seite: ${!!j.nextPageToken}`);
  if (p.length) console.log(JSON.stringify(shape(p[0]), null, 1));
}
