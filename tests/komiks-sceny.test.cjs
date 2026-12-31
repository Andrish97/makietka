// Sceny i kadry w studiu komiksu (docs/PLAN-KOMIKS-AI-2.md): okno React „Sceny i kadry” – włączenie rysowania scen,
// rysunek sceny (atrapa Gemini), kadry-wycinki z ramkami na rysunku, przesunięcie ramki wycina kadr od nowa bez AI,
// „Narysuj osobno” i powrót do wycinka. Zrzuty komputer i telefon. Bez kosztów.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { otworz } = require('./pomoc.cjs');

// PNG jednego koloru – kadry rysowane osobno (każdy inny, bo te same pliki łączą się w jeden obraz projektu).
function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const kawalek = (typ, dane) => { const d = Buffer.concat([Buffer.from(typ), dane]); const o = Buffer.alloc(4); o.writeUInt32BE(dane.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(d)); return Buffer.concat([o, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const wiersz = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), kawalek('IHDR', ihdr), kawalek('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(wiersz)))), kawalek('IEND', Buffer.alloc(0))]);
}

const SCENA = fs.readFileSync(path.join(__dirname, 'dane', 'scena-komiksu.png'));
const ZRZUTY = process.env.ZRZUTY_KOMIKSU; // katalog na zrzuty (opcjonalnie)

async function projekt(strona, licznik) {
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    const z = JSON.parse(r.request().postData() || '{}');
    if (z.generationConfig?.imageConfig) {
      licznik.obrazy += 1;
      // rysunek sceny (szeroki, 16:9) – obraz z postaciami; kadr narysowany osobno – jednolity kolor
      const tekst = (z.contents?.[0]?.parts || []).map((x) => x.text || '').join(' ');
      // wyostrzenie wycinka – większy obraz; rysunek sceny (szeroki, 16:9) – obraz z postaciami; kadr osobno – jednolity kolor
      const dane = /Upscale this image/.test(tekst) ? png(1280, 960, [200, 60 + licznik.obrazy * 10, 60])
        : z.generationConfig.imageConfig.aspectRatio === '16:9' ? SCENA : png(64, 48, [40 + licznik.obrazy * 20, 120, 90]);
      await r.fulfill({ json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: dane.toString('base64') } }] } }] } });
      return;
    }
    licznik.teksty += 1;
    const imiona = [...(z.contents?.[0]?.parts?.at(-1)?.text || '').matchAll(/^- ([^:\n]+)/gm)].map((m) => m[1]);
    const ramki = [[333, 351, 956, 449], [367, 555, 944, 645]];
    await r.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify(imiona.slice(0, 2).map((imie, i) => ({ imie, box_2d: ramki[i] }))) }] } }] } });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Sceny');
  // okno „Nowy projekt” na telefonie bywa jeszcze w trakcie rysowania – zaznaczenie ponawiamy, aż się utrzyma
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Sceny', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
  // te testy sprawdzają wycinki: w szablonie kadry mają opisy i emocje, więc reguła wybrałaby nowe rysunki (sposobUjecia) –
  // tu użytkownik wybrał wycinek dla każdego kadru
  await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    for (const u of K.listaUjec()) K.ustawSposob(u.ref, 'wycinek');
  });
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('sceny'));
}

