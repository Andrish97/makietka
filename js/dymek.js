/* global fabric */
// Dymek (#360): ramka tekstu, która sama rysuje dookoła siebie dymek – mowa, myśl, krzyk albo narracja –
// z ogonkiem wskazującym punkt. Jeden element: tekst pisze się w nim jak w zwykłej ramce, a dymek rośnie
// razem z tekstem (rysowany od wymiarów ramki przy każdym rysowaniu). Ogonek przeciąga się uchwytem.
//
// Zapis w elemencie (textbox): dymek: { rodzaj: 'mowa' | 'mysl' | 'krzyk' | 'szept' | 'narracja',
//   ogonek: { x, y } | null – punkt w mm względem lewego górnego rogu ramki tekstu (jedzie razem z dymkiem),
//   wypelnienie: '#ffffff', obrys: '#1a1a1a', grubosc: 0.35 (mm), margines: mm (domyślnie z rozmiaru pisma) }.
// Rysunek idzie przez kontekst płótna, więc tak samo w edytorze, podglądzie, obrazach i wektorowo w PDF.

export const RODZAJE_DYMKA = ['mowa', 'mysl', 'krzyk', 'szept', 'narracja'];

export const domyslnyDymek = (d = {}) => ({
  rodzaj: RODZAJE_DYMKA.includes(d.rodzaj) ? d.rodzaj : 'mowa',
  ogonek: d.ogonek && Number.isFinite(Number(d.ogonek.x)) && Number.isFinite(Number(d.ogonek.y)) ? { x: Number(d.ogonek.x), y: Number(d.ogonek.y) } : null,
  wypelnienie: d.wypelnienie || '#ffffff',
  obrys: d.obrys || '#1a1a1a',
  grubosc: Number(d.grubosc) >= 0 ? Number(d.grubosc) : 0.35,
  ...(Number(d.margines) >= 0 ? { margines: Number(d.margines) } : {}),
  ...(d.mostek ? { mostek: String(d.mostek) } : {}), // id drugiego dymka tej samej postaci (#371)
  ...(d.wlasny ? { wlasny: true } : {}), // wygląd zmieniony w edytorze – wyjątek od wyglądu z Dymków (#473)
});

// Margines dymka wokół tekstu (mm): do podstawy kształtu; kolce krzyku i bąble myśli wychodzą jeszcze na zewnątrz.
export function marginesDymka(o) {
  const d = o.dymek || {};
  if (Number(d.margines) >= 0) return Number(d.margines);
  const pismo = o.fontSize || 4;
  return pismo * ({ narracja: 0.45, mowa: 0.7, szept: 0.7, krzyk: 0.9, mysl: 0.6 }[d.rodzaj] ?? 0.7);
}

// Pudełko dymka w układzie elementu (środek ramki = 0,0) i punkt ogonka w tym samym układzie.
function geometria(o) {
  const w = o.width || 0;
  const h = o.height || 0;
  const m = marginesDymka(o);
  const og = o.dymek?.ogonek;
  return {
    x: -w / 2 - m, y: -h / 2 - m, w: w + 2 * m, h: h + 2 * m,
    ogonek: og && o.dymek.rodzaj !== 'narracja' ? { x: og.x - w / 2, y: og.y - h / 2 } : null,
  };
}

