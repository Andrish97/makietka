// Kadry jako wycinki rysunku sceny (docs/PLAN-KOMIKS-AI-2.md, decyzja 31.12.2026): AI rysuje scenę raz, a plan ogólny,
// pełny, średni, zbliżenie i detal to wycinki tego samego obrazu – identyczne tło, stroje i ustawienie postaci, bez
// kosztu. Ten moduł liczy, który prostokąt obrazu sceny pokazuje kadr, i czy wycinek ma dość pikseli do druku.
// Inny kąt (z góry, z dołu, zza pleców) wymaga osobnego rysunku – moduł to zgłasza. Moduł bez zależności od edytora.
//
// Położenie postaci na rysunku sceny: ramki w częściach obrazu (0–1): { imie, x, y, w, h } – cała postać od czubka
// głowy do stóp (ustawione ręcznie albo odczytane z obrazu). Bez ramek kadr celuje w środek obrazu.

import { idUjecia } from './komiks-scenariusz.js';
import { proporcjaLiczbowo } from './komiks-ujecia.js';

// Ujęcia, których nie da się wyciąć z rysunku sceny – inny punkt widzenia kamery.
export const UJECIA_OSOBNE = ['zGory', 'zDolu', 'zaPlecami'];
export const wymagaOsobnegoRysunku = (ujecie) => UJECIA_OSOBNE.includes(idUjecia(ujecie));

// Wysokość wycinka względem wysokości postaci (od czubka głowy do stóp) i jego górny brzeg (w wysokościach postaci,
// liczony od czubka głowy w górę – ujemny = nad głową). Plan pełny: cała postać z zapasem; średni: od pasa w górę;
// zbliżenie: głowa i ramiona (głowa to ok. 1/7 wysokości postaci); detal: mniej niż twarz.
const SKALE = {
  pelny: { wys: 1.2, gora: -0.1 },
  sredni: { wys: 0.62, gora: -0.08 },
  zblizenie: { wys: 0.26, gora: -0.04 },
  detal: { wys: 0.16, gora: 0.02 },
};

const ogr = (v, a, b) => Math.min(b, Math.max(a, v));

// Ramka obejmująca wybrane postacie (części obrazu) albo null.
function ramkaGrupy(ramki) {
  const r = ramki.filter((x) => x && x.w > 0 && x.h > 0);
  if (!r.length) return null;
  const x = Math.min(...r.map((q) => q.x)); const y = Math.min(...r.map((q) => q.y));
  const x2 = Math.max(...r.map((q) => q.x + q.w)); const y2 = Math.max(...r.map((q) => q.y + q.h));
  return { x, y, w: x2 - x, h: y2 - y, wysPostaci: Math.max(...r.map((q) => q.h)) };
}

const bez = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').toLowerCase().trim();

