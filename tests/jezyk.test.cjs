const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

// #219: język interfejsu – polski, angielski, ukraiński; wybór w Ustawieniach (także bez konta, 27.12), zapamiętany po odświeżeniu,
// powrót do polskiego przywraca oryginały, dopisywane później okna też są tłumaczone.
test('język: przełączenie na angielski i ukraiński, zapamiętanie, powrót do polskiego', async (t) => {
  const { strona, bledy } = await otworz(t, { tryb: 'atrapa' });
  await strona.waitForSelector('#ekran-logowania', { state: 'visible' });
  const napis = () => strona.textContent('#pole-email > span');
  assert.equal(await napis(), 'E-mail albo nazwa użytkownika');

  const wybierz = async (kod) => {
    await strona.click('#ekran-logowania [data-akcja="ustawienia"]');
    await strona.waitForFunction(() => document.body.dataset.ekran === 'konto');
    await strona.click(`#wybor-jezyka input[value="${kod}"]`, { force: true });
    await strona.waitForFunction((k) => document.documentElement.lang === k, kod);
    await strona.click('[data-akcja="ustawienia-wroc"]');
    await strona.waitForFunction(() => document.body.dataset.ekran === 'logowanie');
  };
  await strona.click('#ekran-logowania [data-akcja="ustawienia"]');
  await strona.waitForFunction(() => document.body.dataset.ekran === 'konto');
  assert.deepEqual(await strona.$$eval('#wybor-jezyka label', (l) => l.map((x) => [x.querySelector('input').value, x.textContent])), [['pl', 'Polski'], ['en', 'English'], ['uk', 'Українська']]);
  // Bez konta widać tylko „Wygląd i język” i link „Postaw kawę”.
  assert.deepEqual(await strona.$$eval('#ekran-konta .konto-lista a', (a) => a.filter((x) => x.offsetParent).map((x) => x.dataset.sekcja || ('kawa' in x.dataset ? 'kawa' : ''))), ['wyglad', 'kawa']);
  await strona.click('[data-akcja="ustawienia-wroc"]');
  await wybierz('en');
  assert.equal(await napis(), 'Email or username');

  // Komunikat dopisany później też po angielsku.
  await strona.fill('#form-logowania input[name=email]', 'anna@test.pl');
  await strona.fill('#form-logowania input[name=haslo]', 'zle');
  await strona.click('#przycisk-logowania');
  await strona.waitForFunction(() => document.querySelector('#komunikat-logowania').textContent);
  assert.notEqual(await strona.textContent('#komunikat-logowania'), 'Nieprawidłowy e-mail lub hasło.');

  await strona.reload();
  await strona.waitForFunction(() => document.documentElement.lang === 'en' && document.querySelector('#pole-email > span')?.textContent === 'Email or username');

  await wybierz('uk');
  assert.equal(await napis(), 'Ел. пошта або ім’я користувача');

  await wybierz('pl');
  assert.equal(await napis(), 'E-mail albo nazwa użytkownika');
  assert.equal(await strona.textContent('#przycisk-logowania'), 'Zaloguj się');
  assert.deepEqual(bledy, []);
});

test('język: edytor po angielsku – menu, panele i pozycja „Ustawienia” w menu ⋯', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.evaluate(() => localStorage.setItem('makietka-jezyk', 'en'));
  await strona.reload();
  await strona.waitForFunction(() => document.documentElement.lang === 'en');
  await nowyProjekt(strona, 'Language');
  // Motyw i język są w Ustawieniach – w menu ⋯ jedna pozycja.
  assert.equal(await strona.$eval('.menu-wiecej [role="menuitem"][data-akcja="ustawienia"]', (e) => e.textContent.trim()), 'Settings');
  // Polskich słów z interfejsu nie widać w głównych przyciskach paska.
  const polskie = await strona.evaluate(() => [...document.querySelectorAll('button[title]')].filter((b) => b.offsetParent).map((b) => b.title).filter((x) => /[ąęłńóśźż]/i.test(x) && !/Мова|Język:/.test(x)));
  assert.ok(polskie.length < 5, `nieprzetłumaczone podpowiedzi: ${polskie.join(' | ')}`);
  assert.deepEqual(bledy, []);
});