// Kształty rysowane „ręcznie”: lekko nieregularne i niesymetryczne, ale stałe dla danego dymka – losowość płynie
// z ziarna liczonego z id elementu (ten sam dymek wygląda tak samo w edytorze, podglądzie, obrazie i PDF).
// Wielkość kolców, bąbli chmurki i ogonka liczy się od wielkości pisma, a nie od wymiarów dymka – mały dymek
// ma mniej, ale tak samo czytelnych kolców/bąbli, a długi nie dostaje wielkich, płaskich zębów na bokach.
function ziarnoDymka(o) {
  const tekst = `${o.id || ''}|${o.dymek?.rodzaj || ''}`;
  let h = 2166136261;
  for (let i = 0; i < tekst.length; i += 1) { h ^= tekst.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function losowanie(ziarno) {
  let a = ziarno || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Obwód podstawy dymka: superelipsa (między elipsą a zaokrąglonym prostokątem) wokół pudełka, powiększona tak,
// żeby rogi ramki tekstu zostały w środku. `fala` – łagodne, nieregularne wybrzuszenia (ułamek promienia).
// Zwraca gęstą listę punktów { x, y, nx, ny, d } (normalna na zewnątrz, d – droga wzdłuż obwodu).
function obwod(o, g, { wyk = 2.4, fala = 0, los = Math.random } = {}) {
  const cx = g.x + g.w / 2; const cy = g.y + g.h / 2;
  const w = o.width || 0; const h = o.height || 0;
  const tx = g.w > 0 ? (w / 2) / (g.w / 2) : 0; const ty = g.h > 0 ? (h / 2) / (g.h / 2) : 0;
  const k = Math.max(1, ((tx ** wyk + ty ** wyk) ** (1 / wyk)) * (1 + fala) * 1.03);
  const rx = (g.w / 2) * k; const ry = (g.h / 2) * k;
  const harm = [2, 3, 5].map((n, i) => ({ n, a: fala * [1, 0.7, 0.35][i] * (0.6 + los() * 0.8), f: los() * Math.PI * 2 }));
  const N = 240; const pts = [];
  for (let i = 0; i < N; i += 1) {
    const t = (i / N) * Math.PI * 2;
    const c = Math.cos(t); const s = Math.sin(t);
    let r = 1;
    for (const hm of harm) r += hm.a * Math.cos(hm.n * t + hm.f);
    pts.push({ x: cx + Math.sign(c) * Math.abs(c) ** (2 / wyk) * rx * r, y: cy + Math.sign(s) * Math.abs(s) ** (2 / wyk) * ry * r });
  }
  let d = 0;
  for (let i = 0; i < N; i += 1) {
    const p = pts[i]; const nast = pts[(i + 1) % N]; const pop = pts[(i - 1 + N) % N];
    const tx2 = nast.x - pop.x; const ty2 = nast.y - pop.y; const dl = Math.hypot(tx2, ty2) || 1;
    p.nx = ty2 / dl; p.ny = -tx2 / dl;
    if ((p.x - cx) * p.nx + (p.y - cy) * p.ny < 0) { p.nx = -p.nx; p.ny = -p.ny; }
    p.d = d; d += Math.hypot(nast.x - p.x, nast.y - p.y);
  }
  pts.dlugosc = d; pts.cx = cx; pts.cy = cy;
  return pts;
}
// Punkt obwodu w drodze d (z wygładzeniem między próbkami).
function wDrodze(pts, d) {
  const L = pts.dlugosc; d = ((d % L) + L) % L;
  let lo = 0; let hi = pts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pts[m].d <= d) lo = m; else hi = m - 1; }
  const a = pts[lo]; const b = pts[(lo + 1) % pts.length];
  const dl = (b.d || L) - a.d; const t = dl > 0 ? (d - a.d) / dl : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx: a.nx + (b.nx - a.nx) * t, ny: a.ny + (b.ny - a.ny) * t };
}
// Punkt obwodu najbliższy kierunkowi do czubka ogonka (od środka).
function brzegKu(pts, p) {
  const kat = Math.atan2(p.y - pts.cy, p.x - pts.cx);
  let best = pts[0]; let roz = Infinity;
  for (const q of pts) {
    let r = Math.abs(Math.atan2(q.y - pts.cy, q.x - pts.cx) - kat);
    if (r > Math.PI) r = Math.PI * 2 - r;
    if (r < roz) { roz = r; best = q; }
  }
  return best;
}
const gladka = (ctx, pts) => {
  // zamknięta krzywa przez punkty (Catmull-Rom → Bézier)
  const n = pts.length;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n]; const p1 = pts[i]; const p2 = pts[(i + 1) % n]; const p3 = pts[(i + 2) % n];
    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  ctx.closePath();
};

