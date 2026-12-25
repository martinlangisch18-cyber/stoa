import test from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, decrypt } from './crypto.mjs';

test('hin und zurueck, falsches Passwort und Manipulation scheitern', async () => {
  const f = await encrypt({ a: 'Säule' }, 'richtig'), g = await encrypt({ a: 1 }, 'richtig', f.salt);
  assert.deepEqual(await decrypt(f, 'richtig'), { a: 'Säule' });
  assert.equal(f.salt, g.salt); assert.notEqual(f.iv, g.iv);
  await assert.rejects(decrypt(f, 'falsch'));
  await assert.rejects(decrypt({ ...f, data: 'AAAA' + f.data.slice(4) }, 'richtig'));
});
