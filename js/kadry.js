// Kadry komiksu (#362, plan komiksu B2): geometria siatki kadrów z rynną (stały odstęp między kadrami), podział kadru
// linią (także ukośną), kadry na spad. Kadr to wielokąt (polygon) z polem `kadr_nr` (numer w kolejności czytania) – może
// być ramką obrazu jak każdy kształt (obraz_kadr, #123), a obraz może wychodzić poza kadr (zwykły obraz nad nim).
// Wszystkie wymiary w mm, punkty w układzie strony.

// Gotowe układy kadrów: wiersze z proporcjami szerokości kadrów (siatkaKadrow).
export const UKLADY_KADROW = [
  { id: '1', wiersze: [[1]] },
  { id: '2-pion', wiersze: [[1], [1]] },
  { id: '2-poziom', wiersze: [[1, 1]] },
  { id: '3-rzedy', wiersze: [[1], [1], [1]] },
  { id: '3-duzy-gora', wiersze: [[1], [1, 1]] },
  { id: '4-siatka', wiersze: [[1, 1], [1, 1]] },
  { id: '5', wiersze: [[1, 1], [1], [1, 1]] },
  { id: '6-siatka', wiersze: [[1, 1], [1, 1], [1, 1]] },
  { id: '9-siatka', wiersze: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
];

// Wygląd kadrów (#445): „ramki” – kadry z obrysem w marginesach strony (jak dotąd); „bez-ramek” – bez marginesów
// i obrysów, kadry do krawędzi spadu, między nimi tylko przerwy; „slajdy” – bez przerw, 1–2 ujęcia na stronie (slajd).
export const WYGLADY_KADROW = ['ramki', 'bez-ramek', 'slajdy'];
export const UKLADY_SLAJDOW = ['1', '2-poziom', '2-pion'];
export const NAJWIECEJ_NA_SLAJDZIE = 2;
export const wygladKadrow = (projekt) => (WYGLADY_KADROW.includes(projekt?.komiks_kadry?.wyglad) ? projekt.komiks_kadry.wyglad : 'ramki');
// Przerwa między kadrami dla wyglądu (slajdy – zawsze bez przerw).
export const rynnaWygladu = (wyglad, rynna = 4) => (wyglad === 'slajdy' ? 0 : rynna);
// Obszar kadrów: ramki – w marginesach (`wMarginesach`), pozostałe – cała strona ze spadem. Układ strony (x0 = 0).
export function obszarKadrow(wyglad, { wMarginesach, strona, spad = 0 }) {
  if (wyglad === 'ramki') return wMarginesach;
  return { x: -spad, y: -spad, w: strona.w + 2 * spad, h: strona.h + 2 * spad };
}
// Styl kadru dla wyglądu: bez ramek i slajdy – bez obrysu, z jasnym tłem (pusty kadr widać na białej stronie).
export const stylKadru = (wyglad) => (wyglad === 'ramki' ? { obrys: '#1a1a1a', grubosc: 0.6, tlo: '#ffffff' } : { obrys: '', grubosc: 0, tlo: '#e9e9e9' });

const zaokr = (v) => Math.round(v * 100) / 100;

// Siatka: wiersze = [[1, 2], [1], [1, 1, 1]] – w każdym wierszu proporcje szerokości kadrów; wysokości wierszy
// równe albo z `wysokosci` (proporcje). Obszar { x, y, w, h }, rynna w mm. Zwraca listę wielokątów [[{x,y}…]].
export function siatkaKadrow(obszar, wiersze, rynna = 4, wysokosci = null) {
  const wys = wysokosci || wiersze.map(() => 1);
  const sumaW = wys.reduce((a, b) => a + b, 0);
  const wolnaH = obszar.h - rynna * (wiersze.length - 1);
  const kadry = [];
  let y = obszar.y;
  wiersze.forEach((wiersz, i) => {
    const h = (wolnaH * wys[i]) / sumaW;
    const suma = wiersz.reduce((a, b) => a + b, 0);
    const wolnaW = obszar.w - rynna * (wiersz.length - 1);
    let x = obszar.x;
    for (const p of wiersz) {
      const w = (wolnaW * p) / suma;
      kadry.push([{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }].map((q) => ({ x: zaokr(q.x), y: zaokr(q.y) })));
      x += w + rynna;
    }
    y += h + rynna;
  });
  return kadry;
}

// Strona po której stronie prostej a→b leży punkt (znak iloczynu wektorowego).
const strona = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

// Przecięcie wielokąta wypukłego półpłaszczyzną strona(a, b, p) ≥ 0 przesuniętą o d (Sutherland–Hodgman).
function przytnij(punkty, a, b, d) {
  const dl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const f = (p) => strona(a, b, p) / dl - d;
  const wynik = [];
  for (let i = 0; i < punkty.length; i += 1) {
    const p = punkty[i]; const q = punkty[(i + 1) % punkty.length];
    const fp = f(p); const fq = f(q);
    if (fp >= 0) wynik.push(p);
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); wynik.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }); }
  }
  return wynik.map((p) => ({ x: zaokr(p.x), y: zaokr(p.y) }));
}