// Ścieżki (lista figur do wypełnienia i obrysowania): każda figura to funkcja rysująca ścieżkę w kontekście.
export function figuryDymka(o) {
  const g = geometria(o);
  const rodzaj = o.dymek?.rodzaj || 'mowa';
  const pismo = o.fontSize || 4;
  const los = losowanie(ziarnoDymka(o));
  const figury = [];
  if (rodzaj === 'narracja') {
    figury.push((ctx) => { ctx.rect(g.x, g.y, g.w, g.h); });
    return figury;
  }
  // Ogonek: zakrzywiony klin od brzegu do czubka; podstawa wchodzi w dymek (łączy się z nim w jeden obrys).
  const ogonek = (pts, { zygzak = false } = {}) => {
    if (!g.ogonek) return;
    const t = g.ogonek;
    const b = brzegKu(pts, t);
    const dx = t.x - b.x; const dy = t.y - b.y; const dl = Math.hypot(dx, dy);
    if (dl < pismo * 0.3) return;
    const hw = Math.min(Math.max(pismo * 0.42, Math.min(g.w, g.h) * 0.13), pismo * 0.95, dl * 0.45);
    // podstawa: kawałek do środka, żeby klin zachodził na dymek
    const wx = (pts.cx - b.x); const wy = (pts.cy - b.y); const wl = Math.hypot(wx, wy) || 1;
    const zan = Math.min(hw * 1.2, wl * 0.5);
    const bx = b.x + (wx / wl) * zan; const by = b.y + (wy / wl) * zan;
    const ux = (t.x - bx); const uy = (t.y - by); const ul = Math.hypot(ux, uy) || 1;
    const px = -uy / ul; const py = ux / ul;
    const a1 = { x: bx + px * hw, y: by + py * hw }; const a2 = { x: bx - px * hw, y: by - py * hw };
    const wygiecie = (los() < 0.5 ? -1 : 1) * ul * (0.08 + los() * 0.1);
    if (zygzak) {
      // krzyk: ostry, prosty klin z lekkim załamaniem w połowie
      const m = { x: bx + ux * 0.5 + px * wygiecie * 0.8, y: by + uy * 0.5 + py * wygiecie * 0.8 };
      const s1 = hw * 0.5;
      figury.push((ctx) => { ctx.moveTo(a1.x, a1.y); ctx.lineTo(m.x + px * s1, m.y + py * s1); ctx.lineTo(t.x, t.y); ctx.lineTo(m.x - px * s1, m.y - py * s1); ctx.lineTo(a2.x, a2.y); ctx.closePath(); });
      return;
    }
    const c1 = { x: bx + ux * 0.55 + px * (wygiecie + hw * 0.35), y: by + uy * 0.55 + py * (wygiecie + hw * 0.35) };
    const c2 = { x: bx + ux * 0.55 + px * (wygiecie - hw * 0.35), y: by + uy * 0.55 + py * (wygiecie - hw * 0.35) };
    figury.push((ctx) => { ctx.moveTo(a1.x, a1.y); ctx.quadraticCurveTo(c1.x, c1.y, t.x, t.y); ctx.quadraticCurveTo(c2.x, c2.y, a2.x, a2.y); ctx.closePath(); });
  };

  if (rodzaj === 'mowa' || rodzaj === 'szept') {
    // Owal o lekko „ręcznym”, niesymetrycznym obrysie; między elipsą a prostokątem, żeby tekst dobrze się mieścił.
    const pts = obwod(o, g, { wyk: 2.5, fala: 0.022, los });
    ogonek(pts);
    const n = 48; const sp = [];
    for (let i = 0; i < n; i += 1) sp.push(wDrodze(pts, (i / n) * pts.dlugosc));
    figury.push((ctx) => gladka(ctx, sp));
  } else if (rodzaj === 'krzyk') {
    // Wybuch: ostre kolce różnej długości, nierówno rozstawione wzdłuż obwodu; długość kolców od wielkości pisma.
    const pts = obwod(o, g, { wyk: 2.3, fala: 0.03, los });
    ogonek(pts, { zygzak: true });
    const L = pts.dlugosc;
    const n = Math.max(9, Math.min(28, Math.round(L / (pismo * 1.75))));
    const maxKolec = Math.min(g.w, g.h) * 0.45;
    const krok = L / n; const start = los() * krok;
    const wierzch = [];
    for (let i = 0; i < n; i += 1) {
      const d0 = start + i * krok + (los() - 0.5) * krok * 0.35; // dolina
      const v = wDrodze(pts, d0);
      wierzch.push({ x: v.x - v.nx * pismo * 0.12 * los(), y: v.y - v.ny * pismo * 0.12 * los() });
      const dk = d0 + krok * (0.4 + los() * 0.25); // kolec (lekko przechylony)
      const c = wDrodze(pts, dk);
      const dlug = Math.min(maxKolec, pismo * (0.35 + los() * 1.0) * (i % 3 === 0 ? 1.3 : 1));
      const przech = (los() - 0.5) * 0.6;
      const tx = -c.ny; const ty = c.nx;
      wierzch.push({ x: c.x + (c.nx + tx * przech) * dlug, y: c.y + (c.ny + ty * przech) * dlug });
    }
    figury.push((ctx) => { wierzch.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); });
  } else {
    // Myśl: chmurka z bąbli różnej wielkości jedną ciągłą linią; ogonek z kółek malejących ku postaci.
    const pts = obwod(o, g, { wyk: 2.2, fala: 0.025, los });
    const L = pts.dlugosc;
    const n = Math.max(6, Math.min(26, Math.round(L / (pismo * 2.1))));
    const wagi = []; for (let i = 0; i < n; i += 1) wagi.push(0.7 + los() * 0.6);
    const suma = wagi.reduce((a, b) => a + b, 0);
    const start = los() * L; const wezly = []; let d = start;
    for (let i = 0; i < n; i += 1) { wezly.push(wDrodze(pts, d)); d += (wagi[i] / suma) * L; }
    const luki = [];
    for (let i = 0; i < n; i += 1) {
      const a = wezly[i]; const b = wezly[(i + 1) % n];
      const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2;
      const ch = Math.hypot(b.x - a.x, b.y - a.y) || 0.01;
      let nx = (a.nx + b.nx) / 2; let ny = (a.ny + b.ny) / 2; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const przes = ch * (los() - 0.5) * 0.1; // bąbel blisko półkola (pełniejszy krzyżowałby sąsiada)
      const sx = mx + nx * przes; const sy = my + ny * przes;
      const r = Math.hypot(a.x - sx, a.y - sy);
      const a0 = Math.atan2(a.y - sy, a.x - sx); const a1 = Math.atan2(b.y - sy, b.x - sx);
      // kierunek łuku: ten, którego środek wypada dalej od środka dymka
      const sr = (w) => { let s = a1 - a0; if (w) { while (s > 0) s -= Math.PI * 2; } else { while (s < 0) s += Math.PI * 2; } const m = a0 + s / 2; return Math.hypot(sx + Math.cos(m) * r - pts.cx, sy + Math.sin(m) * r - pts.cy); };
      luki.push({ sx, sy, r, a0, a1, wstecz: sr(true) > sr(false) });
    }
    figury.push((ctx) => {
      ctx.moveTo(wezly[0].x, wezly[0].y);
      for (const l of luki) ctx.arc(l.sx, l.sy, l.r, l.a0, l.a1, l.wstecz);
      ctx.closePath();
    });
    if (g.ogonek) {
      const t = g.ogonek; const b = brzegKu(pts, t);
      const dx = t.x - b.x; const dy = t.y - b.y; const dl = Math.hypot(dx, dy);
      const odBabli = (L / n) * 0.5 + pismo * 0.15; // bąble wychodzą ok. pół cięciwy poza podstawę
      const odstep = pismo * 0.25;
      const ux = dx / (dl || 1); const uy = dy / (dl || 1);
      const bok = (los() - 0.5) * pismo * 0.6;
      // trzy malejące kółka; przy krótkim ogonku mniejsze, przy bardzo krótkim mniej kółek
      let promienie = [0.5, 0.34, 0.22].map((x) => x * pismo);
      const miejsce = dl - odBabli + promienie[2] * 0.5;
      const potrzeba = (r) => r.reduce((a, x) => a + 2 * x, 0) + odstep * (r.length - 1);
      while (promienie.length > 1 && potrzeba(promienie) * 0.55 > miejsce) promienie = promienie.slice(1);
      const skala = Math.max(0.55, Math.min(1, miejsce / potrzeba(promienie)));
      promienie = promienie.map((r) => r * skala);
      // przy dłuższym ogonku kółka rozchodzą się aż do czubka (pierwsze przy chmurce, ostatnie przy postaci)
      const zapas = Math.max(0, miejsce - potrzeba(promienie) * skala) / Math.max(1, promienie.length - 1);
      let droga = odBabli;
      for (const r of promienie) {
        const srodek = droga + r;
        if (miejsce <= 0) break;
        const tt = Math.min(1, srodek / (dl || 1));
        const x = b.x + ux * srodek - uy * bok * Math.sin(Math.PI * tt); const y = b.y + uy * srodek + ux * bok * Math.sin(Math.PI * tt);
        figury.push((ctx) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); });
        droga = srodek + r + odstep * skala + zapas;
      }
    }
  }
  return figury;
}

