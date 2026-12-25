// Baut die Webseite in dist/: index.html und die verschluesselte Datendatei. Laeuft stuendlich in GitHub Actions.
// Die Logs sind oeffentlich, deshalb keine Messwerte und keine Anzahlen ausgeben.
import { mkdir, writeFile, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { pull } from './pull.mjs';
import { encrypt, decrypt } from './crypto.mjs';

const pw = process.env.STOA_PASSWORD?.trim();
if (!pw || pw.length < 20) throw new Error('STOA_PASSWORD fehlt oder ist kuerzer als 20 Zeichen.');
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const url = process.env.STOA_OLD_URL || (repo && `https://${owner}.github.io/${repo}/data.enc.json`);

// Bisheriger Verlauf aus der veroeffentlichten Datei. Gibt es keinen lesbaren, wird alles neu von Google geholt.
let old = [], salt;
if (url) {
  const r = await fetch(`${url}?t=${Date.now()}`, { signal: AbortSignal.timeout(20_000) });
  if (r.ok) {
    const f = await r.json();
    try { old = (await decrypt(f, pw)).nights; salt = f.salt; } catch { console.log('Bisherige Datei passt nicht zum Passwort, Verlauf wird neu aufgebaut.'); }
  } else if (r.status !== 404) throw new Error(`Bisherige Datei nicht erreichbar: ${r.status}`);
}
const nights = await pull(old, old.length ? 14 : 400);
const out = join(import.meta.dirname, '..', 'dist');
await mkdir(out, { recursive: true });
for (const f of ['index.html', 'datenschutz.html', 'manifest.webmanifest', 'sw.js', 'dna.css', 'dna.js', 'fonts', 'icons', 'img']) await cp(join(out, '..', f), join(out, f), { recursive: true });
await writeFile(join(out, 'data.enc.json'), JSON.stringify(await encrypt({ updated: new Date().toISOString(), nights }, pw, salt)));
console.log(old.length ? 'Fertig, Verlauf ergaenzt.' : 'Fertig, Verlauf neu aufgebaut.');