// Wycinek kadru z rysunku sceny.
//   obraz – { szer, wys } w pikselach; ramki – położenie postaci; ujecie – nazwa albo id ujęcia;
//   naKogo – imiona postaci, na które patrzy kamera (puste – wszystkie z ramek); proporcja – kształt kadru („4:3”).
// Zwraca { x, y, w, h } w częściach obrazu, { osobny: true } dla ujęć z innym punktem widzenia.
export function wycinekKadru({ obraz, ramki = [], ujecie = '', naKogo = [], proporcja = '4:3' }) {
  const id = idUjecia(ujecie);
  if (UJECIA_OSOBNE.includes(id)) return { osobny: true };
  const ia = obraz.szer / obraz.wys; // proporcja obrazu
  const a = proporcjaLiczbowo(proporcja); // proporcja kadru (szer./wys. w pikselach)
  // największy wycinek o proporcji kadru (w częściach obrazu)
  const maxW = ia > a ? a / ia : 1; const maxH = ia > a ? 1 : ia / a;
  // zbliżenie i detal bez wskazanej postaci – pierwsza postać (główna w kadrze), nie cała grupa
  const blisko = id === 'zblizenie' || id === 'detal';
  const wybrane = naKogo.length ? ramki.filter((r) => naKogo.some((n) => bez(n) === bez(r.imie))) : (blisko ? ramki.slice(0, 1) : ramki);
  const g = ramkaGrupy(wybrane.length ? wybrane : ramki);
  const s = SKALE[id];
  let w; let h; let cx; let gora;
  if (!g || !s) {
    // widok ogólny, ujęcie bez nazwy albo brak ramek: cały obraz w kształcie kadru, wokół postaci (albo środka)
    w = maxW; h = maxH;
    cx = g ? g.x + g.w / 2 : 0.5;
    const cy = g ? g.y + g.h / 2 : 0.5;
    gora = cy - h / 2;
  } else {
    h = Math.max(g.wysPostaci * s.wys, g.h * (id === 'pelny' ? s.wys : 0));
    w = h * a / ia;
    // kilka postaci obok siebie: wycinek musi zmieścić całą grupę wszerz (z małym zapasem)
    if (!blisko && w < g.w * 1.1) { w = g.w * 1.1; h = w * ia / a; }
    if (w > maxW || h > maxH) { const k = Math.min(maxW / w, maxH / h); w *= k; h *= k; }
    cx = g.x + g.w / 2;
    gora = g.y + g.wysPostaci * s.gora;
  }
  const x = ogr(cx - w / 2, 0, 1 - w);
  const y = ogr(gora, 0, 1 - h);
  const z = (v) => Math.round(v * 1e4) / 1e4;
  return { x: z(x), y: z(y), w: z(w), h: z(h) };
}

// Wycinek → ognisko obrazu w zapisie Makietki (zasob.ognisko / obraz_kadr: punkt na środku kadru i powiększenie
// względem obrazu dopasowanego „na wypełnienie” kadru – komiks-narzedzia.js, kadrObrazu).
export function ogniskoZWycinka(wycinek, obraz, proporcja) {
  const ia = obraz.szer / obraz.wys; const a = proporcjaLiczbowo(proporcja);
  const maxH = ia > a ? 1 : ia / a;
  const z = (v) => Math.round(v * 1e4) / 1e4;
  return { x: z(wycinek.x + wycinek.w / 2), y: z(wycinek.y + wycinek.h / 2), skala: z(Math.max(1, maxH / wycinek.h)) };
}

// Czy wycinek ma dość pikseli: druk – rozdzielczość w dpi przy szerokości kadru w mm; ekran (slajdy) – względem
// szerokości slajdu w pikselach (szer. kadru w częściach slajdu × 1920). Progi: druk 240 dpi wystarcza do komiksu,
// poniżej 150 dpi widać rozmycie; na ekranie wystarcza 100% pikseli, 70% jeszcze uchodzi.
export const PROG_DRUKU = { dobrze: 240, slabo: 150 };
export function jakoscWycinka({ wycinek, obraz, szerMm = null, czescSlajdu = null, szerSlajdu = 1920 }) {
  const px = wycinek.w * obraz.szer;
  if (szerMm) {
    const dpi = Math.round(px / (szerMm / 25.4));
    return { dpi, ocena: dpi >= PROG_DRUKU.dobrze ? 'dobrze' : dpi >= PROG_DRUKU.slabo ? 'slabo' : 'za-malo' };
  }
  const potrzeba = (czescSlajdu || 1) * szerSlajdu;
  const r = px / potrzeba;
  return { procent: Math.round(r * 100), ocena: r >= 1 ? 'dobrze' : r >= 0.7 ? 'slabo' : 'za-malo' };
}

// Ile razy trzeba powiększyć obraz sceny, żeby wycinek miał „dobrze” w druku (1 – nie trzeba; zaokrąglone w górę do
// 2 albo 4 – tyle dają powiększenia AI).
export function potrzebnePowiekszenie({ wycinek, obraz, szerMm }) {
  const { dpi } = jakoscWycinka({ wycinek, obraz, szerMm });
  if (dpi >= PROG_DRUKU.dobrze) return 1;
  return PROG_DRUKU.dobrze / dpi <= 2 ? 2 : 4;
}
