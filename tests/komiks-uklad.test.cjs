// Komiks układany ręcznie (Andrzej 1.01.2027): okno „Układ” pokazuje układy dla formatu sekcji i dodaje stronę
// (albo rozkładówkę) z pustymi miejscami na ujęcia. Bez automatycznego składania.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

async function nowyKomiks(strona) {
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Układy');
  await strona.locator('#form-nowy [name*="komiks"]').first().evaluate((el) => { if (!el.checked) el.click(); });
  await strona.locator('#dlg-nowy [type="submit"], #dlg-nowy button.glowny').last().click();
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && document.body.classList.contains('w-komiksie'), null, { timeout: 15000 });
}
const kadryStron = (strona) => strona.evaluate(() => {
  const p = window.seriodruk.stan.projekt;
  return p.strony.map((st) => (st.obiekty || []).filter((o) => o.kadr_nr != null).length);
});

test('okno Układ: układy dla strony pionowej, dodanie strony z miejscami i układ na tej stronie', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  assert.ok(await dlg.locator('.uklad-strony:not([data-rozkladowka])').count() >= 15, 'układy strony pionowej');
  await strona.screenshot({ path: process.env.ZRZUT || '/tmp/uklad-okno.png' });
  await dlg.locator('.uklad-strony[data-uklad="1-3"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="dodaj"]').click();
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.strony.length === 2);
  await strona.waitForTimeout(300);
  let kadry = await kadryStron(strona);
  assert.deepEqual(kadry, [3, 4], 'nowa strona za bieżącą z 4 miejscami (2/3 + 3)');
  assert.equal(await strona.evaluate(() => window.seriodruk.stan.indeks), 1, 'edytor na nowej stronie');
  // na tej stronie: 9 zamiast 4
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  await dlg.waitFor();
  await dlg.locator('.uklad-strony[data-uklad="9"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForTimeout(500);
  kadry = await kadryStron(strona);
  assert.deepEqual(kadry, [3, 9]);
  // miejsca w marginesach strony, bez nachodzenia
  const zle = await strona.evaluate(() => {
    const p = window.seriodruk.stan.projekt; const st = p.strony[1]; const w = p.sekcje.find((s) => s.id === st.sekcja).wydruk;
    const k = st.obiekty.filter((o) => o.kadr_nr != null).map((o) => ({ x: o.left, y: o.top, w: o.width, h: o.height }));
    const nach = k.some((a, i) => k.some((b, j) => j > i && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5));
    const poza = k.some((a) => a.x < 0 || a.y < 0 || a.x + a.w > w.szerokosc_mm + 0.5 || a.y + a.h > w.wysokosc_mm + 0.5);
    return { nach, poza };
  });
  assert.deepEqual(zle, { nach: false, poza: false });
  assert.deepEqual(bledy, []);
});

test('okno Układ: rozkładówka dodaje dwie strony obok siebie, miejsce przez grzbiet należy do lewej', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.evaluate(async () => {
    const s = window.seriodruk;
    const sek = s.stan.projekt.sekcje.find((x) => x.typ === 'komiks');
    sek.uklad = 'rozkladowki';
  });
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  if (process.env.ZRZUT2) await strona.screenshot({ path: process.env.ZRZUT2 });
  await dlg.locator('.uklad-strony[data-uklad="przez-gora"][data-rozkladowka]').click();
  await dlg.locator('[data-rola="dodaj"]').click();
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.strony.length >= 3);
  await strona.waitForTimeout(500);
  const wynik = await strona.evaluate(() => {
    const s = window.seriodruk; const p = s.stan.projekt;
    const nowe = p.strony.slice(-2);
    return { ile: p.strony.length, kadry: nowe.map((st) => st.obiekty.filter((o) => o.kadr_nr != null).length), rozkladowka: s.edytor.rozkladowka };
  });
  assert.equal(wynik.rozkladowka, true, 'na płótnie rozkładówka');
  assert.deepEqual(wynik.kadry, [3, 2], 'lewa: pas przez grzbiet + 2, prawa: 2');
  assert.deepEqual(bledy, []);
});

