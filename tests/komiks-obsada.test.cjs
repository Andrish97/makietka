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

test('obsada: duży podgląd obrazu karty, polecenie dla AI do poprawienia, strój z obrazu postaci w wersji wiekowej', async (t) => {
  const { strona, bledy } = await otworz(t);
  const zapytania = [];
  await projekt(strona, zapytania);
  const okno = strona.locator('#dlg-komiks .postacie-studio');
  await okno.locator('[data-akcja-karty="dodaj-postacie"]').click();
  await okno.locator('input[name="imie"]').fill('Zuza');
  await okno.locator('textarea[name="wyglad"]').fill('8 lat, rude warkocze');
  await okno.locator('input[name="plik"]').setInputFiles({ name: 'ala.png', mimeType: 'image/png', buffer: png(40, 60, [220, 120, 40]) });
  await znaczek(okno, 'obraz').waitFor();
  // podgląd w dużym rozmiarze i zamknięcie Esc
  await okno.locator('[data-akcja-karty="obraz-podglad"]').click();
  await strona.locator('.podglad-obrazu-karty img').waitFor();
  await strona.keyboard.press('Escape');
  await strona.locator('.podglad-obrazu-karty').waitFor({ state: 'detached' });
  assert.ok(await strona.locator('#dlg-komiks[open]').count(), 'Esc zamyka tylko podgląd');
  // polecenie dla AI: domyślne z pól karty, poprawione idzie do rysunku
  await okno.locator('[data-pole-obrazu="obraz"] .polecenia-karty summary').click();
  const pole = okno.locator('[data-pole-obrazu="obraz"] textarea[name="polecenie-arkusz"]');
  assert.match(await pole.inputValue(), /rude warkocze/);
  await pole.fill('Arkusz postaci Zuzy w zielonej czapce');
  await okno.locator('input[name="imie"]').click();
  await okno.locator('[data-akcja-karty="arkusz"]').click();
  await strona.waitForFunction((n) => document.querySelector('#dlg-komiks [data-pole-obrazu="obraz"] .znaczek-obsady')?.classList.contains('ai'), null, { timeout: 15000 });
  assert.match(zapytania.at(-1).contents[0].parts.map((x) => x.text || '').join(' '), /zielonej czapce/);
  await okno.locator('[data-akcja-karty="obraz-poprzedni"]').click();
  await okno.locator('button[value="zapisz"]').click();
  await okno.locator('.karty-komiksu[data-rodzaj="postacie"] .karta-komiksu:not(.dodaj)').last().click();
  // strój w wersji wiekowej: rysuje się z obrazu postaci – ta sama osoba, inny wiek
  await okno.locator('[data-akcja-karty="dodaj-stroje"]').click();
  await okno.locator('input[name="nazwa"]').fill('Mundurek');
  await okno.locator('input[name="wiek"]').fill('dorosła, 30 lat');
  await okno.locator('textarea[name="opis"]').fill('granatowy mundur pilotki');
  if (ZRZUTY) { await okno.locator('[data-pole-obrazu="obraz"] .polecenia-karty summary').click(); await strona.screenshot({ path: path.join(ZRZUTY, 'obsada-stroj-wiek.png') }); await okno.locator('[data-pole-obrazu="obraz"] .polecenia-karty summary').click(); }
  const n0 = zapytania.length;
  await okno.locator('[data-akcja-karty="obraz-ai"]').click();
  await strona.waitForFunction((n) => document.querySelector('#dlg-komiks [data-pole-obrazu="obraz"] .znaczek-obsady'), null, { timeout: 15000 });
  const z = zapytania.at(-1);
  assert.equal(zapytania.length, n0 + 1);
  const tekst = z.contents[0].parts.map((x) => x.text || '').join(' ');
  assert.equal(z.contents[0].parts.filter((x) => x.inline_data || x.inlineData).length, 1, 'obraz postaci jako wzorzec');
  assert.match(tekst, /wiek: dorosła, 30 lat/);
  assert.match(tekst, /tę samą osobę/);
  await okno.locator('button[value="zapisz"]').click();
  const st = await strona.evaluate(() => window.seriodruk.stan.projekt.tabele.find((x) => x.nazwa === 'Stroje'));
  assert.ok(st.kolumny.includes('wiek') && st.wiersze.some((w) => w.includes('dorosła, 30 lat')), 'wiek w tabeli strojów');
  // karta postaci: stroje pogrupowane wg wieku, nowy strój w tym wieku ma już wpisany wiek
  await okno.locator('.naglowek-wieku', { hasText: 'Wiek: dorosła, 30 lat' }).waitFor();
  assert.equal(await okno.locator('.grupa-wieku[data-wiek="dorosła, 30 lat"] .karta-komiksu:not(.dodaj)').count(), 1);
  if (ZRZUTY) { await okno.locator('.naglowek-wieku').last().scrollIntoViewIfNeeded(); await strona.screenshot({ path: path.join(ZRZUTY, 'obsada-wersje-wiekowe.png') }); }
  await okno.locator('.grupa-wieku[data-wiek="dorosła, 30 lat"] [data-akcja-karty="dodaj-stroje"]').click();
  await strona.waitForFunction(() => document.querySelector('#dlg-komiks input[name="wiek"]')?.value === 'dorosła, 30 lat', null, { timeout: 5000 });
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
