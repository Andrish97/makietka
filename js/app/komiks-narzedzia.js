/* global fabric */
// Narzędzia trybu „Komiks” (#364, plan komiksu A5–A7): pasek widoczny w sekcji typu „Komiks” – dymek, kadry (gotowe
// układy z rynną, kadry na spad), podział kadru dwoma kliknięciami (także ukośny), scenariusz (tabela) i „Ustaw dymki”
// (dymki z tabeli, js/dialogi.js). Działa bez AI; AI korzysta z tych samych kadrów, tabeli i dymków.

import { prostokatyUkladu, punktyProstokata, rodzajFormatu } from '../komiks-uklady.js';
import { siatkaKadrow, podzielKadr, naSpad, rynnaPodPunktem, przesunRynne, polaczKadry, numerujKadry, UKLADY_KADROW, kawalkiWebtoonu, NAJWIECEJ_NA_SLAJDZIE, wygladKadrow as wygladKadrowProjektu, rynnaWygladu, obszarKadrow, stylKadru } from '../kadry.js';
import { dymkiZTabeli, kolumnyDialogu, kolumnyTekstu, bezOgonkow as bezOgonkowDialogu } from '../dialogi.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis } from './zapis.js';
import { typSekcji } from '../typ-sekcji.js';
import { $, powiadom, pobierz } from '../ui.js';
import { stan, edytor, biezacaSekcja } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { stylKomiksu, wartosciStylu, zastosujStyl } from '../style-tekstu.js';
import { kolorPostaci, karty } from '../postacie.js';
import { marginesDymka } from '../dymek.js';
import { oknoPostaci } from './komiks-postacie.js';
import { planImportu, wstawStrone, wstawDoKadru, pusteKadry } from '../import-stron.js';
import { przyjmijPlik, wymiaryPliku, poNazwie, usunObraz } from '../obrazy-projektu.js';
import { nowaStrona, uid, uporzadkujStrony } from '../projekt.js';
import { wygladDymka, maWygladDymkow, zastosujWygladDymkow } from '../dymki-wyglad.js';
import { biblioteka } from '../biblioteki.js';
import { kadryStrony, stylProjektu, STYL_DOMYSLNY, STYL_WLASNY, wzorStyluProjektu, jakoscKomiksu, jakoscNowegoKomiksu, opisUjeciaBazowego, tekstZBazowego } from '../komiks-ai.js';
import { zapytanieScenariusza, scenariuszZOdpowiedzi, zapiszScenariusz } from '../komiks-scenariusz-ai.js';
import { tekstZOdpowiedzi } from '../ai-tekst.js';
import { zadanie } from '../ai-dostawcy.js';
import { MODEL_TEKSTU, kosztZUzycia, zapiszWydatek, szacujTekst } from '../ai-koszty.js';
import { czytajPlikTekstu } from '../import-tekstu.js';
import { otwartySejf } from './sejf-ai.js';
import { KOLUMNY_SCENARIUSZA, scenariuszZTabeli } from '../komiks-scenariusz.js';
import { KSZTALTY, ksztaltAuto, najblizszyKsztalt } from '../komiks-ujecia.js';
import { menuPrzy } from './menu-przycisku.js';
import { generujIWstaw } from './generuj-obraz.js';
import { JAKOSCI_OBRAZU, szacujObraz, opisKosztu } from '../ai-koszty.js';
import { proporcjaRamki } from '../ai-obrazy.js';
import { dataUrlZasobu, adresZasobu } from '../zasoby.js';
import { wycinekKadru, wymagaOsobnegoRysunku, sposobUjecia, zapytaniePolozenia, polozenieZOdpowiedzi } from '../komiks-wycinki.js';

export const wKomiksie = () => stan.tryb === 'strona' && typSekcji(biezacaSekcja()) === 'komiks';

export { UKLADY_KADROW };


// Obszar kadrów na bieżącej stronie płótna (w marginesach) i format strony; i – strona płótna (w rozkładówce 0 albo 1).
function obszarStrony(i = edytor.aktywna) {
  const s = edytor.strony[i];
  const { szerokosc_mm: w, wysokosc_mm: h, spad_mm: spad = 0 } = edytor.wydruk;
  const m = s.marg;
  return { x0: s.x, obszar: { x: s.x + m.lewy, y: m.gora, w: w - m.lewy - m.prawy, h: h - m.gora - m.dol }, strona: { w, h }, spad };
}

const STYL_KADRU = { fill: '#ffffff', stroke: '#1a1a1a', strokeWidth: 0.6, strokeUniform: true, strokeLineJoin: 'miter' };

// Kadr na płótnie z punktów w układzie płótna; wygląd (#445) – ramki z obrysem albo bez obrysu.
function nowyKadr(punkty, nr, wyglad = 'ramki') {
  const st = stylKadru(wyglad);
  const styl = wyglad === 'ramki' ? STYL_KADRU : { ...STYL_KADRU, fill: st.tlo, stroke: null, strokeWidth: 0 };
  const k = new fabric.Polygon(punkty.map((p) => ({ x: p.x, y: p.y })), { ...styl, kadr_nr: nr, nazwa: t('komiks.kadrNr', { nr }) });
  return k;
}

// Punkty kadru (wielokąta) w układzie płótna.
function punktyKadru(o) {
  const m = o.calcTransformMatrix();
  return o.points.map((p) => new fabric.Point(p.x - o.pathOffset.x, p.y - o.pathOffset.y).transform(m)).map((p) => ({ x: p.x, y: p.y }));
}

const kadryNaStronie = (i = edytor.aktywna) => {
  const { x0, strona } = obszarStrony(i);
  // w rozkładówce – ta sama strona, na którą element trafi przy zapisie (kadr przez grzbiet: lewa, #445)
  if (edytor.rozkladowka) return edytor.canvas.getObjects().filter((o) => o.kadr_nr != null && !o.zWzorca && edytor.stronaObiektu(o) === i);
  return edytor.canvas.getObjects().filter((o) => o.kadr_nr != null && !o.zWzorca && o.left >= x0 - 20 && o.left < x0 + strona.w + 20);
};

// Numery kadrów w kolejności czytania (po każdej zmianie kadrów).
function przenumeruj(i = edytor.aktywna) {
  const kadry = kadryNaStronie(i);
  const kolejne = numerujKadry(kadry.map((o) => punktyKadru(o)));
  for (const o of kadry) {
    const pk = JSON.stringify(punktyKadru(o));
    const nr = kolejne.findIndex((q) => JSON.stringify(q) === pk) + 1;
    o.set({ kadr_nr: nr, nazwa: t('komiks.kadrNr', { nr }) });
  }
}

// Układ kadrów na stronie (zastępuje dotychczasowe kadry tej strony; obraz kadru przechodzi do nowego kadru o tym samym
// numerze – #451, zmiana układu bez rysowania od nowa).
// wyglad (#445): ramki | bez-ramek | slajdy; przezRozkladowke – jeden układ na obie strony widocznej rozkładówki
// (kadry mogą przechodzić przez grzbiet – ciągłość obrazu na rozkładówce).
export function ulozKadry(idUkladu, { rynna = 4, naSpadStrony = false, wyglad = 'ramki', przezRozkladowke = false } = {}) {
  const u = UKLADY_KADROW.find((x) => x.id === idUkladu) || UKLADY_KADROW[0];
  const dwie = przezRozkladowke && edytor.rozkladowka;
  const strony = dwie ? [0, 1] : [edytor.aktywna];
  const a = obszarStrony(strony[0]);
  const { strona, spad, x0 } = a;
  const obrazy = new Map();
  for (const i of strony) for (const o of kadryNaStronie(i)) { if (o.zasob || o.z_ujecia) obrazy.set(`${i}|${o.kadr_nr}`, { zasob: o.zasob, z_ujecia: o.z_ujecia }); edytor.canvas.remove(o); }
  const r = rynnaWygladu(wyglad, rynna);
  let obszar;
  if (dwie) {
    const b = obszarStrony(1);
    const lewa = obszarKadrow(wyglad, { wMarginesach: { ...a.obszar, x: a.obszar.x - a.x0 }, strona, spad });
    const prawa = obszarKadrow(wyglad, { wMarginesach: { ...b.obszar, x: b.obszar.x - b.x0 }, strona: b.strona, spad: b.spad });
    const od = a.x0 + lewa.x; const doX = b.x0 + prawa.x + prawa.w;
    obszar = { x: od, y: Math.max(lewa.y, prawa.y), w: doX - od, h: Math.min(lewa.y + lewa.h, prawa.y + prawa.h) - Math.max(lewa.y, prawa.y) };
  } else {
    const o = obszarKadrow(wyglad, { wMarginesach: { ...a.obszar, x: a.obszar.x - x0 }, strona, spad });
    obszar = { ...o, x: o.x + x0 };
  }
  let kadry = siatkaKadrow(obszar, u.wiersze, r);
  if (naSpadStrony && wyglad === 'ramki' && !dwie) {
    const lok = { ...obszar, x: obszar.x - x0 };
    kadry = kadry.map((k) => naSpad(k.map((p) => ({ x: p.x - x0, y: p.y })), lok, strona, spad).map((p) => ({ x: p.x + x0, y: p.y })));
  }
  const nowe = kadry.map((k, i) => nowyKadr(k, i + 1, wyglad));
  // kadry na spodzie strony – obrazy i dymki nad nimi
  nowe.forEach((k, i) => edytor.canvas.insertAt(i, k));
  // numery w kolejności czytania – osobno na każdej stronie (kadr przez grzbiet należy do lewej strony)
  for (const i of strony) przenumeruj(i);
  for (const k of nowe) {
    const z = obrazy.get(`${dwie ? edytor.stronaObiektu(k) : strony[0]}|${k.kadr_nr}`);
    if (z?.z_ujecia) k.set({ z_ujecia: z.z_ujecia });
    if (z?.zasob) edytor.wstawObrazDoKsztaltu(k, z.zasob);
  }
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz();
  return nowe.length;
}

// Układ strony z zestawu (js/komiks-uklady.js, Andrzej 1.01.2027): puste miejsca na ujęcia na bieżącej stronie albo
// na całej widocznej rozkładówce. Kadry tej strony (obu stron) zastępuje; obraz przechodzi do kadru o tym samym numerze.
// wyglad: ramki (w marginesach) | bez-ramek (do krawędzi spadu, na grzbiecie bez spadu).
export function ulozUklad(uklad, { rozkladowka = false, rynna = 4, wyglad = 'ramki' } = {}) {
  if (!uklad) return 0;
  const dwie = rozkladowka && edytor.rozkladowka;
  const strony = dwie ? [0, 1] : [edytor.aktywna];
  const obrazy = new Map();
  for (const i of strony) for (const o of kadryNaStronie(i)) { if (o.zasob || o.z_ujecia) obrazy.set(`${i}|${o.kadr_nr}`, { zasob: o.zasob, z_ujecia: o.z_ujecia }); edytor.canvas.remove(o); }
  const w = wyglad === 'slajdy' ? 'bez-ramek' : wyglad;
  const obszarNa = (i, bok) => {
    const a = obszarStrony(i);
    if (w === 'ramki') return a.obszar;
    let x = a.x0 - a.spad; let x1 = a.x0 + a.strona.w + a.spad;
    if (bok === 'lewa') x1 = a.x0 + a.strona.w; // na grzbiecie bez spadu
    if (bok === 'prawa') x = a.x0;
    return { x, y: -a.spad, w: x1 - x, h: a.strona.h + 2 * a.spad };
  };
  const obszary = dwie ? [obszarNa(0, 'lewa'), obszarNa(1, 'prawa')] : obszarNa(strony[0]);
  const r = rodzajFormatu(edytor.wydruk) === 'slajd' ? 0 : rynna;
  const nowe = prostokatyUkladu(uklad, obszary, r).map((q, i) => nowyKadr(punktyProstokata(q), i + 1, w));
  nowe.forEach((k, i) => edytor.canvas.insertAt(i, k));
  for (const i of strony) przenumeruj(i);
  for (const k of nowe) {
    const z = obrazy.get(`${dwie ? edytor.stronaObiektu(k) : strony[0]}|${k.kadr_nr}`);
    if (z?.z_ujecia) k.set({ z_ujecia: z.z_ujecia });
    if (z?.zasob) edytor.wstawObrazDoKsztaltu(k, z.zasob);
  }
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz();
  return nowe.length;
}




// ---------- Podział kadru: dwa kliknięcia wyznaczają linię (także ukośną) ----------
let podzial = null; // { a } po pierwszym kliknięciu
export const narzedziePodzialu = () => Boolean(podzial);
export function zacznijPodzial() {
  if (!wKomiksie()) return;
  podzial = { a: null };
  document.querySelector('[data-akcja="komiks-kadry"]')?.setAttribute('aria-pressed', 'true');
  powiadom(t('komiks.podzielPodpowiedz'));
}
export function zakonczPodzial() {
  podzial = null;
  document.querySelector('[data-akcja="komiks-kadry"]')?.setAttribute('aria-pressed', 'false');
}

// Dzieli kadry przecięte linią a→b; zwraca liczbę podzielonych kadrów.
export function podzielKadryLinia(a, b, rynna = 4) {
  let ile = 0;
  for (const o of kadryNaStronie()) {
    const czesci = podzielKadr(punktyKadru(o), a, b, rynna);
    if (!czesci) continue;
    const i = edytor.canvas.getObjects().indexOf(o);
    edytor.canvas.remove(o);
    czesci.forEach((q, j) => edytor.canvas.insertAt(i + j, nowyKadr(q, 0)));
    ile += 1;
  }
  if (ile) { przenumeruj(); edytor.canvas.requestRenderAll(); edytor.zatwierdz(); }
  return ile;
}

