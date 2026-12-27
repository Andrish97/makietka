const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { plikiZArgumentow, wczytajPlikProjektu } = require('../src/pliki.cjs');
const { jezykStartu, stronaBledu } = require('../src/blad-startu.cjs');

test('pliki projektu z argumentów uruchomienia', () => {
  const k = path.resolve('/dom');
  assert.deepEqual(plikiZArgumentow(['--flaga', 'kalendarz.makietka', 'DUZE.MAKIETKA', 'notatka.txt', '/abs/a.makietka'], k), [
    path.join(k, 'kalendarz.makietka'), path.join(k, 'DUZE.MAKIETKA'), path.resolve('/abs/a.makietka'),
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

const { adresLogowaniaAi, powrotDoAplikacji } = require('../src/logowanie-ai.cjs');

test('logowanie do dostawcy AI: które adresy otwiera okno logowania i jak wraca kod', () => {
  assert.ok(adresLogowaniaAi('https://openrouter.ai/auth?callback_url=x&code_challenge=y'));
  assert.ok(!adresLogowaniaAi('https://openrouter.ai/authx'));
  assert.ok(!adresLogowaniaAi('https://evil.example/https://openrouter.ai/auth?'));
  const S = 'https://test.makietka.app/';
  assert.equal(powrotDoAplikacji('https://test.makietka.app/?code=ab%2Fc', S, 'app://makietka'), 'app://makietka/index.html?code=ab%2Fc');
  assert.equal(powrotDoAplikacji('https://test.makietka.app/', S, 'app://makietka'), null);
  assert.equal(powrotDoAplikacji('https://makietka.app/?code=1', S, 'app://makietka'), null, 'inny kanał');
  assert.equal(powrotDoAplikacji('https://test.makietka.app.zly.pl/?code=1', S, 'app://makietka'), null);
});
