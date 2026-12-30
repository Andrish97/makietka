// Ekran „Twoje projekty” w React (interfejs/src/ekrany/Projekty.tsx, dane w js/app/projekty.js): pusty stan, lista
// i otwarte menu karty w czterech rozmiarach okna – nic poza oknem, nic przycięte ani nachodzące (warunek Andrzeja
// przy przejściu na React); górny pasek: logo i przyciski w jednej linii; zmiana języka bez przeładowania.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

const naLiscie = (strona) => strona.waitForFunction(() => document.body.dataset.ekran === 'projekty'
  && [...document.querySelectorAll('.karta-projektu:not(.szkielet), #pusto-projekty')].some((e) => e.offsetParent));

async function linia(strona) {
  return strona.evaluate(() => [...document.querySelectorAll('#ekran-projektow .pasek-aplikacji > .marka, #ekran-projektow .pasek-aplikacji > button:not([hidden]), #ekran-projektow .pasek-aplikacji .awatar')]
    .map((el) => { const b = el.getBoundingClientRect(); return b.width ? Math.round(b.top + b.height / 2) : null; }).filter((y) => y !== null));
}

test('ekran projektów (React): pusty stan, lista i menu karty bez rozjeżdżania w 4 rozmiarach okna', async (t) => {
  const { strona, bledy } = await otworz(t);
  await naLiscie(strona);
  assert.equal(await strona.getAttribute('#projekty-lista', 'data-react'), 'projekty-lista');
  const problemy = [];
  const sprawdz = async (nazwa) => {
    for (const r of ROZMIARY) {
      await strona.setViewportSize({ width: r.width, height: r.height });
      await strona.waitForTimeout(50);
      // ⋯ i plakietki leżą celowo na karcie (na przycisku otwierającym projekt).
      for (const p of await sprawdzUklad(strona, '#ekran-projektow')) if (!/button\.otworz-projekt .* i button\.(przycisk-ikona\.menu-karty|plakietka-linku)/.test(p)) problemy.push(`${r.nazwa}, ${nazwa}: ${p}`);
      const l = await linia(strona);
      if (l.length < 2 || Math.max(...l) - Math.min(...l) > 1) problemy.push(`${r.nazwa}, ${nazwa}: logo i przyciski nie w jednej linii (${l})`);
    }
  };
  assert.equal(await strona.isVisible('#pusto-projekty'), true, 'pusty stan');
  assert.equal(await strona.isVisible('.projekty-naglowek .przyciski-naglowka'), false, 'bez przycisków nagłówka przy pustej liście');
  await sprawdz('pusto');

  await strona.evaluate(async () => {
    const [{ nowyProjekt }, p] = await Promise.all([import('./js/projekt.js'), import('./js/app/projekty.js')]);
    for (const nazwa of ['Kalendarz rodzinny 2027', 'Bardzo długa nazwa projektu, która na pewno nie zmieści się w jednej linii karty', 'Zaproszenie']) {
      await p.zapiszGdziekolwiek(nowyProjekt(nazwa));
    }
    await p.pokazProjekty();
  });
  await strona.waitForFunction(() => document.querySelectorAll('.karta-projektu:not(.szkielet)').length === 3);
  assert.match(await strona.textContent('#podsumowanie-projektow'), /3/);
  assert.equal(await strona.isVisible('#pusto-projekty'), false);
  await sprawdz('lista');

  // Menu karty: otwiera się, mieści w oknie, pozycje zależą od projektu.
  await strona.setViewportSize({ width: 375, height: 740 });
  await strona.click('.karta-projektu:first-child .menu-karty');
  const menu = await strona.evaluate(() => {
    const m = document.querySelector('.karta-projektu:first-child .menu');
    const r = m.getBoundingClientRect();
    return { widac: !m.hidden, w: r.left >= 0 && r.right <= innerWidth, op: [...m.querySelectorAll('[data-op]')].map((b) => b.dataset.op) };
  });
  assert.equal(menu.widac, true);
  assert.equal(menu.w, true, 'menu w oknie');
  assert.deepEqual(menu.op, ['podglad', 'nazwa', 'duplikuj', 'eksport', 'udostepnij', 'wspolpraca', 'usun']);
  await strona.keyboard.press('Escape');
  await strona.mouse.click(5, 300);

  // Język: napisy z React zmieniają się bez przeładowania.
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('en')));
  await strona.waitForFunction(() => document.querySelector('.projekty-naglowek h1').textContent === 'Your projects');
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('pl')));
  await strona.waitForFunction(() => document.querySelector('.projekty-naglowek h1').textContent === 'Twoje projekty');

  assert.deepEqual(problemy, []);
  assert.deepEqual(bledy, []);
});
