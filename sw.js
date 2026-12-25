// Letzter Stand offline. Seite und Daten kommen zuerst aus dem Netz, Schriften und Symbole aus dem Speicher.
// Gespeichert wird nur die verschluesselte Datei. Bei neuen Schriften oder Symbolen die Nummer erhoehen.
const CACHE = 'stoa-1', DATA = 'data.enc.json';
const SHELL = ['./', 'datenschutz.html', 'manifest.webmanifest', 'fonts/forum.woff2', 'fonts/commissioner.woff2', 'icons/180.png', 'icons/192.png'];
const bare = u => { const x = new URL(u); return x.origin + x.pathname; };

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
  await c.add(new Request(DATA, { cache: 'reload' })).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('stoa-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = bare(u), old = await c.match(key);
    if (old && /\/(fonts|icons)\//.test(u.pathname)) return old;
    const net = fetch(e.request).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    if (!old) return net;
    e.waitUntil(net.catch(() => {}));
    // Schlechtes Netz: nach 5 Sekunden lieber den letzten Stand zeigen.
    const r = await Promise.race([net.catch(() => null), new Promise(f => setTimeout(f, 5000, null))]);
    if (r?.ok) return r;
    const h = new Headers(old.headers); h.set('x-stoa', 'offline');
    return new Response(old.body, { status: 200, headers: h });
  })());
});
