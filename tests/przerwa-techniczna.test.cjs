// Przerwa techniczna (js/przerwa.js, migracja 20261230170000_przerwa_techniczna.sql): pasek u góry z czasem końca,
// konto tylko do odczytu – zmiany zostają na urządzeniu i idą na konto po przerwie; przekaźnik plików odmawia zapisu.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const sprawdz = (strona) => strona.evaluate(async () => (await import('./js/przerwa.js')).sprawdzPrzerwe({ wymus: true }));
const stanZapisu = (strona) => strona.evaluate(() => document.querySelector('#stan-zapisu').textContent);
const dodajProstokat = (strona) => strona.evaluate(() => document.querySelector('.pasek-narzedzi [data-akcja="dodaj-prostokat"]').click());

test('przerwa techniczna: pasek, zapis tylko na urządzeniu, wysyłka po przerwie', async (t) => {
  const { strona, baza, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Przerwa');
  await strona.waitForFunction(() => document.querySelector('#stan-zapisu').textContent === 'Zapisano', null, { timeout: 15000 });
  assert.equal(await strona.locator('.pasek-przerwy').count(), 0, 'bez przerwy – bez paska');

  const koniec = new Date(Date.now() + 90 * 60 * 1000).toISOString();
  baza.przerwa = { wlaczona: true, od: new Date().toISOString(), koniec, tresc: 'Przenosimy dane na nowy serwer.' };
  assert.equal(await sprawdz(strona), true);
  const pasek = strona.locator('.pasek-przerwy');
  await pasek.waitFor({ state: 'visible' });
  const tekst = await pasek.textContent();
  // Koniec za 90 min może wypaść już jutro – wtedy opis podaje też dzień („do 1 stycznia 01:02”).
  assert.match(tekst, /Przerwa techniczna do (\d{1,2} \p{L}+ )?\d{2}:\d{2}\./u);
  assert.match(tekst, /Przenosimy dane na nowy serwer\./);
  assert.match(tekst, /zmiany zapisują się na tym urządzeniu/);
  assert.equal(await strona.evaluate(() => document.documentElement.hasAttribute('data-postep')), true, 'ekran robi miejsce paskowi');

  // Zmiana w czasie przerwy: nic nie idzie na konto, napis stanu mówi o przerwie.
  const przed = baza.zapisy.length;
  await dodajProstokat(strona);
  await strona.waitForFunction(() => /Przerwa techniczna/.test(document.querySelector('#stan-zapisu').textContent), null, { timeout: 8000 });
  await strona.waitForTimeout(1200);
  assert.equal(baza.zapisy.length, przed, 'w czasie przerwy żadnego zapisu na koncie');

  // Koniec przerwy: pasek znika, zmiany idą na konto same.
  baza.przerwa = { wlaczona: false };
  assert.equal(await sprawdz(strona), false);
  await pasek.waitFor({ state: 'detached' });
  await strona.waitForFunction(() => document.querySelector('#stan-zapisu').textContent === 'Zapisano', null, { timeout: 15000 });
  assert.ok(baza.zapisy.length > przed, 'po przerwie zmiany są na koncie');
  assert.equal(await strona.evaluate(() => document.documentElement.hasAttribute('data-przerwa')), false);

  // Przerwa włączona po ostatnim sprawdzeniu: baza odmawia (MKP01), aplikacja od razu pokazuje pasek.
  baza.przerwa = { wlaczona: true, koniec: null, tresc: '' };
  const przed2 = baza.zapisy.length;
  await dodajProstokat(strona);
  await pasek.waitFor({ state: 'visible', timeout: 8000 });
  assert.match(await pasek.textContent(), /^Przerwa techniczna\./);
  await strona.waitForFunction(() => /Przerwa techniczna/.test(document.querySelector('#stan-zapisu').textContent), null, { timeout: 8000 });
  assert.match(await stanZapisu(strona), /zapisano na urządzeniu/);
  assert.equal(baza.zapisy.length, przed2, 'odrzucony zapis nie trafia na konto');
  assert.deepEqual(bledy, []);
});

test('przerwa techniczna: opis po planowanym końcu i w innym dniu', async (t) => {
  const { strona } = await otworz(t, { tryb: 'bez-bazy' });
  const w = await strona.evaluate(async () => {
    const { opisPrzerwy } = await import('./js/przerwa.js');
    const teraz = new Date('2027-01-05T12:00:00');
    return {
      po: opisPrzerwy({ koniec: '2027-01-05T11:00:00' }, { teraz }).glowny,
      jutro: opisPrzerwy({ koniec: '2027-01-06T09:30:00' }, { teraz }).glowny,
      bezCzasu: opisPrzerwy({}, { teraz }).glowny,
    };
  });
  assert.equal(w.po, 'Przerwa techniczna trwa dłużej, niż planowaliśmy.');
  assert.match(w.jutro, /^Przerwa techniczna do 6 stycznia.*09:30\.$/);
  assert.equal(w.bezCzasu, 'Przerwa techniczna.');
});

test('przerwa techniczna: przekaźnik plików odmawia zapisu, odczyt działa', async (t) => {
  const { default: worker, wyczyscPamiec } = await import(pathToFileURL(path.join(__dirname, '..', 'cloudflare', 'api-worker.js')).href);
  wyczyscPamiec();
  const A = 'aaaaaaaa-0000-4000-8000-000000000001';
  const P = '11111111-1111-4111-8111-111111111111';
  const m = new Map();
  const env = {
    PLIKI: {
      async put(key, v) { m.set(key, Buffer.from(v instanceof ArrayBuffer ? new Uint8Array(v) : v)); return { key, size: m.get(key).length, uploaded: new Date(), httpEtag: '"x"', writeHttpMetadata() {} }; },
      async get(key) { const d = m.get(key); return d ? { key, size: d.length, uploaded: new Date(), httpEtag: '"x"', writeHttpMetadata() {}, body: new Uint8Array(d) } : null; },
      async head(key) { const d = m.get(key); return d ? { key, size: d.length, uploaded: new Date(), httpEtag: '"x"', writeHttpMetadata() {} } : null; },
      async delete(k) { for (const x of [].concat(k)) m.delete(x); },
      async list() { return { objects: [], truncated: false }; },
    },
  };
  let przerwa = false;
  let pytania = 0;
  const prawdziwyFetch = globalThis.fetch;
  globalThis.fetch = async (adres) => {
    const u = new URL(typeof adres === 'string' ? adres : adres.url);
    if (u.pathname === '/auth/v1/user') return Response.json({ id: A });
    if (u.pathname === '/rest/v1/rpc/stan_przerwy') { pytania += 1; return Response.json({ wlaczona: przerwa }); }
    return Response.json({ sciezki: [], linki: [] });
  };
  t.after(() => { globalThis.fetch = prawdziwyFetch; wyczyscPamiec(); });
  const zapytaj = (metoda, tresc) => worker.fetch(new Request(`https://api.makietka.app/pliki/${A}/${P}/z1`, { method: metoda, body: tresc, headers: { authorization: 'Bearer tA' } }), env);

  assert.equal((await zapytaj('PUT', Buffer.alloc(10, 1))).status, 200, 'bez przerwy zapis działa');
  wyczyscPamiec();
  przerwa = true;
  pytania = 0;
  const r = await zapytaj('PUT', Buffer.alloc(10, 2));
  assert.equal(r.status, 503);
  assert.equal((await r.json()).kod, 'przerwa_techniczna');
  assert.equal((await zapytaj('DELETE')).status, 503, 'usuwanie też wstrzymane');
  assert.equal((await zapytaj('GET')).status, 200, 'odczyt działa');
  assert.equal(pytania, 1, 'stan przerwy pamiętany – jedno pytanie bazy na kilka zapisów');
});