test('sceny: rysunek sceny, kadry-wycinki, przesunięcie ramki bez AI, narysuj osobno', async (t) => {
  const { strona, bledy } = await otworz(t);
  const licznik = { obrazy: 0, teksty: 0 };
  await projekt(strona, licznik);
  const okno = strona.locator('#dlg-komiks .sceny-studio');
  // wyłączone – zachęta i włączenie
  await okno.getByRole('button', { name: 'Rysuj sceny i wycinaj kadry' }).click();
  const rysuj = okno.getByRole('button', { name: /^Narysuj scenę \(ok\./ });
  await rysuj.waitFor();
  const scen = await okno.locator('.ls-lista li:not(.nowy)').count();
  assert.ok(scen >= 1, 'lista scen');
  // scena z kilkoma kadrami
  const kadrow = await strona.evaluate(async () => (await import('./js/app/komiks-sceny.js')).akcjeScen.stan().sceny.map((s) => s.kadry.length));
  const nr = kadrow.findIndex((n) => n >= 2);
  assert.ok(nr >= 0, `scena z co najmniej 2 kadrami: ${kadrow}`);
  await okno.locator('.ls-lista li:not(.nowy) button').nth(nr).click();
  await okno.getByRole('button', { name: /^Narysuj scenę \(ok\./ }).click();
  await okno.locator('.rysunek-sceny img').waitFor();
  await strona.waitForFunction(() => !document.querySelector('.szczegoly-sceny[aria-busy]'));
  const ramki = okno.locator('.ramka-wycinka');
  const ileRamek = await ramki.count();
  assert.ok(ileRamek >= 2, `ramki wycinków: ${ileRamek}`);
  const obrazyPo = licznik.obrazy;
  assert.equal(licznik.teksty, 1, 'położenie postaci odczytane raz');
  assert.match(await okno.locator('.kadr-sceny').first().textContent(), /wycinek sceny/);
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'sceny-komputer.png') });
  // przesunięcie ramki: nowy wycinek, bez AI
  const przed = await strona.evaluate(async () => (await import('./js/app/komiks-sceny.js')).akcjeScen.stan().sceny.flatMap((s) => s.kadry).filter((k) => k.wycinek).map((k) => ({ ref: k.ref, x: k.wycinek.x, id: k.idObrazu })));
  const r = ramki.last();
  const b = await r.boundingBox();
  await strona.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await strona.mouse.down();
  await strona.mouse.move(b.x + b.width / 2 - 40, b.y + b.height / 2, { steps: 5 });
  await strona.mouse.up();
  await strona.waitForFunction((stare) => import('./js/app/komiks-sceny.js').then(({ akcjeScen }) => {
    const k = akcjeScen.stan().sceny.flatMap((s) => s.kadry).find((x) => x.ref === stare.ref);
    return k && k.idObrazu !== stare.id;
  }), przed.find((k) => k.ref === (przed.at(-1).ref)) || przed.at(-1));
  assert.equal(licznik.obrazy, obrazyPo, 'przesunięcie ramki bez AI');
  // narysuj osobno – jeden rysunek AI, kadr przestaje być wycinkiem; powrót do wycinka
  const pierwszy = okno.locator('.kadr-sceny').first();
  await pierwszy.getByRole('button', { name: 'Narysuj osobno' }).click();
  await pierwszy.getByText('narysowany osobno').waitFor();
  assert.equal(licznik.obrazy, obrazyPo + 1);
  await pierwszy.getByRole('button', { name: 'Wróć do wycinka' }).click();
  await pierwszy.getByText('wycinek sceny').waitFor();
  assert.equal(licznik.obrazy, obrazyPo + 1, 'powrót do wycinka bez AI');
  assert.deepEqual(bledy, []);
});

