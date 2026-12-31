// Rysunek z łącznika prosto do karty (Andrzej 31.12): „postacie:Ala” → komórka obrazu w tabeli kart.
const test = require('node:test');
const assert = require('node:assert');

test('komorkaKarty znajduje tabelę, wiersz i kolumnę obrazu karty', async () => {
  const { komorkaKarty } = await import('../js/postacie.js');
  const p = { tabele: [
    { id: 't_p', nazwa: 'Postacie', kolumny: ['imię', 'wygląd', 'obraz', 'twarz'], wiersze: [['Olek', 'chłopiec', '', ''], ['Ala', 'dziewczynka', '', '']] },
    { id: 't_m', nazwa: 'Miejsca', kolumny: ['miejsce', 'opis', 'obraz'], wiersze: [['Park z fontanną', 'zielony', '']] },
  ] };
  assert.deepStrictEqual(komorkaKarty(p, 'postacie: ala'), { tabela: 't_p', wiersz: 1, kolumna: 'obraz', nazwa: 'Ala' });
  assert.deepStrictEqual(komorkaKarty(p, 'postacie:Ala', 'twarz'), { tabela: 't_p', wiersz: 1, kolumna: 'twarz', nazwa: 'Ala' });
  assert.strictEqual(komorkaKarty(p, 'miejsca:Park z fontanną').tabela, 't_m');
  assert.throws(() => komorkaKarty(p, 'postacie:Zosia'), /Olek, Ala/);
  assert.throws(() => komorkaKarty(p, 'rekwizyty:Latawiec'), /brak/);
  assert.throws(() => komorkaKarty(p, 'Ala'), /postacie:<imię>/);
  assert.throws(() => komorkaKarty(p, 'miejsca:Park z fontanną', 'twarz') && komorkaKarty({ tabele: [{ id: 'x', nazwa: 'M', kolumny: ['miejsce', 'opis'], wiersze: [['A', 'b']] }] }, 'miejsca:A'), /kolumny „obraz”/);
});
