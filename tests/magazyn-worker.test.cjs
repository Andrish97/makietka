// cloudflare/magazyn.js: magazyn plików na serwerze z interfejsem R2.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const wczytaj = () => import(pathToFileURL(path.join(__dirname, '..', 'cloudflare', 'magazyn.js')));

test('magazyn: kodowanie kluczy w obie strony', async () => {
  const { kodujKlucz, dekodujKlucz } = await wczytaj();
  for (const k of ['zasoby/u/p/obraz.png', 'poczta/x/Zażółć gęślą jaźń.pdf', 'a+b/ c(1)/€', 'podglady/f/manifest.json']) {
    const z = kodujKlucz(k);
    assert.match(z, /^[A-Za-z0-9/_.+-]*$/);
    assert.equal(dekodujKlucz(z), k);
  }
  assert.equal(kodujKlucz('zasoby/a_b-c.png'), 'zasoby/a_b-c.png');
});

test('magazyn: get z zakresem, brak, put, delete, list', async () => {
  const { zMagazynem } = await wczytaj();
  const env = zMagazynem({ MAGAZYN: 'serwer', SUPABASE_URL: 'https://b', SUPABASE_SERVICE_ROLE_KEY: 'srv', ORIGIN_KEY: 'k' });
  assert.equal(zMagazynem({ PLIKI: 1 }).PLIKI, 1);
  const stary = globalThis.fetch; const wolania = [];
  globalThis.fetch = async (u, o = {}) => {
    const h = new Headers(o.headers); wolania.push({ u: String(u), o, h });
    if (String(u).includes('/brak')) return new Response('{"error":"not_found"}', { status: 400 });
    if (String(u).includes('/rpc/magazyn_lista')) return Response.json([{ klucz: 'zasoby/u/+C5+BC.png', rozmiar: 5, czas: '2026-01-01T00:00:00Z', etag: 'e1', typ: 'image/png' }]);
    if (o.method === 'GET') return new Response('lo', { status: 206, headers: { 'content-range': 'bytes 1-2/5', 'content-type': 'image/png', etag: '"e1"', 'last-modified': 'Thu, 01 Jan 2026 00:00:00 GMT' } });
    return new Response('{}', { status: 200 });
  };
  try {
    const o = await env.PLIKI.get('zasoby/u/ż.png', { range: { offset: 1, length: 2 } });
    assert.equal(wolania[0].u, 'https://b/storage/v1/object/authenticated/pliki/zasoby/u/%2BC5%2BBC.png');
    assert.equal(wolania[0].h.get('range'), 'bytes=1-2');
    assert.equal(wolania[0].h.get('x-origin-key'), 'k');
    assert.equal(wolania[0].h.get('authorization'), 'Bearer srv');
    assert.equal(o.size, 5); assert.deepEqual(o.range, { offset: 1, length: 2 }); assert.equal(o.httpEtag, '"e1"');
    assert.equal(await new Response(o.body).text(), 'lo');
    const h = new Headers(); o.writeHttpMetadata(h); assert.equal(h.get('content-type'), 'image/png');
    assert.equal(await env.PLIKI.get('brak'), null);
    const p = await env.PLIKI.put('zasoby/u/a.json', '{"a":1}', { httpMetadata: { contentType: 'application/json', cacheControl: 'no-cache' } });
    assert.equal(p.size, 7);
    const put = wolania.at(-1); assert.equal(put.u, 'https://b/storage/v1/object/pliki/zasoby/u/a.json'); assert.equal(put.h.get('x-upsert'), 'true'); assert.equal(put.h.get('cache-control'), 'no-cache');
    await env.PLIKI.delete(['zasoby/u/ż.png', 'zasoby/u/a.json']);
    assert.deepEqual(JSON.parse(wolania.at(-1).o.body), { prefixes: ['zasoby/u/+C5+BC.png', 'zasoby/u/a.json'] });
    const l = await env.PLIKI.list({ prefix: 'zasoby/u/' });
    assert.equal(l.objects[0].key, 'zasoby/u/ż.png'); assert.equal(l.objects[0].size, 5); assert.equal(l.truncated, false);
    assert.equal(JSON.parse(wolania.at(-1).o.body).p_prefiks, 'zasoby/u/');
  } finally { globalThis.fetch = stary; }
});
