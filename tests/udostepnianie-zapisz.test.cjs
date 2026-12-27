// Okno linków podglądu: jedno „Zapisz zmiany” w stopce (zapisuje tylko zmienione części), a wyjście z okna albo
// przejście do innego linku z niezapisanymi zmianami pyta, czy je porzucić.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

test('linki podglądu: „Zapisz zmiany” w stopce i pytanie przy wyjściu bez zapisu', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'atrapa' });
  await strona.fill('#form-logowania input[name=email]', 'anna@test.pl');
  await strona.fill('#form-logowania input[name=haslo]', 'Dobre#Haslo1');
  await strona.click('#przycisk-logowania');
  await strona.waitForFunction(() => document.body.dataset.ekran === 'projekty' && [...document.querySelectorAll('.karta-projektu:not(.szkielet), #pusto-projekty')].some((e) => e.offsetParent));
  await nowyProjekt(strona, 'Zapis linku');
  await strona.click('[data-akcja="dodaj-tekst"]');
  await strona.click('[data-akcja="podglad"]');
  await strona.waitForFunction(() => document.body.dataset.ekran === 'podglad');
  await strona.click('[data-akcja="udostepnij"]');
  await strona.fill('#udostepnij-nazwa', 'Klient');
  await strona.click('#udostepnij-utworz');
  await strona.waitForFunction(() => document.querySelector('#udostepnij-komunikat.sukces') && !document.querySelector('#udostepnij-utworz').disabled, null, { timeout: 30000 });

  // Istniejący link: jeden przycisk zapisu, bez zmian nieaktywny; osobnych „Zapisz …” w sekcjach nie ma.
  assert.ok(await strona.isVisible('#udostepnij-zapisz'));
  assert.ok(await strona.isDisabled('#udostepnij-zapisz'));
  assert.deepEqual(await strona.$$eval('#dlg-udostepnij button', (b) => b.filter((x) => x.offsetParent && /^Zapisz/.test(x.textContent.trim())).map((x) => x.id)), ['udostepnij-zapisz']);
  assert.equal(await strona.evaluate(() => document.querySelector('#udostepnij-zapisz').closest('.przyciski-dialogu') === document.querySelector('#dlg-udostepnij .formularz').lastElementChild), true);

  // Zmiana nazwy i znaku wodnego, potem Esc: pytanie; „Wróć do ustawień” zostawia okno i zmiany.
  await strona.fill('#udostepnij-nazwa', 'Klient – druk');
  await strona.check('#udostepnij-znak-wl');
  assert.ok(await strona.isEnabled('#udostepnij-zapisz'));
  await strona.keyboard.press('Escape');
  await strona.waitForSelector('#dlg-potwierdz[open]');
  await strona.click('#potwierdz-nie');
  assert.ok(await strona.isVisible('#dlg-udostepnij'));
  assert.equal(await strona.inputValue('#udostepnij-nazwa'), 'Klient – druk');

  // Zapis: obie części naraz, przycisk znów nieaktywny, okno zamyka się bez pytania.
  await strona.click('#udostepnij-zapisz');
  await strona.waitForFunction(() => window.seriodruk.stan.projekt.udostepnienia[0].znak_wodny && document.querySelector('#udostepnij-komunikat.sukces') && document.querySelector('#udostepnij-zapisz').disabled, null, { timeout: 30000 });
  await strona.waitForTimeout(300);
  assert.equal(await strona.evaluate(() => window.seriodruk.stan.projekt.udostepnienia[0].nazwa), 'Klient – druk');
  await strona.keyboard.press('Escape');
  await strona.waitForSelector('#dlg-udostepnij', { state: 'hidden' });
  assert.equal(await strona.isVisible('#dlg-potwierdz'), false);

  // Znowu zmiana i zamknięcie „×”: „Porzuć zmiany” zamyka okno, nic się nie zapisuje.
  await strona.click('[data-akcja="udostepnij"]');
  await strona.fill('#udostepnij-nazwa', 'Inna nazwa');
  await strona.click('[data-akcja="udostepnij-zamknij"]');
  await strona.waitForSelector('#dlg-potwierdz[open]');
  await strona.click('#potwierdz-tak');
  await strona.waitForSelector('#dlg-udostepnij', { state: 'hidden' });
  assert.equal(await strona.evaluate(() => window.seriodruk.stan.projekt.udostepnienia[0].nazwa), 'Klient – druk');
  assert.deepEqual(bledy, []);
});
