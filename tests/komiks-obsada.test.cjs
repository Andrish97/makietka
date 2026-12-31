// Postacie i świat w studiu komiksu (docs/PLAN-KOMIKS-AI-2.md): okno React – znaczki, skąd jest obraz karty („Twój obraz”,
// „Z AI”, „Z AI według Twojego obrazu”), arkusz postaci jako jeden obraz (z twarzą z bliska), „Wróć do poprzedniego
// obrazu” po rysunku AI, układ na komputerze i telefonie. Atrapa Gemini – bez kosztów. Zrzuty: ZRZUTY_KOMIKSU=katalog.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
const { otworz, PNG_2X2 } = require('./pomoc.cjs');
const { sprawdzUklad } = require('./uklad.cjs');

const ZRZUTY = process.env.ZRZUTY_KOMIKSU;

function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const kawalek = (typ, dane) => { const d = Buffer.concat([Buffer.from(typ), dane]); const o = Buffer.alloc(4); o.writeUInt32BE(dane.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(d)); return Buffer.concat([o, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const wiersz = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), kawalek('IHDR', ihdr), kawalek('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(wiersz)))), kawalek('IEND', Buffer.alloc(0))]);
}

async function projekt(strona, zapytania) {
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    zapytania.push(JSON.parse(r.request().postData() || '{}'));
    const dane = png(48, 32, [60 + zapytania.length * 30, 110, 150]); // każdy rysunek inny (te same pliki łączą się w jeden obraz)
    await r.fulfill({ json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: dane.toString('base64') } }] } }], usageMetadata: { promptTokenCount: 600, candidatesTokenCount: 1120 } } });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Obsada');
  // okno „Nowy projekt” na telefonie bywa jeszcze w trakcie rysowania – zaznaczenie ponawiamy, aż się utrzyma
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Obsada', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('postacie'));
}

const znaczek = (okno, pole) => okno.locator(`[data-pole-obrazu="${pole}"] .znaczek-obsady`);

test('obsada: znaczki „Twój obraz / Z AI”, arkusz z twarzą jako jeden obraz, powrót do poprzedniego', async (t) => {
  const { strona, bledy } = await otworz(t);
  const zapytania = [];
  await projekt(strona, zapytania);
  const okno = strona.locator('#dlg-komiks .postacie-studio');
  await okno.locator('[data-akcja-karty="dodaj-postacie"]').click();
  await okno.locator('input[name="imie"]').fill('Ala');
  await okno.locator('textarea[name="wyglad"]').fill('8 lat, rude warkocze, żółty płaszcz');
  // własny obraz
  await okno.locator('input[name="plik"]').setInputFiles({ name: 'ala.png', mimeType: 'image/png', buffer: PNG_2X2 });
  await znaczek(okno, 'obraz').waitFor();
  assert.match(await znaczek(okno, 'obraz').getAttribute('class'), /\btwoje\b/);
  assert.equal(await znaczek(okno, 'twarz').count(), 0, 'twarz jeszcze bez obrazu');
  await okno.locator('button[value="zapisz"]').click();
  // szablon komiksu ma już swoje postacie – otwieramy dodaną kartę (ostatnią)
  await okno.locator('.karty-komiksu[data-rodzaj="postacie"] .karta-komiksu:not(.dodaj)').last().click();
  assert.match(await okno.locator('textarea[name="wyglad"]').inputValue(), /żółty płaszcz/);

  // arkusz z AI według obrazu referencyjnego: znaczek „Z AI według Twojego obrazu”, dopisek o twarzy na arkuszu
  await okno.locator('[data-referencja="obraz"] summary').click();
  await okno.locator('input[name="referencja-obraz"]').setInputFiles({ name: 'szkic.png', mimeType: 'image/png', buffer: png(40, 40, [200, 40, 40]) });
  await okno.locator('[data-referencja="obraz"] .referencja-podglad img').waitFor();
  await okno.locator('[data-akcja-karty="arkusz"]').click();
  await strona.waitForFunction(() => document.querySelector('#dlg-komiks [data-pole-obrazu="obraz"] .znaczek-obsady')?.classList.contains('ai-ref'), null, { timeout: 15000 });
  const opisArkusza = zapytania.at(-1).contents[0].parts.map((x) => x.text || '').join(' ');
  assert.match(opisArkusza, /duży portret twarzy/, 'arkusz z twarzą z bliska');
  assert.equal(zapytania.at(-1).contents[0].parts.filter((x) => x.inline_data || x.inlineData).length, 1, 'obraz referencyjny w zapytaniu');
  await okno.locator('.uwaga-obsady').waitFor();
  // powrót do poprzedniego obrazu – znów własny
  await okno.locator('[data-akcja-karty="obraz-poprzedni"]').click();
  await strona.waitForFunction(() => document.querySelector('#dlg-komiks [data-pole-obrazu="obraz"] .znaczek-obsady')?.classList.contains('twoje'));
  assert.equal(await okno.locator('.uwaga-obsady').count(), 0);

  // twarz z AI z opisu
  await okno.locator('[data-akcja-karty="twarz-ai"]').click();
  await strona.waitForFunction(() => document.querySelector('#dlg-komiks [data-pole-obrazu="twarz"] .znaczek-obsady')?.classList.contains('ai'), null, { timeout: 15000 });
  await okno.locator('button[value="zapisz"]').click();
  await okno.locator('.karty-komiksu').first().waitFor();
  const wiersz = await strona.evaluate(() => window.seriodruk.stan.projekt.tabele.find((x) => x.nazwa === 'Postacie').wiersze.at(-1));
  assert.equal(wiersz[4], 'ala.png');
  assert.ok(wiersz[6], 'twarz zapisana w karcie');
  assert.deepEqual(await sprawdzUklad(strona, '#dlg-komiks .postacie-studio'), []);
  assert.deepEqual(bledy, []);
});

for (const [nazwa, opcje] of [['komputer', {}], ['telefon', { telefon: true }]]) {
  test(`obsada: układ karty postaci – ${nazwa} (jasny, ciemny, en, uk)`, async (t) => {
    const { strona, bledy } = await otworz(t, opcje);
    await projekt(strona, []);
    const okno = strona.locator('#dlg-komiks .postacie-studio');
    await okno.locator('[data-akcja-karty="dodaj-postacie"]').click();
    await okno.locator('input[name="imie"]').fill('Ala');
    await okno.locator('input[name="plik"]').setInputFiles({ name: 'ala.png', mimeType: 'image/png', buffer: PNG_2X2 });
    await znaczek(okno, 'obraz').waitFor();
    for (const [jezyk, motyw] of [['pl', 'jasny'], ['pl', 'ciemny'], ['en', 'jasny'], ['uk', 'jasny']]) {
      await strona.evaluate(([j, m]) => { document.documentElement.dataset.motyw = m; return import('./js/jezyk.js').then((x) => x.ustawJezyk(j)); }, [jezyk, motyw]);
      await strona.waitForTimeout(150);
      if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, `obsada-${nazwa}-${jezyk}-${motyw}.png`) });
      // samo okno postaci (pasek sekcji studia na telefonie celowo przewija się w poziomie)
      assert.deepEqual(await sprawdzUklad(strona, '#dlg-komiks .postacie-studio'), [], `${jezyk} ${motyw}`);
    }
    assert.deepEqual(bledy, []);
  });
}
