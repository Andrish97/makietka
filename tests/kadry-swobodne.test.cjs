// Swobodny układ kadrów (js/kadry.js): rynna pod kursorem, przesuwanie rynny z całą kolumną, łączenie kadrów.
const test = require('node:test');
const assert = require('node:assert/strict');

test('rynna: wykrycie, przesunięcie, łączenie', async () => {
  const { siatkaKadrow, rynnaPodPunktem, przesunRynne, polaczKadry } = await import('../js/kadry.js');
  // dwa wiersze: [1,1] i [1,1] – pionowa rynna przez całą wysokość
  const k = siatkaKadrow({ x: 0, y: 0, w: 100, h: 100 }, [[1, 1], [1, 1]], 4);
  const r = rynnaPodPunktem(k, { x: 50, y: 20 });
  assert.equal(r.os, 'x');
  assert.equal(r.przed.length, 2, 'cała lewa kolumna');
  assert.equal(r.za.length, 2);
  const { kadry, d } = przesunRynne(k, r, 10);
  assert.equal(d, 10);
  const szer = (q) => Math.max(...q.map((p) => p.x)) - Math.min(...q.map((p) => p.x));
  assert.equal(Math.round(szer(kadry[0])), 58);
  assert.equal(Math.round(szer(kadry[1])), 38);
  // ograniczenie: kadr nie węższy niż 10 mm
  assert.equal(Math.round(przesunRynne(k, r, 100).d), 38);
  // pozioma rynna
  assert.equal(rynnaPodPunktem(k, { x: 20, y: 50 }).os, 'y');
  // punkt w kadrze – brak rynny
  assert.equal(rynnaPodPunktem(k, { x: 20, y: 20 }), null);
  // łączenie dwóch kadrów wiersza – prostokąt na całą szerokość
  const p = polaczKadry(k[0], k[1]);
  assert.equal(p.length, 4);
  assert.equal(Math.round(szer(p)), 100);
});
