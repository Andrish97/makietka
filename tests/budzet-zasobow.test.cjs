// Budżet zasobów: rozmiar plików wczytywanych przy starcie i przy otwarciu edytora (gzip) nie przekracza progów
// z scripts/budzet-zasobow.cjs. Wynik idzie też do tests/.pomiary-wydajnosci.txt (CI wypisuje go w logu).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { zmierz, BUDZET } = require('../scripts/budzet-zasobow.cjs');

test('budżet zasobów: start, edytor i największy plik mieszczą się w progach', () => {
  const w = zmierz();
  const linia = `budżet zasobów: start ${(w.start / 1000).toFixed(1)} kB, edytor ${(w.edytor / 1000).toFixed(1)} kB, plik ${(w.plik / 1000).toFixed(1)} kB (${w.najwiekszyPlik})\n`;
  try { fs.appendFileSync(path.join(__dirname, '.pomiary-wydajnosci.txt'), linia); } catch { /* bez zapisu */ }
  for (const k of Object.keys(BUDZET)) {
    assert.ok(w[k] <= BUDZET[k], `${k}: ${(w[k] / 1000).toFixed(1)} kB gzip > próg ${BUDZET[k] / 1000} kB – zmniejsz paczkę albo świadomie podnieś próg w scripts/budzet-zasobow.cjs`);
  }
  // Graf importów musi coś znaleźć – inaczej test przechodziłby na pustym pomiarze.
  assert.ok(w.pliki.start > 20 && w.pliki.edytor > 20, JSON.stringify(w.pliki));
});
