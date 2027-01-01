// Ustawienia → „Sztuczna inteligencja” w React (interfejs/src/okna/DostepAi.tsx): klucze w układzie „Lista i
// szczegóły”, nowy klucz i ustawienia klucza po prawej (bez osobnych okienek). Układ w czterech rozmiarach okna
// (tests/uklad.cjs) – w kolumnie Ustawień i w oknie edytora – oraz zmiana języka przy otwartych szczegółach.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt, oknoAi } = require('./pomoc.cjs');
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

const wSekcji = (z, sel) => `.sekcja-kluczy-ai[data-sposob="${z}"] ${sel}`;

test('panel AI: lista i szczegóły bez chowania i rozjeżdżania (Ustawienia i okno edytora, 4 rozmiary)', async (t) => {
  const { strona, baza, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Projekt dla AI');
  for (let i = 0; i < 80 && !baza.projekty.length; i += 1) await strona.waitForTimeout(250);
  // Klucz łącznika do pokazania na liście i w ustawieniach.
  await oknoAi(strona);
  await strona.fill('#dostep-ai-opis', 'Claude – test układu');
  await strona.click('[data-akcja="dostep-ai-utworz"]');
  await strona.waitForSelector('#dostep-ai-gotowy:not([hidden])');
  await strona.click('#dodaj-klucz-ai [data-po-utworzeniu]');
  await strona.waitForSelector('#dostep-ai-lista-lacznik li');
  // W oknie edytora (szersze) – nowy klucz dostawcy po prawej, lista po lewej.
  const problemy = [];
  const sprawdz = async (gdzie, sel) => { await strona.waitForTimeout(150); for (const p of await sprawdzUklad(strona, sel)) problemy.push(`${gdzie}: ${p}`); };
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    await strona.click('[data-sekcja-ai="czat"]');
    await strona.click('[data-dodaj-klucz-ai="czat"]');
    await strona.waitForSelector('#dodaj-klucz-ai:not([hidden]) #ai-nowy-dostawca');
    await sprawdz(`${r.nazwa}, okno edytora, nowy klucz`, '#dlg-dostep-ai');
    await strona.click('#dodaj-klucz-ai [data-przed-utworzeniem]');
    await strona.click('[data-sekcja-ai="lacznik"]');
    await strona.click('#dostep-ai-lista-lacznik li button');
    await strona.waitForSelector('#edytuj-klucz-ai');
    await sprawdz(`${r.nazwa}, okno edytora, ustawienia klucza`, '#dlg-dostep-ai');
    await strona.click('#edytuj-klucz-ai button:has-text("Anuluj")');
    assert.equal(await strona.locator('#edytuj-klucz-ai').count(), 0, 'Anuluj zamyka ustawienia klucza');
  }
  await strona.evaluate(async () => (await import('./js/app/dostep-ai.js')).zamknijDostepAi());
  // W Ustawieniach: na komputerze (dział w karcie, 1.01.2027) lista i szczegóły obok siebie, wąsko – lista, potem
  // szczegóły z „Wszystkie klucze”. „Wszystkie klucze” klikane tylko tam, gdzie jest widoczne.
  const wstecz = async (z) => { if (await strona.isVisible(wSekcji(z, '.ls-wstecz'))) await strona.click(wSekcji(z, '.ls-wstecz')); };
  await strona.evaluate(() => { location.hash = '#/projekty'; });
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty');
  await strona.evaluate(() => { location.hash = '#/konto/ai'; });
  await strona.waitForSelector('#ust-ai #dostep-ai [data-sekcja-ai="czat"]');
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    for (const z of ['czat', 'lacznik', 'kopiuj', 'zwykly']) {
      await strona.click(`[data-sekcja-ai="${z}"]`);
      await sprawdz(`${r.nazwa}, Ustawienia, ${z}`, '#ust-ai');
    }
    await strona.click('[data-sekcja-ai="czat"]');
    await strona.click(wSekcji('czat', '.ls-lista button:has-text("Jak to działa")'));
    await strona.waitForSelector('#asystent-rola', { state: 'visible' });
    await sprawdz(`${r.nazwa}, Ustawienia, jak to działa`, '#ust-ai');
    await wstecz('czat');
    await strona.click('[data-sekcja-ai="lacznik"]');
    await strona.click('[data-dodaj-klucz-ai="lacznik"]');
    await strona.waitForSelector('#dodaj-klucz-ai:not([hidden]) #dostep-ai-opis');
    if (r.width <= 760) assert.equal(await strona.isVisible(wSekcji('lacznik', '.ls-kolumna-listy')), false, 'wąsko: szczegóły zamiast listy');
    await sprawdz(`${r.nazwa}, Ustawienia, nowy łącznik`, '#ust-ai');
    if (await strona.isVisible(wSekcji('lacznik', '.ls-wstecz'))) {
      await strona.click(wSekcji('lacznik', '.ls-wstecz'));
      assert.equal(await strona.isVisible('#dodaj-klucz-ai'), false, '„Wszystkie klucze” chowa nowy klucz');
    }
    await strona.click('#dostep-ai-lista-lacznik li button');
    await strona.waitForSelector('#edytuj-klucz-ai');
    await sprawdz(`${r.nazwa}, Ustawienia, ustawienia klucza`, '#ust-ai');
    await wstecz('lacznik');
  }
  assert.deepEqual(problemy, []);
  // Zmiana języka przy otwartych ustawieniach klucza: nagłówek i treść po angielsku, klucz dalej wybrany.
  await strona.click('#dostep-ai-lista-lacznik li button');
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('en')));
  await strona.waitForFunction(() => /Key settings/i.test(document.querySelector('.sekcja-kluczy-ai[data-sposob="lacznik"] .ls-rodzaj').textContent));
  await strona.waitForFunction(() => /Save changes/.test(document.querySelector('#edytuj-klucz-ai')?.textContent || ''));
  assert.equal(await strona.textContent(wSekcji('lacznik', '.ls-tytul')), 'Claude – test układu');
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('pl')));
  assert.deepEqual(bledy, []);
});
