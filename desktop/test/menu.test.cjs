const test = require('node:test');
const assert = require('node:assert/strict');
const { szablonMenu, skrotElectrona } = require('../src/menu.cjs');

test('skróty z tabeli skrótów jako skróty Electrona', () => {
  assert.equal(skrotElectrona('Ctrl+Shift+KeyZ'), 'CmdOrCtrl+Shift+Z');
  assert.equal(skrotElectrona('Ctrl+K'), 'CmdOrCtrl+K');
  assert.equal(skrotElectrona('Ctrl+BracketRight'), 'CmdOrCtrl+]');
  assert.equal(skrotElectrona('Ctrl+Digit0'), 'CmdOrCtrl+0');
  assert.equal(skrotElectrona('Ctrl+Alt+KeyV'), 'CmdOrCtrl+Alt+V');
  assert.equal(skrotElectrona('KeyT'), 'T');
  assert.equal(skrotElectrona('F7'), 'F7');
  assert.equal(skrotElectrona('Shift+Slash'), 'Shift+/');
  assert.equal(skrotElectrona('Meta+KeyQ'), undefined);
  assert.equal(skrotElectrona('Ctrl+NumpadAdd'), undefined);
  assert.equal(skrotElectrona(''), undefined);
});

const etykiety = (m) => m.map((x) => x.label);
const menu = (m, nazwa) => m.find((x) => x.label === nazwa)?.submenu || [];

test('menu tylko na macOS', () => {
  assert.equal(szablonMenu({ nazwa: 'Makietka', mac: false }), null);
});

test('przed zalogowaniem: menu systemowe, Pomoc z okienkami, bez pustych menu', () => {
  const m = szablonMenu({ nazwa: 'Makietka', mac: true });
  assert.deepEqual(etykiety(m), ['Makietka', 'Plik', 'Edycja', 'Widok', 'Okno', 'Pomoc']);
  assert.equal(menu(m, 'Makietka').find((p) => p.label === 'Ustawienia konta…').enabled, false);
  assert.deepEqual(etykiety(menu(m, 'Plik')).filter(Boolean), ['Otwórz plik projektu…', 'Zamknij okno']);
  assert.deepEqual(menu(m, 'Edycja').slice(0, 2).map((p) => p.role), ['undo', 'redo'], 'cofanie w polach tekstowych');
  assert.deepEqual(etykiety(menu(m, 'Pomoc')).filter(Boolean), ['Instrukcja', 'Kontakt', 'Polityka prywatności']);
  for (const x of m) {
    assert.notEqual(x.submenu[0].type, 'separator', x.label);
    assert.notEqual(x.submenu[x.submenu.length - 1].type, 'separator', x.label);
  }
});

test('w edytorze: pozycje z rejestru, skrót tylko pokazany, przełączniki i kliknięcie', () => {
  const klikniete = [];
  const okna = [];
  const stan = {
    zalogowany: true,
    akcje: {
      cofnij: { tekst: 'Cofnij', klawisze: 'Ctrl+KeyZ', wylaczone: false },
      'dodaj-tekst': { tekst: 'Tekst', klawisze: 'KeyT', wylaczone: false },
      grupuj: { tekst: 'Grupuj', klawisze: 'Ctrl+KeyG', wylaczone: true },
      siatka: { tekst: 'Siatka', klawisze: 'Ctrl+Quote', wylaczone: false, zaznaczona: true },
      'do-projektow': { tekst: 'Wróć do listy projektów', wylaczone: false },
      __proto__: { tekst: 'x' },
    },
  };
  const m = szablonMenu({ nazwa: 'Makietka', mac: true, stan, akcja: (id) => klikniete.push(id), okno: (n) => okna.push(n) });
  assert.deepEqual(etykiety(m), ['Makietka', 'Plik', 'Edycja', 'Wstaw', 'Obiekt', 'Widok', 'Okno', 'Pomoc']);
  const cofnij = menu(m, 'Edycja')[0];
  assert.deepEqual({ label: cofnij.label, accelerator: cofnij.accelerator, registerAccelerator: cofnij.registerAccelerator }, { label: 'Cofnij', accelerator: 'CmdOrCtrl+Z', registerAccelerator: false });
  assert.equal(menu(m, 'Obiekt')[0].enabled, false);
  const siatka = menu(m, 'Widok').find((p) => p.label === 'Siatka');
  assert.deepEqual([siatka.type, siatka.checked], ['checkbox', true]);
  menu(m, 'Wstaw')[0].click();
  menu(m, 'Plik').find((p) => p.label === 'Wróć do listy projektów').click();
  menu(m, 'Makietka').find((p) => p.label === 'Ustawienia konta…').click();
  menu(m, 'Pomoc')[0].click();
  assert.deepEqual(klikniete, ['dodaj-tekst', 'do-projektow']);
  assert.deepEqual(okna, ['konto', 'instrukcja']);
});
