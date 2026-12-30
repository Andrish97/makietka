// Plan przejścia na nowy silnik, etap 1: nowy interfejs w React (interfejs/src → js/react/) jako „wyspy”
// w istniejącej stronie. Sprawdza: budowanie, to że moduły starej części nie są wklejane do paczki (wspólny stan),
// wygląd komponentu taki sam jak starego (ten sam silnik stylów) i działanie (kliknięcie, napis z rejestru akcji).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { otworz } = require('./pomoc.cjs');
const { sprawdzStyle } = require('./straznik-stylow.cjs');

const KORZEN = path.join(__dirname, '..');
const WYSPY = path.join(KORZEN, 'js/react/wyspy.js');

test('nowy interfejs: zbudowany do js/react/, moduły starej części zostają importami', () => {
  // Na własnym komputerze bez zbudowania – budujemy (w CI robi to krok „Nowy interfejs (React)”).
  if (!fs.existsSync(WYSPY)) execFileSync('bash', [path.join(KORZEN, 'scripts/buduj-interfejs.sh')], { stdio: 'inherit' });
  const kod = fs.readFileSync(WYSPY, 'utf8');
  assert.match(kod, /from\s*"\.\.\/akcje\.js"/, 'rejestr akcji importowany z js/akcje.js, nie wklejony do paczki');
  assert.ok(!kod.includes('const rejestr = new Map()'), 'kod js/akcje.js nie trafił do paczki');
  assert.ok(!/\bprocess\.env\b/.test(kod), 'bez odwołań do process.env w kodzie dla przeglądarki');
});

test('nowy interfejs: przycisk React wygląda jak przycisk z katalogu i działa', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'bez-bazy', sciezka: 'katalog-komponentow.html', widok: { width: 1200, height: 900 } });
  await strona.waitForSelector('#katalog-react-przyciski[data-react="katalog-przyciski"] .przycisk');
  // Bez przejść CSS: po zmianie motywu kolory zmieniają się płynnie i odczyt w trakcie dawał wartości pośrednie.
  await strona.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  const styl = (sel) => strona.$eval(sel, (el) => {
    const s = getComputedStyle(el);
    return [s.backgroundColor, s.color, s.borderRadius, s.paddingTop, s.paddingLeft, s.fontSize, s.fontWeight, s.height].join(' | ');
  });
  for (const motyw of ['jasny', 'ciemny']) {
    await strona.click(`[name="motyw"][value="${motyw}"] + span`);
    assert.equal(await styl('#katalog-react-przyciski .przycisk.glowny'), await styl('#k-przyciski .przycisk.glowny'), `główny, motyw ${motyw}`);
    assert.equal(await styl('#katalog-react-przyciski .przycisk:not(.glowny):not(.niebezpieczny):not(.maly)'),
      await styl('#k-przyciski .przycisk:not(.glowny):not(.niebezpieczny):not(.maly):not(.duzy)'), `zwykły, motyw ${motyw}`);
    assert.deepEqual(await sprawdzStyle(strona, motyw), [], `strażnik stylów, motyw ${motyw}`);
  }
  await strona.click('#katalog-react-przyciski .przycisk.glowny');
  await strona.click('#katalog-react-przyciski .przycisk.glowny');
  assert.equal(await strona.$eval('#katalog-react-przyciski [data-klikniecia]', (el) => el.dataset.klikniecia), '2');
  assert.equal(await strona.$eval('#katalog-react-przyciski [data-akcja="katalog-proba"]', (el) => el.textContent), 'Z rejestru akcji');
  assert.deepEqual(bledy, []);
});
