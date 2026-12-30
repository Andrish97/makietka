// Ekran logowania w React (interfejs/src/ekrany/Logowanie.tsx, stan w js/konto.js): każdy tryb w czterech
// rozmiarach okna – nic poza oknem, nic przycięte ani nachodzące (warunek Andrzeja przy przejściu na React);
// zmiana języka bez przeładowania. Działanie logowania i rejestracji sprawdza tests/konto.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

const konto = (strona, fn, ...arg) => strona.evaluate(([f, a]) => import('./js/app/logowanie.js').then((m) => m.konto[f](...a)), [fn, arg]);

test('ekran logowania (React): wszystkie tryby bez rozjeżdżania w 4 rozmiarach okna', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'atrapa' });
  await strona.waitForSelector('#karta-logowania[data-react="logowanie"] #form-logowania', { state: 'visible' });
  const tryby = [
    ['logowanie', () => konto(strona, 'ustawTryb', 'logowanie')],
    ['rejestracja', async () => { await konto(strona, 'ustawTryb', 'rejestracja'); await strona.fill('#form-logowania input[name=nazwa]', 'ola.kowalska'); await strona.fill('#form-logowania input[name=haslo]', 'abc'); }],
    ['reset', () => konto(strona, 'ustawTryb', 'reset')],
    ['nowe hasło', () => konto(strona, 'ustawTryb', 'nowe-haslo')],
    ['wysłano', () => konto(strona, 'pokazWyslano', 'rejestracja', 'bardzo.dlugi.adres.poczty@przyklad-domeny.pl')],
    ['komunikat', async () => { await konto(strona, 'ustawTryb', 'logowanie'); await konto(strona, 'komunikat', 'Nie można połączyć się z serwerem. Sprawdź połączenie z internetem i spróbuj ponownie.'); }],
  ];
  const problemy = [];
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    for (const [nazwa, ustaw] of tryby) {
      await ustaw();
      await strona.waitForTimeout(50);
      for (const p of await sprawdzUklad(strona, '#ekran-logowania')) problemy.push(`${r.nazwa}, ${nazwa}: ${p}`);
      // Górny pas: logo i przyciski w jednej linii (środki na tej samej wysokości), logo widoczne w każdym rozmiarze.
      const linia = await strona.evaluate(() => [...document.querySelectorAll('.logowanie-akcje > .marka, .logowanie-akcje > .przycisk-ikona:not([hidden])')]
        .map((el) => { const b = el.getBoundingClientRect(); return b.width ? Math.round(b.top + b.height / 2) : null; }));
      if (linia.includes(null) || new Set(linia).size !== 1) problemy.push(`${r.nazwa}, ${nazwa}: logo i przyciski nie w jednej linii (${linia})`);
    }
  }
  assert.deepEqual(problemy, []);
  assert.deepEqual(bledy, []);
});

test('ekran logowania (React): tryby, zasady hasła, oczko i zmiana języka', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'atrapa' });
  await strona.waitForSelector('#form-logowania', { state: 'visible' });
  assert.equal(await strona.textContent('#przycisk-logowania'), 'Zaloguj się');
  await strona.click('#link-reset');
  assert.equal(await strona.textContent('#tytul-logowania'), 'Nie pamiętasz hasła?');
  assert.equal(await strona.locator('#pole-haslo').count(), 0, 'reset bez pola hasła');
  await strona.click('#link-logowanie');
  await strona.click('#tryb-logowania label:has-text("Nowe konto")');
  await strona.fill('#form-logowania input[name=haslo]', 'Dobre#Haslo1');
  assert.equal(await strona.locator('#zasady-hasla li.spelniona').count(), 5);
  await strona.click('#pole-haslo .pokaz-haslo');
  assert.equal(await strona.getAttribute('#form-logowania input[name=haslo]', 'type'), 'text');
  await strona.click('#pole-haslo .pokaz-haslo');
  assert.equal(await strona.getAttribute('#form-logowania input[name=haslo]', 'type'), 'password');
  // Zmiana trybu czyści hasła.
  await strona.click('#tryb-logowania label:has-text("Logowanie")');
  assert.equal(await strona.inputValue('#form-logowania input[name=haslo]'), '');
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('en')));
  await strona.waitForFunction(() => document.querySelector('#przycisk-logowania').textContent === 'Sign in');
  await strona.evaluate(() => import('./js/jezyk.js').then((m) => m.ustawJezyk('pl')));
  await strona.waitForFunction(() => document.querySelector('#przycisk-logowania').textContent === 'Zaloguj się');
  assert.deepEqual(bledy, []);
});
