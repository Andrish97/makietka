// Ujęcie bazowe sceny (#482): z opcją w Przeglądzie AI najpierw rysuje szeroki obraz sceny (postacie na tle z obrazu
// miejsca) w 4K, a kadry tej sceny z tym samym punktem widzenia to jego wycinki (docs/PLAN-KOMIKS-AI-2.md – bez nowych
// rysunków); kadry z innym kątem rysuje AI z obrazem sceny jako pierwszym wzorcem. Bez opcji – kadry jak dotąd.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { otworz } = require('./pomoc.cjs');

function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const kawalek = (typ, dane) => { const d = Buffer.concat([Buffer.from(typ), dane]); const o = Buffer.alloc(4); o.writeUInt32BE(dane.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(d)); return Buffer.concat([o, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const wiersz = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), kawalek('IHDR', ihdr), kawalek('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(wiersz)))), kawalek('IEND', Buffer.alloc(0))]);
}

async function projekt(strona) {
  let n = 0;
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    n += 1;
    const z = JSON.parse(r.request().postData() || '{}');
    const [a, b] = String(z.generationConfig?.imageConfig?.aspectRatio || '1:1').split(':').map(Number);
    await r.fulfill({ json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png(a * 8, b * 8, [30 + n * 13, 110, 160]).toString('base64') } }] } }] } });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Skala');
  await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true });
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Skala', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
}

test('ujęcie bazowe: najpierw szeroki obraz sceny, potem kadry z nim jako wzorcem', async (t) => {
  const { strona, bledy } = await otworz(t);
  const zapytania = [];
  strona.on('request', (r) => { if (r.url().includes('generativelanguage')) { try { zapytania.push(JSON.parse(r.postData() || '{}')); } catch { /* */ } } });
  await projekt(strona);
  const K = (fn, arg) => strona.evaluate(fn, arg);
  // opcja w Przeglądzie
  await K(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('przeglad'));
  await strona.locator('.panel-komiksu input[name="ujecie-bazowe"]').check({ force: true }); // panel „Komiks” → Tryb i format
  await strona.evaluate(async () => { const { akcjeWidoku } = await import('./js/app/komiks-widok.js'); akcjeWidoku.edytuj(false); akcjeWidoku.wrocDoKadru(); });
  const w = await K(async () => {
    const M = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    // wycinek tylko dla kadru bez własnej chwili (opis, emocje) w planie ogólnym/pełnym/średnim (sposobUjecia) –
    // takie kadry w scenach z kilkoma kadrami: bez opisu i emocji, ujęcie automatyczne
    const tb = M.scenariuszProjektu();
    const ko = (n) => tb.kolumny.indexOf(n);
    for (const w of tb.wiersze) { w[ko('opis sceny')] = ''; w[ko('emocje i działania')] = ''; w[ko('ujęcie')] = ''; }
    const poz = M.pozycjeUjec(M.listaUjec().map((u) => ({ strona: u.strona, kadr: u.kadr })));
    const sceny = new Set(poz.map((x) => `${x.strona}|${x.miejsce?.nazwa || ''}`));
    const wieleKadrow = [...sceny].filter((s) => poz.filter((x) => `${x.strona}|${x.miejsce?.nazwa || ''}` === s).length >= 2).length;
    const plan = M.planBazowych(poz).length;
    const koszt = [M.szacujUjecia(poz)];
    const wynik = await M.rysujUjecia(poz);
    const bazowe = Object.values(p.zasoby).filter((z) => z.bazowe).length;
    const wyciete = Object.values(p.zasoby).filter((z) => z.zeSceny && z.ujecie).length;
    return { kadrow: poz.length, wieleKadrow, plan, bazowe, opcja: p.komiks_ai.ujecie_bazowe, koszt, wyciete, gotowe: wynik.gotowe };
  });
  assert.equal(w.opcja, true);
  assert.ok(w.plan >= 1 && w.plan === w.wieleKadrow, `ujęcia bazowe dla scen z kilkoma kadrami: ${w.plan}`);
  assert.equal(w.bazowe, w.plan);
  assert.ok(w.wyciete >= 2, `kadry wycięte z rysunku sceny: ${w.wyciete}`);
  assert.equal(w.gotowe, w.kadrow);
  const rysunki = zapytania.filter((z) => z.generationConfig?.imageConfig);
  assert.equal(rysunki.length, w.kadrow - w.wyciete + w.plan, 'rysunki scen + kadry spoza scen, wycinki bez AI');
  const tekst = (z) => z.contents[0].parts.map((x) => x.text || '').join(' ');
  assert.match(tekst(rysunki[0]), /Ujęcie bazowe sceny: szeroki widok/);
  assert.equal(rysunki[0].generationConfig.imageConfig.aspectRatio, '16:9');
  assert.equal(rysunki[0].generationConfig.imageConfig.imageSize, '4K', 'rysunek sceny w 4K – wycinki mają dość pikseli');
  // położenie postaci na rysunku sceny – tani model tekstowy, raz na scenę
  assert.ok(zapytania.some((z) => !z.generationConfig?.imageConfig && /Find these characters/.test(tekst(z))));
  // bez opcji – bez ujęć bazowych i bez dopisku
  const n0 = zapytania.length;
  await K(async () => { const M = await import('./js/app/komiks-narzedzia.js'); const p = window.seriodruk.stan.projekt; p.komiks_ai.ujecie_bazowe = false; await M.rysujUjecia(M.pozycjeUjec([{ strona: 1, kadr: 1 }, { strona: 1, kadr: 2 }])); });
  assert.equal(zapytania.length, n0 + 2);
  assert.doesNotMatch(tekst(zapytania[n0]), /ujęcie bazowe/);
  assert.deepEqual(bledy, []);
});
