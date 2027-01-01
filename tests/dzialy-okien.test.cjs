// Długie okna w działach (interfejs/src/komponenty/Dzialy.tsx, zasada Andrzeja z 1.01.2027): na komputerze lista działów
// z boku i stała wysokość okna, na telefonie zakładki u góry; dział schowany przez okno znika z listy; pole z błędem
// przy zapisie przełącza na swój dział; ponowne otwarcie zaczyna od pierwszego działu.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const otworzSekcje = (strona) => strona.evaluate(async () => (await import('./js/app/sekcje.js')).otworzUstawieniaSekcji(window.seriodruk.stan.projekt.sekcje[0].id));
const dzialy = (strona) => strona.$$eval('#dlg-sekcja [data-dzial-przycisk]', (l) => l.map((b) => b.dataset.dzialPrzycisk));
const wybrany = (strona) => strona.$eval('#dlg-sekcja [data-dzial-przycisk][aria-selected="true"]', (b) => b.dataset.dzialPrzycisk);

test('działy okna: Ustawienia sekcji na komputerze – lista z boku, stała wysokość, błąd przełącza dział', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Działy');
  await otworzSekcje(strona);
  await strona.waitForSelector('#dlg-sekcja[open] [data-dzial-przycisk="ogolne"]');
  assert.deepEqual(await dzialy(strona), ['ogolne', 'format', 'marginesy', 'strony', 'siatka'], 'bez okładki i sekcji specjalnej przy zwykłym typie');
  const uklad = await strona.evaluate(() => {
    const l = document.querySelector('#dlg-sekcja .dz-lista').getBoundingClientRect();
    const tr = document.querySelector('#dlg-sekcja .dz-tresc').getBoundingClientRect();
    return { obok: l.right <= tr.left + 1, wysokosc: document.querySelector('#dlg-sekcja').getBoundingClientRect().height };
  });
  assert.ok(uklad.obok, 'lista działów po lewej, treść po prawej');
  assert.equal(await strona.isVisible('#dlg-sekcja input[name="nazwa"]'), true);
  assert.equal(await strona.isVisible('#dlg-sekcja input[name="szerokosc_mm"]'), false, 'format w swoim dziale');

  await strona.click('[data-dzial-przycisk="marginesy"]');
  assert.equal(await strona.isVisible('#schemat-marginesow'), true);
  assert.equal(await strona.isVisible('#dlg-sekcja input[name="nazwa"]'), false);
  const wysokosc = await strona.evaluate(() => document.querySelector('#dlg-sekcja').getBoundingClientRect().height);
  assert.equal(Math.round(wysokosc), Math.round(uklad.wysokosc), 'okno nie zmienia wysokości przy zmianie działu');
  assert.equal(await strona.isVisible('#zapisz-sekcje'), true, 'stopka zostaje');

  // Klawiatura: strzałki przechodzą między działami.
  await strona.focus('[data-dzial-przycisk="marginesy"]');
  await strona.keyboard.press('ArrowDown');
  assert.equal(await wybrany(strona), 'strony');

  // Pusta nazwa i zapis z innego działu: okno wraca do działu z nazwą i pokazuje błąd pod polem.
  await strona.click('[data-dzial-przycisk="ogolne"]');
  await strona.fill('#dlg-sekcja input[name="nazwa"]', '');
  await strona.click('[data-dzial-przycisk="siatka"]');
  await strona.click('#zapisz-sekcje');
  await strona.waitForFunction(() => document.querySelector('#dlg-sekcja [data-dzial-przycisk][aria-selected="true"]')?.dataset.dzialPrzycisk === 'ogolne');
  assert.equal(await strona.isVisible('#dlg-sekcja input[name="nazwa"]'), true);
  assert.ok(await strona.evaluate(() => document.querySelector('#dlg-sekcja').open), 'okno zostaje otwarte');

  // Typ „Okładka”: pojawia się dział okładki, znika Format (liczy się sam).
  await strona.fill('#dlg-sekcja input[name="nazwa"]', 'Główna');
  await strona.click('#dlg-sekcja .karta-typu[data-typ="okladka"]');
  await strona.waitForSelector('[data-dzial-przycisk="okladka"]');
  assert.deepEqual(await dzialy(strona), ['ogolne', 'okladka', 'marginesy', 'strony', 'siatka']);

  // Zamknięcie i ponowne otwarcie: od pierwszego działu.
  await strona.click('[data-dzial-przycisk="strony"]');
  await strona.evaluate(() => document.querySelector('#dlg-sekcja').close());
  await otworzSekcje(strona);
  await strona.waitForSelector('#dlg-sekcja[open]');
  await strona.waitForFunction(() => document.querySelector('#dlg-sekcja [data-dzial-przycisk][aria-selected="true"]')?.dataset.dzialPrzycisk === 'ogolne');
  assert.deepEqual(bledy, []);
});

