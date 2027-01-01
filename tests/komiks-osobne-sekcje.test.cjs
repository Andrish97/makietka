// Sekcja komiksu = osobny komiks (Andrzej 31.12): każda sekcja „Komiks” ma własny scenariusz, ujęcia, ich obrazy
// i ułożenie dymków; karty są wspólne. Przejście do strony innej sekcji przełącza komiks, powrót przywraca poprzedni.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { otworz } = require('./pomoc.cjs');

const ZRZUTY = process.env.ZRZUTY_KOMIKSU;

async function nowyKomiks(strona, nazwa) {
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', nazwa);
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction((n) => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === n, nazwa, { timeout: 15000 });
}

test('dwie sekcje komiksu: osobne scenariusze, ujęcia i stan, wspólne karty', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona, 'Dwa komiksy');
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

test('nowa część historii: nowa sekcja komiksu z okna i nowy projekt z wybranymi kartami', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona, 'Przygody');
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
  const przed = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { karty } = await import('./js/postacie.js');
    const p = window.seriodruk.stan.projekt;
    return { id: p.id, ujec: K.listaUjec(p).length, miejsca: karty(p, 'miejsca').map((k) => k.nazwa), postacie: karty(p, 'postacie').length, komiksow: K.sekcjeKomiksu(p).length };
  });
  assert.ok(przed.ujec > 0 && przed.miejsca.length > 0);
  // 1. nowa sekcja w tym projekcie
  await strona.locator('[data-akcja-widoku="nowa-czesc"]').click();
  const okno = strona.locator('#dlg-nowa-czesc');
  await okno.waitFor();
  assert.equal(await okno.locator('input[name="nazwa-czesci"]').inputValue(), 'Część 2');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'nowa-czesc-sekcja.png') });
  await okno.locator('[data-akcja-czesci="utworz"]').click();
  await okno.waitFor({ state: 'detached' });
  await strona.waitForFunction(() => import('./js/app/komiks-narzedzia.js').then((K) => K.aktywnyKomiks(window.seriodruk.stan.projekt)?.nazwa === 'Część 2'));
  const sek = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    return { komiksow: K.sekcjeKomiksu(p).length, ujec: K.listaUjec(p).length, scenariusz: K.scenariuszProjektu(p), biezaca: p.sekcje.find((s) => s.id === p.strony[window.seriodruk.stan.indeks].sekcja)?.nazwa };
  });
  assert.deepEqual(sek, { komiksow: przed.komiksow + 1, ujec: 0, scenariusz: null, biezaca: 'Część 2' });
  // łącznik AI i czat: parametr komiks (nazwa albo id sekcji) wybiera komiks, w którym działają narzędzia
  const wybor = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { wykonajLokalne, wybierzKomiks } = await import('./js/app/czat-narzedzia-lokalne.js');
    const p = window.seriodruk.stan.projekt;
    const biezaca = () => p.sekcje.find((s) => s.id === p.strony[window.seriodruk.stan.indeks].sekcja)?.nazwa;
    const pierwszy = K.sekcjeKomiksu(p)[0];
    const koszt = await wykonajLokalne('szacuj_koszt', { komiks: pierwszy.nazwa.toUpperCase(), strona: 1 }, {});
    const poNazwie = { aktywny: K.aktywnyKomiks(p)?.id === pierwszy.id, biezaca: biezaca(), ujec: K.listaUjec(p).length, koszt };
    await wybierzKomiks(K.sekcjeKomiksu(p)[1].id);
    const poId = { aktywny: K.aktywnyKomiks(p)?.nazwa, biezaca: biezaca() };
    let blad = '';
    try { await wybierzKomiks('Nie ma takiego'); } catch (e) { blad = e.message; }
    return { poNazwie, poId, blad, pierwszy: pierwszy.nazwa };
  });
  assert.equal(wybor.poNazwie.aktywny, true, 'komiks po nazwie (bez względu na wielkość liter)');
  assert.equal(wybor.poNazwie.biezaca, wybor.pierwszy);
  assert.ok(wybor.poNazwie.ujec > 0, 'ujęcia pierwszego komiksu');
  assert.match(wybor.poNazwie.koszt, /^Strona 1: \d+ kadrów/);
  assert.deepEqual(wybor.poId, { aktywny: 'Część 2', biezaca: 'Część 2' });
  assert.match(wybor.blad, /Nie ma komiksu „Nie ma takiego”\. Komiksy w projekcie: .*Część 2/);
  // 2. nowy projekt bez pierwszego miejsca
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => import('./js/app/komiks-narzedzia.js').then((K) => K.listaUjec(window.seriodruk.stan.projekt).length > 0));
  await strona.locator('[data-akcja-widoku="nowa-czesc"]').click();
  await okno.waitFor();
  await okno.locator('input[name="gdzie-czesci"][value="projekt"]').check();
  await okno.locator(`input[name="zostaw-miejsca"][value="${przed.miejsca[0]}"]`).uncheck();
  await okno.locator('input[name="nazwa-czesci"]').fill('Przygody 2');
  assert.equal(await okno.locator(`input[name="zostaw-miejsca"][value="${przed.miejsca[0]}"]`).isChecked(), false);
  if (ZRZUTY) { await strona.waitForTimeout(400); await strona.screenshot({ path: path.join(ZRZUTY, 'nowa-czesc-projekt.png') }); }
  await okno.locator('[data-akcja-czesci="utworz"]').click();
  await strona.waitForFunction(() => window.seriodruk.stan.projekt?.nazwa === 'Przygody 2', null, { timeout: 15000 });
  const po = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { karty } = await import('./js/postacie.js');
    const p = window.seriodruk.stan.projekt;
    return { id: p.id, miejsca: karty(p, 'miejsca').map((k) => k.nazwa), postacie: karty(p, 'postacie').length, komiksow: K.sekcjeKomiksu(p).length, scenariusz: K.scenariuszProjektu(p), ujec: K.listaUjec(p).length, obrazyUjec: Object.values(p.zasoby || {}).filter((z) => z.ujecie || z.bazowe).length, stronKomiksu: K.stronyKomiksu(p).length };
  });
  assert.notEqual(po.id, przed.id);
  assert.deepEqual(po.miejsca, przed.miejsca.slice(1), 'odznaczone miejsce nie przechodzi');
  assert.equal(po.postacie, przed.postacie, 'postacie przechodzą');
  assert.equal(po.komiksow, 1);
  assert.equal(po.scenariusz, null, 'bez scenariusza');
  assert.equal(po.ujec, 0);
  assert.equal(po.obrazyUjec, 0);
  assert.equal(po.stronKomiksu, 1);
  assert.deepEqual(bledy, []);
});

