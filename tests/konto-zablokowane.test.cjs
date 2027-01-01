// Egzekwowanie regulaminu (migracja 20261231230000_egzekwowanie_regulaminu.sql): konto zablokowane w panelu
// administratora nie loguje się – aplikacja mówi to po ludzku i podaje adres kontaktowy. Polityka prywatności
// wstawia dane usługodawcy z bazy (js/uslugodawca.js), a bez danych zostaje tekst zastępczy.

const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

test('konto zablokowane: logowanie z komunikatem, dane usługodawcy w polityce prywatności', async (t) => {
  const { strona, baza, bledy, adres } = await otworz(t, { tryb: 'atrapa' });
  baza.konta[0].zablokowane = { powod: 'spam', od: new Date().toISOString() };
  await strona.fill('#form-logowania input[name=email]', baza.konta[0].email);
  await strona.fill('#form-logowania input[name=haslo]', baza.konta[0].haslo);
  await strona.click('#przycisk-logowania');
  await strona.waitForFunction(() => document.querySelector('#komunikat-logowania').textContent);
  assert.equal(await strona.textContent('#komunikat-logowania'), 'To konto jest zablokowane. Jeśli uważasz, że to pomyłka, napisz na kontakt@makietka.app.');

  await strona.goto(`${adres}prywatnosc.html`);
  await strona.waitForLoadState('networkidle');
  assert.equal(await strona.textContent('[data-uslugodawca]'), 'operator serwisu Makietka', 'bez danych – tekst zastępczy');
  baza.uslugodawca = { nazwa: 'Jan Kowalski', adres: 'ul. Prosta 1, 00-001 Warszawa' };
  await strona.reload();
  await strona.waitForFunction(() => document.querySelector('[data-uslugodawca]').textContent.startsWith('Jan'));
  assert.equal(await strona.textContent('[data-uslugodawca]'), 'Jan Kowalski', 'polityka: samo imię i nazwisko, adres w regulaminie');
  await strona.goto(`${adres}regulamin.html`);
  await strona.waitForFunction(() => document.querySelector('[data-uslugodawca]').textContent.startsWith('Jan'));
  assert.equal(await strona.textContent('[data-uslugodawca]'), 'Jan Kowalski, ul. Prosta 1, 00-001 Warszawa');
  assert.equal(await strona.locator('[data-uslugodawca].uzupelnij').count(), 0, 'bez żółtego wyróżnienia');
  assert.deepEqual(bledy, []);
});
