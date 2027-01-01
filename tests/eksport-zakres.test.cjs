// Silnik eksportów, krok 2: wspólny zakres w oknie „Eksport” (cały projekt, wybrane sekcje, strony jak w Wordzie)
// dla formatów stron, zapamiętany w projekcie (projekt.eksport) razem z formatem i wspólny z oknami PDF i druku.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const wybierz = async (strona, tekst) => {
  await strona.click('#eksport-pole-zakres .wybor-przycisk');
  await strona.click(`.wybor-lista .wybor-opcja:has-text("${tekst}")`);
};

test('eksport: zakres sekcji i stron, zapamiętany w projekcie, w oknach PDF i druku', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Zakres eksportu');
  const druga = await strona.evaluate(async () => {
    const { nowaSekcja, nowaStrona } = await import('./js/projekt.js');
    const p = window.seriodruk.stan.projekt;
    const s = nowaSekcja('Dodatek');
    p.sekcje.push(s);
    p.strony.push(nowaStrona('D1', s.id), nowaStrona('D2', s.id));
    return s.id;
  });
  await strona.evaluate(async () => (await import('./js/app/eksport-okno.js')).otworzEksport('svg-strony'));
  await strona.waitForSelector('#dlg-eksport[open] #eksport-zakres');
  assert.equal(await strona.textContent('#eksport-obejmuje'), '3 strony do eksportu');
  // Wybrane sekcje: bez zaznaczenia nie da się eksportować.
  await wybierz(strona, 'Wybrane sekcje');
  await strona.uncheck('#eksport-sekcje input >> nth=0');
  assert.match(await strona.textContent('#eksport-uwaga'), /co najmniej jedną sekcję/);
  assert.equal(await strona.isDisabled('#eksport-wykonaj'), true);
  await strona.check(`#eksport-sekcje input[value="${druga}"]`);
  assert.equal(await strona.textContent('#eksport-obejmuje'), '2 strony do eksportu');
  // Strony jak w Wordzie: zły numer – uwaga i wyłączony przycisk; dobry – liczba stron.
  await wybierz(strona, 'Wybrane strony');
  await strona.fill('#eksport-pole-strony input', '');
  assert.equal(await strona.textContent('#eksport-obejmuje'), '–'); // puste pole – nic, nie cały projekt
  assert.equal(await strona.isDisabled('#eksport-wykonaj'), true);
  await strona.fill('#eksport-pole-strony input', '9');
  assert.ok(await strona.isVisible('#eksport-uwaga'));
  assert.equal(await strona.isDisabled('#eksport-wykonaj'), true);
  await strona.fill('#eksport-pole-strony input', '1, 3');
  assert.equal(await strona.textContent('#eksport-obejmuje'), '2 strony do eksportu');
  const [plik] = await Promise.all([strona.waitForEvent('download'), strona.click('#eksport-wykonaj')]);
  const zip = fs.readFileSync(await plik.path()).toString('latin1');
  assert.equal((zip.match(/strona-\d\.svg/g) || []).length / 2, 2); // nazwa w nagłówku i w spisie archiwum
  assert.deepEqual(await strona.evaluate(() => window.seriodruk.stan.projekt.eksport), { format: 'svg-strony', zakres: 'strony', strony: '1, 3' });
  // Po ponownym otwarciu: ten sam format i zakres; okno PDF zaczyna od tego samego zakresu.
  await strona.evaluate(async () => (await import('./js/app/eksport-okno.js')).otworzEksport());
  assert.equal(await strona.textContent('#eksport-format'), 'Strony jako SVG');
  assert.equal(await strona.inputValue('#eksport-pole-strony input'), '1, 3');
  await strona.keyboard.press('Escape');
  await strona.evaluate(() => document.querySelector('#dlg-eksport').close());
  await strona.evaluate(() => { const b = document.createElement('button'); b.dataset.akcja = 'pdf'; document.body.append(b); b.click(); b.remove(); });
  await strona.waitForSelector('#dlg-eksport[open] #form-pdf');
  assert.equal(await strona.inputValue('#pdf-pole-strony input'), '1, 3');
  // Druk w domu też zaczyna od zakresu projektu.
  await strona.evaluate(() => document.querySelector('#dlg-eksport').close());
  await strona.evaluate(() => { const b = document.createElement('button'); b.dataset.akcja = 'drukuj'; document.body.append(b); b.click(); b.remove(); });
  await strona.waitForSelector('#dlg-eksport[open] #form-druk #druk-pole-strony');
  assert.equal(await strona.inputValue('#druk-pole-strony input'), '1, 3');
  // Projekt po zapisie i wczytaniu zachowuje ustawienia; nieznane pola wypadają.
  assert.deepEqual(await strona.evaluate(async () => {
    const { normalizuj } = await import('./js/projekt.js');
    const p = JSON.parse(JSON.stringify(window.seriodruk.stan.projekt));
    p.eksport.obce = 1;
    return [normalizuj(p).eksport, normalizuj({ ...p, eksport: { zakres: 'sekcje', sekcje: [] } }).eksport];
  }), [{ format: 'svg-strony', zakres: 'strony', strony: '1, 3' }, undefined]);
  // Tekst do Worda z zakresem: ramki połączonego tekstu tylko z wybranych stron.
  assert.deepEqual(await strona.evaluate(async () => {
    const { akapityProjektu } = await import('./js/eksport-tekstu.js');
    const { rozwin } = await import('./js/serie.js');
    const p = window.seriodruk.stan.projekt;
    p.strony[0].obiekty.push({ type: 'textbox', id: 'w1', watek: 'w', watek_nr: 0, left: 10, top: 10, width: 50, text: 'Pierwsza' });
    p.strony[1].obiekty.push({ type: 'textbox', id: 'w2', watek: 'w', watek_nr: 1, left: 10, top: 10, width: 50, text: 'Druga' });
    const ciag = rozwin(p);
    const tekst = (a) => a.map((x) => x.fragmenty.map((f) => f.t).join('')).join('|');
    return [tekst(akapityProjektu(p, ciag)), tekst(akapityProjektu(p, { ...ciag, egzemplarze: ciag.egzemplarze.slice(0, 1) }, { tylkoTeStrony: true }))];
  }), ['Pierwsza|Druga', 'Pierwsza']);
  assert.deepEqual(bledy, []);
});