// ---------- Swobodny układ kadrów: rynna do przeciągania, łączenie, kadr na spad ----------
// Punkty kadru (w układzie płótna) ustawione wprost: bez obrotu i skali, położenie z punktów.
function ustawPunktyKadru(o, punkty) {
  o.set({ angle: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, flipX: false, flipY: false, points: punkty.map((p) => ({ x: p.x, y: p.y })) });
  o.setBoundingBox(true);
  o.set('dirty', true);
  o.setCoords();
}
const ramkaPunktow = (k) => { const xs = k.map((p) => p.x); const ys = k.map((p) => p.y); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
// dymki kadru ujęcia idą za nim (to samo miejsce w kadrze)
function dymkiZaZmiana(o, przed, po, dymki) {
  for (const { d, left, top } of dymki) {
    d.set({ left: po.x + (left - przed.x) * (przed.w ? po.w / przed.w : 1), top: po.y + (top - przed.y) * (przed.h ? po.h / przed.h : 1) });
    d.setCoords();
  }
}
let laczenie = null;
// „Połącz z sąsiednim”: kliknięcie następnego kadru łączy go z wybranym (treść i obraz zostają z wybranego).
export function zacznijLaczenie(o) {
  if (!o || o.kadr_nr == null) return;
  laczenie = { o };
  powiadom(t('komiksUklad.laczeniePodpowiedz'));
}
export function polaczZKadrem(a, b) {
  const c = edytor.canvas;
  if (!a || !b || a === b || b.kadr_nr == null) return false;
  const przed = ramkaPunktow(punktyKadru(a));
  const dymki = a.z_ujecia ? dymkiKadru(a).map((d) => ({ d, left: d.left, top: d.top })) : [];
  const zB = b.z_ujecia ? `${b.z_ujecia.strona}/${b.z_ujecia.kadr}` : null;
  ustawPunktyKadru(a, polaczKadry(punktyKadru(a), punktyKadru(b)));
  c.remove(b);
  dymkiZaZmiana(a, przed, ramkaPunktow(punktyKadru(a)), dymki);
  przenumeruj();
  c.setActiveObject(a);
  c.requestRenderAll();
  edytor.zatwierdz();
  powiadom(zB ? t('komiksUklad.polaczonoUjecie', { ujecie: zB }) : t('komiksUklad.polaczono'));
  return true;
}
// Kadr na spad i z powrotem: krawędzie przy brzegu obszaru kadrów idą do krawędzi spadu (albo wracają).
export function przelaczSpadKadru(o) {
  if (!o || o.kadr_nr == null) return false;
  const i = edytor.stronaObiektu ? edytor.stronaObiektu(o) : edytor.aktywna;
  const a = obszarStrony(i);
  const lok = obszarKadrow(wygladKadrow(stan.projekt), { wMarginesach: { ...a.obszar, x: a.obszar.x - a.x0 }, strona: a.strona, spad: a.spad });
  const pk = punktyKadru(o).map((p) => ({ x: p.x - a.x0, y: p.y }));
  const tol = 0.6;
  const naSpadzie = pk.some((p) => Math.abs(p.x + a.spad) <= tol || Math.abs(p.x - a.strona.w - a.spad) <= tol || Math.abs(p.y + a.spad) <= tol || Math.abs(p.y - a.strona.h - a.spad) <= tol);
  const nowe = naSpadzie
    ? pk.map((p) => ({ x: Math.abs(p.x + a.spad) <= tol ? lok.x : Math.abs(p.x - a.strona.w - a.spad) <= tol ? lok.x + lok.w : p.x, y: Math.abs(p.y + a.spad) <= tol ? lok.y : Math.abs(p.y - a.strona.h - a.spad) <= tol ? lok.y + lok.h : p.y }))
    : naSpad(pk, lok, a.strona, a.spad, 1);
  if (JSON.stringify(nowe) === JSON.stringify(pk)) { powiadom(t('komiksUklad.spadNieDotyka'), true); return false; }
  const przed = ramkaPunktow(punktyKadru(o));
  const dymki = o.z_ujecia ? dymkiKadru(o).map((d) => ({ d, left: d.left, top: d.top })) : [];
  ustawPunktyKadru(o, nowe.map((p) => ({ x: p.x + a.x0, y: p.y })));
  dymkiZaZmiana(o, przed, ramkaPunktow(punktyKadru(o)), dymki);
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz();
  return true;
}

export function podlaczKomiks() {
  const c = edytor.canvas;
  if (!c || c._komiks) return;
  c._komiks = true;
  // Rynna między kadrami do przeciągania: krawędzie kadrów po obu stronach idą razem, z obrazami i dymkami.
  let rynna = null;
  const punkt = (opt) => opt.scenePoint || c.getScenePoint?.(opt.e) || c.getPointer(opt.e);
  c.on('mouse:down', (opt) => {
    if (laczenie) {
      const b = opt.target;
      const a = laczenie.o;
      laczenie = null;
      if (b && b.kadr_nr != null && b !== a) polaczZKadrem(a, b); else powiadom(t('komiksUklad.laczenieAnulowane'));
      return;
    }
    if (podzial || !wKomiksie() || (opt.target && opt.target.kadr_nr == null && !opt.target.zWzorca)) return;
    const p = punkt(opt);
    const kadry = kadryNaStronie();
    const pts = kadry.map(punktyKadru);
    const r = rynnaPodPunktem(pts, p, { maxRynna: Math.max(8, (stan.projekt.komiks_kadry?.rynna ?? 4) * 2 + 2) });
    if (!r) return;
    rynna = { r, start: p, kadry, pts, ramki: pts.map(ramkaPunktow), dymki: kadry.map((o) => (o.z_ujecia ? dymkiKadru(o).map((d) => ({ d, left: d.left, top: d.top })) : [])), zaznaczanie: c.selection };
    c.selection = false;
    c.discardActiveObject();
    opt.e?.preventDefault?.();
  });
  c.on('mouse:move', (opt) => {
    if (!rynna) {
      if (!wKomiksie() || podzial || opt.target?.kadr_nr == null && opt.target) return;
      const p = punkt(opt);
      const r = kadryNaStronie().length > 1 ? rynnaPodPunktem(kadryNaStronie().map(punktyKadru), p) : null;
      if (r) c.setCursor(r.os === 'x' ? 'col-resize' : 'row-resize');
      return;
    }
    const p = punkt(opt);
    const { r } = rynna;
    const { kadry: nowe } = przesunRynne(rynna.pts, r, p[r.os] - rynna.start[r.os]);
    rynna.kadry.forEach((o, i) => {
      if (!r.przed.includes(i) && !r.za.includes(i)) return;
      ustawPunktyKadru(o, nowe[i]);
      dymkiZaZmiana(o, rynna.ramki[i], ramkaPunktow(nowe[i]), rynna.dymki[i]);
    });
    c.setCursor(r.os === 'x' ? 'col-resize' : 'row-resize');
    c.requestRenderAll();
  });
  c.on('mouse:up', () => {
    if (!rynna) return;
    c.selection = rynna.zaznaczanie;
    rynna = null;
    edytor.zatwierdz();
  });
  c.on('mouse:down', (opt) => {
    if (!podzial) return;
    if (!wKomiksie()) { zakonczPodzial(); return; }
    const p = opt.scenePoint || c.getScenePoint?.(opt.e) || c.getPointer(opt.e);
    if (!podzial.a) { podzial.a = { x: p.x, y: p.y }; return; }
    const ile = podzielKadryLinia(podzial.a, { x: p.x, y: p.y });
    zakonczPodzial();
    powiadom(ile ? t('komiks.podzielono', { ile }) : t('komiks.liniaNieTnie'), !ile);
  });
  document.addEventListener('keydown', (e) => { if (podzial && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); zakonczPodzial(); } }, true);
  // Kadr ujęcia z dymkami to jedna całość (#455): dymki ze scenariusza idą za kadrem przy przesuwaniu i skalowaniu
  // (to samo miejsce w kadrze).
  let ruch = null;
  c.on('before:transform', ({ transform }) => {
    const o = transform?.target;
    ruch = o?.z_ujecia && o.kadr_nr != null ? { o, r: prostokat(o), dymki: dymkiKadru(o).map((d) => ({ d, left: d.left, top: d.top })) } : null;
  });
  const idzZaKadrem = (e) => {
    if (!ruch || e.target !== ruch.o) return;
    const n = prostokat(ruch.o);
    for (const { d, left, top } of ruch.dymki) {
      d.set({ left: n.x + (left - ruch.r.x) * (ruch.r.w ? n.w / ruch.r.w : 1), top: n.y + (top - ruch.r.y) * (ruch.r.h ? n.h / ruch.r.h : 1) });
      d.setCoords();
    }
  };
  c.on('object:moving', idzZaKadrem);
  c.on('object:scaling', idzZaKadrem);
  c.on('object:moving', (e) => { if (wKomiksie() && e.target?.dymek && !e.e?.altKey) przyciagnijDoKadru(e.target); });
  c.on('object:modified', (e) => {
    idzZaKadrem(e);
    ruch = null;
  });
}
// Dymek przy przesuwaniu przyciąga się do marginesu kadru, w którym leży jego środek (Alt – bez przyciągania).
export const MARGINES_DYMKA_W_KADRZE = 2.5;
export function przyciagnijDoKadru(d) {
  const c = edytor.canvas;
  const sr = d.getCenterPoint();
  const kadr = c.getObjects().filter((o) => o.kadr_nr != null && !o.zWzorca && o.points).map((o) => ({ o, r: ramkaPunktow(punktyKadru(o)) }))
    .find(({ r }) => sr.x >= r.x && sr.x <= r.x + r.w && sr.y >= r.y && sr.y <= r.y + r.h);
  if (!kadr) return null;
  const m = MARGINES_DYMKA_W_KADRZE + (kadr.o.strokeWidth || 0) / 2;
  const wn = { x1: kadr.r.x + m, y1: kadr.r.y + m, x2: kadr.r.x + kadr.r.w - m, y2: kadr.r.y + kadr.r.h - m };
  const b = d.getBoundingRect();
  const md = marginesDymka(d) * Math.abs(d.scaleX ?? 1);
  const k = { x1: b.left - md, y1: b.top - md, x2: b.left + b.width + md, y2: b.top + b.height + md };
  const tol = 6 / (c.getZoom?.() || 1);
  let dx = 0; let dy = 0;
  if (Math.abs(k.x1 - wn.x1) < tol) dx = wn.x1 - k.x1; else if (Math.abs(k.x2 - wn.x2) < tol) dx = wn.x2 - k.x2;
  if (Math.abs(k.y1 - wn.y1) < tol) dy = wn.y1 - k.y1; else if (Math.abs(k.y2 - wn.y2) < tol) dy = wn.y2 - k.y2;
  if (dx || dy) { d.set({ left: d.left + dx, top: d.top + dy }); d.setCoords(); }
  return { dx, dy };
}

// Dymki ze scenariusza kadru ujęcia na płótnie (klucz dymka zaczyna się od „strona|kadr|”).
function dymkiKadru(o) {
  const pref = `${o.z_ujecia.strona}|${o.z_ujecia.kadr}|`;
  return edytor.canvas.getObjects().filter((d) => d !== o && String(d.z_dialogu?.klucz || '').startsWith(pref) && !d.group);
}

// ---------- Scenariusz i dymki z tabeli ----------
export { KOLUMNY_SCENARIUSZA };
const jestScenariuszem = (tb) => kolumnyDialogu(tb).strona >= 0 && kolumnyDialogu(tb).tekst >= 0;
// Scenariusz komiksu, w którym pracujemy (aktywnyKomiks): tabela sekcji (sekcja.komiks_scenariusz); pierwszy komiks
// projektu bez własnej – pierwsza tabela scenariusza, której nie zajął inny komiks (projekty sprzed 31.12).
export const scenariuszProjektu = (p = stan.projekt) => {
  const tabele = (p.tabele || []).filter(jestScenariuszem);
  const sek = aktywnyKomiks(p);
  const wlasna = sek?.komiks_scenariusz && tabele.find((tb) => tb.id === sek.komiks_scenariusz);
  if (wlasna) return wlasna;
  if (sek && sek !== sekcjeKomiksu(p)[0]) return null;
  const zajete = new Set(sekcjeKomiksu(p).map((x) => x.komiks_scenariusz).filter(Boolean));
  return tabele.find((tb) => !zajete.has(tb.id)) || null;
};

// Tabela scenariusza (tworzona przy pierwszym użyciu – z przykładowym wierszem) i okno Dane na niej.
export async function otworzScenariusz({ bezOkna = false } = {}) {
  const p = stan.projekt;
  let tb = scenariuszProjektu();
  if (!tb) {
    zapiszBiezacyCel();
    const sek = aktywnyKomiks(p);
    const drugi = sek && sek !== sekcjeKomiksu(p)[0];
    tb = { id: `t_scenariusz_${Date.now().toString(36)}`, nazwa: drugi ? `${t('komiks.scenariusz')} – ${sek.nazwa}` : t('komiks.scenariusz'), kolumny: [...KOLUMNY_SCENARIUSZA], wiersze: [['1', '1', '', '', '', '', '', '', t('komiks.przykladPostac'), t('komiks.przykladTekst'), 'mowa']] };
    p.tabele = [...(p.tabele || []), tb];
    if (sek) sek.komiks_scenariusz = tb.id;
    // pierwszy komiks projektu (bez żadnego ujęcia) – tańszy model jak w nowym komiksie
    if (!Object.values(p.zasoby || {}).some((z) => z?.ujecie)) jakoscNowegoKomiksu(p);
    zaplanujZapis();
  }
  const dane = window.seriodruk?.dane;
  if (dane && !bezOkna) { dane.otworz(); dane.idTabeli = tb.id; dane.rysuj?.(); }
  return tb;
}

// Dymki ze scenariusza na stronach komiksu: strona 1 w tabeli = pierwsza strona sekcji „Komiks” (okładka i inne
// sekcje się nie liczą); projekt bez sekcji komiksu – numer strony w projekcie.
export const sekcjeKomiksu = (p) => (p?.sekcje || []).filter((x) => typSekcji(x) === 'komiks');

