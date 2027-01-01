// Jeden widok komiksu (Andrzej 31.12): komiks to tryb edytora. W sekcji komiksu lewy panel ma zakładki Scenariusz /
// Strony; scenariusz (strony → kadry → kwestie) ma wspólne zaznaczenie z płótnem. Zrzuty: ZRZUTY_KOMIKSU=katalog.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { otworz } = require('./pomoc.cjs');

const ZRZUTY = process.env.ZRZUTY_KOMIKSU;

async function komiks(strona) {
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Widok');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Widok', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
}

test('widok komiksu: scenariusz w lewym panelu, wspólne zaznaczenie kadru z płótnem, zakładka Strony', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  const panel = strona.locator('#scenariusz-komiksu');
  await panel.locator('.kadr-historii').first().waitFor();
  assert.equal(await strona.locator('#lista-stron').isVisible(), false, 'lista stron schowana za zakładką');
  const kadry = await panel.locator('.kadr-historii').count();
  assert.ok(kadry >= 3, `kadry scenariusza: ${kadry}`);
  // kliknięcie kadru w scenariuszu zaznacza kadr na stronie
  const drugi = panel.locator('.kadr-historii').nth(1);
  const ref = await drugi.getAttribute('data-ref');
  await drugi.click();
  await strona.waitForFunction((r) => {
    const o = window.seriodruk.edytor?.canvas?.getActiveObject?.();
    return o && o.kadr_nr != null && (o.z_ujecia ? `${o.z_ujecia.strona}/${o.z_ujecia.kadr}` : true) && document.querySelector(`.kadr-historii[data-ref="${r}"]`)?.classList.contains('wybrany');
  }, ref, { timeout: 10000 });
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-scenariusz.png') });
  // zaznaczenie innego kadru na płótnie podświetla go w scenariuszu
  const inny = await strona.evaluate(() => {
    const c = window.seriodruk.edytor.canvas;
    const akt = c.getActiveObject();
    const o = c.getObjects().find((x) => x.kadr_nr != null && x !== akt);
    c.setActiveObject(o); c.fire('selection:updated', { selected: [o] }); c.requestRenderAll();
    return o.kadr_nr;
  });
  await strona.waitForFunction((nr) => [...document.querySelectorAll('.kadr-historii.wybrany')].some((b) => b.dataset.ref.endsWith(`/${nr}`)), inny);
  // zakładka Strony – zwykła lista stron
  await strona.locator('[data-lewy="strony"]').click();
  await strona.locator('#lista-stron').waitFor();
  assert.equal(await panel.isVisible(), false);
  await strona.locator('[data-lewy="scenariusz"]').click();
  await panel.waitFor();
  assert.deepEqual(bledy, []);
});

test('widok komiksu: zakładka „Kadr” w prawym panelu pokazuje zaznaczony kadr; poza komiksem jej nie ma', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  const zakladka = strona.locator('#zakladka-kadr');
  await zakladka.waitFor();
  await zakladka.click();
  await strona.locator('#kadr-komiksu .pusty-kadr, #kadr-komiksu .panel-kadru').first().waitFor();
  assert.equal(await strona.locator('#wlasciwosci').isVisible(), false, 'właściwości schowane za zakładką Kadr');
  await strona.locator('#scenariusz-komiksu .kadr-historii').nth(1).click();
  const panel = strona.locator('#kadr-komiksu .panel-kadru');
  await panel.waitFor();
  const tekst = await panel.innerText();
  assert.match(tekst, /Kadr 2/);
  assert.match(tekst, /Ola! Chodź szybko!|Chodź szybko/);
  assert.ok(await panel.locator('h4').count() >= 2, 'sekcje Obraz i Dymki');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-kadr.png') });
  // inna sekcja (nie komiks): zakładki Kadr nie widać, właściwości wracają
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt;
    const kom = x.sekcje.find((s2) => s2.typ === 'komiks').id;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja !== kom));
  });
  await strona.waitForFunction(() => !document.body.classList.contains('w-komiksie'));
  assert.equal(await zakladka.isVisible(), false);
  await strona.locator('#wlasciwosci').waitFor();
  assert.equal(await strona.locator('#kadr-komiksu').isVisible(), false);
  assert.deepEqual(bledy, []);
});

