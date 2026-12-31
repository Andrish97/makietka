// Kształty dymków (prośba Andrzeja 31.12: krzyk i chmurka źle wyglądały w małym rozmiarze, dymki nie muszą być
// symetryczne): kształt stały dla danego dymka (ziarno z id), inny dla innego id, tekst zawsze w środku kształtu,
// kolce krzyku i bąble chmurki liczone od wielkości pisma (mały dymek – mniej, ale czytelnych).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Kontekst, który zbiera punkty ścieżek (krzywe i łuki – próbkowane).
function zbieracz() {
  const figury = []; let f = null; let tu = [0, 0];
  const dodaj = (x, y) => { f.push([x, y]); tu = [x, y]; };
  return {
    figury,
    beginPath() {}, closePath() {},
    moveTo(x, y) { f = []; figury.push(f); dodaj(x, y); },
    lineTo(x, y) { dodaj(x, y); },
    quadraticCurveTo(cx, cy, x, y) { const [x0, y0] = tu; for (let t = 0.1; t <= 1.001; t += 0.1) dodaj((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y); },
    bezierCurveTo(a, b, c, d, x, y) { const [x0, y0] = tu; for (let t = 0.1; t <= 1.001; t += 0.1) { const u = 1 - t; dodaj(u ** 3 * x0 + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * x, u ** 3 * y0 + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * y); } },
    arc(x, y, r, a0, a1, wstecz) { let s = a1 - a0; if (wstecz) { while (s > 0) s -= Math.PI * 2; } else { while (s < 0) s += Math.PI * 2; } if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-9) s = Math.PI * 2; for (let i = 0; i <= 24; i += 1) dodaj(x + Math.cos(a0 + (s * i) / 24) * r, y + Math.sin(a0 + (s * i) / 24) * r); },
    ellipse() { throw new Error('nieużywane'); },
    rect(x, y, w, h) { f = []; figury.push(f); f.push([x, y], [x + w, y], [x + w, y + h], [x, y + h]); },
  };
}
const wSrodku = (p, wiel) => { let w = false; for (let i = 0, j = wiel.length - 1; i < wiel.length; j = i++) { const [xi, yi] = wiel[i]; const [xj, yj] = wiel[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) w = !w; } return w; };
const RODZAJE = ['mowa', 'mysl', 'krzyk', 'szept', 'narracja'];
const ROZMIARY = [[7, 4.2, 3.2], [9, 4.2, 3.2], [18, 8.5, 3.2], [40, 9, 3.6], [60, 25, 5]];

test('dymki: stały kształt, tekst w środku, kolce i bąble od wielkości pisma', async () => {
  const { figuryDymka } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'dymek.js')).href);
  const rysuj = (o) => { const c = zbieracz(); for (const f of figuryDymka(o)) f(c); return c.figury; };
  for (const rodzaj of RODZAJE) {
    for (const [w, h, fs] of ROZMIARY) {
      const o = { id: `d-${rodzaj}-${w}`, width: w, height: h, fontSize: fs, dymek: { rodzaj, ogonek: { x: w * 0.3, y: h + fs * 3 } } };
      const a = rysuj(o); const b = rysuj({ ...o });
      assert.deepEqual(a, b, `${rodzaj} ${w}: ten sam dymek – ten sam kształt`);
      // główny kształt (największy) obejmuje ramkę tekstu
      const glowny = a.reduce((m, f) => (f.length > m.length ? f : m), []);
      for (const r of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [0, 0]]) assert.ok(wSrodku(r, glowny), `${rodzaj} ${w}×${h}: róg tekstu ${r} poza dymkiem`);
      if (rodzaj !== 'narracja') {
        const inny = rysuj({ ...o, id: 'inny' });
        assert.notDeepEqual(a, inny, `${rodzaj} ${w}: inny dymek – trochę inny kształt (nie symetryczny szablon)`);
      }
    }
  }
  // krzyk: mały dymek ma co najmniej 9 kolców, a kolce nie przekraczają ~1,7 wysokości pisma
  const krzyk = (w, h, fs) => rysuj({ id: 'k', width: w, height: h, fontSize: fs, dymek: { rodzaj: 'krzyk' } })[0];
  const maly = krzyk(7, 4.2, 3.2);
  assert.ok(maly.length >= 18, 'mały krzyk: co najmniej 9 kolców');
  const duzy = krzyk(40, 9, 3.6);
  assert.ok(duzy.length / 2 <= 28 && duzy.length / 2 > maly.length / 2, 'długi krzyk: więcej kolców, ale z limitem');
  // myśl: ogonek z kółek (osobne figury) poza chmurką, przy krótkim ogonku nadal co najmniej jedno
  const mysl = rysuj({ id: 'm', width: 7, height: 4.2, fontSize: 3.2, dymek: { rodzaj: 'mysl', ogonek: { x: 2, y: 4.2 + 6 } } });
  assert.ok(mysl.length >= 2, 'chmurka z ogonkiem z kółek');
});

test('dymki: kółka ogonka myśli sięgają do odległego czubka', async () => {
  const { figuryDymka } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'dymek.js')).href);
  const c = zbieracz();
  for (const f of figuryDymka({ id: 'm', width: 20, height: 10, fontSize: 4, dymek: { rodzaj: 'mysl', ogonek: { x: 10, y: 100 } } })) f(c);
  const kolka = c.figury.slice(0, -1).length ? c.figury.filter((f) => f.length === 26) : [];
  const najdalej = Math.max(...kolka.map((f) => Math.max(...f.map((p) => p[1]))));
  assert.ok(najdalej > 85, `ostatnie kółko przy czubku (lokalnie y=95), jest ${najdalej.toFixed(1)}`);
});