test('stary projekt z komiksem na dwie sekcje zostaje jednym komiksem; nowa część obok jest osobna', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona, 'Stary');
  // stary zapis: druga sekcja komiksu z dalszymi stronami tego samego komiksu, obrazy ujęć bez sekcji
  const przed = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const { nowaStrona } = await import('./js/projekt.js');
    const { przyjmijPlik } = await import('./js/obrazy-projektu.js');
    const p = window.seriodruk.stan.projekt;
    const wzor = p.sekcje.find((s) => s.typ === 'komiks');
    const sek = { ...JSON.parse(JSON.stringify(wzor)), id: 'sek_dalej', nazwa: 'Dalej' };
    const ostatnia = p.strony.reduce((n, st, i) => (st.sekcja === wzor.id ? i : n), 0);
    p.sekcje.splice(p.sekcje.indexOf(wzor) + 1, 0, sek);
    p.strony.splice(ostatnia + 1, 0, nowaStrona('Strona X', sek.id));
    delete p.komiks_razem; delete p.komiks_aktywny; delete wzor.komiks_scenariusz;
    const u = K.listaUjec(p).at(-1);
    const blob = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==')).blob();
    const r = await przyjmijPlik(p, blob, 'stary.png');
    p.zasoby[r.id].ujecie = { strona: u.strona, kadr: u.kadr };
    return { stron: K.stronyKomiksu(p).length, ujec: K.listaUjec(p).length, ref: u.ref };
  });
  const stan = () => strona.evaluate(async (ref) => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const [s1, k1] = ref.split('/').map(Number);
    return { razem: p.komiks_razem, stron: K.stronyKomiksu(p).length, ujec: K.listaUjec(p).length, obraz: Boolean(K.obrazUjecia(p, s1, k1)), aktywny: K.aktywnyKomiks(p)?.nazwa };
  }, przed.ref);
  // strona drugiej sekcji – nadal ten sam komiks
  await strona.evaluate(async () => { const x = window.seriodruk.stan.projekt; await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === 'sek_dalej')); await new Promise((ok) => setTimeout(ok, 300)); });
  const s1 = await stan();
  assert.equal(s1.razem, true);
  assert.equal(s1.stron, przed.stron, 'strony obu sekcji');
  assert.ok(await strona.evaluate(async () => (await import('./js/app/komiks-narzedzia.js')).stronyKomiksu(window.seriodruk.stan.projekt).some((st) => st.sekcja === 'sek_dalej')));
  assert.equal(s1.ujec, przed.ujec);
  assert.ok(s1.obraz, 'stary obraz ujęcia zostaje');
  // nowa część – osobny komiks za obiema sekcjami
  const nowa = await strona.evaluate(async () => {
    const C = await import('./js/app/komiks-nowa-czesc.js');
    const { indeks } = C.nowaCzescWSekcji({ nazwa: 'Część nowa' });
    const p = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(indeks);
    await new Promise((ok) => setTimeout(ok, 300));
    return { po: p.sekcje.map((s) => s.id).indexOf(p.strony[indeks].sekcja) > p.sekcje.map((s) => s.id).indexOf('sek_dalej') };
  });
  assert.ok(nowa.po, 'nowa sekcja za starym komiksem');
  const s2 = await stan();
  assert.equal(s2.aktywny, 'Część nowa');
  assert.equal(s2.ujec, 0);
  assert.equal(s2.stron, 1);
  await strona.evaluate(async () => { const x = window.seriodruk.stan.projekt; await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === 'sek_dalej')); await new Promise((ok) => setTimeout(ok, 300)); });
  const s3 = await stan();
  assert.deepEqual({ stron: s3.stron, ujec: s3.ujec, obraz: s3.obraz }, { stron: s1.stron, ujec: s1.ujec, obraz: true });
  assert.deepEqual(bledy, []);
});