test('widok komiksu: Postacie/Miejsca/Styl z paska w prawym panelu, karty kadru, „Narysuj brakujące”, pasek bez zbędnych przycisków', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  // pasek: Postacie, Miejsca, Rekwizyty, Styl; bez Ujęć i Tabeli; w górnym pasku bez „Dane”
  for (const r of ['postacie', 'miejsca', 'rekwizyty', 'styl']) assert.ok(await strona.locator(`[data-komiks-swiat="${r}"]`).isVisible(), r);
  assert.equal(await strona.locator('#pasek-narzedzi [data-akcja="komiks-ujecia"]').isVisible(), false);
  assert.equal(await strona.locator('#pasek-narzedzi [data-akcja="dodaj-tabele"]').isVisible(), false);
  assert.equal(await strona.locator('.pasek-edytora .poza-waskim-paskiem[data-akcja="dane"]').isVisible(), false);
  const brak = strona.locator('#scenariusz-komiksu [data-akcja-widoku="brakujace"]');
  assert.match(await brak.innerText(), /Narysuj brakujące kadry: \d+/);
  // Postacie z paska → karty w prawym panelu, karta → formularz
  await strona.locator('[data-komiks-swiat="postacie"]').click();
  const panel = strona.locator('#kadr-komiksu .swiat-w-panelu[data-rodzaj="postacie"]');
  await panel.waitFor();
  assert.equal(await strona.locator('[data-komiks-swiat="postacie"]').getAttribute('aria-pressed'), 'true');
  assert.ok(await panel.locator('.karta-komiksu[data-wiersz]').count() >= 2);
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-postacie.png') });
  await panel.locator('.karta-komiksu[data-wiersz]', { hasText: 'Ala' }).first().click();
  assert.equal(await panel.locator('input[name="imie"]').inputValue(), 'Ala');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-postac-ala.png') });
  // Styl
  await strona.locator('[data-komiks-swiat="styl"]').click();
  await strona.locator('#kadr-komiksu .swiat-w-panelu[data-rodzaj="styl"] .styl-rysunkow').first().waitFor();
  // kadr w scenariuszu → panel wraca do kadru z kartami kadru
  await strona.locator('#scenariusz-komiksu .kadr-historii').nth(1).click();
  const karty = strona.locator('#kadr-komiksu .panel-kadru .znaczki-swiata .znaczek-karty');
  await karty.first().waitFor();
  assert.ok((await karty.allInnerTexts()).some((x) => /Ala/.test(x)));
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-swiat.png') });
  // karta z kadru otwiera swój formularz w prawym panelu
  // klik w postać kadru pokazuje jej grę; „Otwórz kartę postaci” otwiera formularz w prawym panelu
  await strona.locator('#kadr-komiksu .znaczek-karty[data-rodzaj="postacie"]', { hasText: 'Ala' }).first().click();
  await strona.locator('#kadr-komiksu .gra-postaci [data-akcja-kadru="karta"]').click();
  await strona.locator('#kadr-komiksu .swiat-w-panelu input[name="imie"]').waitFor();
  assert.equal(await strona.locator('#kadr-komiksu .swiat-w-panelu input[name="imie"]').inputValue(), 'Ala');
  await strona.locator('#kadr-komiksu [data-akcja-swiata="wroc"]').click();
  await strona.locator('#kadr-komiksu .panel-kadru').waitFor();
  assert.deepEqual(bledy, []);
});

test('widok komiksu: tekst poprawiony w dymku na stronie wraca do scenariusza', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  await strona.locator('#scenariusz-komiksu .kadr-historii').first().waitFor();
  await strona.evaluate(async () => (await import('./js/app/komiks-narzedzia.js')).ustawDymki());
  const w = await strona.evaluate(async () => {
    const c = window.seriodruk.edytor.canvas;
    const d = c.getObjects().find((o) => o.z_dialogu?.klucz?.startsWith('1|2|'));
    if (!d) return null;
    d.set({ text: 'Ola! Biegnij szybciej!' });
    c.fire('text:editing:exited', { target: d });
    const K = await import('./js/app/komiks-narzedzia.js');
    const tb = K.scenariuszProjektu();
    return tb.wiersze.some((r) => r.includes('Ola! Biegnij szybciej!'));
  });
  assert.equal(w, true, 'wiersz scenariusza ma nowy tekst');
  await strona.locator('#scenariusz-komiksu .kwestia-historii', { hasText: 'Biegnij szybciej' }).waitFor();
  assert.deepEqual(bledy, []);
});

