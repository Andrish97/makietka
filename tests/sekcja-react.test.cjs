// Okno „Ustawienia sekcji” w React: zmiana języka przy otwartym oknie nie gubi wartości ustawionych przez
// js/app/sekcje.js (typ i rodzaj sekcji, wpisane pola).
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

test('zmiana języka przy otwartym oknie sekcji zachowuje typ okładki i wpisane wartości', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Sekcja');
  await strona.evaluate(async () => (await import('./js/app/sekcje.js')).otworzUstawieniaSekcji(window.seriodruk.stan.projekt.sekcje[0].id));
  await strona.click('#dlg-sekcja .karta-typu[data-typ="okladka"]');
  await strona.fill('#dlg-sekcja input[name="nazwa"]', 'Okładka próbna');
  const stan = () => strona.evaluate(() => { const f = document.querySelector('#dlg-sekcja form'); return { rodzaj: f.elements.rodzaj.value, typ: f.elements.typ.value, nazwa: f.elements.nazwa.value, okladka: !document.querySelector('#sekcja-okladka').hidden }; });
  const przed = await stan();
  assert.deepEqual(przed, { rodzaj: 'okladka', typ: 'okladka', nazwa: 'Okładka próbna', okladka: true });
  await strona.evaluate(async () => (await import('./js/jezyk.js')).ustawJezyk('en'));
  await strona.waitForFunction(() => document.querySelector('#tytul-sekcji').textContent === 'Section settings' || document.documentElement.lang === 'en');
  assert.deepEqual(await stan(), przed);
  await strona.evaluate(async () => (await import('./js/jezyk.js')).ustawJezyk('pl'));
  assert.deepEqual(await stan(), przed);
  assert.deepEqual(bledy, []);
});