// Mostek (#371, plan komiksu A11): dwa dymki jednej postaci zrośnięte w jeden kształt – `dymek.mostek` = id drugiego dymka.
// Wspólny kształt rysuje NIŻSZY z pary (oba dymki + pasek między środkami jednym obrysem), wyższy rysuje już tylko
// swój tekst – dzięki temu obrys jest jeden, bez kreski w poprzek paska. Bez płótna (element poza stroną) – zwykły dymek.
// Elementy rysowane poza płótnem (PDF wektorowy) – lista elementów strony do szukania pary mostka.
export function listaDlaMostkow(obiekty) {
  for (const o of obiekty || []) if (o?.dymek) o._elementyStrony = obiekty;
}
export function partnerMostka(o) {
  const lista = o.canvas?.getObjects?.() || o._elementyStrony;
  if (!lista || !o.id) return null;
  const p = o.dymek?.mostek ? lista.find((x) => x.id === o.dymek.mostek && x.dymek && x !== o) : lista.find((x) => x.dymek?.mostek === o.id && x !== o);
  return p && p.visible !== false ? { p, nizej: lista.indexOf(o) < lista.indexOf(p) } : null;
}
function figuryZMostkiem(o, partner) {
  const figury = figuryDymka(o);
  const m = fabric.util.multiplyTransformMatrices(fabric.util.invertTransform(o.calcTransformMatrix()), partner.calcTransformMatrix());
  for (const f of figuryDymka(partner)) figury.push((ctx) => { ctx.save(); ctx.transform(...m); f(ctx); ctx.restore(); });
  // Szyjka między środkami (Andrzej 1.01.2027: „mają się łączyć jak bliźnięta syjamskie”, „naturalne dla każdego
  // rodzaju”): przy dymkach szeroka (schowana pod wypełnieniem), w połowie przewężona – obrys przechodzi gładko
  // z jednego dymka w drugi. Krzyk ma kolce także na szyjce, myśl – bąble, szept – ten sam przerywany obrys.
  const g = geometria(o); const h = Math.min(g.h, geometria(partner).h * Math.abs(partner.scaleY ?? 1) / Math.abs(o.scaleY ?? 1));
  const [x2, y2] = [m[4], m[5]];
  const dl = Math.hypot(x2, y2) || 1;
  const ux = x2 / dl; const uy = y2 / dl; const px = -uy; const py = ux;
  const rodzaj = o.dymek?.rodzaj || 'mowa';
  const pismo = o.fontSize || 4;
  if (rodzaj === 'narracja') {
    const hw = h * 0.22;
    figury.push((ctx) => { ctx.moveTo(px * hw, py * hw); ctx.lineTo(x2 + px * hw, y2 + py * hw); ctx.lineTo(x2 - px * hw, y2 - py * hw); ctx.lineTo(-px * hw, -py * hw); ctx.closePath(); });
    return figury;
  }
  const szer = h * 0.46; const waska = h * (rodzaj === 'krzyk' ? 0.3 : 0.24);
  const polSzer = (t) => waska + (szer - waska) * (0.5 + 0.5 * Math.cos(2 * Math.PI * t));
  // brzeg szyjki: gładki (mowa, szept), zęby (krzyk) albo kłęby (myśl) – tym samym krokiem co na obwodzie dymka
  const krok = rodzaj === 'krzyk' ? pismo * 1.1 : pismo * 1.3;
  const N = Math.max(12, Math.ceil(dl / (krok / (rodzaj === 'mysl' ? 6 : 2))));
  const los = losowanie(ziarnoDymka(o) ^ 0x51ed);
  const bok = (znak) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N; const d = dl * t;
    let w = polSzer(t);
    if (rodzaj === 'krzyk' && i % 2 === 1) w += pismo * (0.5 + los() * 0.5);
    if (rodzaj === 'mysl') w += pismo * 0.45 * Math.abs(Math.sin((Math.PI * d) / krok));
    return { x: ux * d + px * w * znak, y: uy * d + py * w * znak };
  });
  const lewa = bok(1); const prawa = bok(-1);
  figury.push((ctx) => {
    lewa.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    for (let i = prawa.length - 1; i >= 0; i -= 1) ctx.lineTo(prawa[i].x, prawa[i].y);
    ctx.closePath();
  });
  return figury;
}

