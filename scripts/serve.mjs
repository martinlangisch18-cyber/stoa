// Lokale Vorschau: node scripts/serve.mjs  ->  http://localhost:8731
// Passwortabfrage testen: /?enc&demo=30, Passwort: beispiel
// Unterbrochene Synchronisierung: /?demo=60&alt=3, die letzten 3 Tage fehlen
// Echte Daten aus ~/.stoa/data.json. Beispieldaten: /?demo=400 oder /?demo=30&gaps=1
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DIR } from './google.mjs';
import { demo } from './demo.mjs';
import { encrypt } from './crypto.mjs';

const PORT = Number(process.env.PORT) || 8731, ROOT = join(import.meta.dirname, '..');
const beispiel = p => {
  const x = demo(Number(p.get('demo')), p.has('gaps')), alt = Number(p.get('alt')) || 0;
  return alt ? { ...x, updated: new Date(Date.now() - alt * 864e5).toISOString(), nights: x.nights.slice(0, -alt) } : x;
};
http.createServer(async (req, res) => {
  const send = (code, type, body) => res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(body);
  // Nur dieser Rechner: fremde Hostnamen abweisen, damit keine Webseite die Daten auslesen kann.
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return send(403, 'text/plain', 'Nein');
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname === '/' || u.pathname === '/index.html') return send(200, 'text/html', await readFile(join(ROOT, 'index.html')));
    const m = u.pathname.match(/^\/(datenschutz\.html|manifest\.webmanifest|sw\.js|(?:fonts|icons)\/[\w-]+\.(?:woff2|png))$/);
    if (m) return send(200, { html: 'text/html', webmanifest: 'application/manifest+json', js: 'text/javascript', woff2: 'font/woff2', png: 'image/png' }[m[1].split('.').pop()], await readFile(join(ROOT, m[1])));
    if (u.pathname === '/data.json') return send(200, 'application/json', u.searchParams.has('demo')
      ? JSON.stringify(beispiel(u.searchParams)) : await readFile(join(DIR, 'data.json')));
    if (u.pathname === '/data.enc.json' && u.searchParams.has('demo')) return send(200, 'application/json',
      JSON.stringify(await encrypt(demo(Number(u.searchParams.get('demo'))), 'beispiel', 'AAECAwQFBgcICQoLDA0ODw==')));
    send(404, 'text/plain', 'Nicht gefunden');
  } catch (e) { send(e.code === 'ENOENT' ? 404 : 500, 'text/plain', 'Keine Daten. Erst node scripts/fetch.mjs ausfuehren.'); }
}).listen(PORT, '127.0.0.1', () => console.log(`Stoa: http://localhost:${PORT}`));