test('działy okna: telefon – zakładki u góry, Czcionki i Wzorce stron z licznikami, Zestaw marki z zakładkami w szczegółach', async (t) => {
  const { strona, bledy } = await otworz(t, { telefon: true });
  await nowyProjekt(strona, 'Działy');
  await otworzSekcje(strona);
  await strona.waitForSelector('#dlg-sekcja[open] [data-dzial-przycisk="ogolne"]');
  const rzad = await strona.evaluate(() => {
    const b = [...document.querySelectorAll('#dlg-sekcja [data-dzial-przycisk]')].map((x) => x.getBoundingClientRect());
    return { wRzedzie: b.every((r) => Math.abs(r.top - b[0].top) < 2), nadTrescia: b[0].bottom <= document.querySelector('#dlg-sekcja .dz-tresc').getBoundingClientRect().top + 1 };
  });
  assert.ok(rzad.wRzedzie && rzad.nadTrescia, 'zakładki w jednym rzędzie nad treścią');
  await strona.click('[data-dzial-przycisk="siatka"]');
  assert.equal(await strona.isVisible('#dlg-sekcja input[name="siatka_bazowa"]'), true);
  await strona.evaluate(() => document.querySelector('#dlg-sekcja').close());

  await strona.evaluate(() => window.seriodruk.oknoCzcionek.otworz());
  await strona.waitForSelector('#dlg-czcionki[open] [data-dzial-przycisk="zestaw"]');
  assert.ok(Number(await strona.textContent('[data-dzial-przycisk="zestaw"] .dz-licznik')) > 20, 'licznik czcionek zestawu');
  await strona.click('[data-dzial-przycisk="zestaw"]');
  assert.equal(await strona.isVisible('#czcionki-zestaw li >> nth=0'), true);
  assert.equal(await strona.isVisible('#czcionki-wgraj'), false);
  await strona.evaluate(() => document.querySelector('#dlg-czcionki').close());

  await strona.evaluate(async () => (await import('./js/app/wzorce.js')).otworzWzorce());
  await strona.waitForSelector('#dlg-wzorce[open] [data-dzial-przycisk="g1"]');
  await strona.click('[data-dzial-przycisk="g1"]');
  const widoczne = await strona.$$eval('#dlg-wzorce .karta-wzorca', (l) => l.filter((b) => b.checkVisibility()).length);
  assert.equal(String(widoczne), await strona.textContent('[data-dzial-przycisk="g1"] .dz-licznik'), 'dział grupy pokazuje tylko swoje wzorce');
  await strona.evaluate(() => document.querySelector('#dlg-wzorce').close());

  await strona.evaluate(async () => (await import('./js/marka-okno.js')).otworzMarke());
  await strona.waitForSelector('#dlg-marka[open]');
  if (await strona.isVisible('#marka-zestawy button[data-zestaw]')) await strona.click('#marka-zestawy button[data-zestaw]');
  await strona.click('#dlg-marka [data-dzial-przycisk="czcionki"]');
  assert.equal(await strona.isVisible('#marka-pole-naglowek'), true);
  assert.equal(await strona.isVisible('#marka-dodaj-kolor'), false);
  assert.deepEqual(bledy, []);
});
