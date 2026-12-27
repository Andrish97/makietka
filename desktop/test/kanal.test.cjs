const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { KANALY, konfiguracjaKanalu } = require('../src/kanal.cjs');
const { plikiStrony } = require('../scripts/przygotuj.cjs');

test('dwa kanały instalują się obok siebie: inne nazwy, identyfikatory i pliki', () => {
  const [a, b] = [KANALY.test, KANALY.stabilny];
  for (const pole of ['nazwa', 'appId', 'plikWykonywalny', 'strona']) assert.notEqual(a[pole], b[pole], pole);
  assert.equal(konfiguracjaKanalu().kanal, 'test');
  assert.throws(() => konfiguracjaKanalu('produkcja'), /Nieznany kanał/);
});

test('kanały wskazują strony zgodne z js/marka.js', () => {
  const marka = fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'marka.js'), 'utf8');
  assert.match(marka, new RegExp(`ADRES_APLIKACJI = '${KANALY.stabilny.strona.replace(/\./g, '\\.')}'`));
  assert.ok(marka.includes(`'${KANALY.test.strona}'`), 'adres stagingu w js/marka.js');
  assert.match(marka, /KANAL_DESKTOP === 'test'/);
});

test('instalatory: kanał z MAKIETKA_KANAL i skojarzenie plików .makietka', () => {
  const wczytaj = (kanal) => {
    process.env.MAKIETKA_KANAL = kanal;
    delete require.cache[require.resolve('../electron-builder.config.cjs')];
    return require('../electron-builder.config.cjs');
  };
  const t = wczytaj('test');
  const s = wczytaj('stabilny');
  delete process.env.MAKIETKA_KANAL;
  assert.equal(t.appId, 'app.makietka.desktop.test');
  assert.equal(s.appId, 'app.makietka.desktop');
  assert.match(t.artifactName, /^Makietka-Test-/);
  assert.match(s.artifactName, /^Makietka-\$/);
  assert.equal(s.fileAssociations[0].ext, 'makietka');
  assert.equal(s.mac.identity, '-');
  assert.ok(s.files.includes('web/**') && s.files.includes('kanal.json'));
});

test('paczka bierze te same pliki co strona (scripts/buduj-strone.sh)', () => {
  const pliki = plikiStrony();
  for (const p of ['index.html', 'js', 'css', 'img']) assert.ok(pliki.includes(p), p);
  assert.deepEqual(plikiStrony('#\ncp -r a.html js "$CEL/"\n'), ['a.html', 'js']);
  assert.throws(() => plikiStrony('echo nic'), /Brak listy/);
});

test('słownictwo programu bez nazw innych produktów', () => {
  const katalog = path.join(__dirname, '..');
  const pliki = ['package.json', 'electron-builder.config.cjs', ...fs.readdirSync(path.join(katalog, 'src')).map((f) => `src/${f}`)];
  for (const f of pliki) assert.doesNotMatch(fs.readFileSync(path.join(katalog, f), 'utf8'), /verse ?on|familijn/i, f);
});
