// Wszystkie strony jako obrazy (#483): menu ⋯ → Inne formaty i import → archiwum ZIP z obrazem każdej strony wydruku,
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
  const otworzOkno = async () => {
    await strona.evaluate(() => { const b = document.createElement('button'); b.dataset.akcja = 'obrazy-stron'; b.hidden = true; document.body.append(b); b.click(); b.remove(); });
    await strona.waitForSelector('#dlg-obrazy-stron[open]');
  };
  // pozycja w oknie „Eksport” (dawne podmenu „Inne formaty i import”)
  await strona.evaluate(() => { const b = document.createElement('button'); b.dataset.akcja = 'pliki-menu'; b.hidden = true; document.body.append(b); b.click(); b.remove(); });
  await strona.waitForSelector('#dlg-eksport[open] [data-format="obrazy-stron"]');
  await strona.keyboard.press('Escape');

  // PNG, 150 dpi, wszystkie
  await otworzOkno();
  const w = await strona.evaluate(() => window.seriodruk.stan.projekt.sekcje[0].wydruk);
  const [p1] = await Promise.all([strona.waitForEvent('download'), strona.click('#dlg-obrazy-stron [data-akcja-okna="pobierz"]')]);
  assert.match(p1.suggestedFilename(), /^Obrazy stron - PNG\.zip$/);
  const zip1 = await JSZip.loadAsync(fs.readFileSync(await p1.path()));
  const pliki1 = Object.keys(zip1.files).sort();
  assert.deepEqual(pliki1, ['strona-1.png', 'strona-2.png', 'strona-3.png']);
  const png = await zip1.file('strona-2.png').async('nodebuffer');
  assert.deepEqual(rozmiarPng(png)[0], Math.round((w.szerokosc_mm / 25.4) * 150), 'szerokość przy 150 dpi');

  // JPG, 96 dpi, strony 1 i 3, ze spadem
  await otworzOkno();
  await strona.selectOption('#dlg-obrazy-stron select[name="format"]', 'jpg');
  await strona.selectOption('#dlg-obrazy-stron select[name="dpi"]', '96');
  await strona.selectOption('#dlg-obrazy-stron select[name="zakres"]', 'strony');
  await strona.fill('#dlg-obrazy-stron input[name="strony"]', '1, 3');
  await strona.check('#dlg-obrazy-stron input[name="spad"]', { force: true });
  const [p2] = await Promise.all([strona.waitForEvent('download'), strona.click('#dlg-obrazy-stron [data-akcja-okna="pobierz"]')]);
  assert.match(p2.suggestedFilename(), /JPG\.zip$/);
  const zip2 = await JSZip.loadAsync(fs.readFileSync(await p2.path()));
  assert.deepEqual(Object.keys(zip2.files).sort(), ['strona-1.jpg', 'strona-3.jpg']);
  const jpg = await zip2.file('strona-3.jpg').async('nodebuffer');
  assert.equal(jpg[0], 0xff); assert.equal(jpg[1], 0xd8);
  assert.equal(rozmiarJpg(jpg)[0], Math.round(((w.szerokosc_mm + 2 * w.spad_mm) / 25.4) * 96), 'szerokość ze spadem przy 96 dpi');

  // zły zakres – komunikat, okno zostaje
  await otworzOkno();
  await strona.selectOption('#dlg-obrazy-stron select[name="zakres"]', 'strony');
  await strona.fill('#dlg-obrazy-stron input[name="strony"]', 'abc');
  await strona.click('#dlg-obrazy-stron [data-akcja-okna="pobierz"]');
  await strona.locator('#dlg-obrazy-stron .blad-ai:not([hidden])').waitFor();
  assert.equal(await strona.locator('#dlg-obrazy-stron[open]').count(), 1);
  assert.deepEqual(bledy, []);
});
