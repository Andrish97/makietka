const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { plikiZArgumentow, wczytajPlikProjektu } = require('../src/pliki.cjs');
const { jezykStartu, stronaBledu } = require('../src/blad-startu.cjs');

test('pliki projektu z argumentów uruchomienia', () => {
  const k = path.resolve('/dom');
  assert.deepEqual(plikiZArgumentow(['--flaga', 'kalendarz.makietka', 'stary.SERIODRUK', 'notatka.txt', '/abs/a.makietka'], k), [
    path.join(k, 'kalendarz.makietka'), path.join(k, 'stary.SERIODRUK'), path.resolve('/abs/a.makietka'),
  ]);
  assert.deepEqual(plikiZArgumentow(['--makietka-kanal=test.makietka']), []);
});

test('wczytanie pliku projektu', async () => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'makietka-'));
  const p = path.join(k, 'Projekt.makietka');
  fs.writeFileSync(p, Buffer.from([80, 75, 3, 4]));
  const w = await wczytajPlikProjektu(p);
  assert.equal(w.nazwa, 'Projekt.makietka');
  assert.deepEqual([...w.dane], [80, 75, 3, 4]);
  await assert.rejects(wczytajPlikProjektu(k), /nie jest plik/);
});

test('okno błędu startu: język, brak skryptów, ucieczka znaków', () => {
  assert.equal(jezykStartu('pl-PL'), 'pl');
  assert.equal(jezykStartu('uk'), 'uk');
  assert.equal(jezykStartu('de-DE'), 'en');
  const h = stronaBledu('pl', '<script>alert(1)</script>');
  assert.match(h, /Nie można uruchomić Makietki/);
  assert.match(h, /default-src 'none'/);
  assert.doesNotMatch(h, /<script>/);
  assert.match(h, /href="#ponow"/);
});