// Podział kadru (wielokąt wypukły) prostą przez punkty a i b – dwa kadry z rynną (pół rynny po każdej stronie linii).
// Zwraca [kadr po lewej stronie linii a→b, kadr po prawej] albo null, gdy linia nie przecina kadru.
export function podzielKadr(punkty, a, b, rynna = 4) {
  const lewa = przytnij(punkty, a, b, rynna / 2);
  const prawa = przytnij(punkty, b, a, rynna / 2);
  if (lewa.length < 3 || prawa.length < 3) return null;
  return [lewa, prawa];
}

// Kadr na spad: brzegi leżące na krawędzi obszaru stron (w marginesach) przesunięte do krawędzi spadu.
// strona { w, h } – format netto, spad w mm, obszar – obszar kadrów (w marginesach), tol – tolerancja.
export function naSpad(punkty, obszar, strona, spad, tol = 0.5) {
  return punkty.map((p) => ({
    x: Math.abs(p.x - obszar.x) <= tol ? -spad : (Math.abs(p.x - (obszar.x + obszar.w)) <= tol ? strona.w + spad : p.x),
    y: Math.abs(p.y - obszar.y) <= tol ? -spad : (Math.abs(p.y - (obszar.y + obszar.h)) <= tol ? strona.h + spad : p.y),
  }));
}

// Kolejność czytania: od góry (wiersze z tolerancją), w wierszu od lewej.
export function numerujKadry(kadry) {
  const srodek = (k) => ({ x: k.reduce((a, p) => a + p.x, 0) / k.length, y: k.reduce((a, p) => a + p.y, 0) / k.length, gora: Math.min(...k.map((p) => p.y)) });
  return kadry.map((k) => ({ k, s: srodek(k) }))
    .sort((a, b) => (Math.abs(a.s.gora - b.s.gora) > 5 ? a.s.gora - b.s.gora : a.s.x - b.s.x))
    .map((x) => x.k);
}

// Element kadru do zapisu strony (polygon Fabric: punkty względem lewego górnego rogu kształtu).
export function elementKadru(punkty, nr, { id, obrys = '#1a1a1a', grubosc = 0.6, tlo = '#ffffff' } = {}) {
  const minX = Math.min(...punkty.map((p) => p.x)); const minY = Math.min(...punkty.map((p) => p.y));
  const maxX = Math.max(...punkty.map((p) => p.x)); const maxY = Math.max(...punkty.map((p) => p.y));
  return {
    // left/top w Fabric to róg razem z obrysem (pół grubości linii na zewnątrz kształtu)
    type: 'polygon', id, left: zaokr(minX - grubosc / 2), top: zaokr(minY - grubosc / 2), width: zaokr(maxX - minX), height: zaokr(maxY - minY),
    points: punkty.map((p) => ({ x: zaokr(p.x - minX), y: zaokr(p.y - minY) })),
    fill: tlo, stroke: obrys || null, strokeWidth: grubosc, strokeUniform: true, strokeLineJoin: 'miter',
    kadr_nr: nr, nazwa: `Kadr ${nr}`,
  };
}

// Webtoon (#371): strony jedna pod drugą (wysokości w px przy szerokości paska) pocięte na kawałki do `max` px
// wysokości (WEBTOON Canvas: 800 × 1280). Zwraca [{ h, czesci: [{ strona, sy, dy, h }] }] – skąd (sy w stronie)
// i dokąd (dy w kawałku) przerysować fragment każdej strony.
export function kawalkiWebtoonu(wysokosci, max = 1280) {
  const suma = wysokosci.reduce((a, b) => a + b, 0);
  const kawalki = [];
  for (let y0 = 0; y0 < suma; y0 += max) {
    const h = Math.min(max, suma - y0);
    const czesci = [];
    let y = 0;
    wysokosci.forEach((hs, strona) => {
      const od = Math.max(y, y0); const doY = Math.min(y + hs, y0 + h);
      if (doY > od) czesci.push({ strona, sy: od - y, dy: od - y0, h: doY - od });
      y += hs;
    });
    kawalki.push({ h, czesci });
  }
  return kawalki;
}