// ---------- Sekcja komiksu = osobny komiks (Andrzej 31.12) ----------
// Każda sekcja „Komiks” ma własny scenariusz (sekcja.komiks_scenariusz), własne ujęcia (zasob.ujecie.sekcja), układ
// i dymki; karty (postacie, miejsca, stroje, rekwizyty) i styl są wspólne dla projektu. Narzędzia komiksu działają
// w komiksie aktywnym (p.komiks_aktywny – sekcja bieżącej strony, ustawiana przy przejściu do niej). Stan komiksu
// aktywnego jest w p.komiks_kadry i p.komiks_ai.sposoby (jak dotąd), pozostałych – w ich sekcjach (sekcja.komiks).
// Pierwszy komiks projektu przyjmuje obrazy ujęć bez sekcji (projekty sprzed podziału).
// Projekty sprzed podziału z kilkoma sekcjami komiksu miały jeden komiks na wszystkie sekcje (strony liczone przez
// sekcje) – zostają tak (p.komiks_razem); sekcja dodana potem przez „Nowa część historii” jest osobna (komiks_osobny).
// Decyzja zapada raz, przy pierwszym użyciu komiksu w projekcie.
function grupaRazem(p) {
  if (!p) return null;
  const l = sekcjeKomiksu(p);
  if (p.komiks_razem === undefined && l.length) {
    p.komiks_razem = l.length > 1 && !p.komiks_aktywny && !l.some((x) => x.komiks_scenariusz || x.komiks || x.komiks_osobny);
  }
  if (!p.komiks_razem) return null;
  const g = l.filter((x) => !x.komiks_osobny);
  return g.length > 1 ? g : null;
}
export const aktywnyKomiks = (p = stan.projekt) => {
  const l = sekcjeKomiksu(p);
  const a = l.find((x) => x.id === p?.komiks_aktywny) || l[0] || null;
  const g = grupaRazem(p);
  return g && g.includes(a) ? g[0] : a;
};
// Sekcje bieżącego komiksu (zwykle jedna; w starym projekcie „razem” – wszystkie jego sekcje).
const sekcjeAktywnegoKomiksu = (p) => { const a = aktywnyKomiks(p); if (!a) return []; const g = grupaRazem(p); return g && g[0] === a ? g : [a]; };
export function ujecieWKomiksie(u, p = stan.projekt) {
  if (!u) return false;
  const sek = aktywnyKomiks(p);
  return u.sekcja ? u.sekcja === sek?.id : !sek || sek === sekcjeKomiksu(p)[0];
}
const ujecieZasobu = (strona, kadr, slajd = false, p = stan.projekt) => ({ strona, kadr, ...(slajd ? { wersja: 'slajdy' } : {}), ...(aktywnyKomiks(p) ? { sekcja: aktywnyKomiks(p).id } : {}) });
export { ujecieZasobu };
// Przejście do innego komiksu: stan obecnego idzie do jego sekcji, stan nowego wraca do projektu.
const UKLAD_WSPOLNY = ['wyglad', 'rynna'];
export function ustawAktywnyKomiks(id, p = stan.projekt) {
  const obecny = aktywnyKomiks(p);
  const g = grupaRazem(p);
  let nowy = sekcjeKomiksu(p).find((x) => x.id === id);
  if (g && g.includes(nowy)) nowy = g[0];
  if (!nowy || !obecny || nowy === obecny) { if (nowy && p.komiks_aktywny !== nowy.id) p.komiks_aktywny = nowy.id; return false; }
  obecny.komiks = { ...(obecny.komiks || {}), kadry: p.komiks_kadry || {}, sposoby: p.komiks_ai?.sposoby || {} };
  const z = nowy.komiks || {};
  // nowy komiks bez własnego stanu – wygląd kadrów jak w obecnym, bez ujęć, dymków i kolejności
  p.komiks_kadry = z.kadry || Object.fromEntries(UKLAD_WSPOLNY.filter((k) => p.komiks_kadry?.[k] !== undefined).map((k) => [k, p.komiks_kadry[k]]));
  p.komiks_ai = { ...(p.komiks_ai || {}), sposoby: z.sposoby || {} };
  delete z.kadry; delete z.sposoby;
  if (Object.keys(z).length) nowy.komiks = z; else delete nowy.komiks;
  p.komiks_aktywny = nowy.id;
  zaplanujZapis();
  return true;
}
// Dawny tryb „Rozkładany + slajdy” (#467): sekcja slajdów obok druku – tylko do przejścia na same slajdy (porzucDwieWersje).
const wygladKadrow = (p) => wygladKadrowProjektu(p);
// Strony aktywnego komiksu.
export const stronyKomiksu = (p) => {
  const sekcje = new Set(sekcjeAktywnegoKomiksu(p).map((s) => s.id));
  return (sekcje.size ? p.strony.filter((s) => sekcje.has(s.sekcja)) : p.strony);
};

// Dymki kwestii ujęć, które mają miejsce na stronie (bez komunikatu) – po przypisaniu ujęcia do kadru.
export async function dymkiUjecia() {
  if (!scenariuszProjektu()) return null;
  zapiszBiezacyCel();
  const p = stan.projekt;
  zapamietajUkladyDymkow(p);
  const wynik = dymkiZKwestii(p);
  await zaladujCel();
  zaplanujZapis();
  return wynik;
}
export async function ustawDymki({ kolumnaTekstu = null } = {}) {
  const tb = scenariuszProjektu();
  if (!tb) { powiadom(t('komiks.brakScenariusza'), true); return null; }
  zapiszBiezacyCel();
  const p = stan.projekt;
  zapamietajUkladyDymkow(p); // dymki przesunięte na stronie – ułożenie ujęcia (#462)
  const wynik = dymkiZKwestii(p, { kolumnaTekstu });
  await zaladujCel();
  zaplanujZapis();
  powiadom(t('komiks.ustawionoDymki', { dodane: wynik.dodane, zmienione: wynik.zmienione, usuniete: wynik.usuniete }) + (wynik.pominiete.length ? ` ${t('komiks.pominieto', { lista: wynik.pominiete.slice(0, 3).join('; ') })}` : ''), wynik.pominiete.length > 0);
  return wynik;
}
// Dymki z kwestii scenariusza na stronach komiksu (bez zapisu i powiadomienia): nowe – w miejscu z ułożenia ujęcia.
function dymkiZKwestii(p, { kolumnaTekstu = null } = {}) {
  const tb = scenariuszProjektu();
  if (!tb) return { dodane: 0, zmienione: 0, usuniete: 0, pominiete: [] };
  const sekcja = (s) => p.sekcje.find((x) => x.id === s.sekcja) || p.sekcje[0];
  const wymiaryStrony = (s) => {
    const w = sekcja(s).wydruk; const m = w.marginesy || {};
    const lewy = m.zewnetrzny ?? m.lewy ?? 10; const prawy = m.wewnetrzny ?? m.prawy ?? 10;
    return { lewy, gora: m.gora ?? 10, szer: w.szerokosc_mm - lewy - prawy, wys: w.wysokosc_mm - (m.gora ?? 10) - (m.dol ?? 10) };
  };
  let n = 0;
  const dialog = stylKomiksu(p, 'dialog');
  // wspólny wygląd dymków (#473): kolory nadaje zastosujWygladDymkow (z wyjątkami), nie kolor postaci w dialogach
  const wspolny = maWygladDymkow(p);
  const wynik = dymkiZTabeli({ strony: stronyKomiksu(p) }, tb, { kolorPostaci: (imie) => (wspolny ? null : kolorPostaci(p, imie)), styl: { id: dialog.id, wartosci: wartosciStylu(dialog) }, kolumnaTekstu, wymiaryStrony, noweId: () => `dym_${Date.now().toString(36)}_${(n += 1)}`, uklad: (klucz) => zapisanyUklad(p, klucz), tylkoUjecia: true });
  ulozDymkiWedlugUjec(p); // każdy dymek z ułożeniem – według obrazu ujęcia w swoim kadrze (#464), także nowy
  if (wspolny) zastosujWygladDymkow(p, stronyKomiksu(p).map((s) => s.obiekty || []));
  return wynik;
}
function ulozDymkiWedlugUjec(p) {
  for (const st of stronyKomiksu(p)) {
    for (const d of st.obiekty || []) {
      const u = d.z_dialogu?.klucz && zapisanyUklad(p, d.z_dialogu.klucz);
      if (!u) continue;
      const [a, b] = d.z_dialogu.klucz.split('|').map(Number);
      const kadr = (st.obiekty || []).find((o) => o.kadr_nr != null && o.z_ujecia?.strona === a && o.z_ujecia.kadr === b);
      if (kadr) ulozDymek(d, prostokatObrazu(p, kadr), u);
    }
  }
}

// Wybór wersji językowej przed ustawieniem dymków, gdy scenariusz ma kilka kolumn tekstu (tekst_pl, tekst_en…).
export async function ustawDymkiZWyborem() {
  const tb = scenariuszProjektu();
  const kolumny = tb ? kolumnyTekstu(tb) : [];
  if (kolumny.length <= 1) return ustawDymki();
  let dlg = $('#dlg-dymki-jezyk');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dlg-dymki-jezyk'; document.body.append(dlg); }
  dlg.innerHTML = `<form method="dialog" class="formularz"><h2>${t('komiks.ustawDymki')}</h2><p class="ciche">${t('komiks.ktoraKolumna')}</p>
    <label class="pole"><span>${t('komiks.kolumnaTekstu')}</span><select name="kolumna">${kolumny.map((k) => `<option>${k}</option>`).join('')}</select></label>
    <div class="przyciski-dialogu"><button class="przycisk" value="nie">${t('komiks.anuluj')}</button><button class="przycisk glowny" value="tak">${t('komiks.ustawDymki')}</button></div></form>`;
  return new Promise((ok) => {
    dlg.addEventListener('close', async () => ok(dlg.returnValue === 'tak' ? await ustawDymki({ kolumnaTekstu: dlg.querySelector('select').value }) : null), { once: true });
    dlg.returnValue = '';
    dlg.showModal();
  });
}

// Dymek w stylu „Dialog” i napis w stylu „Efekt dźwiękowy” (#367) – styl dochodzi do projektu przy pierwszym użyciu.
export function wStyluKomiksu(obj, rodzaj) {
  if (!obj) return obj;
  const styl = stylKomiksu(stan.projekt, rodzaj);
  zastosujStyl(obj, styl);
  const w = obj.dymek && wygladDymka(stan.projekt, obj.dymek.rodzaj); // nowy dymek – we wspólnym wyglądzie (#473)
  if (w) { obj.dymek = { ...obj.dymek, ...w }; obj.dirty = true; }
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz?.();
  zaplanujZapis();
  return obj;
}
export const dymekWStylu = () => wStyluKomiksu(edytor.dodajDymek('mowa'), 'dialog');
export const efektDzwiekowy = () => {
  const o = edytor.dodajTekst(t('komiks.efektTekst'));
  if (o) o.set({ width: 70, nazwa: t('komiks.stylEfekt') });
  return wStyluKomiksu(o, 'efekt');
};

// ---------- Wgraj strony (#369): wiele plików albo ZIP; numer w nazwie mówi, gdzie trafia obraz ----------
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml' };
async function plikiZWyboru(pliki) {
  const wynik = [];
  for (const f of pliki) {
    if (/\.zip$/i.test(f.name)) {
      const JSZip = await biblioteka('js/zewnetrzne/jszip-3.10.1.min.js', 'JSZip', 'modułu ZIP');
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      for (const w of Object.values(zip.files)) {
        if (w.dir || /(^|\/)(__MACOSX|\.)/.test(w.name)) continue;
        const nazwa = w.name.split('/').pop();
        const typ = MIME[(nazwa.split('.').pop() || '').toLowerCase()];
        if (typ) wynik.push({ nazwa, blob: new Blob([await w.async('arraybuffer')], { type: typ }) });
      }
    } else wynik.push({ nazwa: f.name, blob: f });
  }
  return wynik;
}

export async function importujStrony(pliki) {
  const p = stan.projekt;
  if (!p) return null;
  const lista = await plikiZWyboru([...pliki]);
  const plan = planImportu(lista.map((x) => x.nazwa));
  if (!plan.strony.length && !plan.kadry.length && !plan.bezNumeru.length) { powiadom(t('komiks.nicDoWgrania'), true); return null; }
  zapiszBiezacyCel();
  const sekcja = typSekcji(biezacaSekcja()) === 'komiks' ? biezacaSekcja() : (p.sekcje.find((x) => typSekcji(x) === 'komiks') || biezacaSekcja());
  // brakujące strony komiksu dochodzą na końcu sekcji
  const potrzeba = Math.max(0, ...plan.strony.map((x) => x.strona), ...plan.kadry.map((x) => x.strona));
  let strony = stronyKomiksu(p);
  for (let n = strony.length + 1; n <= potrzeba; n += 1) p.strony.push(nowaStrona(`Strona ${n}`, sekcja.id));
  uporzadkujStrony(p);
  strony = stronyKomiksu(p);
  const plik = (nazwa) => lista.find((x) => x.nazwa === nazwa).blob;
  const obraz = async (nazwa) => {
    const blob = plik(nazwa);
    const { id, nazwa: n } = await przyjmijPlik(p, blob, nazwa);
    return { id, nazwa: n, idElementu: uid('o'), ...(await wymiaryPliku(blob)) };
  };
  const { szerokosc_mm: w, wysokosc_mm: h, spad_mm: spad = 0 } = sekcja.wydruk;
  const pominiete = [...plan.pominiete];
  for (const x of plan.strony) wstawStrone(strony[x.strona - 1], await obraz(x.nazwa), { w, h, spad });
  let kadry = 0;
  for (const x of plan.kadry) {
    if (wstawDoKadru(strony[x.strona - 1], x.kadr, await obraz(x.nazwa))) kadry += 1;
    else pominiete.push(t('komiks.brakKadru', { plik: x.nazwa, strona: x.strona, kadr: x.kadr }));
  }
  // G2: pliki bez numeru (np. z Gemini albo Flow) – po kolei do pustych kadrów, od bieżącej strony komiksu dalej.
  if (plan.bezNumeru.length) {
    const od = Math.max(0, strony.indexOf(p.strony[stan.indeks]));
    const wolne = pusteKadry(strony, od);
    plan.bezNumeru.forEach((nazwa, i) => { if (!wolne[i]) pominiete.push(t('komiks.brakPustegoKadru', { plik: nazwa })); });
    for (const [i, nazwa] of plan.bezNumeru.entries()) {
      if (!wolne[i]) break;
      if (wstawDoKadru(wolne[i].strona, wolne[i].kadr, await obraz(nazwa))) kadry += 1;
    }
  }
  await zaladujCel();
  zaplanujZapis();
  powiadom(t('komiks.wgrano', { strony: plan.strony.length, kadry }) + (pominiete.length ? ` ${t('komiks.pominieto', { lista: pominiete.slice(0, 3).join('; ') })}` : ''), pominiete.length > 0);
  return { strony: plan.strony.length, kadry, pominiete };
}
export function wybierzStrony() {
  let wej = $('#plik-strony-komiksu');
  if (!wej) {
    wej = Object.assign(document.createElement('input'), { type: 'file', id: 'plik-strony-komiksu', multiple: true, accept: 'image/*,.zip', hidden: true });
    wej.addEventListener('change', async () => {
      try { await importujStrony(wej.files); } catch (e) { console.error(e); powiadom(e.message, true); }
      wej.value = '';
    });
    document.body.append(wej);
  }
  wej.click();
}

