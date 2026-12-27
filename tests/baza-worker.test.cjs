// cloudflare/baza.js: klucz źródła serwera i zamiana klucza publicznego chmury na klucz anon serwera.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('baza.js: nagłówki, adres Realtime, bez zmian dla chmury', async () => {
  const { naglowkiBazy, adresBazy, doBazy } = await import(pathToFileURL(path.join(__dirname, '..', 'cloudflare', 'baza.js')));
  const env = { ORIGIN_KEY: 'k', ANON_JWT: 'eyJanon' };
  const h = naglowkiBazy(env, { apikey: 'sb_publishable_x', authorization: 'Bearer sb_publishable_x', 'x-origin-key': 'zly' });
  assert.equal(h.get('apikey'), 'eyJanon');
  assert.equal(h.get('authorization'), 'Bearer eyJanon');
  assert.equal(h.get('x-origin-key'), 'k');
  assert.equal(naglowkiBazy(env, { authorization: 'Bearer eyJuser' }).get('authorization'), 'Bearer eyJuser');
  assert.equal(adresBazy(env, 'https://b/realtime/v1/websocket?apikey=sb_publishable_x&vsn=1'), 'https://b/realtime/v1/websocket?apikey=eyJanon&vsn=1');
  const chmura = naglowkiBazy({}, { apikey: 'sb_publishable_x', 'x-origin-key': 'zly' });
  assert.equal(chmura.get('apikey'), 'sb_publishable_x');
  assert.equal(chmura.get('x-origin-key'), null);
  const stary = globalThis.fetch;
  let wywolanie;
  globalThis.fetch = async (r, o) => { wywolanie = [r, o]; return new Response('ok'); };
  try {
    await doBazy(env, new Request('https://b/rest/v1/x?apikey=sb_publishable_q', { method: 'POST', body: 'abc', headers: { apikey: 'sb_publishable_q' } }), { redirect: 'manual' });
    assert.equal(wywolanie[0].url, 'https://b/rest/v1/x?apikey=eyJanon');
    assert.equal(wywolanie[0].method, 'POST');
    assert.equal(wywolanie[0].headers.get('x-origin-key'), 'k');
    assert.equal(await wywolanie[0].text(), 'abc');
    assert.deepEqual(wywolanie[1], { redirect: 'manual' });
    await doBazy({}, 'https://b/a', { method: 'GET' });
    assert.equal(wywolanie[0], 'https://b/a');
  } finally { globalThis.fetch = stary; }
});
