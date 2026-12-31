// Strony jako obrazy (#483): okno „Eksport” → archiwum ZIP z obrazem każdej strony wydruku,
// PNG albo JPG, w wybranej rozdzielczości, wszystkie albo wybrane strony, ze spadem albo bez.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const JSZip = require(path.join(__dirname, '..', 'js', 'zewnetrzne', 'jszip-3.10.1.min.js'));
const rozmiarPng = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];
function rozmiarJpg(b) {
  for (let i = 2; i < b.length;) {
    const m = b[i + 1]; const dl = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + dl;
  }
  return null;
}

test('strony jako obrazy: ZIP z PNG i JPG, rozdzielczość, wybrane strony, spad', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Obrazy stron');
  // trzy strony, na każdej prostokąt
  await strona.evaluate(async () => {
    const p = window.seriodruk.stan.projekt;
    const { nowaStrona } = await import('./js/projekt.js');
    p.strony.push(nowaStrona('Strona 2', p.sekcje[0].id), nowaStrona('Strona 3', p.sekcje[0].id));
    for (const s of p.strony) s.obiekty = [{ type: 'rect', id: `r${s.id}`, left: 20, top: 20, width: 50, height: 50, fill: '#c00000' }];
    await window.seriodruk.przeladuj();
  });
  // Ustawienia i zakres są w oknie „Eksport” (silnik eksportów); dawna czynność obrazy-stron otwiera to okno.
  const otworzOkno = async () => {
    await strona.evaluate(() => { const b = document.createElement('button'); b.dataset.akcja = 'obrazy-stron'; b.hidden = true; document.body.append(b); b.click(); b.remove(); });
    await strona.waitForSelector('#dlg-eksport[open] #eksport-ustawienia-obrazow');
  };
  const wybierz = async (pole, tekst) => {
    await strona.click(`#${pole} .wybor-przycisk`);
    await strona.click(`.wybor-lista .wybor-opcja:has-text("${tekst}")`);
  };

  // PNG, 150 dpi, wszystkie
  await otworzOkno();
  assert.equal(await strona.textContent('#eksport-format'), 'Strony jako obrazy');
  const w = await strona.evaluate(() => window.seriodruk.stan.projekt.sekcje[0].wydruk);
  const [p1] = await Promise.all([strona.waitForEvent('download'), strona.click('#eksport-wykonaj')]);
  assert.match(p1.suggestedFilename(), /^Obrazy stron - PNG\.zip$/);
  const zip1 = await JSZip.loadAsync(fs.readFileSync(await p1.path()));
  const pliki1 = Object.keys(zip1.files).sort();
  assert.deepEqual(pliki1, ['strona-1.png', 'strona-2.png', 'strona-3.png']);
  const png = await zip1.file('strona-2.png').async('nodebuffer');
  assert.deepEqual(rozmiarPng(png)[0], Math.round((w.szerokosc_mm / 25.4) * 150), 'szerokość przy 150 dpi');

  // JPG, 96 dpi, strony 1 i 3, ze spadem – ustawienia zostają w projekcie
  await otworzOkno();
  await wybierz('eksport-pole-rodzaj', 'JPG');
  await wybierz('eksport-pole-dpi', '96 dpi');
  await wybierz('eksport-pole-zakres', 'Wybrane strony');
  await strona.fill('#eksport-pole-strony input', '1, 3');
  await strona.check('#eksport-ustawienia-obrazow input[name="spad"]', { force: true });
  const [p2] = await Promise.all([strona.waitForEvent('download'), strona.click('#eksport-wykonaj')]);
  assert.match(p2.suggestedFilename(), /JPG\.zip$/);
  const zip2 = await JSZip.loadAsync(fs.readFileSync(await p2.path()));
  assert.deepEqual(Object.keys(zip2.files).sort(), ['strona-1.jpg', 'strona-3.jpg']);
  const jpg = await zip2.file('strona-3.jpg').async('nodebuffer');
  assert.equal(jpg[0], 0xff); assert.equal(jpg[1], 0xd8);
  assert.equal(rozmiarJpg(jpg)[0], Math.round(((w.szerokosc_mm + 2 * w.spad_mm) / 25.4) * 96), 'szerokość ze spadem przy 96 dpi');
  assert.deepEqual(await strona.evaluate(() => window.seriodruk.stan.projekt.eksport.obrazy), { format: 'jpg', dpi: 96, spad: true });

  // zły zakres – uwaga, eksport wyłączony
  await otworzOkno();
  assert.equal(await strona.inputValue('#eksport-pole-strony input'), '1, 3');
  await strona.fill('#eksport-pole-strony input', 'abc');
  await strona.locator('#eksport-uwaga').waitFor();
  assert.equal(await strona.isDisabled('#eksport-wykonaj'), true);
  assert.deepEqual(bledy, []);
});
