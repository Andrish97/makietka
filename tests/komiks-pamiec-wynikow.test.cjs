// Pamięć wyników (docs/PLAN-KOMIKS-AI-2.md): to samo zapytanie nie płaci drugi raz. Ujęcie bez obrazu bierze obraz
// o tym samym odcisku zapytania (np. rysowanie przerwane przed przypisaniem); „jeszcze raz” rysuje od nowa, a zastąpiony
// obraz jest odrzucony i z pamięci nie wraca. Atrapa Gemini – bez kosztów.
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

test('pamięć wyników: przerwane rysowanie bez drugiej opłaty, „jeszcze raz” od nowa, odrzucony nie wraca', async (t) => {
  const { strona, bledy } = await otworz(t);
  let n = 0;
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    n += 1;
    const z = JSON.parse(r.request().postData() || '{}');
    const [a, b] = String(z.generationConfig?.imageConfig?.aspectRatio || '1:1').split(':').map(Number);
    await r.fulfill({ json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png(a * 8, b * 8, [30 + n * 17, 120, 90]).toString('base64') } }] } }], usageMetadata: { promptTokenCount: 600, candidatesTokenCount: 1120 } } });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Pamięć');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Pamięć', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  const rysuj = () => strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const w = await K.rysujUjecia(K.pozycjeUjec([{ strona: 1, kadr: 1 }]));
    return { id: K.obrazUjecia(window.seriodruk.stan.projekt, 1, 1), zl: w.zl, zPamieci: w.zPamieci, tekst: K.podsumowanieUjec(w) };
  });
  const pierwszy = await rysuj();
  assert.equal(n, 1);
  assert.ok(pierwszy.zl > 0);
  assert.match(await strona.evaluate((id) => window.seriodruk.stan.projekt.zasoby[id].ai.odcisk, pierwszy.id), /^[0-9a-f]{64}$/);

  // rysowanie przerwane przed przypisaniem – obraz jest, ujęcie bez obrazu: drugi raz bez zapytania i bez kosztu
  await strona.evaluate((id) => { delete window.seriodruk.stan.projekt.zasoby[id].ujecie; }, pierwszy.id);
  const zPamieci = await rysuj();
  assert.equal(n, 1, 'bez nowego zapytania');
  assert.deepEqual([zPamieci.id, zPamieci.zl, zPamieci.zPamieci], [pierwszy.id, 0, 1]);
  assert.match(zPamieci.tekst, /Z pamięci \(bez kosztu\): 1/);

  // „jeszcze raz” – ujęcie ma obraz: nowe zapytanie, stary obraz odrzucony
  const drugi = await rysuj();
  assert.equal(n, 2);
  assert.notEqual(drugi.id, pierwszy.id);
  assert.equal(await strona.evaluate((id) => window.seriodruk.stan.projekt.zasoby[id].ai.odrzucony, pierwszy.id), true);
  // po utracie przypisania wraca najnowszy, nie odrzucony
  await strona.evaluate((ids) => { for (const id of ids) delete window.seriodruk.stan.projekt.zasoby[id].ujecie; }, [pierwszy.id, drugi.id]);
  const trzeci = await rysuj();
  assert.equal(n, 2);
  assert.equal(trzeci.id, drugi.id);
  assert.deepEqual(bledy, []);
});
