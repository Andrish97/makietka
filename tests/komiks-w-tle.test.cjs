// Rysowanie ujęć komiksu w tle za pół ceny (js/app/komiks-w-tle.js): przycisk w historii przy tańszym modelu, zlecenie
// wsadowe (atrapa Batch API Gemini), stan „rysuje się w tle”, odbiór po gotowości – kadry dostają obrazy, koszt połowa.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

const zlib = require('node:zlib');

// PNG jednego koloru – każdy kadr inny (te same pliki łączą się w jeden obraz projektu)
function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const kawalek = (typ, dane) => { const d = Buffer.concat([Buffer.from(typ), dane]); const o = Buffer.alloc(4); o.writeUInt32BE(dane.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(d)); return Buffer.concat([o, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const wiersz = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), kawalek('IHDR', ihdr), kawalek('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(wiersz)))), kawalek('IEND', Buffer.alloc(0))]);
}

test('komiks w tle: zlecenie wsadowe, stan oczekiwania, odbiór obrazów do kadrów', async (t) => {
  const { strona, bledy, baza } = await otworz(t);
  const atrapa = { zlecenia: [], zwykle: 0, gotowe: false, zepsute: null, odrzucone: null };
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    const u = r.request().url();
    if (u.includes(':batchGenerateContent')) {
      const z = JSON.parse(r.request().postData());
      atrapa.zlecenia.push({ model: u.match(/models\/([^:]+)/)[1], klucze: z.batch.input_config.requests.requests.map((x) => x.metadata.key) });
      await r.fulfill({ json: { name: `batches/proba-${atrapa.zlecenia.length}`, metadata: { state: 'BATCH_STATE_PENDING' } } });
      return;
    }
    if (/\/batches\//.test(u)) {
      const nr = Number(u.match(/proba-(\d+)/)[1]);
      if (!atrapa.gotowe) { await r.fulfill({ json: { name: `batches/proba-${nr}`, metadata: { state: 'BATCH_STATE_RUNNING' } } }); return; }
      const odp = atrapa.zlecenia[nr - 1].klucze.map((key, i) => (key === atrapa.odrzucone ? { metadata: { key }, error: { code: 3, message: 'odmowa modelu' } } : key === atrapa.zepsute ? { metadata: { key }, response: { candidates: [{ content: { parts: [{ text: 'bez obrazu' }] } }] } } : { metadata: { key }, response: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png(64, 48, [30 + i * 25, 120, 90]).toString('base64') } }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 1680 } } }));
      await r.fulfill({ json: { name: `batches/proba-${nr}`, done: true, metadata: { state: 'BATCH_STATE_SUCCEEDED' }, response: { inlinedResponses: { inlinedResponses: odp } } } });
      return;
    }
    atrapa.zwykle += 1;
    await r.fulfill({ status: 500, json: {} });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'W tle');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'W tle', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
  // nowy komiks: tańszy model od razu (1.01.2027); przy dokładniejszym (starsze projekty) rysowania w tle nie ma
  const wTle = strona.locator('[data-akcja-widoku="w-tle"]');
  await strona.locator('[data-akcja-widoku="brakujace"]').waitFor();
  assert.equal(await strona.evaluate(() => window.seriodruk.stan.projekt.komiks_ai?.jakosc), 'oszczedny', 'nowy komiks – tańszy model');
  await wTle.waitFor();
  await strona.evaluate(async () => { const x = window.seriodruk.stan.projekt; x.komiks_ai.jakosc = 'dokladny'; (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez(); });
  await strona.waitForFunction(() => !document.querySelector('[data-akcja-widoku="w-tle"]'));
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt; x.komiks_ai = { ...(x.komiks_ai || {}), jakosc: 'oszczedny' };
    (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez();
    const K = await import('./js/app/komiks-narzedzia.js');
    for (const u of K.listaUjec()) K.ustawSposob(u.ref, 'rysunek'); // każdy kadr osobnym rysunkiem
  });
  await wTle.waitFor();
  const kadrow = await strona.evaluate(async () => (await import('./js/app/komiks-widok.js')).akcjeWidoku.stan().strony.flatMap((s) => s.kadry).filter((k) => !k.obraz).length);
  assert.match(await wTle.textContent(), /W tle za pół ceny \(ok\./);
  await wTle.click();
  await strona.locator('.stan-w-tle').waitFor();
  assert.equal(atrapa.zwykle, 0, 'nic nie rysowało się od razu');
  assert.equal(atrapa.zlecenia.length, 1);
  assert.equal(atrapa.zlecenia[0].model, 'gemini-nano-banana-3');
  assert.equal(atrapa.zlecenia[0].klucze.length, kadrow, 'każdy kadr bez obrazu w zleceniu');
  assert.match(await strona.locator('.stan-w-tle').textContent(), new RegExp(`W tle rysuje się ${kadrow} kadrów`));
  // lista zleceń konta na serwerze: zapisana od razu, bez klucza Gemini
  for (let i = 0; i < 50 && !(baza.zleceniaWTle || []).length; i += 1) await strona.waitForTimeout(100);
  assert.equal((baza.zleceniaWTle || []).length, 1, 'zlecenie na liście konta na serwerze');
  assert.equal(baza.zleceniaWTle[0].nazwa, 'batches/proba-1');
  assert.equal(baza.zleceniaWTle[0].dane.pozycje.length, kadrow);
  assert.ok(!JSON.stringify(baza.zleceniaWTle).includes('klucz-testowy'), 'klucz Gemini nie trafia na serwer');
  // jeszcze się rysuje – „Sprawdź teraz” nic nie zmienia
  await strona.locator('.stan-w-tle button').click();
  await strona.waitForTimeout(300);
  assert.equal(await strona.locator('.stan-w-tle').count(), 1);
  // gotowe – odbiór. Jeden obraz przychodzi zepsuty (nie da się go zapisać), jednego Google nie narysował.
  const [kZepsuty, kOdrzucony] = atrapa.zlecenia[0].klucze;
  atrapa.zepsute = kZepsuty; atrapa.odrzucone = kOdrzucony;
  atrapa.gotowe = true;
  await strona.locator('.stan-w-tle button').click();
  await strona.waitForFunction((n) => Object.values(window.seriodruk.stan.projekt.zasoby).filter((z) => z.ai?.wTle).length === n, kadrow - 2);
  await strona.waitForFunction(() => /Google nie narysował w tle/.test(document.querySelector('#powiadomienie')?.textContent || ''));
  const stan1 = await strona.evaluate(async (k) => {
    const p = window.seriodruk.stan.projekt;
    const K = await import('./js/app/komiks-narzedzia.js');
    const [, ref] = k.split('|');
    return { czeka: (p.komiks_ai.w_tle || []).flatMap((z) => z.pozycje.map((x) => x.klucz)), blad: Boolean(K.bledyUjec.get(ref)), komunikat: document.querySelector('#powiadomienie')?.textContent || '' };
  }, kOdrzucony);
  assert.deepEqual(stan1.czeka, [kZepsuty], 'niezapisany obraz zostaje w zleceniu do ponowienia');
  assert.equal(stan1.blad, true, 'kadr, którego Google nie narysował, ma znaczek błędu');
  assert.match(stan1.komunikat, /Google nie narysował w tle/);
  assert.deepEqual(baza.zleceniaWTle.map((z) => z.dane.pozycje.map((x) => x.klucz)), [[kZepsuty]], 'serwer ma tylko to, co czeka');
  // „Cofnij” (albo konflikt zapisu, inne urządzenie) zabiera zlecenie z projektu i przeglądarki – wraca z serwera
  await strona.evaluate(() => { window.seriodruk.stan.projekt.komiks_ai.w_tle = []; localStorage.removeItem('makietka-komiks-w-tle'); });
  atrapa.zepsute = null;
  await strona.evaluate(async () => (await import('./js/app/komiks-w-tle.js')).odbierzWTle());
  // ten sam wynik odebrany jeszcze raz (druga karta, stara kopia) – bez drugiego obrazu
  await strona.evaluate(async (nazwa) => {
    const p = window.seriodruk.stan.projekt;
    p.komiks_ai.w_tle = [{ nazwa, model: 'gemini-nano-banana-3', zlecono: new Date().toISOString(), sekcja: null, pozycje: [{ klucz: 'kadr|1/1', rodzaj: 'kadr', strona: 1, kadr: 1, prz: { model: 'gemini-nano-banana-3', opis: 'x', szac: 0.1 } }], doWyciecia: [] }];
    await (await import('./js/app/komiks-w-tle.js')).odbierzWTle();
  }, 'batches/proba-1');
  const po = await strona.evaluate(async () => {
    const p = window.seriodruk.stan.projekt;
    const zas = Object.values(p.zasoby).filter((z) => z.ai?.wTle);
    return { brak: (await import('./js/app/komiks-widok.js')).akcjeWidoku.stan().strony.flatMap((s) => s.kadry).filter((k) => !k.obraz).length, wTle: zas.length, znaczniki: new Set(zas.map((z) => z.z_wsadu)).size, ujecia: zas.filter((z) => z.ujecie).length, czeka: (p.komiks_ai.w_tle || []).length, zl: zas[0]?.ai.zl, kopia: localStorage.getItem('makietka-komiks-w-tle') };
  });
  assert.equal(po.czeka, 0, 'nic już nie czeka');
  assert.equal(po.ujecia, kadrow - 1, 'obrazy przypięte do kadrów (bez nienarysowanego)');
  assert.equal(po.wTle, po.znaczniki, 'żaden obraz nie zapisał się dwa razy');
  assert.equal(po.brak, 1, 'został jeden kadr do narysowania');
  assert.ok(po.zl > 0 && po.zl < 0.15, `koszt połowa: ${po.zl}`);
  assert.ok(!po.kopia || !po.kopia.includes('proba-1'), 'kopia w przeglądarce wyczyszczona');
  assert.equal(baza.zleceniaWTle.length, 0, 'lista na serwerze wyczyszczona po odbiorze');
  assert.deepEqual(bledy, []);
});