test('puste miejsce: zaznaczony kadr bez ujęcia pokazuje ujęcia scenariusza, wybór trafia do kadru', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const tb = K.scenariuszProjektu();
    tb.kolumny = ['strona', 'kadr', 'postać', 'tekst', 'rodzaj', 'opis sceny'];
    tb.wiersze = [['1', '1', 'Ala', 'Cześć!', 'mowa', 'Ala macha'], ['1', '2', 'Ola', 'Hej!', 'mowa', 'Ola odpowiada'], ['1', '3', '', 'Tymczasem…', 'narracja', 'Miasto']];
    (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez();
  });
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  await dlg.locator('.uklad-strony[data-uklad="3-rzedy"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null).length === 3);
  // zaznaczenie pierwszego kadru – panel pustego miejsca z trzema ujęciami „bez miejsca”
  await strona.evaluate(async () => { const c = window.seriodruk.edytor.canvas; const k = c.getObjects().find((o) => o.kadr_nr === 1); c.setActiveObject(k); c.fire('selection:created', { selected: [k] }); (await import('./js/app/dok-warstw.js')).ustawZakladkePrawa('kadr'); });
  const panel = strona.locator('.puste-miejsce');
  await panel.waitFor();
  assert.equal(await panel.locator('.ujecie-do-miejsca').count(), 3);
  assert.deepEqual(await panel.locator('.znaczek-miejsca').allTextContents(), ['bez miejsca', 'bez miejsca', 'bez miejsca']);
  if (process.env.ZRZUT3) await strona.screenshot({ path: process.env.ZRZUT3 });
  await panel.locator('.ujecie-do-miejsca[data-ref="1/2"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().find((o) => o.kadr_nr === 1)?.z_ujecia?.kadr === 2);
  // panel przechodzi na kadr ujęcia, scenariusz pokazuje „na str. 1”
  await strona.waitForFunction(() => /Kadr 2\b/.test(document.querySelector('.panel-kadru .naglowek-kadru h3')?.textContent || ''));
  assert.equal(await strona.locator('.kadr-historii[data-ref="1/2"] .znaczek-miejsca').textContent(), 'na str. 1');
  // dymki przychodzą z ujęciem: kwestia Oli w lewym górnym rogu kadru; ujęcia bez miejsca – bez dymków
  const dymki = await strona.evaluate(() => {
    const c = window.seriodruk.edytor.canvas;
    const k = c.getObjects().find((o) => o.kadr_nr === 1).getBoundingRect();
    return c.getObjects().filter((o) => o.dymek).map((o) => { const r = o.getBoundingRect(); return { tekst: o.text, klucz: o.z_dialogu?.klucz, wRogu: r.left >= k.left - 1 && r.left < k.left + k.width * 0.3 && r.top >= k.top - 1 && r.top < k.top + k.height * 0.4 }; });
  });
  assert.deepEqual(dymki.map((d) => [d.tekst, d.klucz.split('|').slice(0, 2).join('/'), d.wRogu]), [['Hej!', '1/2', true]]);
  if (process.env.ZRZUT4) await strona.screenshot({ path: process.env.ZRZUT4 });
  // „Kadr” wymienia kwestie kadru z miejscem dymka; klik zaznacza dymek na stronie
  const kwestia = strona.locator('.dymki-kadru li[data-dymek="jest"] button.kwestia-kadru');
  await kwestia.waitFor();
  assert.match(await kwestia.textContent(), /Ola:.*Hej!.*na str\. 1/);
  if (process.env.ZRZUT5) { await kwestia.scrollIntoViewIfNeeded(); await strona.screenshot({ path: process.env.ZRZUT5 }); }
  await kwestia.click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getActiveObject()?.text === 'Hej!');
  // dymek usunięty ze strony: kwestia „bez dymka” i przycisk wstawiający go z powrotem w rogu kadru
  await strona.evaluate(() => { const e = window.seriodruk.edytor; const d = e.canvas.getActiveObject(); e.canvas.remove(d); e.canvas.fire('object:removed', { target: d }); e.zatwierdz(); });
  await strona.evaluate(async () => { (await import('./js/app/zapis.js')).zapiszBiezacyCel(); (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez(); });
  await strona.locator('.dymki-kadru li[data-dymek="brak"]').waitFor();
  await strona.locator('[data-akcja-kadru="wstaw-dymki"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().some((o) => o.dymek && o.text === 'Hej!'));
  // przesunięty blisko krawędzi kadru dymek przyciąga się do marginesu kadru (2,5 mm + pół obrysu)
  const przyciagniety = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { marginesDymka } = await import('./js/dymek.js');
    const c = window.seriodruk.edytor.canvas;
    const k = c.getObjects().find((o) => o.kadr_nr === 1);
    const kr = k.getBoundingRect();
    const d = c.getObjects().find((o) => o.dymek && o.text === 'Hej!');
    d.set({ left: d.left - (d.getBoundingRect().left - marginesDymka(d) - kr.left) + 1.5 / (c.getZoom() || 1) * 2 }); d.setCoords();
    K.przyciagnijDoKadru(d);
    return Math.abs(d.getBoundingRect().left - marginesDymka(d) - (kr.left + K.MARGINES_DYMKA_W_KADRZE)) < 0.6 + (k.strokeWidth || 0);
  });
  assert.ok(przyciagniety);
  assert.deepEqual(bledy, []);
});

