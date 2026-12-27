// Testy na prawdziwym stagingu (api-test.makietka.app → baza testowa na serwerze). Bez zależności: node:test, fetch, WebSocket.
// Uruchomienie: STAGING_API=https://api-test.makietka.app node --test tests/staging/
// Konta testów: ci+<przebieg>-<n>@test.makietka.app (sprząta je zatrzymanie stagingu).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const API = process.env.STAGING_API || 'https://api-test.makietka.app';
const SITE = process.env.STAGING_SITE || 'https://test.makietka.app';
const KLUCZ = 'sb_publishable_gt_GEmBz6SfJZ0o9rAhLQA_HKH0V_cq';
const PRZEBIEG = process.env.GITHUB_RUN_ID || `lokalny${Date.now()}`;
const HASLO = `Ci-${randomUUID().slice(0, 8)}!a1`;
let n = 0;
const adres = () => `ci+${PRZEBIEG}-${++n}@test.makietka.app`;

async function api(sciezka, { metoda = 'GET', token = KLUCZ, cialo, naglowki = {} } = {}) {
  for (let proba = 1; ; proba++) {
    const odp = await fetch(API + sciezka, {
      method: metoda,
      headers: { apikey: KLUCZ, authorization: `Bearer ${token}`, origin: SITE, ...(cialo ? { 'content-type': 'application/json' } : {}), ...naglowki },
      body: cialo ? JSON.stringify(cialo) : undefined,
    });
    // Staging może się jeszcze rozgrzewać po starcie: 502/503 ponawiamy kilka razy.
    if ((odp.status === 502 || odp.status === 503) && proba < 5) { await new Promise((r) => setTimeout(r, 3000)); continue; }
    const tekst = await odp.text();
    let json = null; try { json = JSON.parse(tekst); } catch { /* nie JSON */ }
    return { status: odp.status, json, tekst, naglowki: odp.headers };
  }
}

async function konto() {
  const email = adres();
  const r = await api('/auth/v1/signup', { metoda: 'POST', cialo: { email, password: HASLO } }); // ggignore: hasło losowe na każdy przebieg
  assert.equal(r.status, 200, `rejestracja: ${r.tekst.slice(0, 200)}`);
  assert.ok(r.json.access_token, 'sesja po rejestracji (bez potwierdzania adresu)');
  return { email, token: r.json.access_token, id: r.json.user.id };
}

test('przekaźnik i baza odpowiadają', async () => {
  const strona = await fetch(SITE + '/');
  assert.equal(strona.status, 200);
  const zdrowie = await api('/auth/v1/health');
  assert.equal(zdrowie.status, 200, zdrowie.tekst);
  const funkcja = await api('/functions/v1/zdrowie');
  assert.equal(funkcja.status, 200);
});

test('konto: rejestracja, logowanie hasłem, wylogowanie', async () => {
  const k = await konto();
  const log = await api('/auth/v1/token?grant_type=password', { metoda: 'POST', cialo: { email: k.email, password: HASLO } }); // ggignore: hasło losowe na każdy przebieg
  assert.equal(log.status, 200, log.tekst);
  const ja = await api('/auth/v1/user', { token: log.json.access_token });
  assert.equal(ja.json?.email, k.email);
  const zle = await api('/auth/v1/token?grant_type=password', { metoda: 'POST', cialo: { email: k.email, password: `${HASLO}-zle` } }); // ggignore: celowo błędne
  assert.equal(zle.status, 400);
  const wyl = await api('/auth/v1/logout', { metoda: 'POST', token: log.json.access_token });
  assert.ok([200, 204].includes(wyl.status), `wylogowanie ${wyl.status}`);
});

test('projekt: zapis, odczyt tylko przez właściciela, usunięcie', async () => {
  const a = await konto();
  const b = await konto();
  const id = randomUUID();
  const zapis = await api('/rest/v1/projekty', { metoda: 'POST', token: a.token, naglowki: { prefer: 'return=representation' }, cialo: { id, nazwa: 'Test CI', dane: { strony: [] } } });
  assert.equal(zapis.status, 201, zapis.tekst.slice(0, 300));
  const swoj = await api(`/rest/v1/projekty?id=eq.${id}&select=id,nazwa`, { token: a.token });
  assert.deepEqual(swoj.json, [{ id, nazwa: 'Test CI' }]);
  const obcy = await api(`/rest/v1/projekty?id=eq.${id}&select=id`, { token: b.token });
  assert.deepEqual(obcy.json, [], 'inne konto nie widzi projektu (RLS)');
  const gosc = await api(`/rest/v1/projekty?id=eq.${id}&select=id`);
  assert.ok(gosc.status === 200 ? gosc.json.length === 0 : gosc.status >= 400, 'gość nie widzi projektu');
  const usun = await api(`/rest/v1/projekty?id=eq.${id}`, { metoda: 'DELETE', token: a.token });
  assert.ok([200, 204].includes(usun.status), `usunięcie ${usun.status}`);
});

