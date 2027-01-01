// Wygląd kadrów (#445): ramki (jak dotąd), bez marginesów – tylko przerwy, slajdy (bez przerw, 1–2 ujęcia), układ
// przez całą rozkładówkę (kadry przez grzbiet) i scenariusz z AI z limitem 2 ujęć na slajd.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

const kadry = (strona) => strona.evaluate(() => {
  const e = window.seriodruk.edytor;
  const x0 = e.strony[0].x;
  return e.canvas.getObjects().filter((o) => o.kadr_nr).map((o) => {
    const r = o.getBoundingRect();
    return { nr: o.kadr_nr, x: Math.round((r.left - x0) * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, obrys: o.strokeWidth };
  }).sort((a, b) => a.x - b.x || a.y - b.y);
});

test('wygląd kadrów (moduł): obszar, przerwa, styl; scenariusz z AI dla slajdów', async () => {
  const k = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'kadry.js')).href);
  const wM = { x: 10, y: 10, w: 190, h: 277 };
  assert.deepEqual(k.obszarKadrow('ramki', { wMarginesach: wM, strona: { w: 210, h: 297 }, spad: 3 }), wM);
  assert.deepEqual(k.obszarKadrow('bez-ramek', { wMarginesach: wM, strona: { w: 210, h: 297 }, spad: 3 }), { x: -3, y: -3, w: 216, h: 303 });
  assert.equal(k.rynnaWygladu('slajdy', 4), 0);
  assert.equal(k.stylKadru('bez-ramek').grubosc, 0);
  assert.equal(k.wygladKadrow({ komiks_kadry: { wyglad: 'slajdy' } }), 'slajdy');
  assert.equal(k.wygladKadrow({}), 'ramki');
  const s = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'komiks-scenariusz-ai.js')).href);
  const z = s.zapytanieScenariusza({ zrodlo: 'pomysl', tekst: 'x', stron: 3, kadrow: 3, najwyzej: 2 });
  assert.match(z.systemInstruction.parts[0].text, /exactly 3 pages, 2 panels per page.*Never put more than 2 panels on one page/s);
});

test('wygląd kadrów w oknie „Układ”: bez marginesów – tylko przerwy; slajdy bez przerw', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Komiks wygląd');
  await strona.evaluate(async () => { window.seriodruk.stan.projekt.sekcje[0].typ = 'komiks'; await window.seriodruk.przeladuj(); });
  const dlg = strona.locator('#dlg-komiks-uklad');
  const [W, S] = await strona.evaluate(() => { const w = window.seriodruk.edytor.wydruk; return [w.szerokosc_mm, w.spad_mm || 0]; });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));

  await strona.click('[data-akcja="komiks-kadry"]');
  await dlg.locator('.uklad-strony').first().waitFor();
  await dlg.locator('label:has(input[name="wyglad-ukladu"][value="bez-ramek"])').click();
  await dlg.locator('.uklad-strony[data-uklad="4"]:not([data-rozkladowka])').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr).length === 4);
  let k = await kadry(strona);
  assert.ok(Math.abs(k[0].x + S) < 0.6 && Math.abs(k[0].y + S) < 0.6, 'pierwszy kadr od krawędzi spadu');
  assert.ok(Math.abs(k[0].w - (W + 2 * S - 4) / 2) < 0.6, 'szerokość: pół strony ze spadem minus przerwa');
  assert.ok(k.every((x) => x.obrys === 0), 'bez obrysu');

  // format slajdu (16:9 bez spadu) – układy slajdów, bez przerw między ujęciami
  await strona.evaluate(async () => { const w = window.seriodruk.stan.projekt.sekcje[0].wydruk; Object.assign(w, { szerokosc_mm: 320, wysokosc_mm: 180, spad_mm: 0 }); await window.seriodruk.przeladuj(); });
  await strona.click('[data-akcja="komiks-kadry"]');
  await dlg.locator('.uklad-strony').first().waitFor();
  assert.equal(await dlg.locator('.uklad-strony:not([data-rozkladowka])').count(), 5, 'slajdy: 1, 2, 2/3+1/3, 1/3+2/3, 2 rzędy');
  assert.equal(await dlg.locator('input[name="rynna-ukladu"]').count(), 0);
  await dlg.locator('.uklad-strony[data-uklad="2-kolumny"]').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr).length === 2);
  k = await kadry(strona);
  assert.ok(Math.abs(k[1].x - (k[0].x + k[0].w)) < 0.6, 'bez przerwy między ujęciami');
  assert.deepEqual(bledy, []);
});

test('wygląd kadrów: układ przez całą rozkładówkę – kadr przez grzbiet, numery na każdej stronie', async (t) => {
  const { strona } = await otworz(t);
  await strona.click('[data-akcja="nowy-projekt"]:visible');
  await strona.fill('#form-nowy input[name=nazwa]', 'Komiks rozkładówka');
  await strona.click('#form-nowy label:has-text("Rozkładówki")');
  await strona.click('#form-nowy button[value=ok]');
  await strona.waitForFunction(() => window.seriodruk.stan.projekt && window.seriodruk.edytor?.wydruk);
  await strona.evaluate(async () => {
    const P = await import('./js/projekt.js');
    const p = window.seriodruk.stan.projekt;
    p.sekcje[0].typ = 'komiks';
    for (let i = 2; i <= 3; i += 1) p.strony.push(P.nowaStrona(`Strona ${i}`, p.sekcje[0].id));
    await window.seriodruk.przeladuj();
    await (await import('./js/app/lista-stron.js')).przejdzDoStrony(1);
  });
  await strona.waitForFunction(() => window.seriodruk.edytor.rozkladowka === true);
  await strona.click('[data-akcja="komiks-kadry"]');
  const dlg = strona.locator('#dlg-komiks-uklad');
  await dlg.locator('label:has(input[name="wyglad-ukladu"][value="bez-ramek"])').click();
  await dlg.locator('.uklad-strony[data-uklad="przez-gora"][data-rozkladowka]').click();
  await dlg.locator('[data-rola="na-tej-stronie"]').click();
  await strona.waitForFunction(() => window.seriodruk.edytor.canvas.getObjects().filter((o) => o.kadr_nr).length === 5);
  const W = await strona.evaluate(() => window.seriodruk.edytor.wydruk.szerokosc_mm);
  const k = await kadry(strona);
  const gora = k.reduce((a, b) => (b.w > a.w ? b : a));
  assert.ok(gora.x < W - 5 && gora.x + gora.w > W + 5, 'górny kadr przechodzi przez grzbiet');
  assert.ok(gora.w > 1.9 * W, 'górny kadr na całą szerokość rozkładówki');
  // po zapisie: kadr przez grzbiet jest na lewej stronie; dolne – po dwa na stronę, każda strona numeruje od 1
  await strona.evaluate(async () => { await window.seriodruk.zapiszTeraz(); });
  const numery = await strona.evaluate(() => window.seriodruk.stan.projekt.strony.slice(1, 3).map((s) => (s.obiekty || []).filter((o) => o.kadr_nr).map((o) => o.kadr_nr).sort()));
  assert.deepEqual(numery, [[1, 2, 3], [1, 2]], 'kadr przez grzbiet na lewej stronie jako pierwszy; prawa strona od 1');
});