// ---------- Swobodny układ kadrów (PLAN-KOMIKS-AI-2, Andrzej 31.12: gotowy układ to punkt startu) ----------
const ramka = (k) => ({ x0: Math.min(...k.map((p) => p.x)), x1: Math.max(...k.map((p) => p.x)), y0: Math.min(...k.map((p) => p.y)), y1: Math.max(...k.map((p) => p.y)) });
// Rynna pod punktem p (mm) między kadrami ustawionymi w osi: { os: 'x' | 'y', a, b, przed: [indeksy], za: [indeksy] } –
// a to krawędź kadrów przed rynną (z lewej / u góry), b – za nią. Do rynny należą wszystkie kadry z tą samą krawędzią,
// które przylegają do niej w ciągłym pasie (np. cała kolumna). null – punkt nie leży w rynnie.
export function rynnaPodPunktem(kadry, p, { tol = 0.6, maxRynna = 30 } = {}) {
  const r = kadry.map(ramka);
  for (const os of ['x', 'y']) {
    const [lo, hi, plo, phi, pp, pq] = os === 'x' ? ['x0', 'x1', 'y0', 'y1', p.x, p.y] : ['y0', 'y1', 'x0', 'x1', p.y, p.x];
    // kadr przed punktem (krawędź hi ≤ pp) i za nim (lo ≥ pp), oba obejmują pq w drugiej osi
    const przed = r.map((q, i) => ({ q, i })).filter(({ q }) => q[hi] <= pp + tol && pp - q[hi] <= maxRynna && q[plo] - tol <= pq && pq <= q[phi] + tol);
    const za = r.map((q, i) => ({ q, i })).filter(({ q }) => q[lo] >= pp - tol && q[lo] - pp <= maxRynna && q[plo] - tol <= pq && pq <= q[phi] + tol);
    if (!przed.length || !za.length) continue;
    const A = przed.sort((u, v) => v.q[hi] - u.q[hi])[0]; const B = za.sort((u, v) => u.q[lo] - v.q[lo])[0];
    const a = A.q[hi]; const b = B.q[lo];
    if (b - a > maxRynna || b < a - tol) continue;
    // żaden kadr nie zasłania punktu w rynnie
    if (r.some((q) => q.x0 < p.x - tol && p.x + tol < q.x1 && q.y0 < p.y - tol && p.y + tol < q.y1)) return null;
    // pas rynny: rozszerzaj zakres w drugiej osi o kadry z tą samą krawędzią
    const sPrzed = new Set([A.i]); const sZa = new Set([B.i]);
    let od = Math.min(A.q[plo], B.q[plo]); let doo = Math.max(A.q[phi], B.q[phi]);
    for (let zmiana = true; zmiana;) {
      zmiana = false;
      r.forEach((q, i) => {
        const styka = q[plo] <= doo + maxRynna && q[phi] >= od - maxRynna;
        if (!styka) return;
        if (!sPrzed.has(i) && Math.abs(q[hi] - a) <= tol) { sPrzed.add(i); zmiana = true; }
        else if (!sZa.has(i) && Math.abs(q[lo] - b) <= tol) { sZa.add(i); zmiana = true; }
        else return;
        od = Math.min(od, q[plo]); doo = Math.max(doo, q[phi]);
      });
    }
    return { os, a, b, przed: [...sPrzed], za: [...sZa] };
  }
  return null;
}
// Przesunięcie rynny o d (mm): krawędzie kadrów po obu stronach idą razem, rynna zostaje tej samej szerokości.
// Kadr nie robi się węższy niż min. Zwraca { kadry, d } (d po ograniczeniu).
export function przesunRynne(kadry, rynna, d, { min = 10, tol = 0.6 } = {}) {
  const os = rynna.os;
  const [lo, hi] = os === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
  let dd = d;
  for (const i of rynna.przed) { const q = ramka(kadry[i]); dd = Math.max(dd, q[lo] + min - q[hi]); }
  for (const i of rynna.za) { const q = ramka(kadry[i]); dd = Math.min(dd, q[hi] - min - q[lo]); }
  const wynik = kadry.map((k, i) => {
    const kraw = rynna.przed.includes(i) ? rynna.a : rynna.za.includes(i) ? rynna.b : null;
    if (kraw == null) return k;
    return k.map((p) => (Math.abs(p[os] - kraw) <= tol ? { ...p, [os]: p[os] + dd } : p));
  });
  return { kadry: wynik, d: dd };
}
// Dwa kadry w jeden: otoczka wypukła obu (sąsiednie kadry z jednej siatki dają prostokąt bez rynny między nimi).
export function polaczKadry(a, b) {
  const pkt = [...a, ...b].map((p) => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 }))
    .sort((u, v) => u.x - v.x || u.y - v.y);
  const kr = (o, u, v) => (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  const dol = []; for (const p of pkt) { while (dol.length >= 2 && kr(dol.at(-2), dol.at(-1), p) <= 0) dol.pop(); dol.push(p); }
  const gora = []; for (const p of [...pkt].reverse()) { while (gora.length >= 2 && kr(gora.at(-2), gora.at(-1), p) <= 0) gora.pop(); gora.push(p); }
  return [...dol.slice(0, -1), ...gora.slice(0, -1)];
}
