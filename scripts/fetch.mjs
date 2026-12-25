// Lokaler Abruf: node scripts/fetch.mjs [--days 14]     Ergebnis: ~/.stoa/data.json (Klartext, nie ins Repo)
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { DIR } from './google.mjs';
import { pull } from './pull.mjs';

const FILE = join(DIR, 'data.json');
const old = await readFile(FILE, 'utf8').then(JSON.parse, e => { if (e.code === 'ENOENT') return { nights: [] }; throw e; });
const i = process.argv.indexOf('--days');
const days = i > 0 ? Number(process.argv[i + 1]) : old.nights.length ? 14 : 400;
if (!Number.isInteger(days) || days < 1) throw new Error('--days braucht eine ganze Zahl ab 1.');
const nights = await pull(old.nights, days);
await writeFile(FILE + '.tmp', JSON.stringify({ updated: new Date().toISOString(), nights }), { mode: 0o600 });
await rename(FILE + '.tmp', FILE);
console.log(`${days} Tage abgerufen. Tage im Verlauf: ${nights.length}, davon mit Schlaf: ${nights.filter(x => x.sleep != null).length}`);
