// Własne menu pod prawym przyciskiem (js/menu-kontekstowe.js), rejestr akcji (js/akcje.js) i trzy odmiany
// podpowiedzi (js/dymki.js): jedna czynność ma wszędzie tę samą nazwę i ten sam skrót – w menu, w palecie poleceń,
// w podpowiedzi przycisku i pod klawiszem.

const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const pozycje = (strona) => strona.$$eval('.menu-kontekstowe button', (l) => l.map((b) => [
  b.querySelector('.pozycja-tekst').textContent, b.querySelector('kbd')?.textContent || '', b.getAttribute('aria-disabled') === 'true',
]));
const otwarte = (strona) => strona.evaluate(() => Boolean(document.querySelector('.menu-kontekstowe')));

test('menu pod prawym przyciskiem na stronie: puste miejsce, element, Shift+F10, Esc; skróty z jednej tabeli', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Menu PPM');
  const plotno = await strona.evaluate(() => { const r = window.seriodruk.edytor.canvas.upperCanvasEl.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

  // Puste miejsce (róg płótna, poza stroną): wklejanie wyłączone (pusty schowek), wstawianie, widok.
  await strona.mouse.click(plotno.x + 8, plotno.y + 8, { button: 'right' });
  await strona.waitForSelector('.menu-kontekstowe');
  const puste = await pozycje(strona);
  assert.deepEqual(puste.slice(0, 2), [['Wklej', 'Ctrl+V', true], ['Zaznacz wszystko', 'Ctrl+A', false]]);
  assert.ok(puste.some(([n, k]) => n === 'Tekst' && k === 'T'), 'wstawianie tekstu ze skrótem T');
  assert.ok(puste.some(([n]) => n === 'Linie pomocnicze'), 'przełącznik linii pomocniczych');
  const wyl = await strona.$eval('.menu-kontekstowe button[aria-disabled="true"]', (b) => b.title);
  assert.match(wyl, /Schowek jest pusty/, 'wyłączona pozycja mówi dlaczego');
  await strona.keyboard.press('Escape');
  assert.equal(await otwarte(strona), false, 'Esc zamyka');

  // Element: prawy przycisk zaznacza go i daje menu elementu; „Usuń” na czerwono, ze skrótem Delete.
  await strona.evaluate(() => window.seriodruk.edytor.dodajProstokat());
  const srodek = await strona.evaluate(() => {
    const e = window.seriodruk.edytor; const o = e.aktywny; const c = e.canvas;
    const p = o.getCenterPoint().transform(c.viewportTransform); const r = c.upperCanvasEl.getBoundingClientRect();
    c.discardActiveObject(); c.requestRenderAll();
    return { x: r.left + p.x, y: r.top + p.y };
  });
  await strona.mouse.click(srodek.x, srodek.y, { button: 'right' });
  await strona.waitForSelector('.menu-kontekstowe');
  assert.equal(await strona.evaluate(() => window.seriodruk.edytor.aktywny?.type), 'rect', 'prawy przycisk zaznaczył element');
  const elementu = await pozycje(strona);
  assert.deepEqual(elementu.map(([n]) => n), ['Wytnij', 'Kopiuj', 'Wklej', 'Duplikuj', 'Na wierzch', 'Warstwa wyżej', 'Warstwa niżej', 'Na spód', 'Zablokuj', 'Kopiuj wygląd', 'Nałóż wygląd', 'Usuń']);
  assert.deepEqual(elementu.find(([n]) => n === 'Duplikuj'), ['Duplikuj', 'Ctrl+D', false]);
  assert.equal(await strona.$eval('.menu-kontekstowe button.niebezpieczna .pozycja-tekst', (s) => s.textContent), 'Usuń');
  // Menu mieści się w oknie i stoi przy wskaźniku; fokus na pierwszej pozycji, strzałki przesuwają.
  const pol = await strona.$eval('.menu-kontekstowe', (m) => { const r = m.getBoundingClientRect(); return { l: r.left, t: r.top, ok: r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
  assert.ok(pol.ok && Math.abs(pol.l - srodek.x) < 2 && pol.t <= srodek.y, JSON.stringify(pol));
  const polozenie = () => strona.evaluate(() => { const o = window.seriodruk.edytor.aktywny; return [o.left, o.top]; });
  const przed = await polozenie();
  await strona.keyboard.press('ArrowDown');
  assert.equal(await strona.evaluate(() => document.activeElement.querySelector('.pozycja-tekst')?.textContent), 'Kopiuj');
  assert.deepEqual(await polozenie(), przed, 'strzałka w menu nie przesuwa elementu');
  // Duplikuj z menu działa jak Ctrl+D.
  await strona.click('.menu-kontekstowe button:has-text("Duplikuj")');
  assert.equal(await otwarte(strona), false);
  assert.equal(await strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.type === 'rect').length), 2);
  // Zablokuj → w menu „Odblokuj”.
  await strona.mouse.click(srodek.x, srodek.y, { button: 'right' });
  await strona.waitForSelector('.menu-kontekstowe');
  await strona.click('.menu-kontekstowe button:has-text("Zablokuj")');
  await strona.mouse.click(srodek.x, srodek.y, { button: 'right' });
  await strona.waitForSelector('.menu-kontekstowe');
  assert.ok((await pozycje(strona)).some(([n]) => n === 'Odblokuj'));
  await strona.keyboard.press('Escape');

  // Klawiatura: Shift+F10 otwiera menu przy elemencie z fokusem.
  await strona.focus('.pasek-edytora [data-akcja="znajdz"]');
  await strona.keyboard.press('Shift+F10');
  await strona.waitForSelector('.menu-kontekstowe');
  assert.ok((await pozycje(strona)).some(([n, k]) => n === 'Szukaj polecenia…' && k === 'Ctrl+K'), 'menu okna: paleta poleceń');
  assert.ok((await pozycje(strona)).some(([n]) => n === 'Skróty klawiszowe'), 'w edytorze: skróty');
  await strona.keyboard.press('Escape');
  assert.equal(await strona.evaluate(() => document.activeElement.dataset.akcja), 'znajdz', 'fokus wraca');
  assert.deepEqual(bledy, []);
});

test('menu pola tekstowego, menu elementu listy w miejscu wskaźnika i przytrzymanie palca', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Pola');
  // Pole: bez zaznaczenia „Wytnij” i „Kopiuj” wyłączone; „Zaznacz wszystko” zaznacza tekst pola.
  await strona.evaluate(() => window.seriodruk.edytor.dodajProstokat());
  const pole = '#wlasciwosci input[type="text"]:visible, #wlasciwosci input:not([type]):visible';
  await strona.click(pole, { button: 'right' });
  await strona.waitForSelector('.menu-kontekstowe');
  const p = await pozycje(strona);
  assert.deepEqual(p.map(([n, , wyl]) => [n, wyl]), [['Cofnij', false], ['Ponów', false], ['Wytnij', true], ['Kopiuj', true], ['Wklej', false], ['Zaznacz wszystko', false]]);
  assert.equal(await strona.evaluate(() => document.activeElement.matches('#wlasciwosci input')), true, 'fokus zostaje w polu');
  await strona.keyboard.press('Escape');
  // Pole w oknie modalnym: menu jest w tym oknie, więc działa (poza nim okno robi stronę nieczynną).
  await strona.click('[data-akcja="wydruk"]');
  // Okno sekcji w działach (Dzialy.tsx): na starcie widać dział „Nazwa i typ” – pole nazwy bez atrybutu type.
  const poleOkna = 'dialog[open] input[type="text"]:visible, dialog[open] input:not([type]):visible, dialog[open] input[type="number"]:visible';
  await strona.click(poleOkna, { button: 'right' });
  await strona.waitForSelector('dialog[open] .menu-kontekstowe');
  await strona.click('.menu-kontekstowe button:has-text("Zaznacz wszystko")');
  assert.ok(await strona.evaluate(() => { const p = document.activeElement; return p.matches('dialog[open] input') && (p.type === 'number' || p.selectionEnd - p.selectionStart === p.value.length); }), 'zaznaczone całe pole w oknie');
  await strona.keyboard.press('Escape');
  await strona.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Miniatura strony: prawy przycisk otwiera to samo menu co przycisk ⋯ – w miejscu wskaźnika.
  const kafelek = await strona.$eval('.lista-stron li .miniatura, #lista-stron li .miniatura', (m) => { const r = m.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await strona.mouse.click(kafelek.x, kafelek.y, { button: 'right' });
  const menu = await strona.$eval('#menu-strony', (m) => { const r = m.getBoundingClientRect(); return { hidden: m.hidden, l: r.left, t: r.top }; });
  assert.equal(menu.hidden, false);
  assert.ok(Math.abs(menu.l - kafelek.x) < 2 && Math.abs(menu.t - kafelek.y) < 2, JSON.stringify({ menu, kafelek }));
  assert.equal(await otwarte(strona), false, 'bez drugiego menu');
  await strona.keyboard.press('Escape');
  await strona.mouse.click(5, 400);
  assert.equal(await strona.$eval('#menu-strony', (m) => m.hidden), true);
  // Przytrzymanie palca (zdarzenia dotyku jak na iPadzie, bez zdarzenia menu): to samo menu.
  await strona.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true }));
  }, kafelek);
  await strona.waitForFunction(() => !document.querySelector('#menu-strony').hidden, null, { timeout: 2000 });
  assert.deepEqual(bledy, []);
});