// Rysowanie: najpierw wszystkie obrysy podwójną grubością, potem wszystkie wypełnienia – widać zewnętrzną połowę
// obrysu, czyli obrys całości (dymek z ogonkiem i bąblami jako jeden kształt), bez kresek w środku.
export function rysujDymek(ctx, o) {
  const d = o.dymek;
  if (!d) return;
  const mostek = partnerMostka(o);
  if (mostek && !mostek.nizej) return; // kształt narysował już niższy dymek pary
  const figury = mostek ? figuryZMostkiem(o, mostek.p) : figuryDymka(o);
  ctx.save();
  if (d.grubosc > 0 && d.obrys && d.obrys !== 'transparent') {
    ctx.lineWidth = d.grubosc * 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = d.obrys;
    // Szept: obrys przerywany (kreski ok. 4 grubości obrysu).
    if (d.rodzaj === 'szept') ctx.setLineDash([d.grubosc * 5, d.grubosc * 4]);
    for (const f of figury) { ctx.beginPath(); f(ctx); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  ctx.fillStyle = d.wypelnienie && d.wypelnienie !== 'transparent' ? d.wypelnienie : '#ffffff';
  for (const f of figury) { ctx.beginPath(); f(ctx); ctx.fill(); }
  ctx.restore();
}

// Uchwyt ogonka: kółko w punkcie ogonka; przeciąganie zmienia punkt (w mm względem lewego górnego rogu ramki).
function kontrolkaOgonka() {
  return new fabric.Control({
    cursorStyle: 'crosshair',
    actionName: 'ogonek',
    // Uchwyt dokładnie na czubku ogonka (#485): Fabric podaje tu macierz bez skali obiektu i powiększenia widoku
    // (pod uchwyty liczone od wymiarów), więc milimetry ogonka liczymy przez pełne przekształcenie elementu i widoku.
    // Wcześniej uchwyt stał bliżej środka dymka (o tyle dalej od czubka, im większe powiększenie), a pierwsze
    // przeciągnięcie przeskakiwało czubkiem pod kursor.
    positionHandler(wymiary, macierz, o) {
      const og = o.dymek?.ogonek;
      if (!og) return new fabric.Point(-10000, -10000);
      const vpt = o.canvas?.viewportTransform || [1, 0, 0, 1, 0, 0];
      return new fabric.Point(og.x - o.width / 2, og.y - o.height / 2).transform(fabric.util.multiplyTransformMatrices(vpt, o.calcTransformMatrix()));
    },
    actionHandler(zdarzenie, przeksztalcenie, x, y) {
      const o = przeksztalcenie.target;
      const lok = new fabric.Point(x, y).transform(fabric.util.invertTransform(o.calcTransformMatrix()));
      o.dymek = { ...o.dymek, ogonek: { x: Math.round((lok.x + o.width / 2) * 100) / 100, y: Math.round((lok.y + o.height / 2) * 100) / 100 } };
      o.dirty = true;
      return true;
    },
    render(ctx, left, top) {
      ctx.save();
      ctx.beginPath(); ctx.arc(left, top, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  });
}

// Dymek dostaje uchwyt ogonka (wywoływane dla każdego dodanego obiektu – także wczytanego z zapisu).
export function przygotujDymek(o) {
  if (!o?.dymek || o.type !== 'textbox') return;
  if (!o.controls.ogonek) o.controls = { ...o.controls, ogonek: kontrolkaOgonka() };
  o.objectCaching = false; // dymek i ogonek wychodzą poza ramkę – bez pamięci podręcznej (przycięłaby je)
}

// Czubek ogonka przypięty do miejsca na stronie (#468, „dymki źle się zachowują w zwykłym edytorze, szczególnie
// wypustka do postaci”): przesunięcie, powiększenie, zmiana szerokości albo obrót dymka nie zabiera czubka od postaci –
// zmienia się tylko dymek. Czubek przestawia się uchwytem ogonka. Zaznaczenie kilku elementów (np. kadr z dymkiem)
// przesuwa wszystko razem, z czubkiem.
const czubekNaScenie = (o) => new fabric.Point(o.dymek.ogonek.x - o.width / 2, o.dymek.ogonek.y - o.height / 2).transform(o.calcTransformMatrix());
export function przypnijOgonki(canvas) {
  canvas.on('before:transform', (e) => {
    const tr = e.transform;
    const o = tr?.target;
    if (!o?.dymek || tr.action === 'ogonek') { if (o) o._czubek = null; return; }
    o._czubek = o.dymek.ogonek && o.dymek.rodzaj !== 'narracja' ? czubekNaScenie(o) : null;
  });
  const trzymaj = (e) => {
    const o = e.target;
    if (!o?._czubek || !o.dymek?.ogonek) return;
    const lok = o._czubek.transform(fabric.util.invertTransform(o.calcTransformMatrix()));
    o.dymek = { ...o.dymek, ogonek: { x: Math.round((lok.x + o.width / 2) * 100) / 100, y: Math.round((lok.y + o.height / 2) * 100) / 100 } };
    o.dirty = true;
  };
  for (const z of ['object:moving', 'object:scaling', 'object:rotating', 'object:resizing', 'object:skewing']) canvas.on(z, trzymaj);
  canvas.on('mouse:up', () => { for (const o of canvas.getObjects()) if (o._czubek) o._czubek = null; });
}

// Łatka na ramkę tekstu: dymek zamiast tła ramki.
export function zainstalujDymki() {
  const P = fabric.Textbox.prototype;
  if (P._dymkiZainstalowane) return;
  P._dymkiZainstalowane = true;
  const tlo = P._renderBackground;
  P._renderBackground = function _renderBackground(ctx) {
    if (this.dymek) { rysujDymek(ctx, this); return; }
    tlo.call(this, ctx);
  };
  const pamiec = P.shouldCache;
  P.shouldCache = function shouldCache() { return this.dymek ? false : pamiec.call(this); };
}
