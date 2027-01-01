// Jeden widok komiksu (Andrzej 31.12: „Tego miało nie być już” – dawne studio „Komiks krok po kroku” usunięte):
// wszystkie wejścia prowadzą do edytora – scenariusz po lewej, karty i panel „Komiks” po prawej. Zakładka „Kadr”
// uproszczona: obraz i „Narysuj ujęcie”, kto i gdzie, przybliżenie i kąt (kafelki), co się dzieje; reszta w „Więcej”.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
const { otworz } = require('./pomoc.cjs');

const ZRZUTY = process.env.ZRZUTY_KOMIKSU;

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
  await strona.fill('#form-nowy [name="nazwa"]', 'Jeden widok');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Jeden widok', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
}

const zrzut = async (strona, nazwa) => {
  if (!ZRZUTY) return;
  await strona.evaluate(() => { const p = document.getElementById('powiadomienie'); if (p) p.hidden = true; });
  await strona.screenshot({ path: path.join(ZRZUTY, nazwa) });
};

test('wejścia dawnego studia prowadzą do widoku; panel „Komiks” i prosty „Kadr”', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await projekt(strona);
  // pasek: „Komiks” otwiera panel po prawej, nie okno
  await strona.locator('[data-akcja="komiks-okno"]:visible').first().click();
  await strona.locator('.panel-komiksu .wstawka-dymki *').first().waitFor();
  assert.equal(await strona.locator('#dlg-komiks').count(), 0, 'bez okna studia');
  assert.ok(await strona.locator('.panel-komiksu [data-czesc="dymki"][open]').count(), 'dymki rozwinięte');
  assert.equal(await strona.locator('.panel-komiksu [data-czesc="tryb"], .panel-komiksu [data-czesc="strony"]').count(), 0, 'bez trybów i składania stron');
  await zrzut(strona, 'jeden-widok-panel-komiksu.png');
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('dymki'));
  await strona.locator('.panel-komiksu [data-czesc="dymki"][open]').waitFor();
  // postacie → karty po prawej
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('postacie'));
  await strona.locator('.kadr-komiksu .swiat-komiksu, .kadr-komiksu [data-rodzaj="postacie"]').first().waitFor();
  // ujęcie z menu strony → zakładka „Kadr” z tym kadrem
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('historia', { doKadru: '1/2' }));
  await strona.locator('.panel-kadru .narysuj-ujecie').waitFor();
  assert.match(await strona.locator('.panel-kadru .naglowek-kadru h3').innerText(), /2/);
  // prosty „Kadr”: jeden główny przycisk z kosztem, trzy części, „Więcej” zwinięte
  const k = await strona.evaluate(() => ({
    przycisk: document.querySelector('.panel-kadru .narysuj-ujecie')?.textContent || '',
    czesci: [...document.querySelectorAll('.panel-kadru > section h4, .panel-kadru > section > h4')].map((h) => h.textContent),
    kafelki: document.querySelectorAll('.kafelki-ujec .kafelek-ujecia').length,
    wiecejOtwarte: document.querySelector('.wiecej-kadru')?.open,
    sposobWidoczny: Boolean(document.querySelector('.sposob-kadru')?.offsetParent),
  }));
  assert.match(k.przycisk, /Narysuj ujęcie/);
  assert.equal(k.kafelki, 9);
  assert.equal(k.wiecejOtwarte, false);
  assert.equal(k.sposobWidoczny, false, 'sposób schowany w „Więcej”');
  // kafelek przybliżenia zmienia scenariusz
  await strona.locator('.kafelek-ujecia[data-ujecie="zblizenie"]').click();
  await strona.waitForFunction(() => document.querySelector('.kafelek-ujecia[data-ujecie="zblizenie"]')?.getAttribute('aria-checked') === 'true');
  // klik w postać: emocja, strój, co robi
  const postac = strona.locator('.kto-gdzie .znaczek-karty[data-rodzaj="postacie"]').first();
  if (await postac.count()) {
    await postac.click();
    await strona.locator('.kto-gdzie .gra-postaci').waitFor();
    assert.equal(await strona.locator('.kto-gdzie .gra-postaci .lista, .kto-gdzie .gra-postaci [role="combobox"], .kto-gdzie .gra-postaci button[aria-haspopup]').count() >= 2, true, 'emocja i strój');
  }
  await zrzut(strona, 'jeden-widok-kadr.png');
  // „Narysuj ujęcie” rysuje ten kadr
  await strona.locator('.panel-kadru .narysuj-ujecie').click();
  await strona.waitForFunction(async () => { const K = await import('./js/app/komiks-narzedzia.js'); return Boolean(K.obrazUjecia(window.seriodruk.stan.projekt, 1, 2)); }, null, { timeout: 20000 });
  await strona.locator('.panel-kadru .podglad-ujecia img').waitFor();
  // narysowane ujęcie od razu w kadrze na stronie (strona niezłożona z ujęć – kadr 2 strony 1)
  const wKadrze = () => strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const id = K.obrazUjecia(p, 1, 2);
    return Boolean(id) && K.stronyKomiksu(p)[0].obiekty.some((o) => o.kadr_nr === 2 && o.zasob === id)
      && window.seriodruk.edytor.canvas.getObjects().some((o) => o.kadr_nr === 2 && o.zasob === id);
  });
  for (let i = 0; i < 20 && !(await wKadrze()); i++) await strona.waitForTimeout(250);
  assert.equal(await wKadrze(), true, 'ujęcie w kadrze na stronie');
  // własny obraz w kadrze 3 zostaje, gdy rysuje się ujęcie tego kadru (ochrona pojedynczego kadru)
  await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    p.zasoby.z_wlasny = { ...p.zasoby[K.obrazUjecia(p, 1, 2)], ujecie: undefined, nazwa: 'wlasny.png' };
    K.stronyKomiksu(p)[0].obiekty.find((o) => o.kadr_nr === 3).zasob = 'z_wlasny';
    window.seriodruk.edytor.canvas.getObjects().find((o) => o.kadr_nr === 3).set({ zasob: 'z_wlasny' });
    await (await import('./js/app/komiks-widok.js')).akcjeWidoku.narysujUjecie('1/3');
  });
  assert.deepEqual(await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    return [Boolean(K.obrazUjecia(p, 1, 3)), K.stronyKomiksu(p)[0].obiekty.find((o) => o.kadr_nr === 3).zasob];
  }), [true, 'z_wlasny']);
  await strona.waitForTimeout(300);
  await zrzut(strona, 'jeden-widok-kadr-narysowany.png');
  // kadr z obrazem rysuje się od nowa – płatnie, więc przycisk pokazuje koszt, a nie 0 (wycinek byłby darmowy)
  assert.match(await strona.evaluate(async () => (await import('./js/app/komiks-widok.js')).akcjeWidoku.stan().kosztKadru), /[1-9]/);
  await strona.locator('.wiecej-kadru > summary').click();
  await strona.waitForTimeout(200);
  if (ZRZUTY) await strona.locator('.kadr-komiksu').screenshot({ path: path.join(ZRZUTY, 'jeden-widok-wiecej.png') });
  assert.deepEqual(bledy, []);
});

