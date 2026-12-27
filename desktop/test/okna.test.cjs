const test = require('node:test');
const assert = require('node:assert/strict');
const { adresOkna, oknoZOdnosnika } = require('../src/okna.cjs');

const Z = 'app://makietka';

test('adresy okienek w osobnych oknach', () => {
  assert.equal(adresOkna(Z, 'konto'), `${Z}/index.html?okno=konto#/konto`);
  assert.equal(adresOkna(Z, 'konto', '#/konto/profil'), `${Z}/index.html?okno=konto#/konto/profil`);
  assert.equal(adresOkna(Z, 'instrukcja', '#/instrukcja/eksport'), `${Z}/index.html?okno=instrukcja#/instrukcja/eksport`);
  assert.equal(adresOkna(Z, 'instrukcja', '#/docs/eksport'), `${Z}/index.html?okno=instrukcja#/docs/eksport`);
  assert.equal(adresOkna(Z, 'kontakt'), `${Z}/index.html?okno=kontakt#/kontakt`);
  assert.equal(adresOkna(Z, 'prywatnosc', '#/cokolwiek'), `${Z}/prywatnosc.html`);
});

test('okienka: obcy adres wraca do domyślnego, nieznane okno odrzucone', () => {
  assert.equal(adresOkna(Z, 'konto', '#/p/123'), `${Z}/index.html?okno=konto#/konto`);
  assert.equal(adresOkna(Z, 'konto', 'javascript:alert(1)'), `${Z}/index.html?okno=konto#/konto`);
  assert.equal(adresOkna(Z, 'konto', '#/konto/"><x'), `${Z}/index.html?okno=konto#/konto`);
  assert.equal(adresOkna(Z, 'admin'), null);
  assert.equal(adresOkna(Z, '__proto__'), null);
  assert.equal(adresOkna(Z, 'toString'), null);
});

test('odnośnik do polityki prywatności otwiera okienko', () => {
  assert.equal(oknoZOdnosnika(Z, `${Z}/prywatnosc`), 'prywatnosc');
  assert.equal(oknoZOdnosnika(Z, `${Z}/prywatnosc.html#cookies`), 'prywatnosc');
  assert.equal(oknoZOdnosnika(Z, `${Z}/privacy`), 'prywatnosc');
  assert.equal(oknoZOdnosnika(Z, `${Z}/index.html`), null);
  assert.equal(oknoZOdnosnika(Z, 'https://makietka.app/prywatnosc'), null);
});