// ---------- Webtoon (#371): strony komiksu jedna pod drugą, 800 px szerokości, kawałki do 1280 px w ZIP-ie ----------
const wczytajObraz = (url) => new Promise((ok, zle) => { const i = new Image(); i.onload = () => ok(i); i.onerror = zle; i.src = url; });
export async function eksportWebtoon({ szerokosc = 800, max = 1280, pobierzPlik = true } = {}) {
  const p = stan.projekt;
  if (!p) return null;
  zapiszBiezacyCel();
  const { rozwin } = await import('../serie.js');
  const { renderujCel } = await import('../zlozenie.js');
  const ciag = rozwin(p);
  const egz = ciag.egzemplarze.filter((e) => !e.pusta && typSekcji(e.sekcja) === 'komiks');
  if (!egz.length) { powiadom(t('komiks.webtoonBrak'), true); return null; }
  powiadom(t('komiks.webtoonTrwa', { ile: egz.length }));
  const obrazy = [];
  for (const e of egz) obrazy.push(await wczytajObraz(await renderujCel(p, e, { szerokoscPx: szerokosc, spad: false, ciag, oryginaly: true })));
  const kawalki = kawalkiWebtoonu(obrazy.map((o) => Math.round((o.naturalHeight * szerokosc) / o.naturalWidth)), max);
  const JSZip = await biblioteka('js/zewnetrzne/jszip-3.10.1.min.js', 'JSZip', 'modułu ZIP');
  const zip = new JSZip();
  for (const [i, k] of kawalki.entries()) {
    const c = Object.assign(document.createElement('canvas'), { width: szerokosc, height: k.h });
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, szerokosc, k.h);
    for (const q of k.czesci) {
      const o = obrazy[q.strona]; const skala = o.naturalWidth / szerokosc;
      ctx.drawImage(o, 0, q.sy * skala, o.naturalWidth, q.h * skala, 0, q.dy, szerokosc, q.h);
    }
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    zip.file(`${String(i + 1).padStart(2, '0')}.png`, blob);
  }
  const plik = await zip.generateAsync({ type: 'blob' });
  const nazwa = `${String(p.nazwa || 'komiks').replace(/[\\/:*?"<>|]+/g, '_')} – webtoon.zip`;
  if (pobierzPlik) {
    const url = URL.createObjectURL(plik);
    pobierz(nazwa, url);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  powiadom(t('komiks.webtoonGotowe', { ile: kawalki.length }));
  return { nazwa, kawalki: kawalki.map((k) => k.h), plik };
}

// ---------- Mostek (#371): dwa zaznaczone dymki – połącz; jeden połączony – rozłącz ----------
export function mostekDymkow() {
  const a = edytor.canvas.getActiveObject();
  const lista = (a instanceof fabric.ActiveSelection ? a.getObjects() : [a]).filter((o) => o?.dymek);
  const wszystkie = edytor.canvas.getObjects();
  if (lista.length === 2) {
    const [x, y] = lista.sort((p, q) => wszystkie.indexOf(p) - wszystkie.indexOf(q));
    for (const o of wszystkie) if (o.dymek?.mostek && [x.id, y.id].includes(o.dymek.mostek)) o.dymek = { ...o.dymek, mostek: undefined };
    x.dymek = { ...x.dymek, mostek: y.id };
    y.dymek = { ...y.dymek, mostek: undefined };
    powiadom(t('komiks.mostekPolaczono'));
  } else if (lista.length === 1 && wszystkie.some((o) => o.dymek?.mostek && (o === lista[0] || o.dymek.mostek === lista[0].id))) {
    for (const o of wszystkie) if (o.dymek?.mostek && (o === lista[0] || o.dymek.mostek === lista[0].id)) o.dymek = { ...o.dymek, mostek: undefined };
    powiadom(t('komiks.mostekRozlaczono'));
  } else { powiadom(t('komiks.mostekPodpowiedz'), true); return false; }
  for (const o of wszystkie) if (o.dymek && o.dymek.mostek === undefined && 'mostek' in o.dymek) delete o.dymek.mostek;
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz?.();
  zaplanujZapis();
  return true;
}

// ---------- Rysuj kadry z AI (C3, #374): opisy ze scenariusza i kart, obrazy wzorcowe, styl projektu ----------
async function wzorzecKarty(nazwa) {
  const id = nazwa ? poNazwie(stan.projekt, nazwa) : null;
  if (!id) return null;
  const url = await dataUrlZasobu(stan.projekt, id).catch(() => null);
  const m = /^data:([^;]+);base64,(.*)$/.exec(url || '');
  return m ? { typ: m[1], dane: m[2] } : null;
}
export function planKadrowStrony() {
  const p = stan.projekt;
  const strony = stronyKomiksu(p);
  const nr = strony.indexOf(p.strony[stan.indeks]) + 1;
  const kadry = kadryNaStronie().sort((a, b) => a.kadr_nr - b.kadr_nr);
  // kadry złożone z ujęć (#451, także slajdy): opis z ujęcia scenariusza przypisanego do kadru
  const plan = kadry.length && kadry.every((o) => o.z_ujecia) ? pozycjeUjec(kadry.map((o) => o.z_ujecia)).map((x, i) => ({ ...x, kadr: kadry[i].kadr_nr }))
    : kadryStrony(p, scenariuszProjektu(), nr, kadry.length, biezacyJezyk());
  // kadr z obrazem z AI: opis, z którego powstał (D11 – „jeszcze raz” bez składania od nowa)
  return { nr, pozycje: plan.map((x, i) => ({ ...x, obiekt: kadry[i], poprzedni: kadry[i]?.zasob ? p.zasoby[kadry[i].zasob]?.ai?.opis || '' : '' })) };
}
// Czy obraz jest pusty (#443): nie wczytuje się albo prawie cały jest biały lub przezroczysty – model czasem oddaje
// pustą kartkę zamiast kadru. Próbka 32 × 32 piksele.
export async function obrazPusty(dataUrl) {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    let tresc = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 16 && Math.min(d[i], d[i + 1], d[i + 2]) < 240) tresc += 1;
    return tresc < 0.02 * 32 * 32;
  } catch { return true; }
}
// Pusty pas na obrazie (#456): model czasem zostawia „miejsce na tekst” – jednolity pas (biały, czarny albo szary)
// przez całą szerokość albo wysokość. Próbka 64 × 64: rzędy (gdziekolwiek) albo kolumny przy krawędzi, jednolite
// i do siebie podobne, na co najmniej 1/8 obrazu.
export async function pustyPas(dataUrl) {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const N = 64;
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data;
    const px = (x, y) => { const i = (y * N + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    // linia jednolita: mały rozrzut jasności i barwa neutralna (biel, czerń, szarość) – niebo czy ściana mają kolor
    const linia = (punkty) => {
      const j = punkty.map(([a, b, cc]) => 0.299 * a + 0.587 * b + 0.114 * cc);
      const sr = punkty.reduce((acc, q) => acc.map((v, i) => v + q[i] / punkty.length), [0, 0, 0]);
      const nas = (Math.max(...sr) - Math.min(...sr)) / Math.max(1, Math.max(...sr));
      return { jedn: Math.max(...j) - Math.min(...j) < 14 && nas < 0.12, sr };
    };
    const podobne = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 14);
    const najdluzszy = (linie) => {
      let naj = 0; let dl = 0; let pop = null;
      for (const l of linie) {
        if (l.jedn && pop && podobne(l.sr, pop.sr)) dl += 1; else dl = l.jedn ? 1 : 0;
        pop = l.jedn ? l : null;
        naj = Math.max(naj, dl);
      }
      return naj;
    };
    const rzedy = Array.from({ length: N }, (_, y) => linia(Array.from({ length: N }, (__, x) => px(x, y))));
    const kolumny = Array.from({ length: N }, (_, x) => linia(Array.from({ length: N }, (__, y) => px(x, y))));
    const prog = N / 8;
    const krawedz = (l) => Math.max(najdluzszy(l.slice(0, Math.ceil(prog) + 4)), najdluzszy([...l].reverse().slice(0, Math.ceil(prog) + 4)));
    return najdluzszy(rzedy) >= prog || krawedz(kolumny) >= prog;
  } catch { return false; }
}
// Rysowanie kadrów po kolei (okno [Rysuj kadry] i czat AI): obrazy wzorcowe kart, styl projektu, proporcje kadru.
// Kadr, który po rysowaniu nie ma obrazu albo ma pusty, to błąd – nie sukces (#443).
// wzorStylu (#448): obraz stylu tylko dla tego rysowania (nazwa obrazu projektu; "" – bez); domyślnie – z projektu.
export async function rysujPozycje(pozycje, { jakosc = jakoscKomiksu(stan.projekt), postep = () => {}, wynik = { zl: 0, gotowe: 0 }, wzorStylu = wzorStyluProjektu(stan.projekt) } = {}) {
  const puste = [];
  for (const x of pozycje) {
    postep(wynik.gotowe + 1);
    const wzorce = (await Promise.all(x.obrazy.map(wzorzecKarty))).filter(Boolean);
    const o = x.obiekt;
    const w = await generujIWstaw({ opis: x.opis, jakosc, proporcja: proporcjaRamki(o.width * o.scaleX, o.height * o.scaleY), cel: o, wzorce, styl: stylProjektu(stan.projekt), wzorStylu: wzorStylu || null, potwierdzono: true });
    wynik.zl += w.zl;
    const wRamce = o.zasob === w.id || edytor.canvas?.getObjects().some((q) => q.zasob === w.id);
    const dane = await dataUrlZasobu(stan.projekt, w.id).catch(() => '');
    if (!wRamce || await obrazPusty(dane)) { puste.push(x.kadr); continue; }
    if (await pustyPas(dane)) { stan.projekt.zasoby[w.id].ai = { ...(stan.projekt.zasoby[w.id].ai || {}), pustyPas: true }; (wynik.pasy ||= []).push(x.kadr); }
    wynik.gotowe += 1;
  }
  wynik.puste = puste;
  if (puste.length) throw new Error(t('komiks.kadryPuste', { kadry: puste.join(', '), zl: opisKosztu(wynik.zl, biezacyJezyk()) }));
  return wynik;
}
const zWzoremStylu = () => (wzorStyluProjektu(stan.projekt) ? 1 : 0);
export const szacujPozycje = (pozycje, jakosc = jakoscKomiksu(stan.projekt)) => pozycje.reduce((a, x) => a + szacujObraz({ ...JAKOSCI_OBRAZU[jakosc], znakiOpisu: x.opis.length + 300, wzorce: x.obrazy.length + zWzoremStylu() }), 0);

// Cała strona komiksu jednym obrazem (C3, E5): jeden obraz z ramkami kadrów narysowanymi przez AI – taniej niż kadr po
// kadrze i spójniej (jedno światło, jedna kreska). Opisy kadrów w kolejności czytania, układ rzędów z kadrów strony,
// obrazy wzorcowe wszystkich postaci i miejsc. Obraz idzie na całą stronę ze spadem, kadry strony znikają (są na
// obrazie), dymki zostają nad nim.
export function opisCalejStrony(pozycje, opisy) {
  const rzedy = [];
  for (const x of [...pozycje].sort((a, b) => a.obiekt.top - b.obiekt.top || a.obiekt.left - b.obiekt.left)) {
    const r = rzedy.find((q) => Math.abs(q.top - x.obiekt.top) < 8);
    if (r) r.ile += 1; else rzedy.push({ top: x.obiekt.top, ile: 1 });
  }
  const uklad = rzedy.map((r, i) => `row ${i + 1}: ${r.ile} panel${r.ile > 1 ? 's' : ''}`).join(', ');
  return `One complete comic book page with ${pozycje.length} panels in reading order (${uklad}), thin black panel borders and narrow white gutters between panels. Every panel is filled with its scene to the panel borders – never leave space for speech bubbles or text: no empty bands, blank or solid-colour areas; do not draw any speech bubbles, caption boxes or empty frames (bubbles are laid over the finished page later). ${opisy.map((o) => o.trim()).join(' ')}`;
}
export async function rysujCalaStrone(pozycje, opisy, { jakosc = jakoscKomiksu(stan.projekt) } = {}) {
  zapiszBiezacyCel();
  const strona = stan.projekt.strony[stan.indeks];
  const { szerokosc_mm: w, wysokosc_mm: h, spad_mm: spad = 0 } = biezacaSekcja().wydruk;
  const imiona = [...new Set(pozycje.flatMap((x) => x.obrazy))].slice(0, 6);
  const wzorce = (await Promise.all(imiona.map(wzorzecKarty))).filter(Boolean);
  const wynik = await generujIWstaw({ opis: opisCalejStrony(pozycje, opisy), jakosc, proporcja: proporcjaRamki(w + 2 * spad, h + 2 * spad), wzorce, styl: stylProjektu(stan.projekt), wzorStylu: wzorStyluProjektu(stan.projekt), naStrone: false, potwierdzono: true });
  const blob = await (await fetch(await dataUrlZasobu(stan.projekt, wynik.id))).blob();
  wstawStrone(strona, { id: wynik.id, nazwa: wynik.nazwa, idElementu: uid('o'), ...(await wymiaryPliku(blob)) }, { w, h, spad });
  await zaladujCel();
  zaplanujZapis();
  return wynik;
}