test('sceny: „Wyostrz do druku” – wycinek z za małą liczbą pikseli rysowany w większej rozdzielczości', async (t) => {
  const { strona, bledy } = await otworz(t);
  const licznik = { obrazy: 0, teksty: 0 };
  await projekt(strona, licznik);
  const okno = strona.locator('#dlg-komiks .sceny-studio');
  await okno.getByRole('button', { name: 'Rysuj sceny i wycinaj kadry' }).click();
  const kadrow = await strona.evaluate(async () => (await import('./js/app/komiks-sceny.js')).akcjeScen.stan().sceny.map((s) => s.kadry.length));
  await okno.locator('.ls-lista li:not(.nowy) button').nth(kadrow.findIndex((n) => n >= 2)).click();
  await okno.getByRole('button', { name: /^Narysuj scenę \(ok\./ }).click();
  await okno.locator('.rysunek-sceny img').waitFor();
  await strona.waitForFunction(() => !document.querySelector('.szczegoly-sceny[aria-busy]'));
  // strony złożone z ujęć – kadry mają szerokość w mm, więc widać ocenę pikseli do druku
  await strona.evaluate(async () => { await (await import('./js/app/czat-narzedzia-lokalne.js')).wykonajLokalne('zloz_strony', {}, {}); (await import('./js/app/komiks-sceny.js')).akcjeScen.odswiez(); });
  const kadr = okno.locator('.kadr-sceny').filter({ has: strona.locator('[data-akcja-sceny="wyostrz"]') }).first();
  await kadr.waitFor();
  const ref = await kadr.getAttribute('data-ref');
  const przed = await strona.evaluate(async (r) => (await import('./js/app/komiks-sceny.js')).akcjeScen.stan().sceny.flatMap((s) => s.kadry).find((k) => k.ref === r), ref);
  assert.ok(przed.jakosc && przed.jakosc.ocena !== 'dobrze' && przed.skala > 1, JSON.stringify(przed.jakosc));
  assert.match(await kadr.textContent(), /może wyjść nieostro/);
  if (ZRZUTY) { await kadr.scrollIntoViewIfNeeded(); await strona.screenshot({ path: path.join(ZRZUTY, 'sceny-przed-wyostrzeniem.png') }); }
  const obrazyPrzed = licznik.obrazy;
  await kadr.locator('[data-akcja-sceny="wyostrz"]').click();
  await okno.locator(`.kadr-sceny[data-ref="${ref}"]`).getByText('wyostrzony').waitFor();
  assert.equal(licznik.obrazy, obrazyPrzed + 1, 'jeden rysunek AI');
  const po = await strona.evaluate(async (r) => {
    const k = (await import('./js/app/komiks-sceny.js')).akcjeScen.stan().sceny.flatMap((s) => s.kadry).find((x) => x.ref === r);
    const z = window.seriodruk.stan.projekt.zasoby[k.idObrazu];
    return { id: k.idObrazu, wycinek: Boolean(k.wycinek), dpi: k.jakosc?.dpi, szer: z.szer, wys: z.wys, z: z.wyostrzony?.z };
  }, ref);
  assert.equal(po.z, przed.idObrazu, 'wyostrzony z poprzedniego wycinka');
  assert.ok(po.wycinek, 'ramka wycinka zostaje');
  assert.ok(po.dpi > przed.jakosc.dpi, `więcej pikseli: ${przed.jakosc.dpi} → ${po.dpi}`);
  // proporcje wycinka zachowane (wynik AI docięty)
  const [a, b] = przed.ksztalt.split(':').map(Number);
  assert.ok(Math.abs(po.szer / po.wys - a / b) < 0.02, `${po.szer}×${po.wys} ≠ ${przed.ksztalt}`);
  assert.equal(await okno.locator(`.kadr-sceny[data-ref="${ref}"] [data-akcja-sceny="wyostrz"]`).count(), 0);
  if (ZRZUTY) await okno.locator(`.kadr-sceny[data-ref="${ref}"]`).screenshot({ path: path.join(ZRZUTY, 'sceny-wyostrz.png') });
  assert.deepEqual(bledy, []);
});

test('sceny: telefon – lista, potem szczegóły sceny', async (t) => {
  const { strona, bledy } = await otworz(t, { telefon: true });
  const licznik = { obrazy: 0, teksty: 0 };
  await projekt(strona, licznik);
  const okno = strona.locator('#dlg-komiks .sceny-studio');
  await okno.getByRole('button', { name: 'Rysuj sceny i wycinaj kadry' }).click();
  await okno.locator('.ls-lista li:not(.nowy) button').first().click();
  await okno.getByRole('button', { name: /^Narysuj scenę \(ok\./ }).click();
  await okno.locator('.rysunek-sceny img').waitFor();
  await strona.waitForFunction(() => !document.querySelector('.szczegoly-sceny[aria-busy]'));
  const szer = await strona.evaluate(() => document.querySelector('.sceny-studio').scrollWidth <= document.documentElement.clientWidth + 1);
  assert.ok(szer, 'nic nie wychodzi poza ekran');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'sceny-telefon.png'), fullPage: false });
  assert.deepEqual(bledy, []);
});
