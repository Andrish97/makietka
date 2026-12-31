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
  await panel.locator('.kadr-scenariusza').first().waitFor();
  assert.equal(await strona.locator('#lista-stron').isVisible(), false, 'lista stron schowana za zakładką');
  const kadry = await panel.locator('.kadr-scenariusza').count();
  assert.ok(kadry >= 3, `kadry scenariusza: ${kadry}`);
  // kliknięcie kadru w scenariuszu zaznacza kadr na stronie
  const drugi = panel.locator('.kadr-scenariusza').nth(1);
  const ref = await drugi.getAttribute('data-ref');
  await drugi.click();
  await strona.waitForFunction((r) => {
    const o = window.seriodruk.edytor?.canvas?.getActiveObject?.();
    return o && o.kadr_nr != null && (o.z_ujecia ? `${o.z_ujecia.strona}/${o.z_ujecia.kadr}` : true) && document.querySelector(`.kadr-scenariusza[data-ref="${r}"]`)?.classList.contains('wybrany');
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
  await strona.waitForFunction((nr) => [...document.querySelectorAll('.kadr-scenariusza.wybrany')].some((b) => b.dataset.ref.endsWith(`/${nr}`)), inny);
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
  await strona.locator('#scenariusz-komiksu .kadr-scenariusza').nth(1).click();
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

test('widok komiksu: karty świata w scenariuszu i w kadrze otwierają kartę; „Narysuj brakujące” liczy kadry bez obrazu', async (t) => {
  const { strona, bledy } = await otworz(t, { widok: { width: 1440, height: 900 } });
  await komiks(strona);
  const swiat = strona.locator('#scenariusz-komiksu .swiat-komiksu');
  await swiat.waitFor();
  assert.ok(await swiat.locator('.znaczek-karty[data-rodzaj="postacie"]').count() >= 2, 'postacie z szablonu');
  const brak = swiat.locator('[data-akcja-widoku="brakujace"]');
  assert.match(await brak.innerText(), /Narysuj brakujące kadry: \d+/);
  // karty kadru w zakładce Kadr: postać z kadru 2 (Ala)
  await strona.locator('#zakladka-kadr').click();
  await strona.locator('#scenariusz-komiksu .kadr-scenariusza').nth(1).click();
  const karty = strona.locator('#kadr-komiksu .znaczki-swiata .znaczek-karty');
  await karty.first().waitFor();
  const nazwy = await karty.allInnerTexts();
  assert.ok(nazwy.some((x) => /Ala/.test(x)), `karty kadru: ${nazwy.join(', ')}`);
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'widok-swiat.png') });
  // kliknięcie karty otwiera ją w „Postacie i świat”
  await strona.locator('#kadr-komiksu .znaczek-karty[data-rodzaj="postacie"]', { hasText: 'Ala' }).first().click();
  await strona.waitForSelector('#dlg-komiks[open] .postacie-studio .formularz-karty input');
  assert.equal(await strona.locator('#dlg-komiks .formularz-karty input').first().inputValue(), 'Ala');
  assert.deepEqual(bledy, []);
});
