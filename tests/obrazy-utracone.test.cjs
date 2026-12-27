// Obraz, którego plik przepadł (nie ma go ani na urządzeniu, ani na koncie): zostaje w obrazach projektu i na stronach,
// ale świeci na czerwono, ostrzega po otwarciu projektu, w panelu obrazu i w kontroli przed drukiem, a „Wgraj ponownie”
// przywraca go na miejsce z tym samym kadrem. Chwilowy brak sieci to nie utrata – obraz pobiera się przy kolejnej próbie.

const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt, drugieUrzadzenie, zaloguj } = require('./pomoc.cjs');

const zapisano = (strona) => strona.waitForFunction(() => document.querySelector('#stan-zapisu').textContent === 'Zapisano', null, { timeout: 15000 });

async function png(strona, kolor, nazwa, szer, wys) {
  const b64 = await strona.evaluate(([k, w, h]) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = k; ctx.fillRect(0, 0, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, [kolor, szer, wys]);
  return { name: nazwa, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

const obrazyNaPlotnie = (strona) => strona.evaluate(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.type === 'image')
  .map((o) => ({ zasob: o.zasob, nazwa: window.seriodruk.stan.projekt.zasoby[o.zasob]?.nazwa, width: o.width, cropX: o.cropX, scaleX: o.scaleX, zastepczy: o.getSrc().startsWith('data:image/svg') })));
const stany = (strona) => strona.evaluate(async () => {
  const { stanPliku } = await import('./js/zasoby.js');
  const p = window.seriodruk.stan.projekt;
  return Object.fromEntries(Object.entries(p.zasoby).map(([id, z]) => [z.nazwa, stanPliku(p, id)]));
});
const uwagiKontroli = (strona) => strona.evaluate(async () => {
  const { sprawdzProjekt } = await import('./js/kontrola.js');
  return sprawdzProjekt(window.seriodruk.stan.projekt).filter((u) => u.rodzaj === 'obraz_utracony').map((u) => u.opis);
});
const otworzOkno = async (strona) => {
  await strona.click('#przycisk-wiecej');
  await strona.click('[data-akcja="obrazy"]');
  await strona.waitForSelector('#dlg-obrazy[open]');
};
const wpis = (strona, nazwa) => strona.locator('#obrazy-lista li', { has: strona.locator(`.obraz-nazwa:text-is("${nazwa}")`) });
const otworzProjekt = async (strona) => {
  await strona.waitForFunction(() => document.querySelectorAll('#siatka-projektow .karta-projektu:not(.szkielet)').length === 1, null, { timeout: 10000 });
  await strona.click('.karta-projektu .otworz-projekt');
  await strona.waitForFunction(() => window.seriodruk.stan.projekt && window.seriodruk.edytor?.wydruk, null, { timeout: 10000 });
};

test('utracony plik obrazu: czerwony w obrazach projektu, ostrzeżenia, „Wgraj ponownie” z tym samym kadrem; brak sieci to nie utrata', async (t) => {
  const a = await otworz(t);
  await nowyProjekt(a.strona, 'Zgubione');
  // Dwa obrazy na stronie; pierwszy przycięty do prawej połowy.
  const [p1] = await Promise.all([a.strona.waitForEvent('filechooser'), a.strona.click('[data-akcja="dodaj-obraz"]')]);
  await p1.setFiles(await png(a.strona, '#d00', 'czerwony.png', 8, 4));
  await a.strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.type === 'image').length === 1);
  await a.strona.click('[data-akcja="dodaj-obraz"]');
  await a.strona.waitForSelector('#dlg-zrodlo-obrazu[open]');
  const [p2] = await Promise.all([a.strona.waitForEvent('filechooser'), a.strona.click('#zrodlo-urzadzenie')]);
  await p2.setFiles(await png(a.strona, '#00d', 'niebieski.png', 6, 6));
  await a.strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.type === 'image').length === 2);
  await a.strona.evaluate(() => {
    const e = window.seriodruk.edytor;
    const o = e.canvas.getObjects().find((x) => x.type === 'image' && window.seriodruk.stan.projekt.zasoby[x.zasob].nazwa === 'czerwony.png');
    o.set({ cropX: 4, width: 4, scaleX: 5, scaleY: 5 });
    o.setCoords();
    e.zatwierdz();
  });
  await zapisano(a.strona);
  await a.strona.waitForFunction(() => Object.values(window.seriodruk.stan.projekt.zasoby).every((z) => z.sciezka), null, { timeout: 10000 });
  await zapisano(a.strona);
  assert.equal([...a.baza.pliki.keys()].filter((k) => k.startsWith('zasoby/')).length, 2);

  // Drugie urządzenie bez sieci do plików: obrazy „niepobrane” – bez czerwieni i bez ostrzeżenia o utracie.
  const b = await drugieUrzadzenie(a);
  await zaloguj(b.strona, a.baza);
  const odetnij = (r) => r.abort('internetdisconnected');
  await b.kontekst.route(/\/pliki\/[^_]/, odetnij);
  await otworzProjekt(b.strona);
  assert.deepEqual(await stany(b.strona), { 'czerwony.png': 'niepobrany', 'niebieski.png': 'niepobrany' });
  assert.ok(!/stracił|straciły/.test(await b.strona.textContent('#powiadomienie')));
  assert.deepEqual(await uwagiKontroli(b.strona), []);
  await otworzOkno(b.strona);
  assert.equal(await b.strona.locator('#obrazy-lista li.utracony').count(), 0);
  assert.equal(await b.strona.locator('#obrazy-lista li.niepobrany').count(), 2);
  assert.match(await b.strona.textContent('#obrazy-utracone-opis'), /nie udało się pobrać z konta/);
  // Sieć wraca: „Spróbuj ponownie” pobiera pliki, płótno pokazuje prawdziwe obrazy.
  await b.kontekst.unroute(/\/pliki\/[^_]/, odetnij);
  await b.strona.click('#obrazy-ponow-pobieranie');
  await b.strona.waitForFunction(() => !document.querySelector('#obrazy-lista li.niepobrany'), null, { timeout: 10000 });
  assert.ok(await b.strona.isHidden('#obrazy-utracone'));
  await b.strona.click('#obrazy-zamknij');
  await b.strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.type === 'image').every((o) => !o.getSrc().startsWith('data:image/svg')), null, { timeout: 10000 });

  // Pliki przepadają: nie ma ich na koncie ani na tym urządzeniu.
  for (const k of [...a.baza.pliki.keys()]) if (k.startsWith('zasoby/')) a.baza.pliki.delete(k);
  await b.strona.evaluate(async () => {
    const { usunPlikZasobu } = await import('./js/zasoby.js');
    const p = window.seriodruk.stan.projekt;
    for (const id of Object.keys(p.zasoby)) await usunPlikZasobu(p, id);
  });
  await b.strona.reload(); // adres prowadzi prosto do projektu
  await b.strona.waitForFunction(() => window.seriodruk?.stan?.projekt && window.seriodruk.edytor?.wydruk, null, { timeout: 15000 });
  assert.deepEqual(await stany(b.strona), { 'czerwony.png': 'utracony', 'niebieski.png': 'utracony' });
  await b.strona.waitForFunction(() => /2 obrazy straciły plik/.test(document.querySelector('#powiadomienie').textContent));
  // Na stronie: oba elementy zostają (znak zastępczy), z tym samym kadrem.
  let plotno = await obrazyNaPlotnie(b.strona);
  assert.equal(plotno.length, 2);
  assert.ok(plotno.every((o) => o.zastepczy));
  const czerwonyPrzed = plotno.find((o) => o.nazwa === 'czerwony.png');
  assert.deepEqual([czerwonyPrzed.cropX, czerwonyPrzed.width, czerwonyPrzed.scaleX], [4, 4, 5]);
  const uwagi = await uwagiKontroli(b.strona);
  assert.equal(uwagi.length, 2);
  assert.match(uwagi.join(' | '), /Plik obrazu „czerwony.png” przepadł/);
  // Panel zaznaczonego obrazu ostrzega i ma „Wgraj ponownie”.
  await b.strona.evaluate((id) => { const e = window.seriodruk.edytor; e.zaznacz(e.canvas.getObjects().find((o) => o.zasob === id).id); }, czerwonyPrzed.zasob);
  await b.strona.waitForSelector('#wlasciwosci .wskazowka.obraz-utracony');
  assert.ok(await b.strona.locator('#wlasciwosci .akcje-obrazu button', { hasText: 'Wgraj ponownie' }).count());

  // Okno obrazów: oba czerwone, z przyciskiem „Wgraj ponownie…”.
  await otworzOkno(b.strona);
  assert.equal(await b.strona.locator('#obrazy-lista li.utracony').count(), 2);
  assert.match(await wpis(b.strona, 'czerwony.png').textContent(), /Plik utracony/);
  assert.match(await b.strona.textContent('#obrazy-utracone-opis'), /2 obrazy straciły plik/);
  const tlo = await wpis(b.strona, 'czerwony.png').evaluate((li) => getComputedStyle(li).backgroundColor);
  assert.notEqual(tlo, 'rgba(0, 0, 0, 0)');
  // Ponowne wgranie w dwa razy większej rozdzielczości: na stronie ten sam wycinek w tym samym rozmiarze.
  const [p3] = await Promise.all([b.strona.waitForEvent('filechooser'), wpis(b.strona, 'czerwony.png').locator('[data-rola="przywroc"]').click()]);
  await p3.setFiles(await png(b.strona, '#d00', 'zdjecie-z-dysku.png', 16, 8));
  await b.strona.waitForFunction(() => /Przywrócono 1 obraz \(„czerwony.png”\)/.test(document.querySelector('#powiadomienie').textContent));
  assert.equal(await b.strona.locator('#obrazy-lista li.utracony').count(), 1);
  // Drugi – „Wgraj brakujące…”: plik dopasowany po nazwie; plik spoza projektu tylko w komunikacie.
  await b.strona.setInputFiles('#pliki-brakujace', [await png(b.strona, '#00d', 'niebieski.png', 6, 6), await png(b.strona, '#0a0', 'obcy.png', 3, 3)]);
  await b.strona.waitForFunction(() => /Przywrócono 1 obraz.*1 plik nie pasuje/.test(document.querySelector('#powiadomienie').textContent));
  assert.equal(await b.strona.locator('#obrazy-lista li.utracony').count(), 0);
  assert.ok(await b.strona.isHidden('#obrazy-utracone'));
  assert.deepEqual((await b.strona.locator('#obrazy-lista .obraz-nazwa').allTextContents()).sort(), ['czerwony.png', 'niebieski.png']);
  await b.strona.click('#obrazy-zamknij');

  plotno = await obrazyNaPlotnie(b.strona);
  assert.ok(plotno.every((o) => !o.zastepczy));
  const czerwonyPo = plotno.find((o) => o.nazwa === 'czerwony.png');
  assert.notEqual(czerwonyPo.zasob, czerwonyPrzed.zasob);
  assert.deepEqual([czerwonyPo.cropX, czerwonyPo.width, czerwonyPo.scaleX], [8, 8, 2.5]);
  assert.deepEqual(await uwagiKontroli(b.strona), []);
  await zapisano(b.strona);
  await b.strona.waitForFunction(() => Object.values(window.seriodruk.stan.projekt.zasoby).every((z) => z.sciezka), null, { timeout: 10000 });
  assert.equal([...a.baza.pliki.keys()].filter((k) => k.startsWith('zasoby/')).length, 2, 'przywrócone pliki są znów na koncie');
  assert.deepEqual([a.bledy, b.bledy], [[], []]);
});