export function oknoRysujKadry() {
  if (!wKomiksie()) return;
  zapiszBiezacyCel();
  const { nr, pozycje } = planKadrowStrony();
  if (!pozycje.length) { powiadom(t('komiks.rysujBrakKadrow'), true); return; }
  let dlg = $('#dlg-rysuj-kadry');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dlg-rysuj-kadry'; document.body.append(dlg); }
  dlg.innerHTML = `<form method="dialog" class="formularz"><h2>${t('komiks.rysujTytul', { nr })}</h2><p class="ciche">${t('komiks.rysujOpis')}</p>
    <div class="kadry-ai">${pozycje.map((x, i) => `<div class="kadr-ai"><div class="naglowek-kadru-ai">${x.obiekt.zasob ? `<img class="miniatura-kadru" alt="" src="${adresZasobu(stan.projekt.zasoby[x.obiekt.zasob]) || ''}">` : '<span class="miniatura-kadru pusta" aria-hidden="true"></span>'}<label class="przelacznik"><input type="checkbox" name="k${i}"${x.obiekt.zasob ? '' : ' checked'}><span>${t('komiks.kadrNr', { nr: x.kadr })}${x.postacie.length ? ` – ${x.postacie.map((q) => q.imie).join(', ')}` : ''}${x.obiekt.zasob ? ` ${t('komiks.rysujMaObraz')}` : ''}</span></label>${x.poprzedni ? `<button type="button" class="przycisk maly" data-ze-scenariusza="${i}">${t('komiks.rysujZeScenariusza')}</button>` : ''}</div><textarea name="o${i}" rows="3"></textarea>${x.poprzedni ? `<p class="ciche">${t('komiks.rysujPoprzedni')}</p>` : ''}</div>`).join('')}</div>
    <label class="przelacznik"><input type="checkbox" name="cala"><span>${t('komiks.rysujCalaStrone')}</span></label>
    <label class="pole"><span>${t('aiObraz.jakosc')}</span><select name="jakosc"><option value="szkic">${t('aiObraz.jakoscSzkic')}</option><option value="dokladny" selected>${t('aiObraz.jakoscDokladny')}</option><option value="pro">${t('aiObraz.jakoscPro')}</option></select><span class="ciche">${t('komiks.jakoscPodpowiedz')}</span></label>
    <p class="koszt-ai" aria-live="polite"></p><p class="blad-ai" role="alert" hidden></p>
    <p class="uwaga-ai" data-rola="bez-klucza" hidden>${t('komiks.rysujBezKlucza')}</p>
    <div class="przyciski-dialogu"><button class="przycisk" type="button" data-rola="kopiuj-opisy">${t('komiks.kopiujOpisy')}</button><button class="przycisk" type="button" data-rola="anuluj">${t('komiks.anuluj')}</button><button class="przycisk glowny" type="submit" value="tak">${t('komiks.rysuj')}</button></div></form>`;
  const f = dlg.querySelector('form');
  pozycje.forEach((x, i) => { f.elements[`o${i}`].value = x.poprzedni || x.opis; });
  for (const b of dlg.querySelectorAll('[data-ze-scenariusza]')) b.addEventListener('click', () => { const i = Number(b.dataset.zeScenariusza); f.elements[`o${i}`].value = pozycje[i].opis; f.elements[`k${i}`].checked = true; f.dispatchEvent(new Event('change')); });
  const wybrane = () => pozycje.map((x, i) => i).filter((i) => f.elements[`k${i}`].checked);
  const policz = () => {
    const j = JAKOSCI_OBRAZU[f.elements.jakosc.value];
    if (f.elements.cala.checked) {
      // jeden obraz: wszystkie opisy, wzorce wszystkich postaci i miejsc
      const zl = szacujObraz({ ...j, znakiOpisu: pozycje.reduce((a, x, i) => a + f.elements[`o${i}`].value.length, 400), wzorce: Math.min(6, new Set(pozycje.flatMap((x) => x.obrazy)).size) + zWzoremStylu() });
      dlg.querySelector('.koszt-ai').textContent = t('komiks.rysujKosztStrony', { zl: opisKosztu(zl, biezacyJezyk()) });
      return;
    }
    const zl = wybrane().reduce((a, i) => a + szacujObraz({ ...j, znakiOpisu: f.elements[`o${i}`].value.length + 300, wzorce: pozycje[i].obrazy.length + zWzoremStylu() }), 0);
    dlg.querySelector('.koszt-ai').textContent = t('komiks.rysujKoszt', { ile: wybrane().length, zl: opisKosztu(zl, biezacyJezyk()) });
  };
  f.addEventListener('change', policz);
  policz();
  const blad = dlg.querySelector('.blad-ai');
  dlg.querySelector('[data-rola="anuluj"]').onclick = () => dlg.close('nie');
  // G3: opisy kadrów do darmowego AI (Gemini, Flow…) – ze stylem i prośbą o brak napisów; obrazy wracają przeciągnięciem.
  dlg.querySelector('[data-rola="kopiuj-opisy"]').onclick = async () => {
    const id = stan.projekt.komiks_ai?.styl || STYL_DOMYSLNY;
    const styl = id === STYL_WLASNY ? stylProjektu(stan.projekt) : `${t(`komiks.styl_${id}`)} (${stylProjektu(stan.projekt)})`;
    const tekst = [t('komiks.opisyNaglowek', { nr, styl }), ...pozycje.map((x, i) => `${f.elements[`o${i}`].value.trim()}\n${t('komiks.opisyBezNapisow')}`)].join('\n\n');
    try { await navigator.clipboard.writeText(tekst); powiadom(t('komiks.opisySkopiowane', { ile: pozycje.length })); } catch { powiadom(t('komiks.opisyNieSkopiowane'), true); }
  };
  // Bez klucza Gemini (F3): rysowanie wyszarzone, kopiowanie opisów działa.
  import('./sejf-ai.js').then(({ maKluczGemini }) => maKluczGemini()).then((ma) => {
    if (ma) return;
    f.querySelector('button[value="tak"]').disabled = true;
    dlg.querySelector('[data-rola="bez-klucza"]').hidden = false;
  });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const lista = wybrane();
    const przycisk = f.querySelector('button[value="tak"]');
    if (f.elements.cala.checked) {
      przycisk.disabled = true; blad.hidden = true; przycisk.textContent = t('aiObraz.trwa');
      try {
        const w = await rysujCalaStrone(pozycje, pozycje.map((x, i) => f.elements[`o${i}`].value), { jakosc: f.elements.jakosc.value });
        dlg.close('tak');
        powiadom(t('komiks.rysujStroneGotowe', { zl: opisKosztu(w.zl, biezacyJezyk()) }));
      } catch (er) { blad.textContent = er.message; blad.hidden = false; } finally { przycisk.disabled = false; przycisk.textContent = t('komiks.rysuj'); }
      return;
    }
    if (!lista.length) return;
    przycisk.disabled = true; blad.hidden = true;
    const stan0 = { zl: 0, gotowe: 0 };
    try {
      await rysujPozycje(lista.map((i) => ({ ...pozycje[i], opis: f.elements[`o${i}`].value })), { jakosc: f.elements.jakosc.value, postep: (z) => { przycisk.textContent = t('komiks.rysujTrwa', { z, ile: lista.length }); }, wynik: stan0 });
      dlg.close('tak');
      powiadom(t('komiks.rysujGotowe', { ile: stan0.gotowe, zl: opisKosztu(stan0.zl, biezacyJezyk()) }));
      if (stan0.pasy?.length) powiadom(t('komiks.kadryPustyPas', { lista: stan0.pasy.join(', ') }), true); // #456
    } catch (er) {
      blad.textContent = `${stan0.gotowe ? `${t('komiks.rysujCzesciowo', { ile: stan0.gotowe })} ` : ''}${er.message}`; blad.hidden = false;
    } finally { przycisk.disabled = false; przycisk.textContent = t('komiks.rysuj'); }
  };
  dlg.returnValue = '';
  dlg.showModal();
}

export async function rozpiszScenariusz({ zrodlo, tekst, stron, jezyk }) {
  const klucz = (await otwartySejf())?.klucz('gemini');
  if (!klucz) throw new Error(t('aiObraz.brakKlucza'));
  const odp = await zadanie(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_TEKSTU}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': klucz }, body: JSON.stringify(zapytanieScenariusza({ zrodlo, tekst, stron, jezyk, najwyzej: wygladKadrow(stan.projekt) === 'slajdy' ? NAJWIECEJ_NA_SLAJDZIE : null })),
  });
  const { tekst: json, uzycie } = tekstZOdpowiedzi(odp);
  const zl = kosztZUzycia(MODEL_TEKSTU, uzycie) || 0;
  zapiszWydatek(zl, { projekt: stan.projekt, model: MODEL_TEKSTU, rodzaj: 'scenariusz' });
  return { sc: scenariuszZOdpowiedzi(json), zl };
}
export function oknoScenariuszaAi() {
  if (!wKomiksie()) return;
  let dlg = $('#dlg-scenariusz-ai');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dlg-scenariusz-ai'; document.body.append(dlg); }
  dlg.innerHTML = `<form method="dialog" class="formularz"><h2>${t('komiks.scenAiTytul')}</h2>
    <div class="przelacznik-segmentowy" role="radiogroup"><label><input type="radio" name="zrodlo" value="pomysl" checked><span>${t('komiks.scenAiZPomyslu')}</span></label><label><input type="radio" name="zrodlo" value="dokument"><span>${t('komiks.scenAiZDokumentu')}</span></label></div>
    <div data-zrodlo="pomysl"><label class="pole"><span>${t('komiks.scenAiPomysl')}</span><textarea name="pomysl" rows="4"></textarea></label>
      <label class="pole waskie"><span>${t('komiks.scenAiStron')}</span><input type="number" name="stron" min="1" max="12" value="3"></label></div>
    <div data-zrodlo="dokument" hidden><label class="pole"><span>${t('komiks.scenAiPlik')}</span><input type="file" name="plik" accept=".txt,.md,.markdown,.docx,.odt"></label><p class="ciche">${t('komiks.scenAiPlikOpis')}</p></div>
    <p class="ciche">${t('komiks.scenAiOpis')}</p>
    <div class="podglad-scenariusza" hidden></div>
    <p class="koszt-ai" aria-live="polite">${t('komiks.scenAiKoszt', { zl: opisKosztu(szacujTekst({ znakiWe: 3000, znakiWy: 4000 }), biezacyJezyk()) })}</p><p class="blad-ai" role="alert" hidden></p>
    <div class="przyciski-dialogu"><button class="przycisk" type="button" data-rola="anuluj">${t('komiks.anuluj')}</button><button class="przycisk" type="button" data-rola="rozpisz">${t('komiks.scenAiRozpisz')}</button><button class="przycisk glowny" type="submit" value="tak" disabled>${t('komiks.scenAiZapisz')}</button></div></form>`;
  const f = dlg.querySelector('form');
  f.elements.pomysl.placeholder = t('komiks.scenAiPrzyklad');
  const blad = dlg.querySelector('.blad-ai');
  const podglad = dlg.querySelector('.podglad-scenariusza');
  const zapisz = f.querySelector('button[value="tak"]');
  let wynik = null;
  f.addEventListener('change', (e) => {
    if (e.target.name !== 'zrodlo') return;
    for (const d of dlg.querySelectorAll('[data-zrodlo]')) d.hidden = d.dataset.zrodlo !== f.elements.zrodlo.value;
  });
  dlg.querySelector('[data-rola="anuluj"]').onclick = () => dlg.close('nie');
  dlg.querySelector('[data-rola="rozpisz"]').onclick = async (e) => {
    const b = e.currentTarget;
    blad.hidden = true;
    try {
      const zrodlo = f.elements.zrodlo.value;
      let tekst = f.elements.pomysl.value.trim();
      if (zrodlo === 'dokument') {
        const plik = f.elements.plik.files?.[0];
        if (!plik) throw new Error(t('komiks.scenAiBrakPliku'));
        const JSZip = /\.(docx|odt)$/i.test(plik.name) ? await biblioteka('js/zewnetrzne/jszip-3.10.1.min.js', 'JSZip', 'modułu ZIP') : null;
        tekst = (await czytajPlikTekstu(plik, JSZip)).akapity.map((a) => a.tekst).join('\n').slice(0, 60000);
      }
      if (!tekst) throw new Error(t('komiks.scenAiBrakPomyslu'));
      b.disabled = true; b.textContent = t('aiTekst.trwa');
      const r = await rozpiszScenariusz({ zrodlo, tekst, stron: Number(f.elements.stron.value) || 3, jezyk: biezacyJezyk() });
      wynik = r.sc;
      const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      podglad.innerHTML = `<p><b>${esc(wynik.tytul)}</b> – ${t('komiks.scenAiPodsumowanie', { stron: Math.max(...wynik.sceny.map((w) => w.strona)), wierszy: wynik.sceny.length })}</p>
        <p class="ciche">${t('komiks.postacie')}: ${wynik.postacie.map((p) => esc(p.imie)).join(', ') || '–'} · ${t('komiks.miejsca')}: ${wynik.miejsca.map((m) => esc(m.nazwa)).join(', ') || '–'}</p>
        <div class="przewijany"><table class="tabela-podgladu"><tbody>${wynik.sceny.map((w) => `<tr><td>${w.strona}/${w.kadr}</td><td>${esc(w.postac)}</td><td>${esc(w.tekst)}</td><td class="ciche">${esc(w.opis_sceny)}</td></tr>`).join('')}</tbody></table></div>`;
      podglad.hidden = false;
      zapisz.disabled = false;
      dlg.querySelector('.koszt-ai').textContent = t('komiks.scenAiKosztPo', { zl: opisKosztu(r.zl, biezacyJezyk()) });
    } catch (er) { blad.textContent = er.message; blad.hidden = false; } finally { b.disabled = false; b.textContent = t('komiks.scenAiRozpisz'); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!wynik) return;
    zapiszBiezacyCel();
    const p = stan.projekt;
    const tb = scenariuszProjektu() || await otworzScenariusz({ bezOkna: true });
    const w = zapiszScenariusz(p, tb, wynik, { postacie: { nazwa: t('komiks.postacie') }, miejsca: { nazwa: t('komiks.miejsca') }, rekwizyty: { nazwa: t('komiks.rekwizyty') } });
    await zaladujCel();
    zaplanujZapis();
    dlg.close('tak');
    powiadom(t('komiks.scenAiZapisano', { wierszy: w.wierszy, stron: w.stron }));
  };
  dlg.returnValue = '';
  dlg.showModal();
}

// [Dymek ▾] (#377): rodzaje dymków, efekt dźwiękowy i mostek w jednym menu.
export function menuDymka() {
  const b = document.querySelector('[data-akcja="komiks-dymek"]');
  const dymek = (rodzaj) => () => wStyluKomiksu(edytor.dodajDymek(rodzaj), 'dialog');
  menuPrzy(b, [
    ...['mowa', 'mysl', 'krzyk', 'szept', 'narracja'].map((r) => ({ ikona: 'dymek', tekst: t(`komiks.rodzaj_${r}`), wartosc: r, wykonaj: dymek(r) })),
    '-',
    { ikona: 'tekst', tekst: t('komiks.stylEfekt'), opis: t('komiks.efektOpis'), wartosc: 'efekt', wykonaj: efektDzwiekowy },
    { ikona: 'link', tekst: t('pasekNarzedzi.komiksMostek'), opis: t('komiks.mostekOpis'), wartosc: 'mostek', wykonaj: mostekDymkow },
  ]);
}

// Pasek narzędzi: przyciski z data-akcja="komiks-…".
export function obsluzAkcjeKomiksu(akcja) {
  if (akcja === 'komiks-dymek') return menuDymka();
  const rodzaj = /^komiks-dymek-(mowa|mysl|krzyk|szept|narracja)$/.exec(akcja)?.[1];
  if (rodzaj) return wStyluKomiksu(edytor.dodajDymek(rodzaj), 'dialog');
  if (akcja === 'komiks-efekt') return efektDzwiekowy();
  if (akcja === 'komiks-kadry') return import('./komiks-uklad-okno.js').then((m) => m.otworzOknoUkladu());
  if (akcja === 'komiks-podziel') return narzedziePodzialu() ? zakonczPodzial() : zacznijPodzial();
  if (akcja === 'komiks-scenariusz') return otworzScenariusz();
  if (akcja === 'komiks-dymki') return ustawDymkiZWyborem();
  if (akcja === 'komiks-postacie') return oknoPostaci();
  if (akcja === 'komiks-rysuj') return oknoRysujKadry();
  if (akcja === 'komiks-scenariusz-ai') return oknoScenariuszaAi();
  if (akcja === 'komiks-wgraj') return wybierzStrony();
  if (akcja === 'komiks-mostek') return mostekDymkow();
  if (akcja === 'komiks-webtoon') return eksportWebtoon().catch((e) => { console.error(e); powiadom(e.message, true); });
  return null;
}

