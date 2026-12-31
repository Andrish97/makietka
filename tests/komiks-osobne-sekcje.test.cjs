// Sekcja komiksu = osobny komiks (Andrzej 31.12): każda sekcja „Komiks” ma własny scenariusz, ujęcia, ich obrazy
// i ułożenie dymków; karty są wspólne. Przejście do strony innej sekcji przełącza komiks, powrót przywraca poprzedni.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

test('dwie sekcje komiksu: osobne scenariusze, ujęcia i stan, wspólne karty', async (t) => {
  const { strona, bledy } = await otworz(t);
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Dwa komiksy');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Dwa komiksy', null, { timeout: 15000 });
  const przejdz = (sekcja) => strona.evaluate(async (s) => {
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === s));
    await new Promise((ok) => setTimeout(ok, 300));
  }, sekcja);
  const stanKomiksu = () => strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    return { aktywny: K.aktywnyKomiks(p)?.id, scenariusz: K.scenariuszProjektu(p)?.id || null, ujec: K.listaUjec(p).length, obrazow: K.listaUjec(p).filter((u) => K.obrazUjecia(p, u.strona, u.kadr)).length, kolejnosc: p.komiks_kadry?.kolejnosc || null, stron: K.stronyKomiksu(p).length };
  });
  const pierwsza = await strona.evaluate(() => window.seriodruk.stan.projekt.sekcje.find((s) => s.typ === 'komiks').id);
  await przejdz(pierwsza);
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
  // obraz pierwszego ujęcia pierwszego komiksu i zmieniona kolejność ujęć
  const a = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const u = K.listaUjec(p);
    const blob = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==')).blob();
    const { przyjmijPlik } = await import('./js/obrazy-projektu.js').catch(() => ({}));
    if (przyjmijPlik) { const r = await przyjmijPlik(p, blob, 'kadr.png'); p.zasoby[r.id].ujecie = K.ujecieZasobu(u[0].strona, u[0].kadr); }
    K.ustawKolejnosc(u.map((x) => x.ref).reverse());
    return { ujec: u.length };
  });
  const s1 = await stanKomiksu();
  assert.equal(s1.aktywny, pierwsza);
  assert.ok(s1.scenariusz && s1.ujec === a.ujec && s1.ujec > 0 && s1.obrazow === 1 && s1.kolejnosc, JSON.stringify(s1));
  // druga sekcja komiksu z jedną stroną
  const druga = await strona.evaluate(async () => {
    const { nowaStrona } = await import('./js/projekt.js');
    const p = window.seriodruk.stan.projekt;
    const wzor = p.sekcje.find((s) => s.typ === 'komiks');
    const sek = { ...JSON.parse(JSON.stringify(wzor)), id: 'sek_czesc2', nazwa: 'Część 2' };
    delete sek.komiks_scenariusz;
    p.sekcje.push(sek);
    p.strony.push(nowaStrona('Strona 1', sek.id));
    return sek.id;
  });
  await przejdz(druga);
  const s2 = await stanKomiksu();
  assert.equal(s2.aktywny, druga);
  assert.equal(s2.scenariusz, null, 'nowy komiks bez scenariusza');
  assert.equal(s2.ujec, 0);
  assert.equal(s2.kolejnosc, null, 'kolejność ujęć pierwszego komiksu nie przechodzi');
  assert.equal(s2.stron, 1, 'strony tylko tej sekcji');
  // własny scenariusz drugiego komiksu
  const tb2 = await strona.evaluate(async () => (await (await import('./js/app/komiks-narzedzia.js')).otworzScenariusz({ bezOkna: true })).id);
  const s2b = await stanKomiksu();
  assert.equal(s2b.scenariusz, tb2);
  assert.notEqual(tb2, s1.scenariusz);
  assert.equal(s2b.obrazow, 0, 'obraz ujęcia 1/1 pierwszego komiksu nie należy do drugiego');
  // karty wspólne
  const karty = await strona.evaluate(async () => (await import('./js/postacie.js')).karty(window.seriodruk.stan.projekt, 'postacie').length);
  assert.ok(karty > 0, 'karty projektu widać w drugim komiksie');
  // powrót – pierwszy komiks jak był
  await przejdz(pierwsza);
  const s3 = await stanKomiksu();
  assert.equal(s3.scenariusz, s1.scenariusz);
  assert.equal(s3.ujec, s1.ujec);
  assert.equal(s3.obrazow, s1.obrazow);
  assert.deepEqual(s3.kolejnosc, s1.kolejnosc);
  assert.deepEqual(bledy, []);
});