test('podpowiedzi w trzech odmianach i paleta poleceń z rejestru akcji', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Podpowiedzi');
  const dymek = async (sel) => {
    await strona.mouse.move(600, 600);
    await strona.hover(sel);
    await strona.waitForSelector('.dymek');
    return strona.$eval('.dymek', (d) => ({
      nazwa: d.querySelector('.dymek-nazwa')?.textContent || d.textContent,
      skrot: d.querySelector('kbd')?.textContent || '',
      opis: d.querySelector('.dymek-opis')?.textContent || '',
    }));
  };
  // Sama nazwa.
  assert.deepEqual(await dymek('.pasek-edytora [data-akcja="instrukcja"]'), { nazwa: 'Instrukcja', skrot: '', opis: '' });
  // Nazwa ze skrótem: skrót z tabeli skrótów, nie powtórzony z „title”.
  assert.deepEqual(await dymek('[data-akcja="prowadnice"]'), { nazwa: 'Pokaż/ukryj linie pomocnicze', skrot: 'W', opis: '' });
  assert.deepEqual(await dymek('.pasek-edytora [data-akcja="znajdz"]'), { nazwa: 'Znajdź i zamień', skrot: 'Ctrl+F', opis: 'Znajdź i zamień w tekstach projektu' });
  // Nazwa z opisem i skrótem.
  assert.deepEqual(await dymek('.pasek-edytora [data-akcja="podglad"]'), { nazwa: 'Podgląd', skrot: 'Shift+W', opis: 'Podgląd całego projektu bez edycji' });
  // Nazwa z opisem bez powtórzonej nazwy: „Wzorce: wspólne…” → „Wspólne…”.
  assert.deepEqual(await dymek('.pasek-edytora > [data-akcja="wzorce"]'), { nazwa: 'Wzorce', skrot: '', opis: 'Wspólne elementy stron – tła, stopki, numery' });
  // Paleta: czynności bez przycisku na ekranie (Na wierzch) – ze skrótem.
  await strona.evaluate(() => window.seriodruk.edytor.dodajProstokat());
  await strona.keyboard.press('Control+k');
  await strona.fill('.paleta-pole', 'na wierzch');
  const li = await strona.$eval('.paleta-lista li', (l) => [l.querySelector('span').childNodes[0].textContent, l.querySelector('kbd')?.textContent]);
  assert.deepEqual(li, ['Na wierzch', 'Ctrl+Shift+]']);
  await strona.keyboard.press('Escape');
  assert.deepEqual(bledy, []);
});