// Zgłoszenie 21.11: nazwy nadane przez użytkownika nie są tłumaczone („Kalendarz 2027” nie staje się „Calendar 2027”),
// a napisy interfejsu obok nich – tak.
test('język: nazwy projektów, sekcji i stron użytkownika zostają bez tłumaczenia', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.evaluate(() => localStorage.setItem('makietka-jezyk', 'en'));
  await strona.reload();
  await strona.waitForFunction(() => document.documentElement.lang === 'en');
  await nowyProjekt(strona, 'Kalendarz 2027');
  await strona.evaluate(async () => {
    const p = window.seriodruk.stan.projekt;
    p.sekcje[0].nazwa = 'Kalendarz';
    await (await import('./js/app/lista-stron.js')).odswiezListe?.();
  });
  await strona.click('[data-akcja="do-projektow"]:visible');
  await strona.waitForSelector('.karta-projektu:not(.szkielet)');
  const karta = await strona.$eval('.karta-projektu .opis strong', (e) => e.textContent);
  assert.equal(karta, 'Kalendarz 2027', 'nazwa projektu na karcie bez tłumaczenia');
  assert.match(await strona.textContent('.projekty-naglowek'), /project/i, 'interfejs dalej po angielsku');
  assert.deepEqual(bledy, []);
});

// #339: napisy index.html mają klucze (data-i18n…), słowniki kluczy są kompletne we wszystkich językach,
// a tekst wpisany przez kod do elementu z kluczem nie jest nadpisywany napisem klucza.
test('język: klucze w index.html – kompletne słowniki, przełączanie w obie strony, treść z kodu nietknięta', async (t) => {
  const fs = require('node:fs');
  const path = require('node:path');
  const wczytaj = (j) => { const s = fs.readFileSync(path.join(__dirname, '..', 'js', 'jezyki', 'klucze', `${j}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
  const pl = wczytaj('pl');
  for (const j of ['en', 'uk']) {
    const sl = wczytaj(j);
    const brak = Object.keys(pl).filter((k) => typeof sl[k] !== 'string' || !sl[k].trim());
    assert.deepEqual(brak, [], `${j}: każdy klucz ma tłumaczenie`);
  }
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const uzyte = [...html.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map((m) => m[1]);
  // Ekrany przeniesione na React biorą napisy z t() w komponentach, więc kluczy w index.html ubywa (było ponad 1000).
  assert.ok(uzyte.length > 150, `napisy z kluczami: ${uzyte.length}`);
  assert.deepEqual(uzyte.filter((k) => pl[k] === undefined), [], 'każdy klucz z index.html jest w słowniku');

  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Klucze');
  const stan = () => strona.evaluate(() => ({
    // napis z kluczem w index.html (menu „⋯” rysuje już React) – zakładka „Strony” panelu edytora
    pdf: document.querySelector('[data-i18n="ekranEdytora.strony"]')?.textContent,
    zmieniony: document.querySelector('#nazwa-projektu')?.getAttribute('aria-label'),
  }));
  const pdfPl = (await stan()).pdf;
  await strona.evaluate(async () => {
    // element z kluczem, któremu kod wpisał własną treść – zostaje
    const el = document.querySelector('[data-i18n]:not(title):not([data-i18n="ekranEdytora.strony"])');
    el.dataset.test = '1';
    el.textContent = 'Treść z kodu 123';
    await (await import('./js/jezyk.js')).ustawJezyk('en', { zapamietaj: false });
  });
  const en = await stan();
  assert.equal(en.pdf, 'Pages', 'napis z kluczem po angielsku');
  assert.equal(await strona.$eval('[data-test="1"]', (e) => e.textContent), 'Treść z kodu 123', 'treść wpisana przez kod nietknięta');
  await strona.evaluate(async () => { await (await import('./js/jezyk.js')).ustawJezyk('uk', { zapamietaj: false }); });
  assert.notEqual((await stan()).pdf, en.pdf, 'przełączenie en → uk');
  await strona.evaluate(async () => { await (await import('./js/jezyk.js')).ustawJezyk('pl', { zapamietaj: false }); });
  assert.equal((await stan()).pdf, pdfPl, 'powrót do polskiego');
  assert.equal(await strona.evaluate(async () => (await import('./js/jezyk.js')).t('ekranStart.wczytywanie')), 'Wczytywanie…', 't(klucz) po polsku');
  assert.deepEqual(bledy, []);
});
