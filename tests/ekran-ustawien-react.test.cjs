// Ustawienia w React (interfejs/src/ekrany/Ustawienia.tsx, stan w js/konto.js): lista sekcji i „Wygląd i język”
// w czterech rozmiarach okna – nic poza oknem, nic przycięte ani nachodzące; motyw i język z listy.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

test('ustawienia (React): lista i „Wygląd i język” bez rozjeżdżania, motyw i podsumowanie', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty');
  await strona.evaluate(() => { location.hash = '#/konto'; });
  await strona.waitForFunction(() => document.body.dataset.ekran === 'konto');
  assert.equal(await strona.getAttribute('#ustawienia-lista', 'data-react'), 'ustawienia-lista');
  const problemy = [];
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    await strona.evaluate(() => { location.hash = '#/konto'; });
    await strona.waitForTimeout(80);
    for (const p of await sprawdzUklad(strona, '#ekran-konta .konto-lista')) problemy.push(`${r.nazwa}, lista: ${p}`);
    await strona.click('.konto-lista [data-sekcja="wyglad"]');
    await strona.waitForSelector('#ust-wyglad.wybrana', { state: 'visible' });
    for (const p of await sprawdzUklad(strona, '#ust-wyglad')) problemy.push(`${r.nazwa}, wygląd: ${p}`);
  }
  assert.deepEqual(problemy, []);
  assert.equal(await strona.getAttribute('.konto-lista [data-sekcja="wyglad"]', 'aria-current'), 'true');
  await strona.click('#wybor-motywu label:has-text("Ciemny")');
  await strona.waitForFunction(() => document.documentElement.dataset.motyw === 'ciemny');
  assert.equal(await strona.textContent('.konto-lista [data-podsumowanie="motyw"]'), 'Ciemny · Polski');
  await strona.click('#wybor-motywu label:has-text("Jak w systemie")');
  assert.deepEqual(bledy, []);
});
