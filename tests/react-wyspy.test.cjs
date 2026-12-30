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
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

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
  // React dla innych stron (panel administratora): jedna kopia, hooki i createRoot z tej samej paczki.
  assert.equal(await strona.evaluate(() => import('./js/react/wyspy.js').then((m) => [m.React.useState, m.React.useEffect, m.createRoot, m.jsx, m.Okno].every((f) => typeof f === 'function'))), true);
  assert.deepEqual(bledy, []);
});

test('nowy interfejs: wspólne komponenty (pola, lista, segmenty, przełącznik, okno, lista i szczegóły)', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'bez-bazy', sciezka: 'katalog-komponentow.html', widok: { width: 1200, height: 900 } });
  await strona.waitForSelector('#katalog-react-komponenty[data-react="katalog-komponenty"] .wybor-przycisk');
  await strona.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  const styl = (sel) => strona.$eval(sel, (el) => {
    const s = getComputedStyle(el);
    // Bez wysokości: stare listy i segmenty mają ułamek piksela mniej (39,6 zamiast 40) – układ sprawdza osobny test.
    return [s.backgroundColor, s.color, s.borderTopColor, s.borderRadius, s.paddingLeft, s.fontSize].join(' | ');
  });
  // Wygląd jak w starej części (ten sam silnik stylów), w obu motywach.
  for (const motyw of ['jasny', 'ciemny']) {
    await strona.click(`[name="motyw"][value="${motyw}"] + span`);
    assert.equal(await styl('#react-komponenty input[type="text"]'), await styl('#k-pola input[type="text"]'), `pole tekstu, ${motyw}`);
    assert.equal(await styl('#react-komponenty .wybor-przycisk'), await styl('#k-pola .wybor-przycisk'), `lista rozwijana, ${motyw}`);
    assert.equal(await styl('#react-komponenty .przelacznik-segmentowy'), await styl('#k-zakladki .przelacznik-segmentowy'), `segmenty, ${motyw}`);
    assert.deepEqual(await sprawdzStyle(strona, motyw), [], `strażnik stylów, ${motyw}`);
  }
  // Lista z klawiatury: strzałka w dół otwiera, wyłączona pozycja jest pomijana, Enter wybiera.
  await strona.focus('#react-komponenty .wybor-przycisk');
  await strona.keyboard.press('ArrowDown');
  await strona.waitForSelector('.wybor-lista [role="option"].aktywna');
  assert.equal(await strona.$eval('.wybor-lista .aktywna', (el) => el.textContent), 'A5', 'otwarta na wybranej pozycji');
  await strona.keyboard.press('ArrowDown');
  await strona.keyboard.press('ArrowDown');
  await strona.keyboard.press('ArrowDown'); // „Własny” jest wyłączony – zostaje na „Kwadrat”
  await strona.keyboard.press('Enter');
  await strona.waitForSelector('.wybor-lista', { state: 'detached' });
  assert.match(await strona.$eval('#react-komponenty [data-stan]', (el) => el.dataset.stan), /\|kwadrat\|/);
  assert.equal(await strona.evaluate(() => document.activeElement?.classList.contains('wybor-przycisk')), true, 'fokus wraca na przycisk listy');
  // Myszą: kliknięcie pozycji.
  await strona.click('#react-komponenty .wybor-przycisk');
  await strona.click('.wybor-lista [role="option"][data-wartosc="b5"]');
  assert.match(await strona.$eval('#react-komponenty [data-stan]', (el) => el.dataset.stan), /\|b5\|/);
  // Segmenty i przełącznik.
  await strona.click('#react-komponenty .przelacznik-segmentowy label:has-text("Rozkładówki")');
  await strona.click('#react-komponenty .przelacznik span:has-text("Spad na wszystkich")');
  assert.match(await strona.$eval('#react-komponenty [data-stan]', (el) => el.dataset.stan), /\|rozkladowki\|false$/);
  // Okno: stopka na samym dole, pod linią; Esc zamyka.
  await strona.click('#react-otworz-okno');
  await strona.waitForSelector('#react-okno[open]');
  const stopka = await strona.$eval('#react-okno', (d) => {
    const f = d.querySelector('.przyciski-dialogu');
    const rd = d.getBoundingClientRect();
    const rf = f.getBoundingClientRect();
    return { ostatni: f === d.querySelector('form').lastElementChild, odstep: Math.round(rd.bottom - rf.bottom), linia: getComputedStyle(f).borderTopWidth };
  });
  assert.equal(stopka.ostatni, true, 'stopka to ostatni element okna');
  assert.ok(stopka.odstep <= 24, `stopka przy dolnej krawędzi (odstęp ${stopka.odstep}px)`);
  assert.notEqual(stopka.linia, '0px', 'linia nad stopką');
  await strona.keyboard.press('Escape');
  await strona.waitForSelector('#react-okno:not([open])', { state: 'attached' });
  // Lista i szczegóły: wybór pozycji i „Nowy link”.
  await strona.click('#react-komponenty .link-wybor:has-text("Klient")');
  assert.equal(await strona.$eval('#react-komponenty .ls-tytul', (el) => el.textContent), 'Klient');
  await strona.click('#react-komponenty .ls-dodaj');
  assert.equal(await strona.$eval('#react-komponenty .ls-rodzaj', (el) => el.textContent), 'Nowy link');
  // Wąski ekran: najpierw lista, wybór otwiera szczegóły, „Wstecz” wraca do listy.
  await strona.setViewportSize({ width: 375, height: 740 });
  await strona.click('#react-komponenty .ls-wstecz');
  assert.equal(await strona.isVisible('#react-komponenty .ls-szczegoly'), false, 'na telefonie po powrocie widać listę');
  await strona.click('#react-komponenty .link-wybor:has-text("Klient")');
  assert.equal(await strona.isVisible('#react-komponenty .ls-szczegoly'), true, 'wybór pokazuje szczegóły');
  assert.equal(await strona.isVisible('#react-komponenty .ls-kolumna-listy'), false);
  assert.deepEqual(bledy, []);
});

test('nowy interfejs: nic się nie chowa i nie rozjeżdża (telefon, tablet, laptop, monitor)', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'bez-bazy', sciezka: 'katalog-komponentow.html', widok: { width: 1280, height: 800 } });
  await strona.waitForSelector('#katalog-react-komponenty[data-react="katalog-komponenty"] .wybor-przycisk');
  const problemy = {};
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    await strona.waitForTimeout(100);
    const p = await sprawdzUklad(strona, '#katalog-react-przyciski, #katalog-react-komponenty');
    await strona.click('#react-otworz-okno');
    await strona.waitForSelector('#react-okno[open]');
    p.push(...await sprawdzUklad(strona, '#react-okno'));
    await strona.keyboard.press('Escape');
    await strona.waitForSelector('#react-okno:not([open])', { state: 'attached' });
    if (p.length) problemy[r.nazwa] = p;
  }
  assert.deepEqual(problemy, {});
  assert.deepEqual(bledy, []);
});
