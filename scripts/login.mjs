// Einmalige Anmeldung: node scripts/login.mjs   (--check prueft nur, ob Google die Anfrage annimmt)
import http from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { loadClient, saveToken, tokenRequest, SCOPES } from './google.mjs';

const client = await loadClient();
const state = randomBytes(24).toString('base64url');
const verifier = randomBytes(48).toString('base64url');
const server = http.createServer();
await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
const redirect_uri = `http://127.0.0.1:${server.address().port}`;
const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id: client.client_id, redirect_uri, response_type: 'code', scope: SCOPES.join(' '),
  access_type: 'offline', prompt: 'consent', state,
  code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
});

if (process.argv.includes('--check')) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  await r.body?.cancel();
  const u = new URL(r.url);
  console.log('Google antwortet:', r.status, u.host + u.pathname);
  process.exit(0);
} else {
  setTimeout(() => { console.error('Abbruch: 10 Minuten ohne Anmeldung.'); process.exit(1); }, 600_000);
  const finish = (res, text, code) => {
    res.writeHead(code ? 400 : 200, { 'content-type': 'text/plain; charset=utf-8', connection: 'close' });
    res.end(text, () => { process.exit(code); });
  };
  server.on('request', async (req, res) => {
    const q = new URL(req.url, redirect_uri).searchParams;
    if (q.get('state') !== state) { res.writeHead(404).end(); return; }
    try {
      if (q.has('error')) throw new Error(`Google meldet: ${q.get('error')}`);
      const t = await tokenRequest(client, { grant_type: 'authorization_code', code: q.get('code'), redirect_uri, code_verifier: verifier });
      if (!t.refresh_token) throw new Error('Kein Refresh-Token erhalten.');
      await saveToken({ refresh_token: t.refresh_token, scope: t.scope, created: new Date().toISOString() });
      const missing = SCOPES.filter(s => !t.scope.split(' ').includes(s));
      console.log('Anmeldung gespeichert. Fehlende Rechte:', missing.length ? missing.join(', ') : 'keine');
      console.log('Refresh-Token laeuft ab in Tagen:', t.refresh_token_expires_in ? (t.refresh_token_expires_in / 86400).toFixed(1) : 'keine Angabe');
      finish(res, 'Stoa ist verbunden. Du kannst dieses Fenster schließen.', 0);
    } catch (e) { console.error(e.message); finish(res, 'Das hat nicht geklappt. Details stehen im Terminal.', 1); }
  });
  console.log('Browser wird geoeffnet, warte auf Anmeldung ...');
  spawn('rundll32', ['url.dll,FileProtocolHandler', url], { stdio: 'ignore' });
}