test('dymek na grzbiecie rozkładówki dostaje ostrzeżenie', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  const typy = await strona.evaluate(async () => {
    const e = window.seriodruk.edytor;
    const { domyslnyDymek } = await import('./js/dymek.js');
    const w = e.wydruk;
    e.ustawWydruk(w, [{ lewy: 10, prawy: 10, gora: 10, dol: 10, grzbiet: 'prawy' }, { lewy: 10, prawy: 10, gora: 10, dol: 10, grzbiet: 'lewy' }]);
    const d = new fabric.Textbox('Na grzbiecie', { id: 'dymek-grzbiet', left: w.szerokosc_mm - 15, top: 40, width: 30, fontSize: 4, dymek: domyslnyDymek({ rodzaj: 'mowa' }) });
    e.canvas.add(d); d.setCoords();
    e.przeliczOstrzezenia();
    const przez = e.ostrzezenia.filter((o) => o.id === 'dymek-grzbiet').map((o) => o.typ);
    d.set({ left: w.szerokosc_mm + 20 }); d.setCoords(); e.przeliczOstrzezenia();
    // kadr przez grzbiet – rysunek dostaje prośbę o ważne rzeczy poza środkiem
    const K = await import('./js/app/komiks-narzedzia.js');
    const kadr = new fabric.Rect({ left: 20, top: 20, width: w.szerokosc_mm * 2 - 40, height: 50 });
    return { przez, obok: e.ostrzezenia.filter((o) => o.id === 'dymek-grzbiet').map((o) => o.typ), kadr: K.kadrPrzezGrzbiet(kadr), kadrObok: K.kadrPrzezGrzbiet(new fabric.Rect({ left: 20, top: 20, width: 50, height: 50 })) };
  });
  assert.ok(typy.przez.includes('na_grzbiecie'), JSON.stringify(typy));
  assert.ok(!typy.obok.includes('na_grzbiecie'), JSON.stringify(typy));
  assert.deepEqual([typy.kadr, typy.kadrObok], [true, false]);
  assert.deepEqual(bledy, []);
});

test('Dopasuj do miejsca: obraz w kadrze wraca na środek, mocne przycięcie podpowiada rysunek w kształcie miejsca', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const tb = K.scenariuszProjektu();
    tb.kolumny = ['strona', 'kadr', 'postać', 'tekst', 'rodzaj', 'opis sceny'];
    tb.wiersze = [['1', '1', 'Ala', 'Cześć!', 'mowa', 'Ala macha'], ['1', '2', '', '', '', 'Miasto']];
    (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez();
  });
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  await dlg.locator('.uklad-strony[data-uklad="3-rzedy"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null).length === 3);
  // wysoki obraz w dwóch szerokich kadrach, przesunięty i powiększony
  await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { przyjmijPlik } = await import('./js/obrazy-projektu.js');
    const e = window.seriodruk.edytor;
    const pl = document.createElement('canvas'); pl.width = 100; pl.height = 400;
    const g = pl.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, 100, 400);
    const blob = await new Promise((ok) => pl.toBlob(ok, 'image/png'));
    const { id } = await przyjmijPlik(window.seriodruk.stan.projekt, new File([blob], 'wysoki.png', { type: 'image/png' }), 'wysoki.png');
    for (const nr of [1, 2]) {
      const k = e.canvas.getObjects().find((o) => o.kadr_nr === nr);
      await e.wstawObrazDoKsztaltu(k, id);
      await K.przypiszUjecie(k, `1/${nr}`);
      k.set({ obraz_kadr: { x: 0.2, y: 0.1, skala: 2 } });
    }
    const k = e.canvas.getObjects().find((o) => o.kadr_nr === 1);
    e.canvas.setActiveObject(k); e.canvas.fire('selection:created', { selected: [k] });
    (await import('./js/app/dok-warstw.js')).ustawZakladkePrawa('kadr');
    (await import('./js/app/komiks-widok.js')).akcjeWidoku.odswiez();
  });
  const przycisk = strona.locator('[data-akcja-kadru="dopasuj"]');
  await przycisk.waitFor();
  assert.match(await strona.locator('.dopasuj-do-miejsca [data-przyciete]').textContent(), /\d+%/);
  assert.match(await strona.locator('[data-akcja-kadru="dopasuj-wszystkie"]').textContent(), /\(2\)/);
  if (process.env.ZRZUT6) { await przycisk.scrollIntoViewIfNeeded(); await strona.screenshot({ path: process.env.ZRZUT6 }); }
  await przycisk.click();
  const kadry = () => strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null && o.zasob).sort((a, b) => a.kadr_nr - b.kadr_nr).map((o) => o.obraz_kadr));
  assert.deepEqual(await kadry(), [{ x: 0, y: 0, skala: 1 }, { x: 0.2, y: 0.1, skala: 2 }]);
  await strona.locator('[data-akcja-kadru="dopasuj-wszystkie"]').click();
  assert.deepEqual(await kadry(), [{ x: 0, y: 0, skala: 1 }, { x: 0, y: 0, skala: 1 }]);
  assert.deepEqual(bledy, []);
});

