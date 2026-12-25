// AES-256-GCM, Schluessel aus dem Passwort per PBKDF2-SHA256. Die App (index.html) entschluesselt mit denselben Schritten.
const { subtle } = globalThis.crypto, b64 = u => Buffer.from(u).toString('base64'), un = s => new Uint8Array(Buffer.from(s, 'base64'));
export const ITER = 1_000_000;
async function key(password, salt, iter) {
  const k = await subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** salt bleibt gleich, solange das Passwort gleich bleibt: so kann sich ein Geraet den Schluessel merken. iv ist immer neu. */
export async function encrypt(obj, password, salt) {
  const s = salt ? un(salt) : crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, await key(password, s, ITER), new TextEncoder().encode(JSON.stringify(obj)));
  return { v: 1, iter: ITER, salt: b64(s), iv: b64(iv), data: b64(new Uint8Array(data)) };
}
export async function decrypt(f, password) {
  const p = await subtle.decrypt({ name: 'AES-GCM', iv: un(f.iv) }, await key(password, un(f.salt), f.iter), un(f.data));
  return JSON.parse(new TextDecoder().decode(p));
}