test('widok komiksu: wybrana wersja językowa dymków zostaje przy nowym ujęciu i przy zapisie tekstu do scenariusza', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  await strona.locator('#scenariusz-komiksu .kadr-historii').first().waitFor();
  const w = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { kolumnyDialogu } = await import('./js/dialogi.js');
    const tb = K.scenariuszProjektu();
    const k = kolumnyDialogu(tb);
    tb.kolumny.push('tekst_en');
    for (const r of tb.wiersze) r.push(String(r[k.tekst] ?? '').trim() ? `EN ${r[k.tekst]}` : '');
    await K.ustawDymki({ kolumnaTekstu: 'tekst_en' });
    await K.dymkiUjecia(); // jak po przypisaniu ujęcia do kadru
    const c = window.seriodruk.edytor.canvas;
    const dymki = c.getObjects().filter((o) => o.z_dialogu);
    const wszystkieEn = dymki.length > 0 && dymki.every((o) => String(o.text).startsWith('EN '));
    const d = dymki.find((o) => o.z_dialogu.klucz.startsWith('1|2|')) || dymki[0];
    d.set({ text: 'EN Run faster!' });
    c.fire('text:editing:exited', { target: d });
    const en = tb.kolumny.indexOf('tekst_en');
    return { wszystkieEn, zapisEn: tb.wiersze.some((r) => r[en] === 'EN Run faster!'), bezZmianPl: !tb.wiersze.some((r) => r[k.tekst] === 'EN Run faster!') };
  });
  assert.deepEqual(w, { wszystkieEn: true, zapisEn: true, bezZmianPl: true });
  assert.deepEqual(bledy, []);
});

test('widok komiksu: opis ujęcia krok po kroku w zakładce „Kadr” trafia do scenariusza', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  await strona.locator('#zakladka-kadr').click();
  await strona.locator('#scenariusz-komiksu .kadr-historii').nth(1).click();
  const opis = strona.locator('#kadr-komiksu .panel-kadru');
  await opis.locator('.kafelki-ujec').waitFor();
  // przybliżenie i kąt z kafelków
  await opis.locator('.kafelek-ujecia[title*="z dołu"]').click();
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.tabele.some((tb) => tb.wiersze.some((w) => w.includes('z dołu'))));
  // co robi postać (klik w postać) i co się dzieje
  await opis.locator('.kto-gdzie .znaczek-karty[data-rodzaj="postacie"]').first().click();
  const gra = opis.locator('.gra-postaci').first();
  const imie = await gra.getAttribute('data-postac');
  await gra.locator('input').fill('macha ręką');
  await opis.locator('.co-sie-dzieje textarea').click();
  await opis.locator('.co-sie-dzieje textarea').fill('Wiatr porywa liście');
  await opis.locator('.co-sie-dzieje h4').click();
  const wiersz = await strona.evaluate(() => window.seriodruk.stan.projekt.tabele.flatMap((tb) => tb.wiersze).find((w) => w.includes('z dołu')));
  assert.ok(wiersz.some((c) => String(c).includes(`${imie}`) && String(c).includes('macha ręką')), `działanie postaci w scenariuszu: ${JSON.stringify(wiersz)}`);
  assert.ok(wiersz.includes('Wiatr porywa liście'), 'opis sceny w scenariuszu');
  assert.match(await opis.innerText(), /Wiatr porywa liście|Co się dzieje/);
  if (ZRZUTY) await strona.locator('#kadr-komiksu').screenshot({ path: path.join(ZRZUTY, 'widok-opis-ujecia.png') });
  // „starszy wygląd”: ujęcie narysowane z obrazu karty, którego karta już nie używa
  const starszy = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    p.zasoby.z_test_stary = { nazwa: 'stary.png' };
    p.zasoby.z_test_ujecie = { nazwa: 'ujecie.png', wzorceKart: ['z_test_stary'] };
    const a = K.starszyWyglad(p, 'z_test_ujecie');
    p.zasoby.z_test_ujecie.wzorceKart = [];
    const b = K.starszyWyglad(p, 'z_test_ujecie');
    delete p.zasoby.z_test_stary; delete p.zasoby.z_test_ujecie;
    return [a, b];
  });
  assert.deepEqual(starszy, [true, false]);
  assert.deepEqual(bledy, []);
});

