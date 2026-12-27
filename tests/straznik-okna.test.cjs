// Strażnik rozmiaru okna (js/straznik-okna.js): kiedy edytor pokazuje planszę, a kiedy działa.
// Progi są ostrożne – nic, co działa dziś na telefonie, nie może zniknąć za planszą.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const klatki = (strona) => strona.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); });
const blokada = async (strona) => { await klatki(strona); return strona.evaluate(() => document.body.dataset.blokada || null); };

test('strażnik okna: decyzje dla telefonu, tabletu i komputera (bez klawiatury i z nią)', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'bez-bazy' });
  const wyniki = await strona.evaluate(async () => {
    const { stanOkna, ZASADY } = await import('./js/straznik-okna.js');
    const z = ZASADY.edytor;
    const telefon = { dotyk: true, krotszyBok: 412, dluzszyBok: 915, klawiatura: 0 };
    const komputer = { dotyk: false, krotszyBok: 1080, dluzszyBok: 1920, klawiatura: 0 };
    return {
      telefonPion: stanOkna({ ...telefon, szer: 412, wys: 800 }, z),
      telefonPoziom: stanOkna({ ...telefon, szer: 915, wys: 360 }, z),
      // Klawiatura ekranowa obniża okno w pionie – to nie jest za małe okno.
      telefonKlawiatura: stanOkna({ ...telefon, szer: 412, wys: 380, klawiatura: 420 }, z),
      // Złożony telefon z dwoma ekranami (280 px) działa jak dziś.
      zlozony: stanOkna({ dotyk: true, krotszyBok: 280, dluzszyBok: 653, klawiatura: 0, szer: 280, wys: 600 }, z),
      tabletPoziom: stanOkna({ dotyk: true, krotszyBok: 768, dluzszyBok: 1024, klawiatura: 0, szer: 1024, wys: 700 }, z),
      // Widok podzielony na tablecie: wąski pasek okna – obrót nic nie da.
      tabletPodzielony: stanOkna({ dotyk: true, krotszyBok: 768, dluzszyBok: 1024, klawiatura: 0, szer: 250, wys: 700 }, z),
      // Tablet w poziomie, okna jedno nad drugim: niskie okno – obrót też nic nie da.
      tabletNadSoba: stanOkna({ dotyk: true, krotszyBok: 768, dluzszyBok: 1024, klawiatura: 0, szer: 1024, wys: 360 }, z),
      // Telefon w poziomie z paskiem adresu i kart (ok. 70% krótszego boku) – nadal prośba o obrót.
      telefonPoziomPaski: stanOkna({ ...telefon, szer: 915, wys: 290 }, z),
      komputerNiski: stanOkna({ ...komputer, szer: 1200, wys: 400 }, z),
      komputerWaski: stanOkna({ ...komputer, szer: 250, wys: 900 }, z),
      komputerOk: stanOkna({ ...komputer, szer: 1280, wys: 800 }, z),
      malyEkran: stanOkna({ dotyk: true, krotszyBok: 240, dluzszyBok: 320, klawiatura: 0, szer: 240, wys: 320 }, z),
      bezZasady: stanOkna({ ...telefon, szer: 915, wys: 300 }, {}),
    };
  });
  assert.deepEqual(wyniki, {
    telefonPion: 'ok', telefonPoziom: 'obroc', telefonKlawiatura: 'ok', zlozony: 'ok', tabletPoziom: 'ok',
    tabletPodzielony: 'waskie', tabletNadSoba: 'niskie', telefonPoziomPaski: 'obroc', komputerNiski: 'niskie', komputerWaski: 'waskie', komputerOk: 'ok', malyEkran: 'ekran', bezZasady: 'ok',
  });
  assert.deepEqual(bledy, []);
});

test('strażnik okna: komputer – za niskie i za wąskie okno w edytorze, lista projektów bez planszy', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.setViewportSize({ width: 900, height: 300 });
  assert.equal(await blokada(strona), null, 'lista projektów działa w każdym oknie');
  await strona.setViewportSize({ width: 1280, height: 800 });
  await nowyProjekt(strona, 'Strażnik');
  await strona.click('[data-akcja="dodaj-tekst"]');
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().length > 0);
  assert.equal(await blokada(strona), null);

  await strona.setViewportSize({ width: 900, height: 300 });
  assert.equal(await blokada(strona), 'niskie');
  assert.match(await strona.textContent('#blokada-ekranu h2'), /Za mało miejsca na wysokość/);
  assert.match(await strona.textContent('#blokada-ekranu p'), /Powiększ okno/);
  assert.equal(await strona.evaluate(() => document.querySelector('#ekran-edytora').inert), true);
  // Skróty edytora nie działają pod planszą: Ctrl+A / Delete nie usuwają elementów ukrytego projektu.
  await strona.evaluate(() => { const e = window.seriodruk.edytor; e.canvas.setActiveObject(e.canvas.getObjects()[0]); });
  const ile = await strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().length);
  await strona.keyboard.press('Delete');
  await strona.waitForTimeout(200);
  assert.equal(await strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().length), ile);

  await strona.setViewportSize({ width: 250, height: 700 });
  assert.equal(await blokada(strona), 'waskie');
  assert.match(await strona.textContent('#blokada-ekranu h2'), /Za wąskie okno/);

  await strona.setViewportSize({ width: 1280, height: 800 });
  assert.equal(await blokada(strona), null);
  assert.equal(await strona.evaluate(() => document.querySelector('#ekran-edytora').inert), false);
  assert.equal(await strona.evaluate(() => getComputedStyle(document.querySelector('#blokada-ekranu')).display), 'none');

  // Plansza znika też po wyjściu z edytora (inny ekran, bez zasady).
  await strona.setViewportSize({ width: 900, height: 300 });
  assert.equal(await blokada(strona), 'niskie');
  await strona.click('#blokada-ekranu [data-akcja="do-projektow"]');
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty');
  assert.equal(await blokada(strona), null);
  assert.deepEqual(bledy, []);
});
