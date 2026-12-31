// #463: edycja scenariusza przy różnych szerokościach okna – ujęcie obok kadru nie zasłania pól (układ według szerokości
// karty kadru, nie okna), narracja z tekstem na całą szerokość. Od 31.12 edycja jest w lewym panelu widoku komiksu
// (dawne studio usunięte); na wąskim oknie lewy panel to arkusz „Strony”.

const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

for (const [szer, wys] of [[1440, 900], [1024, 768], [800, 900]]) {
  test(`scenariusz – układ bez nachodzenia przy ${szer} px`, async (t) => {
    const { strona, bledy } = await otworz(t, { widok: { width: szer, height: wys } });
    await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
    await strona.waitForSelector('#dlg-nowy[open]');
    await strona.fill('#form-nowy [name="nazwa"]', 'Układ');
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true });
    await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
    await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
    await strona.click('#gotowe-wstaw');
    await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Układ', null, { timeout: 15000 });
    await strona.evaluate(async () => {
      const x = window.seriodruk.stan.projekt;
      await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
    });
    await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
    await strona.evaluate(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('historia'));
    if (szer <= 860) await strona.click('.zakladki-mobilne [data-panel="strony"]');
    await strona.locator('.scenariusz-w-panelu [data-strona="1"] [data-kadr="1"]').waitFor();
    const wynik = await strona.evaluate(() => {
      const nachodzi = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const bledne = [];
      for (const kadr of document.querySelectorAll('.scenariusz-w-panelu .kadr-scenariusza')) {
        const uj = kadr.querySelector('.ujecie-kadru')?.getBoundingClientRect();
        const karta = kadr.getBoundingClientRect();
        for (const pole of kadr.querySelectorAll('.pola-kadru textarea, .pola-kadru input, .pola-kadru select, .pola-kadru .znacznik')) {
          const r = pole.getBoundingClientRect();
          if (!r.width) continue;
          if (uj && nachodzi(r, uj)) bledne.push(`zasłonięte: ${pole.name || pole.className}`);
          if (r.right > karta.right + 1) bledne.push(`poza kartą: ${pole.name || pole.className}`);
        }
      }
      const narracja = document.querySelector('.scenariusz-w-panelu .kwestia.rodzaj-narracja input[name="tekst"]').getBoundingClientRect().width;
      const wiersz = document.querySelector('.scenariusz-w-panelu .kwestia.rodzaj-narracja').getBoundingClientRect().width;
      const panel = document.querySelector('.scenariusz-w-panelu');
      return { bledne: [...new Set(bledne)], narracja: narracja / wiersz, wBok: panel.scrollWidth > panel.clientWidth + 1 };
    });
    assert.deepEqual(wynik.bledne, []);
    assert.ok(wynik.narracja > 0.5, `tekst narracji szeroki (${wynik.narracja.toFixed(2)})`);
    assert.equal(wynik.wBok, false, 'bez przewijania w bok');
    assert.deepEqual(bledy, []);
  });
}