test('CORS dla aplikacji i odmowa obcego źródła', async () => {
  const ok = await fetch(API + '/rest/v1/projekty', { method: 'OPTIONS', headers: { origin: SITE, 'access-control-request-method': 'GET' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), SITE);
  const obce = await fetch(API + '/rest/v1/projekty', { method: 'OPTIONS', headers: { origin: 'https://example.com', 'access-control-request-method': 'GET' } });
  assert.notEqual(obce.headers.get('access-control-allow-origin'), 'https://example.com');
});

test('baza nie wpuszcza z pominięciem przekaźnika', async () => {
  const baza = process.env.STAGING_ORIGIN || 'https://baza-test.makietka.app';
  const r = await fetch(baza + '/auth/v1/health');
  assert.equal(r.status, 403);
});

test('Realtime: połączenie WebSocket przez przekaźnik', async () => {
  const url = API.replace(/^http/, 'ws') + `/realtime/v1/websocket?apikey=${KLUCZ}&vsn=1.0.0`;
  await new Promise((gotowe, blad) => {
    const ws = new WebSocket(url);
    const czas = setTimeout(() => { ws.close(); blad(new Error('brak połączenia w 10 s')); }, 10000);
    ws.onopen = () => {
      ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: '1' }));
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.ref === '1') { clearTimeout(czas); ws.close(); assert.equal(m.payload?.status, 'ok'); gotowe(); }
    };
    ws.onerror = () => { clearTimeout(czas); blad(new Error('błąd WebSocket')); };
  });
});

test('łącznik MCP: bez klucza odmowa', async () => {
  const r = await fetch(API + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.ok([401, 403].includes(r.status), `mcp ${r.status}`);
});

test('pliki: zapis, odczyt z zakresem, lista i usunięcie w magazynie serwera', async () => {
  const k = await konto();
  const nazwa = encodeURIComponent('zażółć gęślą.txt');
  const sciezka = `/pliki/${k.id}/_test/${nazwa}`;
  const tresc = 'Makietka: próba pliku ✓';
  const zapis = await fetch(API + sciezka, { method: 'PUT', headers: { authorization: `Bearer ${k.token}`, origin: SITE, 'content-type': 'text/plain; charset=utf-8' }, body: tresc });
  assert.equal(zapis.status, 200, `zapis: ${(await zapis.text()).slice(0, 200)}`);
  const odczyt = await fetch(API + sciezka, { headers: { authorization: `Bearer ${k.token}`, origin: SITE } });
  assert.equal(odczyt.status, 200);
  assert.equal(await odczyt.text(), tresc);
  assert.match(odczyt.headers.get('content-type') || '', /text\/plain/);
  const kawalek = await fetch(API + sciezka, { headers: { authorization: `Bearer ${k.token}`, origin: SITE, range: 'bytes=0-7' } });
  assert.equal(kawalek.status, 206);
  assert.equal(await kawalek.text(), 'Makietka');
  const lista = await api(`/pliki/_lista?prefiks=${encodeURIComponent(`${k.id}/`)}`, { token: k.token });
  assert.equal(lista.status, 200, lista.tekst.slice(0, 200));
  assert.ok(lista.json.some((p) => p.klucz === `${k.id}/_test/zażółć gęślą.txt`), 'plik na liście z polską nazwą');
  const obcy = await konto();
  assert.equal((await fetch(API + sciezka, { headers: { authorization: `Bearer ${obcy.token}`, origin: SITE } })).status, 403);
  const usun = await fetch(API + sciezka, { method: 'DELETE', headers: { authorization: `Bearer ${k.token}`, origin: SITE } });
  assert.equal(usun.status, 200);
  assert.equal((await fetch(API + sciezka, { headers: { authorization: `Bearer ${k.token}`, origin: SITE } })).status, 404);
});