test('telefon: panel „Komiks” i „Kadr” mieszczą się na ekranie', async (t) => {
  const { strona, bledy } = await otworz(t, { urzadzenie: 'iPhone 13' });
  await projekt(strona);
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('historia', { doKadru: '1/1' }));
  await strona.locator('.panel-kadru .narysuj-ujecie').waitFor();
  assert.equal(await strona.evaluate(() => document.body.dataset.panel), 'kadr', 'arkusz „Kadr” otwarty');
  assert.ok(await strona.locator('.zakladki-mobilne [data-panel="kadr"]').isVisible(), 'zakładka „Kadr” w dolnym menu');
  await strona.waitForTimeout(400);
  await zrzut(strona, 'jeden-widok-tel-kadr.png');
  await strona.locator('.kadr-komiksu').evaluate((e) => { e.scrollTop = 420; });
  await strona.waitForTimeout(200);
  await zrzut(strona, 'jeden-widok-tel-kadr-2.png');
  const szer = await strona.evaluate(() => { const p = document.querySelector('.panel-kadru'); return [p.scrollWidth, p.clientWidth, window.innerWidth]; });
  assert.ok(szer[0] <= szer[1] + 1, `bez przewijania w bok: ${szer}`);
  await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('gotowe'));
  await strona.locator('.panel-komiksu [data-czesc="gotowe"][open]').waitFor();
  await strona.waitForTimeout(400);
  await zrzut(strona, 'jeden-widok-tel-komiks.png');
  assert.deepEqual(bledy, []);
});

test('edycja scenariusza w lewym panelu: dodanie kadru zapisuje się w scenariuszu', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await projekt(strona);
  await strona.evaluate(async () => (await import('./js/app/komiks-scenariusz-okno.js')).oknoScenariusza());
  await strona.locator('.scenariusz-w-panelu .strona-scenariusza').first().waitFor();
  assert.equal(await strona.locator('#dlg-komiks').count(), 0);
  const przed = await strona.locator('.scenariusz-w-panelu .kadr-scenariusza').count();
  await strona.locator('.scenariusz-w-panelu [data-strona="1"] .dodaj-kadr').click();
  await strona.waitForFunction((n) => document.querySelectorAll('.scenariusz-w-panelu .kadr-scenariusza').length === n + 1, przed);
  await zrzut(strona, 'jeden-widok-edycja-scenariusza.png');
  // zmiana w „Kadr” po prawej przy otwartej edycji z lewej nie ginie po kolejnej zmianie z lewej
  await strona.evaluate(async () => { const { akcjeWidoku } = await import('./js/app/komiks-widok.js'); await akcjeWidoku.wybierz('1/1'); akcjeWidoku.pokazKadr(); });
  await strona.locator('.panel-kadru .kafelek-ujecia[title*="z dołu"]').click();
  const zDolu = () => strona.evaluate(() => window.seriodruk.stan.projekt.tabele.some((tb) => tb.wiersze.some((w) => w.includes('z dołu'))));
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.tabele.some((tb) => tb.wiersze.some((w) => w.includes('z dołu'))));
  await strona.locator('.scenariusz-w-panelu .strona-scenariusza').first().waitFor();
  const ile = await strona.locator('.scenariusz-w-panelu .kadr-scenariusza').count();
  await strona.locator('.scenariusz-w-panelu [data-strona="1"] .dodaj-kadr').click();
  await strona.waitForFunction((n) => document.querySelectorAll('.scenariusz-w-panelu .kadr-scenariusza').length === n + 1, ile);
  await strona.waitForTimeout(1500);
  assert.equal(await zDolu(), true, 'ujęcie z prawego panelu zostaje');
  await strona.locator('[data-akcja-widoku="koniec-edycji"]').click();
  await strona.waitForFunction((n) => document.querySelectorAll('.lista-historii .strona-historii li').length >= n + 2, przed);
  assert.deepEqual(bledy, []);
});