test('zmiana formatu komiksu w ustawieniach sekcji: ostrzeżenie o uciętych kadrach i „Dopasuj kadry”', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  await dlg.locator('.uklad-strony[data-uklad="3-rzedy"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null).length === 3);
  await strona.evaluate(async () => (await import('./js/app/zapis.js')).zapiszBiezacyCel());
  await strona.locator('[data-akcja="wydruk"]').first().evaluate((b) => b.click());
  await strona.waitForSelector('#dlg-sekcja[open]');
  await strona.locator('#dlg-sekcja [data-dzial-przycisk="format"], #dlg-sekcja button:has-text("Format")').first().click();
  await strona.locator('#dlg-sekcja .orientacja-sekcji label').nth(1).click(); // poziomo: 210 × 148
  await strona.locator('#zapisz-sekcje').click();
  const pytanie = strona.locator('#dlg-potwierdz[open]');
  await pytanie.waitFor();
  assert.match(await pytanie.textContent(), /\(kadry: [1-9]\)/);
  if (process.env.ZRZUT7) await strona.screenshot({ path: process.env.ZRZUT7 });
  await strona.click('#dlg-potwierdz[open] #potwierdz-tak');
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.sekcje.some((s) => s.wydruk.szerokosc_mm > 200));
  const wynik = await strona.evaluate(() => {
    const p = window.seriodruk.stan.projekt;
    const st = p.strony[0]; const w = p.sekcje.find((s) => s.id === st.sekcja).wydruk;
    return { w: [w.szerokosc_mm, w.wysokosc_mm], poza: st.obiekty.filter((o) => o.kadr_nr != null && (o.top + o.height * (o.scaleY || 1) > w.wysokosc_mm + 0.5 || o.left + o.width * (o.scaleX || 1) > w.szerokosc_mm + 0.5)).length };
  });
  assert.deepEqual(wynik, { w: [210, 148], poza: 0 });
  assert.deepEqual(bledy, []);
});

test('format ekranu w ustawieniach sekcji: slajdy bez spadu, układ bez marginesów, z przerwą', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  await strona.locator('[data-akcja="wydruk"]').first().evaluate((b) => b.click());
  await strona.waitForSelector('#dlg-sekcja[open]');
  await strona.locator('#dlg-sekcja [data-dzial-przycisk="format"], #dlg-sekcja button:has-text("Format")').first().click();
  await strona.locator('#dlg-sekcja .karta-formatu[data-format="ekran-16-9"]').click();
  assert.deepEqual(await strona.evaluate(() => { const f = document.querySelector('#dlg-sekcja form'); return [f.szerokosc_mm.value, f.wysokosc_mm.value, f.spad_mm.value]; }), ['320', '180', '0']);
  if (process.env.ZRZUT8) await strona.screenshot({ path: process.env.ZRZUT8 });
  await strona.locator('#zapisz-sekcje').click();
  const pytanie = strona.locator('#dlg-potwierdz[open]');
  if (await pytanie.waitFor({ timeout: 1500 }).then(() => true, () => false)) await strona.click('#dlg-potwierdz[open] #potwierdz-tak');
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.sekcje.some((s) => s.wydruk.szerokosc_mm === 320));
  await strona.locator('.pasek-narzedzi [data-akcja="komiks-kadry"]').click();
  const dlg = strona.locator('#dlg-komiks-uklad[open]');
  await dlg.waitFor();
  assert.equal(await dlg.locator('.uklad-strony:not([data-rozkladowka])').count(), 4, 'cztery układy slajdu');
  assert.equal(await dlg.locator('[name="wyglad-ukladu"]').count(), 0, 'bez wyboru ramek');
  assert.equal(await dlg.locator('[name="rynna-ukladu"]').count(), 1, 'przerwa do ustawienia');
  if (process.env.ZRZUT9) await strona.screenshot({ path: process.env.ZRZUT9 });
  await dlg.locator('.uklad-strony[data-uklad="23-13"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null).length === 2);
  const k = await strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr != null)
    .map((o) => { const r = o.getBoundingRect(); const z = window.seriodruk.edytor.canvas.getZoom?.() || 1; return o.aCoords ? [o.aCoords.tl.x, o.aCoords.tl.y, o.aCoords.br.x, o.aCoords.br.y].map((v) => Math.round(v)) : [r.left / z, r.top / z]; })
    .sort((a, b) => a[0] - b[0]));
  const x0 = k[0][0];
  assert.deepEqual(k.map((q) => q.map((v, i) => (i % 2 === 0 ? v - x0 : v))), [[0, 0, 211, 180], [215, 0, 320, 180]]);
  assert.deepEqual(bledy, []);
});
