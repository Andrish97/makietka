// Andrzej 31.12: bez trybu „Rozkładany + slajdy” („Daj im tryb tylko slajdów”). Trybu nie ma w wyborze, a projekt
// zapisany w tym trybie (sekcja druku + sekcja slajdów) przy otwarciu przechodzi na same slajdy: sekcja druku znika,
// sekcja slajdów zostaje zwykłą sekcją komiksu.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

test('dawny tryb książka + slajdy: brak w wyborze; projekt przechodzi na same slajdy', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Dwie');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Dwie', null, { timeout: 15000 });
  const tryby = await strona.evaluate(async () => (await import('./js/komiks-ujecia.js')).TRYBY_KOMIKSU);
  assert.deepEqual(tryby, ['swobodny', 'ksiazka', 'slajdy']);
  // projekt jak zapisany w dawnym trybie: druga sekcja komiksu na slajdy z kopią stron
  const przed = await strona.evaluate(async () => {
    const p = window.seriodruk.stan.projekt;
    const druk = p.sekcje.find((s) => s.typ === 'komiks');
    const slajdy = { ...structuredClone(druk), id: `sek-slajdy-${Date.now()}`, nazwa: 'Slajdy', komiks_wersja: 'slajdy',
      wydruk: { ...druk.wydruk, format: 'wlasny', szerokosc_mm: 320, wysokosc_mm: 180, spad_mm: 0 } };
    p.sekcje.splice(p.sekcje.indexOf(druk) + 1, 0, slajdy);
    const kopie = p.strony.filter((st) => st.sekcja === druk.id).map((st, i) => ({ ...structuredClone(st), id: `sl-${i}-${Date.now()}`, sekcja: slajdy.id }));
    const ost = p.strony.map((st) => st.sekcja).lastIndexOf(druk.id);
    p.strony.splice(ost + 1, 0, ...kopie);
    p.komiks_kadry = { ...(p.komiks_kadry || {}), tryb: 'ksiazka-slajdy' };
    return { druk: druk.id, slajdy: slajdy.id, stronSlajdow: kopie.length };
  });
  await strona.evaluate(async (id) => {
    const p = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(p.strony.findIndex((q) => q.sekcja === id));
  }, przed.slajdy);
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.komiks_kadry.tryb === 'slajdy', null, { timeout: 10000 });
  const po = await strona.evaluate(() => {
    const p = window.seriodruk.stan.projekt;
    const kom = p.sekcje.filter((s) => s.typ === 'komiks');
    return { sekcje: kom.map((s) => [s.id, s.komiks_wersja || null]), stronSlajdow: p.strony.filter((st) => st.sekcja === kom[0]?.id).length };
  });
  assert.deepEqual(po.sekcje, [[przed.slajdy, null]], 'została tylko sekcja slajdów, bez znacznika wersji');
  assert.equal(po.stronSlajdow, przed.stronSlajdow);
  assert.deepEqual(bledy, []);
});
