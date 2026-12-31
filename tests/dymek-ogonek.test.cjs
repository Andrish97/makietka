// Uchwyt ogonka dymka (#485, Andrzej 31.12: „ogonek ma być takim punktem, który się przesuwa, ale ma dokładnie
// odpowiadać ogonkowi”): pomarańczowy uchwyt leży dokładnie na czubku ogonka – przy zwykłym widoku, po powiększeniu,
// po obrocie i powiększeniu dymka, przy dłuższym tekście – a przeciągnięty myszą prowadzi czubek pod kursorem, bez skoku.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

test('dymek: uchwyt ogonka na czubku i przeciąganie bez skoku', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Komiks');
  const pomiar = () => strona.evaluate(() => {
    const c = window.seriodruk.edytor.canvas; const d = c.getActiveObject();
    d.setCoords();
    const uch = d.oCoords.ogonek;
    const czub = new fabric.Point(d.dymek.ogonek.x - d.width / 2, d.dymek.ogonek.y - d.height / 2).transform(d.calcTransformMatrix()).transform(c.viewportTransform);
    const el = c.upperCanvasEl.getBoundingClientRect(); const sk = el.width / c.getWidth();
    return { uch: [el.left + uch.x * sk, el.top + uch.y * sk], czub: [el.left + czub.x * sk, el.top + czub.y * sk] };
  });
  await strona.evaluate(() => { const e = window.seriodruk.edytor; const d = e.dodajDymek('mowa', { x: 80, y: 60 }); e.canvas.setActiveObject(d); e.canvas.requestRenderAll(); });
  const stany = [
    ['zwykły widok', null],
    ['powiększony widok', () => { const c = window.seriodruk.edytor.canvas; c.zoomToPoint(new fabric.Point(c.getWidth() / 2, c.getHeight() / 2), c.getZoom() * 2); }],
    ['obrót i powiększenie dymka', () => { const d = window.seriodruk.edytor.canvas.getActiveObject(); d.set({ angle: 20, scaleX: 1.5, scaleY: 1.5 }); d.setCoords(); }],
    ['dłuższy tekst', () => { const d = window.seriodruk.edytor.canvas.getActiveObject(); d.set({ angle: 0, text: 'Bardzo długi tekst dymka, który się zawija w kilku wierszach na pewno.' }); d.initDimensions(); d.setPositionByOrigin(window.seriodruk.edytor.canvas.getVpCenter(), 'center', 'center'); d.setCoords(); }],
  ];
  for (const [opis, przygotuj] of stany) {
    if (przygotuj) await strona.evaluate(przygotuj);
    await strona.evaluate(() => window.seriodruk.edytor.canvas.requestRenderAll());
    await strona.waitForTimeout(700); // bez podwójnego kliknięcia z poprzednim przeciągnięciem
    const a = await pomiar();
    assert.ok(Math.hypot(a.uch[0] - a.czub[0], a.uch[1] - a.czub[1]) < 1, `${opis}: uchwyt ${a.uch} ≠ czubek ${a.czub}`);
    // małe przesunięcie: czubek idzie razem z kursorem od pierwszego ruchu (bez przeskoku)
    await strona.mouse.move(a.uch[0], a.uch[1]); await strona.mouse.down();
    await strona.mouse.move(a.uch[0] + 6, a.uch[1] + 4, { steps: 2 });
    const b = await pomiar();
    assert.ok(Math.hypot(b.czub[0] - a.uch[0] - 6, b.czub[1] - a.uch[1] - 4) < 2, `${opis}: czubek po małym ruchu ${b.czub}`);
    const cel = [a.uch[0] + 40, a.uch[1] + 25];
    await strona.mouse.move(cel[0], cel[1], { steps: 4 });
    await strona.mouse.up();
    const c = await pomiar();
    assert.ok(Math.hypot(c.czub[0] - cel[0], c.czub[1] - cel[1]) < 2, `${opis}: czubek ${c.czub} ≠ kursor ${cel}`);
    assert.ok(Math.hypot(c.uch[0] - c.czub[0], c.uch[1] - c.czub[1]) < 1, `${opis}: po przeciągnięciu uchwyt na czubku`);
  }
  assert.deepEqual(bledy, []);
});
