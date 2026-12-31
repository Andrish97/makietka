// Swobodny układ kadrów na stronie komiksu: przeciąganie rynny myszą (kadry po obu stronach zmieniają rozmiar, dymki
// idą za kadrem, strona oznaczona jako ręczna), „Połącz z sąsiednim” i „Na spad / do ramki” z panelu „Kadr”.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { otworz } = require('./pomoc.cjs');

const ZRZUTY = process.env.ZRZUTY_KOMIKSU;

async function projekt(strona) {
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Układ');
  for (let i = 0; i < 10 && !await strona.isChecked('#form-nowy input[name="start"][value="szablon"]'); i += 1) {
    await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true }).catch(() => strona.waitForTimeout(200));
  }
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Układ', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
    await (await import('./js/app/czat-narzedzia-lokalne.js')).wykonajLokalne('zloz_strony', {}, {});
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
}

// kadry bieżącej strony: ramki (mm) i punkt środka pionowej rynny między dwoma kadrami w ekranie
const kadry = (strona) => strona.evaluate(async () => {
  const { edytor } = await import('./js/app/kontekst.js');
  const c = edytor.canvas;
  return c.getObjects().filter((o) => o.kadr_nr != null).map((o) => {
    const b = o.getBoundingRect ? o.getBoundingRect() : null;
    const m = o.calcTransformMatrix();
    const pts = o.points.map((p) => new window.fabric.Point(p.x - o.pathOffset.x, p.y - o.pathOffset.y).transform(m));
    const xs = pts.map((p) => p.x); const ys = pts.map((p) => p.y);
    return { id: o.id, nr: o.kadr_nr, ref: o.z_ujecia ? `${o.z_ujecia.strona}/${o.z_ujecia.kadr}` : null, reczny: Boolean(o.z_ujecia?.reczny), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), b };
  });
});
const naEkran = (strona, p) => strona.evaluate(async (q) => {
  const { edytor } = await import('./js/app/kontekst.js');
  const c = edytor.canvas;
  const v = c.viewportTransform; const r = c.upperCanvasEl.getBoundingClientRect();
  return { x: r.left + q.x * v[0] + v[4], y: r.top + q.y * v[3] + v[5] };
}, p);

test('swobodny układ: przeciągnięcie rynny, połączenie kadrów, kadr na spad', async (t) => {
  const { strona, bledy } = await otworz(t);
  await projekt(strona);
  // strona z dwoma kadrami obok siebie
  const nr = await strona.evaluate(async () => {
    const K = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const strony = K.stronyKomiksu(p);
    const i = strony.findIndex((st) => { const k = (st.obiekty || []).filter((o) => o.kadr_nr != null); return k.some((a) => k.some((b) => a !== b && Math.abs(a.top - b.top) < 1)); });
    await window.seriodruk.przejdzDoStrony(p.strony.indexOf(strony[i]));
    return i;
  });
  assert.ok(nr >= 0, 'strona z kadrami w jednym rzędzie');
  await strona.waitForTimeout(300);
  let k = await kadry(strona);
  const [a, b] = k.flatMap((u) => k.filter((w) => w !== u && Math.abs(w.y0 - u.y0) < 1 && w.x0 > u.x1).map((w) => [u, w]))[0];
  const rynna = { x: (a.x1 + b.x0) / 2, y: (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2 };
  const s0 = await naEkran(strona, rynna);
  const s1 = await naEkran(strona, { x: rynna.x + 15, y: rynna.y });
  await strona.mouse.move(s0.x, s0.y);
  await strona.mouse.down();
  await strona.mouse.move(s1.x, s1.y, { steps: 6 });
  await strona.mouse.up();
  k = await kadry(strona);
  const a2 = k.find((x) => x.id === a.id); const b2 = k.find((x) => x.id === b.id);
  assert.ok(Math.abs((a2.x1 - a2.x0) - (a.x1 - a.x0) - 15) < 1.5, `lewy szerszy o 15 mm: ${a.x1 - a.x0} → ${a2.x1 - a2.x0}`);
  assert.ok(Math.abs((b.x1 - b.x0) - (b2.x1 - b2.x0) - 15) < 1.5, 'prawy węższy o 15 mm');
  assert.ok(Math.abs((b2.x0 - a2.x1) - (b.x0 - a.x1)) < 0.2, 'rynna tej samej szerokości');
  if (a2.ref) assert.ok(a2.reczny, 'kadr ujęcia oznaczony jako ręczny');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'uklad-rynna.png') });
  // „Na spad / do ramki” z panelu Kadr
  await strona.evaluate(async (ref) => (await import('./js/app/komiks-widok.js')).akcjeWidoku.ukladKadru(ref, 'spad'), a2.ref);
  k = await kadry(strona);
  const a3 = k.find((x) => x.id === a.id);
  assert.ok(a3.x0 < a2.x0 - 1 || a3.y0 < a2.y0 - 1, 'kadr wysunięty na spad');
  await strona.evaluate(async (ref) => (await import('./js/app/komiks-widok.js')).akcjeWidoku.ukladKadru(ref, 'spad'), a2.ref);
  k = await kadry(strona);
  const a4 = k.find((x) => x.id === a.id);
  assert.ok(Math.abs(a4.x0 - a2.x0) < 0.2 && Math.abs(a4.y0 - a2.y0) < 0.2, 'z powrotem do ramki');
  // „Połącz z sąsiednim” – klik w drugi kadr
  const ile = k.length;
  await strona.evaluate(async (ref) => (await import('./js/app/komiks-widok.js')).akcjeWidoku.ukladKadru(ref, 'polacz'), a2.ref);
  const sb = await naEkran(strona, { x: (b2.x0 + b2.x1) / 2, y: (b2.y0 + b2.y1) / 2 });
  await strona.mouse.click(sb.x, sb.y);
  k = await kadry(strona);
  assert.equal(k.length, ile - 1, 'o jeden kadr mniej');
  const a5 = k.find((x) => x.id === a.id);
  assert.ok(Math.abs(a5.x1 - b2.x1) < 0.2 && Math.abs(a5.x0 - a2.x0) < 0.2, 'połączony kadr na szerokość obu');
  if (ZRZUTY) await strona.screenshot({ path: path.join(ZRZUTY, 'uklad-polaczone.png') });
  assert.deepEqual(bledy, []);
});
