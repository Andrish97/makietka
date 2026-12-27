const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { sciezkaPliku, typPliku, adresAplikacji } = require('../src/protokol.cjs');

const K = path.resolve('/apka/web');

test('adresy aplikacji wskazują pliki w katalogu aplikacji', () => {
  assert.equal(sciezkaPliku(K, 'app://makietka/'), path.join(K, 'index.html'));
  assert.equal(sciezkaPliku(K, 'app://makietka/index.html?x=1#/projekty'), path.join(K, 'index.html'));
  assert.equal(sciezkaPliku(K, 'app://makietka/js/aplikacja.js'), path.join(K, 'js', 'aplikacja.js'));
  assert.equal(sciezkaPliku(K, 'app://makietka/img/z%20spacj%C4%85.png'), path.join(K, 'img', 'z spacją.png'));
});

test('odrzuca wyjście poza katalog, inne hosty i protokoły', () => {
  // „..” w ścieżce adres skraca sam – plik zostaje w katalogu aplikacji.
  for (const a of ['app://makietka/../sekret.txt', 'app://makietka/%2e%2e/sekret.txt']) assert.equal(sciezkaPliku(K, a), path.join(K, 'sekret.txt'), a);
  for (const a of [
    'app://makietka/js/%2e%2e%2f%2e%2e%2fsekret.txt',
    'app://makietka/..%5c..%5csekret.txt',
    'app://makietka/a%00.js',
    'app://inny/index.html',
    'file:///etc/passwd',
    'https://makietka.app/index.html',
    'app://makietka/%E0%A4%A',
    'nie adres',
  ]) assert.equal(sciezkaPliku(K, a), null, a);
});

test('typy plików', () => {
  assert.match(typPliku('a/b.js'), /^text\/javascript/);
  assert.match(typPliku('a/b.HTML'), /^text\/html/);
  assert.equal(typPliku('c.woff2'), 'font/woff2');
  assert.equal(typPliku('profil.icc'), 'application/vnd.iccprofile');
  assert.equal(typPliku('bez-rozszerzenia'), 'application/octet-stream');
});

test('okno otwiera u siebie tylko adresy aplikacji', () => {
  assert.ok(adresAplikacji('app://makietka/index.html#/projekty'));
  assert.ok(adresAplikacji('blob:app://makietka/1234-abcd'));
  assert.ok(!adresAplikacji('app://makietka.zly.pl/'));
  assert.ok(!adresAplikacji('https://makietka.app/'));
  assert.ok(!adresAplikacji('blob:https://makietka.app/1234'));
  assert.ok(!adresAplikacji(undefined));
});