// ── Ujęcia scenariusza i ich obrazy ─────────────────────────────────────
const naSlajdach = (p) => wygladKadrow(p) === 'slajdy';
// Kształt obrazu ujęcia (komiks układany ręcznie – Andrzej 1.01): kształt miejsca na stronie, w którym stoi ujęcie;
// ujęcie bez miejsca – kształt wybrany w scenariuszu albo z rodzaju ujęcia.
export function ksztaltUjecia(k, p = stan.projekt, ref = null) {
  if (ref) {
    const [s, n] = String(ref).split('/').map(Number);
    for (const st of stronyKomiksu(p)) {
      const o = (st.obiekty || []).find((x) => x.kadr_nr != null && x.z_ujecia?.strona === s && x.z_ujecia?.kadr === n);
      const r = o && prostokat(o);
      if (r?.w > 0 && r.h > 0) return najblizszyKsztalt(r.w, r.h);
    }
  }
  return KSZTALTY.includes(k?.ksztalt) ? k.ksztalt : ksztaltAuto(k?.ujecie);
}
// Obraz ujęcia: obraz projektu z polem ujecie { strona, kadr[, wersja: 'slajdy'] } – najnowszy. slajd – obraz
// narysowany dla slajdów, gdy jest (inaczej obraz główny).
export function obrazUjecia(p, strona, kadr, slajd = false) {
  const ids = Object.keys(p.zasoby || {}).filter((id) => p.zasoby[id]?.ujecie?.strona === strona && p.zasoby[id].ujecie.kadr === kadr && ujecieWKomiksie(p.zasoby[id].ujecie, p));
  const glowne = ids.filter((id) => p.zasoby[id].ujecie.wersja !== 'slajdy');
  const slajdowe = ids.filter((id) => p.zasoby[id].ujecie.wersja === 'slajdy');
  return (slajd && slajdowe.at(-1)) || glowne.at(-1) || null;
}
const refUjecia = (strona, kadr) => `${strona}/${kadr}`;
// Ujęcia w kolejności scenariusza (strony układa się ręcznie – ujęcie trafia do miejsca na stronie).
function kolejnoscUjec() {
  const tb = scenariuszProjektu();
  return tb ? scenariuszZTabeli(tb).flatMap((s) => s.kadry.map((k) => ({ ref: refUjecia(s.nr, k.nr), s, k }))) : [];
}
// Strona komiksu (1…), na której stoi ujęcie (kadr z z_ujecia), albo null.
function stronaUjecia(p, ref) {
  const [s, k] = ref.split('/').map(Number);
  const i = stronyKomiksu(p).findIndex((st) => (st.obiekty || []).some((o) => o.kadr_nr != null && o.z_ujecia?.strona === s && o.z_ujecia?.kadr === k));
  return i >= 0 ? i + 1 : null;
}
// Ujęcia: [{ ref, nr, strona, kadr, ksztalt, opis, obraz, naStronie, kwestii }] – strona/kadr ze scenariusza,
// nr – kolejne ujęcie, naStronie – strona komiksu z miejscem tego ujęcia (null – jeszcze bez miejsca).
export function listaUjec(p = stan.projekt) {
  return kolejnoscUjec(p).map((u, i) => {
    const obraz = obrazUjecia(p, u.s.nr, u.k.nr, naSlajdach(p));
    return { ref: u.ref, nr: i + 1, strona: u.s.nr, kadr: u.k.nr, ksztalt: ksztaltUjecia(u.k, p, u.ref), opis: u.k.opis, obraz, obrazGlowny: obrazUjecia(p, u.s.nr, u.k.nr),
      pustyPas: Boolean(p.zasoby[obraz]?.ai?.pustyPas), blad: bledyUjec.get(u.ref, p) || null, naStronie: stronaUjecia(p, u.ref), kwestii: u.k.kwestie.filter((q) => q.tekst).length };
  });
}
// Pozycje do rysowania ujęć (opis i obrazy wzorcowe – z samego scenariusza); kształt – z miejsca ujęcia na stronie.
export function pozycjeUjec(wybrane, { slajd = null } = {}) {
  const p = stan.projekt;
  const tb = scenariuszProjektu();
  const sc = scenariuszZTabeli(tb);
  return wybrane.map(({ strona, kadr }) => {
    const s = sc.find((x) => x.nr === strona);
    const k = s?.kadry.find((x) => x.nr === kadr);
    if (!k) throw new Error(t('komiks.ujecieBrak', { strona, kadr }));
    const plan = kadryStrony(p, tb, strona, Math.max(...s.kadry.map((x) => x.nr)), biezacyJezyk())[kadr - 1];
    return { ...plan, strona, kadr, slajd: Boolean(slajd), ksztalt: ksztaltUjecia(k, p, `${strona}/${kadr}`), sposob: sposobKadru(p, `${strona}/${kadr}`, k) };
  });
}
// Sposób kadru (wycinek ze sceny albo nowy rysunek) – reguła w js/komiks-wycinki.js, wybór użytkownika w komiks_ai.sposoby.
export const sposobKadru = (p, ref, k) => sposobUjecia({ ujecie: k?.ujecie, gra: k?.gra, opis: k?.opis, wybor: p?.komiks_ai?.sposoby?.[ref] || null });
export function ustawSposob(ref, wybor, p = stan.projekt) {
  const ai = { ...(p.komiks_ai || {}) };
  const sp = { ...(ai.sposoby || {}) };
  if (wybor) sp[ref] = wybor; else delete sp[ref];
  ai.sposoby = sp;
  p.komiks_ai = ai;
  zaplanujZapis();
}
// Ujęcie bazowe sceny (#482, opcja w Przeglądzie): scena = kadry jednej strony scenariusza w jednym miejscu. Najpierw
// szeroki obraz wszystkich postaci sceny na tle z obrazu miejsca (zapisany w obrazach projektu: zasob.bazowe), potem
// każdy kadr z tym obrazem jako pierwszym wzorcem – to samo tło, ustawienie i światło, kamera według ujęcia.
// Nowe ujęcie bazowe powstaje, gdy rysuje się naraz co najmniej 2 kadry sceny; pojedynczy kadr korzysta z istniejącego.
export const maUjecieBazowe = (p = stan.projekt) => Boolean(p?.komiks_ai?.ujecie_bazowe);
// Klucz sceny: strona i miejsce; w drugim i dalszym komiksie projektu z sekcją na początku.
export const kluczSceny = (x, p = stan.projekt) => { const sek = aktywnyKomiks(p); const pocz = sek && sek !== sekcjeKomiksu(p)[0] ? `${sek.id}|` : ''; return `${pocz}${x.strona}|${bezOgonkowDialogu(x.miejsce?.nazwa || '')}`; };
export const obrazBazowy = (p, x) => Object.keys(p.zasoby || {}).filter((id) => p.zasoby[id]?.bazowe?.klucz === kluczSceny(x)).at(-1) || null;
export function planBazowych(pozycje, p = stan.projekt) {
  if (!maUjecieBazowe(p)) return [];
  const grupy = new Map();
  for (const x of pozycje) { const k = kluczSceny(x); if (!grupy.has(k)) grupy.set(k, []); grupy.get(k).push(x); }
  // rysunek sceny tylko wtedy, gdy się opłaca: co najmniej 2 kadry sceny będą z niego wycięte (rysunek 4K kosztuje mniej
  // niż dwa osobne kadry). Tło trzyma i tak obraz karty miejsca (próba 31.12: tło praktycznie identyczne), więc scena
  // jako sam wzór dla rysowanych kadrów nie jest warta dopłaty – takie kadry rysują się z kart.
  return [...grupy.entries()].filter(([, g]) => g.filter((x) => wycinanyZeSceny(x, p)).length >= 2 && !obrazBazowy(p, g[0])).map(([klucz, grupa]) => ({ klucz, grupa, rozdzielczosc: ROZDZIELCZOSC_SCENY, ...opisUjeciaBazowego(p, grupa, biezacyJezyk()) }));
}
// Kadry wycinane z rysunku sceny (decyzja 31.12, docs/PLAN-KOMIKS-AI-2.md) nie kosztują – płaci się za rysunek sceny
// (w 4K, żeby wycinki miały dość pikseli) i za kadry z innym punktem widzenia kamery.
export const ROZDZIELCZOSC_SCENY = '4K';
const wycinanyZeSceny = (x, p = stan.projekt) => maUjecieBazowe(p) && (x.sposob ? x.sposob.sposob === 'wycinek' : !wymagaOsobnegoRysunku(x.ujecie));
// osobno – refy („strona/kadr”) rysowane od nowa, choć dałoby się je wyciąć (jak w rysujUjecia): zawsze płatne.
export const szacujUjecia = (pozycje, jakosc = jakoscKomiksu(stan.projekt), { wTle = false, osobno = new Set() } = {}) => {
  if (osobno.size) pozycje = pozycje.map((x) => (osobno.has(`${x.strona}/${x.kadr}`) ? { ...x, sposob: { ...(x.sposob || {}), sposob: 'osobny' } } : x));
  const sceny = planBazowych(pozycje);
  const zeScen = new Set(sceny.flatMap((b) => b.grupa));
  const maScene = (x) => zeScen.has(x) || Boolean(maUjecieBazowe() && obrazBazowy(stan.projekt, x));
  return pozycje.filter((x) => !(maScene(x) && wycinanyZeSceny(x))).reduce((a, x) => a + szacujObraz({ ...JAKOSCI_OBRAZU[jakosc], znakiOpisu: x.opis.length + 300, wzorce: x.obrazy.length + zWzoremStylu() + (maUjecieBazowe() ? 1 : 0), wTle }), 0)
    + sceny.reduce((a, b) => a + szacujObraz({ ...JAKOSCI_OBRAZU[jakosc], rozdzielczosc: b.rozdzielczosc, znakiOpisu: b.opis.length + 300, wzorce: b.obrazy.length + zWzoremStylu(), wTle }), 0);
};
const wczytajObrazUrl = (url) => new Promise((ok, zle) => { const i = new Image(); i.onload = () => ok(i); i.onerror = zle; i.src = url; });
// Położenie postaci na rysunku sceny (zasob.bazowe.postacie) – odczytane raz tanim modelem tekstowym i zapamiętane;
// bez klucza albo przy błędzie – pusta lista (wycinek celuje wtedy w środek obrazu, ramkę można przesunąć ręką).
export async function ramkiPostaciNaScenie(idSceny, postacie, p = stan.projekt) {
  const z = p.zasoby[idSceny];
  if (Array.isArray(z?.bazowe?.postacie)) return z.bazowe.postacie;
  if (!postacie.length) return [];
  try {
    const m = /^data:([^;]+);base64,(.*)$/.exec(await dataUrlZasobu(p, idSceny));
    const klucz = (await otwartySejf())?.klucz('gemini');
    if (!m || !klucz) return [];
    const odp = await zadanie(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_TEKSTU}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': klucz },
      body: JSON.stringify(zapytaniePolozenia({ obraz: { typ: m[1], dane: m[2] }, postacie: postacie.map((x) => ({ imie: x.imie, wyglad: x.wyglad })) })),
    });
    zapiszWydatek(kosztZUzycia(MODEL_TEKSTU, odp?.usageMetadata) || 0, { projekt: p, model: MODEL_TEKSTU, rodzaj: 'polozenie' });
    const ramki = polozenieZOdpowiedzi(odp, postacie.map((x) => x.imie));
    z.bazowe = { ...(z.bazowe || {}), postacie: ramki };
    return ramki;
  } catch { return []; }
}
// Kadr jako wycinek rysunku sceny: nowy obraz projektu (wycięty w przeglądarce, bez AI) przypisany do ujęcia;
// zasob.zeSceny = { id, x, y, w, h } – skąd pochodzi, żeby ramkę dało się później przesunąć i wyciąć jeszcze raz.
export async function wytnijZeSceny(idSceny, x, { wycinek = null, p = stan.projekt } = {}) {
  // wycinek null – położenie samo, według ujęcia i postaci
  const z = p.zasoby[idSceny];
  const url = await dataUrlZasobu(p, idSceny);
  const img = await wczytajObrazUrl(url);
  const obraz = { szer: img.naturalWidth, wys: img.naturalHeight };
  const ramki = wycinek ? [] : await ramkiPostaciNaScenie(idSceny, x.postacie || [], p);
  const naKogo = (x.postacie || []).map((q) => q.imie);
  const w = wycinek || wycinekKadru({ obraz, ramki, ujecie: x.ujecie, naKogo, proporcja: x.ksztalt });
  if (w.osobny) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w.w * obraz.szer)); c.height = Math.max(1, Math.round(w.h * obraz.wys));
  // dwa kadry z identycznym wycinkiem dałyby ten sam plik (jeden obraz projektu z jednym ujęciem) – drugi przesunięty o piksel
  let id = null;
  for (let przes = 0; przes < 4 && !id; przes += 1) {
    c.getContext('2d').drawImage(img, w.x * obraz.szer + przes, w.y * obraz.wys, c.width, c.height, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.93));
    const r = await przyjmijPlik(p, blob, `${(z?.nazwa || 'scena').replace(/\.[a-z0-9]+$/i, '')}-${x.strona}-${x.kadr}.jpg`);
    const u = p.zasoby[r.id]?.ujecie;
    if (!r.byl || !u || (u.strona === x.strona && u.kadr === x.kadr && ujecieWKomiksie(u, p))) id = r.id;
  }
  if (!id) return null;
  p.zasoby[id].zeSceny = { id: idSceny, x: w.x, y: w.y, w: w.w, h: w.h };
  p.zasoby[id].ujecie = ujecieZasobu(x.strona, x.kadr, x.slajd);
  return id;
}
// „Wyostrz” (docs/PLAN-KOMIKS-AI-2.md): wycinek ma za mało pikseli do druku (zbliżenie z rysunku sceny) – AI rysuje
// ten sam obraz w większej rozdzielczości jako poprawkę obrazu (treść, kadr i styl bez zmian). Wynik docięty do proporcji
// wycinka trafia do kadru; ramka wycinka zostaje (przesunięcie ramki wycina od nowa zwykły wycinek).
export const OPIS_WYOSTRZENIA = 'Upscale this image: redraw it at a higher resolution with crisp, clean lines and fine detail. Do not change the content, framing, characters, faces, colours or style – only make it sharper and more detailed.';
export async function wyostrzWycinek(idKadru, x, { skala = 2, jakosc = jakoscKomiksu(stan.projekt), p = stan.projekt } = {}) {
  const z = p.zasoby[idKadru];
  if (!z) return null;
  const img = await wczytajObrazUrl(await dataUrlZasobu(p, idKadru));
  const szer = img.naturalWidth; const wys = img.naturalHeight;
  const rozdzielczosc = Math.max(szer, wys) * skala > 2048 ? '4K' : '2K';
  const w = await generujIWstaw({ opis: OPIS_WYOSTRZENIA, jakosc, rozdzielczosc, proporcja: proporcjaRamki(szer, wys), poprawka: idKadru, naStrone: false, potwierdzono: true });
  // docięcie do dokładnych proporcji wycinka (model rysuje w najbliższych, które zna)
  const wynik = await wczytajObrazUrl(await dataUrlZasobu(p, w.id));
  const W = wynik.naturalWidth; const H = wynik.naturalHeight;
  const cel = szer / wys;
  const cw = W / H > cel ? Math.round(H * cel) : W;
  const ch = W / H > cel ? H : Math.round(W / cel);
  let id = w.id;
  if (Math.abs(cw - W) > 1 || Math.abs(ch - H) > 1) {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    c.getContext('2d').drawImage(wynik, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, cw, ch);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.93));
    ({ id } = await przyjmijPlik(p, blob, `${(z.nazwa || 'kadr').replace(/\.[a-z0-9]+$/i, '')}-ostry.jpg`));
    p.zasoby[id].ai = { ...p.zasoby[w.id].ai };
    if (id !== w.id) await usunObraz(p, w.id);
  }
  const n = p.zasoby[id];
  if (z.zeSceny) n.zeSceny = { ...z.zeSceny };
  n.wyostrzony = { z: idKadru, skala };
  n.ujecie = ujecieZasobu(x.strona, x.kadr, x.slajd);
  delete z.ujecie; // poprzedni wycinek zostaje w obrazach projektu, ale nie jest już obrazem kadru
  zaplanujZapis();
  return { id, zl: w.zl };
}
// Rysowanie ujęć bez stron: obraz w kształcie ujęcia trafia do obrazów projektu z przypisaniem do kadru scenariusza
// (obraz dla slajdów – z wersja: 'slajdy').
// Postęp i błędy rysowania ujęć (#459): postep({ nr, ile, ref, krok }) przy każdym kroku, poKazdym(wynik) po każdym
// ujęciu (galeria pokazuje obraz od razu). Błąd jednego ujęcia nie przerywa reszty – ujęcie dostaje znaczek (bledyUjec);
// po MAX_BLEDOW_Z_RZEDU błędach z rzędu (np. brak środków u dostawcy) reszta czeka – każde ujęcie kosztuje.
const bledy = new Map();
export const bledyUjec = {
  get: (ref, p = stan.projekt) => bledy.get(`${p?.id}|${ref}`),
  set: (ref, b, p = stan.projekt) => bledy.set(`${p?.id}|${ref}`, b),
  delete: (ref, p = stan.projekt) => bledy.delete(`${p?.id}|${ref}`),
};
export const MAX_BLEDOW_Z_RZEDU = 2;
// Obrazy kart, z których powstał rysunek (id obrazów projektu) – po wymianie obrazu karty ujęcie ma „starszy wygląd”.
const idyKart = (nazwy, p = stan.projekt) => [...new Set((nazwy || []).map((n) => (p.zasoby?.[n] ? n : poNazwie(p, n))).filter(Boolean))];
// Ujęcie narysowane z obrazu karty, którego żadna karta już nie używa (Andrzej 31.12: zmiana karty nie rysuje ujęć
// od nowa – ujęcie dostaje znaczek, a odświeża się tylko wybrane). Wycinek – według rysunku sceny.
export function starszyWyglad(p, idObrazu) {
  const z = p?.zasoby?.[idObrazu];
  const zrodlo = z?.zeSceny?.id ? p.zasoby[z.zeSceny.id] : z;
  const uzyte = zrodlo?.wzorceKart;
  if (!uzyte?.length) return false;
  const teraz = new Set();
  for (const r of ['postacie', 'miejsca', 'rekwizyty', 'stroje']) for (const k of karty(p, r)) for (const n of [k.obraz, k.twarz]) { const id = n ? poNazwie(p, n) : null; if (id) teraz.add(id); }
  return uzyte.some((id) => !teraz.has(id));
}
// osobno – refy ujęć („strona/kadr”), które AI ma narysować osobno, choć dałoby się je wyciąć z rysunku sceny
// (użytkownik chce innej pozy, miny albo kompozycji).
// zPamieci (domyślnie tak) – ujęcie bez obrazu albo scena bez rysunku bierze z pamięci wyników obraz z tym samym
// zapytaniem, jeśli już kiedyś za niego zapłacono (np. rysowanie przerwane przed przypisaniem). Ujęcie, które ma obraz,
// rysuje się zawsze od nowa („jeszcze raz”), a obraz, który zastąpiło, jest odrzucony i z pamięci już nie wraca.
// wTle – zbiera zapytania do rysowania w tle (js/app/komiks-w-tle.js) zamiast rysować: wynik.wsad = { sceny: [{ prz, klucz,
// strona, miejsce, wzorceKart }], kadry: [{ prz, strona, kadr, slajd, wzorceKart }], doWyciecia: [{ strona, kadr, slajd }] }.
// Wycinki ze scen, które już są, robią się od razu (bez kosztu).
export async function rysujUjecia(pozycje, { jakosc = jakoscKomiksu(stan.projekt), postep = () => {}, poKazdym = () => {}, wzorStylu = wzorStyluProjektu(stan.projekt), osobno = new Set(), zPamieci = true, wTle = false } = {}) {
  const wynik = { zl: 0, gotowe: 0, ile: pozycje.length, puste: [], pasy: [], bledy: [], pominiete: [], zPamieci: 0, ...(wTle ? { wsad: { sceny: [], kadry: [], doWyciecia: [] } } : {}) };
  const doWsadu = wTle ? [] : null;
  const scenyWTle = new Set();
  const uzyte = new Set(); // obrazy z tego rysowania – dwa kadry o tym samym opisie nie dostaną jednego obrazu
  let zRzedu = 0;
  // ujęcia bazowe scen (#482) – przed kadrami; nieudane: kadry tej sceny rysują się jak zwykle
  for (const b of planBazowych(pozycje)) {
    try {
      postep({ nr: 0, ile: pozycje.length, ref: `${b.grupa[0].strona}/*`, krok: 'bazowe' });
      const wz = (await Promise.all(b.obrazy.map(wzorzecKarty))).filter(Boolean);
      const w = await generujIWstaw({ opis: b.opis, jakosc, rozdzielczosc: b.rozdzielczosc, proporcja: '16:9', wzorce: wz, styl: stylProjektu(stan.projekt), wzorStylu: wzorStylu || null, naStrone: false, potwierdzono: true, pamiec: zPamieci ? { pomin: uzyte } : null, doWsadu });
      if (w.wsad) { wynik.wsad.sceny.push({ prz: w.wsad, klucz: b.klucz, strona: b.grupa[0].strona, miejsce: b.grupa[0].miejsce?.nazwa || '', wzorceKart: idyKart(b.obrazy) }); wynik.zl += w.wsad.szac; scenyWTle.add(b.klucz); continue; }
      wynik.zl += w.zl;
      uzyte.add(w.id);
      if (w.zPamieci) wynik.zPamieci += 1;
      stan.projekt.zasoby[w.id].bazowe = { klucz: b.klucz, strona: b.grupa[0].strona, miejsce: b.grupa[0].miejsce?.nazwa || '' };
      stan.projekt.zasoby[w.id].wzorceKart = idyKart(b.obrazy);
      zaplanujZapis();
    } catch (e) { wynik.bledy.push({ ref: `${b.grupa[0].strona}/*`, blad: e?.message || String(e) }); }
  }
  for (const [i, x] of pozycje.entries()) {
    const ref = `${x.strona}/${x.kadr}`;
    if (zRzedu >= MAX_BLEDOW_Z_RZEDU) { wynik.pominiete.push(ref); continue; }
    const krok = (k) => postep({ nr: i + 1, ile: pozycje.length, ref, krok: k });
    try {
      krok('wzorce');
      const baza = maUjecieBazowe() ? obrazBazowy(stan.projekt, x) : null;
      // wycinek ze sceny, która rysuje się w tle – wytnie się po odebraniu sceny
      if (wTle && !baza && scenyWTle.has(kluczSceny(x)) && wycinanyZeSceny(x) && !osobno.has(ref)) { wynik.wsad.doWyciecia.push({ strona: x.strona, kadr: x.kadr, slajd: Boolean(x.slajd) }); continue; }
      // kadr z tym samym punktem widzenia co rysunek sceny – wycinek zamiast nowego rysunku (bez kosztu)
      if (baza && wycinanyZeSceny(x) && !osobno.has(ref)) {
        krok('wycina');
        const id = await wytnijZeSceny(baza, x);
        if (id) { zaplanujZapis(); bledyUjec.delete(ref); zRzedu = 0; wynik.gotowe += 1; wynik.wyciete = (wynik.wyciete || 0) + 1; continue; }
      }
      const wzorce = (await Promise.all([...(baza ? [stan.projekt.zasoby[baza].nazwa] : []), ...x.obrazy].map(wzorzecKarty))).filter(Boolean);
      krok('rysuje');
      const poprzedni = obrazUjecia(stan.projekt, x.strona, x.kadr, Boolean(x.slajd));
      const zWersji = poprzedni && (stan.projekt.zasoby[poprzedni]?.ujecie?.wersja === 'slajdy') === Boolean(x.slajd) ? poprzedni : null;
      // kadr przez grzbiet rozkładówki: środek rysunku znika w oprawie – twarze i ważne rzeczy poza środkiem
      const opisGrzbietu = x.grzbiet ? ' This panel spans both pages of a book spread: keep faces, hands, key action and important details away from the vertical centre line, which disappears into the binding.' : '';
      const w = await generujIWstaw({ opis: `${baza ? `${x.opis} ${tekstZBazowego(biezacyJezyk())}` : x.opis}${opisGrzbietu}`, jakosc, proporcja: x.ksztalt, wzorce, styl: stylProjektu(stan.projekt), wzorStylu: wzorStylu || null, naStrone: false, potwierdzono: true,
        pamiec: zPamieci && !zWersji ? { pomin: uzyte } : null, doWsadu });
      if (w.wsad) { wynik.wsad.kadry.push({ prz: w.wsad, strona: x.strona, kadr: x.kadr, slajd: Boolean(x.slajd), wzorceKart: idyKart(x.obrazy) }); wynik.zl += w.wsad.szac; continue; }
      wynik.zl += w.zl;
      uzyte.add(w.id);
      if (w.zPamieci) wynik.zPamieci += 1;
      // obraz, który ten rysunek zastępuje, nie wraca już z pamięci wyników
      if (zWersji && zWersji !== w.id && stan.projekt.zasoby[zWersji]?.ai) stan.projekt.zasoby[zWersji].ai.odrzucony = true;
      krok('sprawdza');
      const dane = await dataUrlZasobu(stan.projekt, w.id).catch(() => '');
      if (await obrazPusty(dane)) { wynik.puste.push(ref); bledyUjec.set(ref, t('komiks.ujecieBlad')); zRzedu += 1; continue; }
      // pusty pas (#456) – obraz zostaje, ujęcie dostaje znaczek i ostrzeżenie (narysuj jeszcze raz)
      if (await pustyPas(dane)) { stan.projekt.zasoby[w.id].ai = { ...(stan.projekt.zasoby[w.id].ai || {}), pustyPas: true }; wynik.pasy.push(ref); }
      stan.projekt.zasoby[w.id].ujecie = ujecieZasobu(x.strona, x.kadr, x.slajd);
      stan.projekt.zasoby[w.id].wzorceKart = idyKart(x.obrazy); // „starszy wygląd” po zmianie obrazu karty
      zaplanujZapis(); // przypisanie od razu w zapisie (#457)
      bledyUjec.delete(ref);
      zRzedu = 0;
      wynik.gotowe += 1;
    } catch (e) {
      wynik.bledy.push({ ref, blad: e?.message || String(e) });
      bledyUjec.set(ref, e?.message || String(e));
      zRzedu += 1;
    } finally {
      poKazdym(wynik);
    }
  }
  if (odswiezObrazyUjec()) await zaladujCel(); // #467 – obraz od razu na stronach obu wersji
  zaplanujZapis();
  if (wynik.puste.length) throw new Error(t('komiks.kadryPuste', { kadry: wynik.puste.join(', '), zl: opisKosztu(wynik.zl, biezacyJezyk()) }));
  // nic się nie udało – jak dawniej błąd (np. zły klucz), z komunikatem dostawcy
  if (!wynik.gotowe && wynik.bledy.length) throw new Error(wynik.bledy[0].blad);
  return wynik;
}
// Po wycięciu kadru poza rysowaniem ujęć (ramka przesunięta w oknie Sceny): obraz od razu na stronach, zapis.
export async function poWycieciu() { if (odswiezObrazyUjec()) await zaladujCel(); zaplanujZapis(); }
const KROKI_UJEC = { wzorce: 'komiks.krokWzorce', rysuje: 'komiks.krokRysuje', sprawdza: 'komiks.krokSprawdza', bazowe: 'komiks.krokBazowe', wycina: 'komiks.krokWycina' };
// Tekst postępu (#459): które ujęcie, który krok i ile trwa (od startu ujęcia).
export function opisPostepuUjec({ nr, ile, ref, krok }, startMs, teraz = Date.now()) {
  const s = Math.max(0, Math.round((teraz - startMs) / 1000));
  return t('komiks.postepUjecia', { ref, nr, ile, krok: t(KROKI_UJEC[krok] || KROKI_UJEC.rysuje), czas: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` });
}
// Podsumowanie rysowania ujęć (ile gotowych, koszt, z pamięci, błędy i pominięte) – komunikat po „Narysuj brakujące”.
export function podsumowanieUjec(w) {
  return [
    t('komiks.ujeciaPodsumowanie', { gotowe: w.gotowe, ile: w.ile, zl: opisKosztu(w.zl, biezacyJezyk()) }),
    w.zPamieci ? t('komiks.ujeciaZPamieci', { n: w.zPamieci }) : '',
    w.bledy.length ? t('komiks.ujeciaBledy', { lista: w.bledy.map((b) => `${b.ref} (${b.blad})`).join('; ') }) : '',
    w.pominiete.length ? t('komiks.ujeciaPominiete', { n: MAX_BLEDOW_Z_RZEDU, lista: w.pominiete.join(', ') }) : '',
  ].filter(Boolean).join(' ');
}
// Ochrona pojedynczego kadru: własny obraz wstawiony do kadru (nie obraz ujęcia) zostaje – nowe ujęcia go nie podmieniają.
const podmienialny = (p, o) => !o.zasob || Boolean(p.zasoby[o.zasob]?.ujecie);
// Nowy obraz ujęcia od razu w kadrach złożonych stron (slajdy – obraz dla slajdów, gdy jest). Kadr z innym obrazem
// dostaje nowy obraz z kadrowaniem od nowa.
function odswiezObrazyUjec(p = stan.projekt) {
  let zmiana = false;
  {
    const zmien = () => {
      const slajd = naSlajdach(p);
      for (const st of stronyKomiksu(p)) for (const o of st.obiekty || []) {
        if (!o.z_ujecia || o.kadr_nr == null) continue;
        const id = obrazUjecia(p, o.z_ujecia.strona, o.z_ujecia.kadr, slajd);
        if (id && o.zasob !== id && podmienialny(p, o)) { o.zasob = id; o.obraz_kadr = kadrObrazu(p, id); zmiana = true; }
      }
      // Strona jeszcze niezłożona z ujęć (kadry z szablonu albo narysowane ręcznie): kadr nr k to kadr k strony
      // scenariusza o tym numerze (tak jak w widoku komiksu). Narysowane ujęcie od razu w pustym kadrze – Andrzej 31.12:
      // „jako gotowy obraz musimy widzieć już ujęcie”. Kadry strony dostają znacznik ujęcia (jak po „Złóż strony”).
      if (slajd) return;
      stronyKomiksu(p).forEach((st, i) => {
        const kadry = (st.obiekty || []).filter((o) => o.kadr_nr != null);
        if (!kadry.length || (st.obiekty || []).some((o) => o.z_ujecia)) return;
        const obrazy = kadry.map((o) => obrazUjecia(p, i + 1, o.kadr_nr, false));
        if (!obrazy.some((id, j) => id && !kadry[j].zasob)) return;
        kadry.forEach((o, j) => {
          o.z_ujecia = { strona: i + 1, kadr: o.kadr_nr };
          if (obrazy[j] && !o.zasob) { o.zasob = obrazy[j]; o.obraz_kadr = kadrObrazu(p, obrazy[j]); }
        });
        zmiana = true;
      });
    };
    zmien();
  }
  return zmiana;
}
const prostokat = (o) => ({ x: o.left || 0, y: o.top || 0, w: (o.width || 0) * Math.abs(o.scaleX ?? 1), h: (o.height || 0) * Math.abs(o.scaleY ?? 1) });
// Ułożenie dymka w kadrze: zapisane przy ujęciu albo domyślne (na zmianę z lewej i prawej, schodkami w dół).
// Ułożenie dymków należy do ujęcia (#462) – jedno miejsce zapisu (komiks_kadry.dymki, części kadru). Strony i slajdy tylko
// je pokazują; dymek przesunięty na stronie zmienia to samo ułożenie. Osobne ułożenie (komiks_kadry.dymkiSlajdy) tylko
// dla slajdu z własnym obrazem (książka + slajdy, [Narysuj dla slajdów]) – na start takie jak w druku.
const wlasnyObrazSlajdu = (p, a, b) => { const sl = obrazUjecia(p, a, b, true); return Boolean(sl) && sl !== obrazUjecia(p, a, b, false); };
export function magazynDymkow(p, klucz, slajd = naSlajdach(p)) {
  const [a, b] = String(klucz).split('|').map(Number);
  return slajd && wlasnyObrazSlajdu(p, a, b) ? 'dymkiSlajdy' : 'dymki';
}
export function zapisanyUklad(p, klucz, slajd = naSlajdach(p)) {
  const m = magazynDymkow(p, klucz, slajd);
  return p.komiks_kadry?.[m]?.[klucz] || (m === 'dymkiSlajdy' ? p.komiks_kadry?.dymki?.[klucz] : null) || null;
}
// Obraz ujęcia w kadrze (#464): prostokąt całego obrazu (także części ucięte przez kadr) – kadr pokazuje obraz „cover”
// razy obraz_kadr.skala, przesunięty o obraz_kadr.x / y (części kadru). Bez wymiarów obrazu – sam kadr.
function prostokatObrazu(p, kadr) {
  const r = prostokat(kadr);
  const z = kadr.zasob && p.zasoby?.[kadr.zasob];
  const nw = Number(z?.szer); const nh = Number(z?.wys);
  if (!(nw > 0 && nh > 0) || !(r.w > 0 && r.h > 0)) return { ...r, ramka: r };
  const k = kadr.obraz_kadr || {};
  const sk = Math.max(r.w / nw, r.h / nh) * Math.max(1, k.skala || 1);
  const w = nw * sk; const h = nh * sk;
  // punkt obrazu na środku kadru (#474, jak ukladObrazu) albo przesunięcie x / y w częściach kadru
  const dx = k.punkt ? ogranicz((0.5 - k.punkt.x) * w, (w - r.w) / 2) : (k.x || 0) * r.w;
  const dy = k.punkt ? ogranicz((0.5 - k.punkt.y) * h, (h - r.h) / 2) : (k.y || 0) * r.h;
  return { x: r.x + r.w / 2 + dx - w / 2, y: r.y + r.h / 2 + dy - h / 2, w, h, ramka: r };
}
const ogranicz = (v, m) => Math.max(-Math.max(0, m), Math.min(Math.max(0, m), v));

// Kadrowanie ujęcia (#474): który punkt obrazu (0–1) ma być na środku kadru – zapisany przy obrazie (zasob.ognisko
// = { x, y, skala }), więc ten sam w druku, na slajdach i po każdym składaniu. Bez ogniska – środek obrazu.
export function ogniskoObrazu(p, id) {
  const o = id && p?.zasoby?.[id]?.ognisko;
  return o && Number.isFinite(o.x) && Number.isFinite(o.y) ? o : null;
}
export function kadrObrazu(p, id) {
  const o = ogniskoObrazu(p, id);
  return o ? { x: 0, y: 0, skala: Number(o.skala) > 1 ? Number(o.skala) : 1, punkt: { x: o.x, y: o.y } } : { x: 0, y: 0, skala: 1 };
}
// Wszystkie kadry ujęć w obu wersjach (strony wszystkich sekcji komiksu).
const kadryUjecWszedzie = (p) => {
  const sekcje = new Set(sekcjeKomiksu(p).map((s) => s.id));
  return p.strony.filter((st) => sekcje.has(st.sekcja)).flatMap((st) => (st.obiekty || []).filter((o) => o.z_ujecia && o.kadr_nr != null && o.zasob));
};
// Kadrowanie z edytora (podwójne kliknięcie w kadr – przesunięcie x / y, powiększenie) staje się ogniskiem obrazu –
// jedno źródło dla wszystkich miejsc tego obrazu.
export function zapamietajKadrowanie(p = stan.projekt) {
  let zmiana = false;
  for (const o of kadryUjecWszedzie(p)) {
    const k = o.obraz_kadr || {};
    if (k.punkt || (!k.x && !k.y && !(k.skala > 1))) continue;
    const z = p.zasoby?.[o.zasob]; const nw = Number(z?.szer); const nh = Number(z?.wys);
    const r = prostokat(o);
    if (!(nw > 0 && nh > 0) || !(r.w > 0 && r.h > 0)) continue;
    const sk = Math.max(r.w / nw, r.h / nh) * Math.max(1, k.skala || 1);
    const w = nw * sk; const h = nh * sk;
    const zaokr = (v) => Math.round(v * 1e4) / 1e4;
    z.ognisko = { x: zaokr(0.5 - ogranicz((k.x || 0) * r.w, (w - r.w) / 2) / w), y: zaokr(0.5 - ogranicz((k.y || 0) * r.h, (h - r.h) / 2) / h), ...(k.skala > 1 ? { skala: zaokr(k.skala) } : {}) };
    zmiana = true;
  }
  if (zmiana) for (const o of kadryUjecWszedzie(p)) if (ogniskoObrazu(p, o.zasob)) o.obraz_kadr = kadrObrazu(p, o.zasob);
  return zmiana;
}
// Dymek d na obrazie o (prostokąt obrazu z ramką kadru) według ułożenia u (części obrazu; stare – części kadru).
// Pismo rośnie i maleje z obrazem (u.f – wielkość pisma / szerokość obrazu): na slajdzie i w druku dymek wygląda tak samo
// względem obrazu. Dymek zostaje w ramce kadru (obraz bywa przycięty).
function ulozDymek(d, o, u) {
  const r = u.wzgl === 'obraz' ? o : (o.ramka || o);
  const ramka = o.ramka || o;
  if (u.f > 0 && r.w > 0) d.fontSize = Math.round(u.f * r.w * 1000) / 1000;
  const w = Math.max(10, Math.min(ramka.w, Math.round(u.w * r.w * 100) / 100));
  let x = r.x + u.x * r.w; let y = r.y + u.y * r.h;
  const wys = (d.fontSize || 4) * 2.4;
  x = Math.min(Math.max(x, ramka.x), ramka.x + ramka.w - w);
  y = Math.min(Math.max(y, ramka.y), Math.max(ramka.y, ramka.y + ramka.h - wys));
  d.left = Math.round(x * 100) / 100;
  d.top = Math.round(y * 100) / 100;
  d.width = Math.round(w * 100) / 100;
  d.scaleX = 1;
  if (d.dymek) d.dymek = { ...d.dymek, ogonek: u.ox == null ? null : { x: Math.round((r.x + u.ox * r.w - d.left) * 100) / 100, y: Math.round((r.y + u.oy * r.h - d.top) * 100) / 100 } };
}
// Ułożenie dymka odczytane ze strony (części obrazu ujęcia, wielkość pisma) – po przesunięciu dymka na stronie.
function ukladZeStrony(d, r) {
  const ok = (v) => Math.round(v * 10000) / 10000;
  const og = d.dymek?.ogonek;
  return { wzgl: 'obraz', x: ok(((d.left || 0) - r.x) / r.w), y: ok(((d.top || 0) - r.y) / r.h), w: ok(((d.width || 0) * Math.abs(d.scaleX ?? 1)) / r.w),
    ox: og ? ok(((d.left || 0) + og.x - r.x) / r.w) : null, oy: og ? ok(((d.top || 0) + og.y - r.y) / r.h) : null,
    ...(d.fontSize ? { f: Math.round(((d.fontSize * Math.abs(d.scaleY ?? 1)) / r.w) * 1e5) / 1e5 } : {}) };
}
// Ułożenia dymków ze stron do ujęć (przed składaniem i zmianą wersji): dymek obok swojego kadru na tej samej stronie.
// strony – tylko te strony (przejście dawnego trybu: strony wersji, w której pracowano).
export function zapamietajUkladyDymkow(p = stan.projekt, slajd = naSlajdach(p), strony = null) {
  zapamietajKadrowanie(p); // kadrowanie z edytora – ognisko obrazu (#474)
  const kk = { ...(p.komiks_kadry || {}) };
  for (const st of strony || stronyKomiksu(p)) {
    for (const d of st.obiekty || []) {
      if (!d.z_dialogu?.klucz) continue;
      const [a, b] = d.z_dialogu.klucz.split('|').map(Number);
      const kadr = (st.obiekty || []).find((o) => o.kadr_nr != null && o.z_ujecia?.strona === a && o.z_ujecia.kadr === b);
      const r = kadr && prostokatObrazu(p, kadr);
      if (!r || r.w <= 0 || r.h <= 0) continue;
      const m = magazynDymkow(p, d.z_dialogu.klucz, slajd);
      kk[m] = { ...(kk[m] || {}), [d.z_dialogu.klucz]: ukladZeStrony(d, r) };
    }
  }
  p.komiks_kadry = kk;
}
// Puste miejsce układu (komiks układany ręcznie, 1.01.2027): wybrane ujęcie scenariusza trafia do zaznaczonego kadru –
// z obrazem, gdy ujęcie już go ma; kształt do rysowania bierze się potem z kadru (ksztaltKadru).
export async function przypiszUjecie(kadr, ref) {
  const [s, k] = String(ref).split('/').map(Number);
  if (!kadr || kadr.kadr_nr == null || !(s > 0 && k > 0)) return false;
  const p = stan.projekt;
  const id = obrazUjecia(p, s, k, naSlajdach(p));
  kadr.set({ z_ujecia: { strona: s, kadr: k } });
  if (id) await edytor.wstawObrazDoKsztaltu(kadr, id);
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz();
  zapiszBiezacyCel(); // dane strony od razu – scenariusz pokazuje „na str. N”
  zaplanujZapis();
  return true;
}
// Kadr ujęcia (ref „strona/kadr”) na otwartej stronie – kadry z szablonu układu nie mają id.
export const kadrUjeciaNaPlotnie = (ref) => {
  const [s, k] = String(ref).split('/').map(Number);
  return edytor.canvas?.getObjects().find((o) => o.kadr_nr != null && !o.zWzorca && o.z_ujecia?.strona === s && o.z_ujecia?.kadr === k) || null;
};
// Czy kadr przechodzi przez grzbiet rozkładówki (rysunek ma trzymać ważne rzeczy poza środkiem).
export const kadrPrzezGrzbiet = (o) => { if (!o || !edytor.rozkladowka) return false; const r = o.getBoundingRect(); return edytor._przezGrzbiet(r.left, r.left + r.width); };
// „Dopasuj do miejsca” (Andrzej 1.01): obraz w kadrze od nowa na środku, bez zniekształcenia i pustych brzegów
// (kształt zawsze jest zakryty, nadmiar przycięty). Kadry na otwartej stronie: ref ujęcia albo wszystkie z obrazem.
export function kadryZObrazem(ref = null) {
  const [s, k] = ref ? String(ref).split('/').map(Number) : [];
  return edytor.canvas.getObjects().filter((o) => o.kadr_nr != null && !o.zWzorca && o.zasob && (!ref || (o.z_ujecia?.strona === s && o.z_ujecia?.kadr === k)));
}
// Ile obrazu kadru zostaje poza miejscem (0–1) przy dopasowaniu – duże przycięcie podpowiada rysunek w kształcie miejsca.
export function przyciecieKadru(o) {
  const el = o?._obrazEl;
  const nw = el?.naturalWidth || el?.width; const nh = el?.naturalHeight || el?.height;
  const r = o?.getBoundingRect?.();
  if (!nw || !nh || !r?.width || !r?.height) return 0;
  const a = nw / nh; const b = r.width / r.height;
  return 1 - Math.min(a, b) / Math.max(a, b);
}
export function dopasujDoMiejsca(ref = null) {
  const kadry = kadryZObrazem(ref);
  for (const o of kadry) { o.set({ obraz_kadr: { x: 0, y: 0, skala: 1 } }); o.dirty = true; }
  if (!kadry.length) return 0;
  edytor.canvas.requestRenderAll();
  edytor.zatwierdz();
  zapiszBiezacyCel();
  zaplanujZapis();
  return kadry.length;
}
// Kształt ujęcia z kadru na stronie (najbliższa proporcja z listy kształtów) – rysowanie „w kształcie miejsca”.
export function ksztaltKadru(kadr) {
  const r = kadr?.getBoundingRect?.();
  return r && r.width > 0 && r.height > 0 ? najblizszyKsztalt(r.width, r.height) : null;
}

