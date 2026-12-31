// Przygotowanie pod aplikację na komputer (uwagi ze zrzutów 27.12 w docs/ZGLOSZENIA.md): na każdym pasku aplikacji
// nic klikalnego nie leży pod przyciskami okna – macOS: kółka w lewym rogu (--okno-lewo), Windows i Linux: nakładka
// z prawej (--okno-prawo) – a logo i tytuł stoją w jednej linii ze środkiem paska, gdzie powłoka stawia kółka macOS.
// Desktop udajemy atrybutem data-desktop (ustawia go powłoka) i zmienną --okno-prawo (w przeglądarce env() jest puste).
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');
const ZAWSZE = 'button, a[href], input, select, [role="button"], .marka, h1, h2, .instrukcja-gora-tytul';

// Sprawdza widoczne paski aplikacji (albo wskazany pasek) w obu układach przycisków okna.
async function sprawdz(strona, gdzie, selektor = '.pasek-aplikacji, .logowanie-akcje') {
  return strona.evaluate(async ({ gdzie, selektor, ZAWSZE }) => {
    const zle = [];
    const html = document.documentElement;
    const klatka = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const [system, prawo] of [['darwin', ''], ['win32', '140px']]) {
      html.dataset.desktop = system;
      html.style.setProperty('--okno-prawo', prawo);
      if (!prawo) html.style.removeProperty('--okno-prawo');
      await klatka();
      const lewo = parseFloat(getComputedStyle(html).getPropertyValue('--okno-lewo')) || 0;
      const zPrawej = parseFloat(getComputedStyle(html).getPropertyValue('--okno-prawo')) || 0;
      const szer = html.clientWidth;
      const paski = [...document.querySelectorAll(selektor)].filter((p) => p.offsetParent || getComputedStyle(p).position === 'fixed').filter((p) => p.getBoundingClientRect().height > 0);
      if (!paski.length) zle.push(`${gdzie} (${system}): brak paska`);
      for (const pasek of paski) {
        const rp = pasek.getBoundingClientRect();
        const srodek = rp.top + parseFloat(getComputedStyle(pasek).paddingTop) / 2 + rp.height / 2;
        for (const el of pasek.querySelectorAll(ZAWSZE)) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
          const nazwa = el.dataset.akcja || el.id || el.className || el.tagName;
          if (r.left < lewo - 0.5) zle.push(`${gdzie} (${system}): „${nazwa}” pod kółkami okna (${Math.round(r.left)} < ${lewo})`);
          if (r.right > szer - zPrawej + 0.5) zle.push(`${gdzie} (${system}): „${nazwa}” pod przyciskami okna (${Math.round(r.right)} > ${szer - zPrawej})`);
        }
        const marka = pasek.querySelector('.marka');
        if (marka && rp.top < 1) {
          const r = marka.getBoundingClientRect();
          if (r.height && Math.abs(r.top + r.height / 2 - srodek) > 3) zle.push(`${gdzie} (${system}): logo nie w linii ze środkiem paska (${Math.round(r.top + r.height / 2)} ≠ ${Math.round(srodek)})`);
        }
      }
    }
    delete html.dataset.desktop;
    html.style.removeProperty('--okno-prawo');
    return zle;
  }, { gdzie, selektor, ZAWSZE });
}

test('pasek okna aplikacji na komputer: logowanie, projekty, Ustawienia, edytor, podgląd', async (t) => {
  const gosc = await otworz(t, { tryb: 'atrapa' });
  await gosc.strona.waitForSelector('#ekran-logowania .logowanie-akcje');
  const zle = await sprawdz(gosc.strona, 'logowanie');

  const { strona, bledy } = await otworz(t);
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty');
  zle.push(...await sprawdz(strona, 'projekty'));
  await strona.evaluate(() => { location.hash = '#/konto'; });
  await strona.waitForFunction(() => document.body.dataset.ekran === 'konto');
  zle.push(...await sprawdz(strona, 'Ustawienia'));
  await strona.evaluate(() => { location.hash = '#/projekty'; });
  await nowyProjekt(strona, 'Pasek okna');
  zle.push(...await sprawdz(strona, 'edytor'));
  await strona.click('[data-akcja="podglad"]');
  await strona.waitForSelector('.podglad-strona[data-id]');
  zle.push(...await sprawdz(strona, 'podgląd'));
  // Instrukcja w głównym oknie zajmuje całe okno – „Wróć” nie może leżeć pod kółkami macOS.
  await strona.evaluate(() => { const b = Object.assign(document.createElement('button'), { hidden: true }); b.dataset.akcja = 'instrukcja'; document.body.append(b); b.click(); b.remove(); });
  await strona.waitForSelector('#dlg-instrukcja .instrukcja-wroc', { state: 'visible' });
  zle.push(...await sprawdz(strona, 'instrukcja', '#dlg-instrukcja .instrukcja-gora'));
  assert.deepEqual(zle, []);
  assert.deepEqual(bledy, []);
});

test('pasek okna: Instrukcja i Kontakt w osobnym oknie (natywne zamykanie zamiast „Wróć” i ✕)', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty');
  const zle = [];
  for (const [okno, otworzOkno, pasek] of [
    ['instrukcja', () => { const b = Object.assign(document.createElement('button'), { hidden: true }); b.dataset.akcja = 'instrukcja'; document.body.append(b); b.click(); b.remove(); }, '#dlg-instrukcja .instrukcja-gora'],
    ['kontakt', async () => { await (await import('./js/app/kontakt.js')).otworzKontakt(); }, '#dlg-kontakt .naglowek-dialogu'],
  ]) {
    await strona.evaluate((o) => { document.documentElement.dataset.okno = o; }, okno);
    await strona.evaluate(otworzOkno);
    await strona.waitForSelector(`${pasek}`, { state: 'visible' });
    zle.push(...await sprawdz(strona, okno, pasek));
    // Osobne okno zamyka się natywnie: bez własnego „Wróć” i ✕.
    const wlasne = await strona.evaluate(() => [...document.querySelectorAll('#dlg-instrukcja .instrukcja-wroc, #dlg-kontakt .x-okna')].filter((e) => e.offsetParent && e.closest('dialog[open]')).length);
    if (wlasne) zle.push(`${okno}: własne zamykanie w osobnym oknie`);
    await strona.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); delete document.documentElement.dataset.okno; });
  }
  assert.deepEqual(zle, []);
  assert.deepEqual(bledy, []);
});
