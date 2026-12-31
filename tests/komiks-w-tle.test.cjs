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
  const { strona, bledy } = await otworz(t);
  const atrapa = { zlecenia: [], zwykle: 0, gotowe: false };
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
      const odp = atrapa.zlecenia[nr - 1].klucze.map((key, i) => ({ metadata: { key }, response: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png(64, 48, [30 + i * 25, 120, 90]).toString('base64') } }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 1680 } } }));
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
  // przy dokładniejszym modelu rysowania w tle nie ma; po wyborze tańszego jest
  const wTle = strona.locator('[data-akcja-widoku="w-tle"]');
  await strona.locator('[data-akcja-widoku="brakujace"]').waitFor();
  assert.equal(await wTle.count(), 0, 'bez tańszego modelu brak rysowania w tle');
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
  // jeszcze się rysuje – „Sprawdź teraz” nic nie zmienia
  await strona.locator('.stan-w-tle button').click();
  await strona.waitForTimeout(300);
  assert.equal(await strona.locator('.stan-w-tle').count(), 1);
  // gotowe – odbiór
  atrapa.gotowe = true;
  await strona.locator('.stan-w-tle button').click();
  await strona.locator('.stan-w-tle').waitFor({ state: 'detached' });
  const po = await strona.evaluate(async () => {
    const p = window.seriodruk.stan.projekt;
    const zas = Object.values(p.zasoby).filter((z) => z.ai?.wTle);
    return { brak: (await import('./js/app/komiks-widok.js')).akcjeWidoku.stan().strony.flatMap((s) => s.kadry).filter((k) => !k.obraz).length, wTle: zas.length, ujecia: zas.filter((z) => z.ujecie).length, czeka: (p.komiks_ai.w_tle || []).length, zl: zas[0]?.ai.zl };
  });
  assert.equal(po.czeka, 0, 'nic już nie czeka');
  assert.equal(po.ujecia, kadrow, 'obrazy przypięte do kadrów');
  assert.equal(po.brak, 0, 'kadry mają obrazy');
  assert.ok(po.zl > 0 && po.zl < 0.15, `koszt połowa: ${po.zl}`);
  assert.deepEqual(bledy, []);
});
