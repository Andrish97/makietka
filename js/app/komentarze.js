// Komentarze na stronach (#131D) – panel, pinezki na płótnie i w podglądzie, dodawanie, wątki, wzmianki.
//
// Gdzie (#140, #142): narzędzie „Komentarz” na pasku narzędzi (kliknij miejsce na stronie albo zaznacz element),
// panel „Komentarze” – przycisk z licznikiem na górnym pasku edytora i w podglądzie (na telefonie w menu ⋯),
// pinezki z numerami na stronie. Osoby „może oglądać” komentują w podglądzie.
// Dane: js/komentarze-chmura.js (osobna tabela – komentarze nie zmieniają projektu ani jego wersji).

import { $, $$, powiadom, potwierdz, kiedy } from '../ui.js';
import * as km from '../komentarze-chmura.js';
import { osobyProjektu } from '../wspolpraca-chmura.js';
import { edytor, stan } from './kontekst.js';
import { naPlotnie } from './zapis.js';
import { przejdzDoStrony } from './lista-stron.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-komentarze');

let projektId = null;
let komentarze = [];
let filtr = 'otwarte';
let otwartyWatek = null;
let szkic = null; // { strona, element, x, y, opis }
let tryb = false; // narzędzie „Komentarz”: następne kliknięcie na stronie dodaje komentarz
let osoby = []; // nazwy osób projektu (do wzmianek)
let wczytywanie = null;

const naKomputerze = () => window.matchMedia('(pointer: fine)').matches && window.innerWidth > 860;
const watki = () => komentarze.filter((k) => !k.watek);
const odpowiedzi = (id) => komentarze.filter((k) => k.watek === id);
const numery = () => new Map(watki().map((k, i) => [k.id, i + 1]));
const wPodgladzie = () => document.body.dataset.ekran === 'podglad';

function strona(id) { return stan.projekt?.strony.find((s) => s.id === id) || null; }
function wymiaryStrony(id) {
  const s = strona(id);
  const w = stan.projekt?.sekcje.find((x) => x.id === s?.sekcja)?.wydruk;
  return { w: w?.szerokosc_mm || 148, h: w?.wysokosc_mm || 210 };
}
function nazwaStrony(id) {
  const p = stan.projekt;
  const i = p ? p.strony.findIndex((s) => s.id === id) : -1;
  if (i < 0) return tt('komentarze.stronaUsunieta');
  const nr = tt('komentarze.stronaNr', { n: i + 1 });
  const nazwa = p.strony[i].nazwa;
  // Nazwa domyślna („Strona 1”) powtarzałaby numer – dopisujemy tylko nazwę nadaną przez użytkownika.
  return nazwa && nazwa !== nr && !/^Strona \d+$/.test(nazwa) ? `${nr} „${nazwa}”` : nr;
}
function opisElementu(st, id) {
  const o = st?.obiekty?.find((x) => x.id === id);
  if (!o) return tt('komentarze.typ.element');
  if (/text/i.test(o.type)) return tt('komentarze.tekst', { slice: String(o.text || '').replace(/\s+/g, ' ').slice(0, 30), x: String(o.text || '').length > 30 ? '…' : '' });
  return tt(({ rect: 'komentarze.typ.rect', ellipse: 'komentarze.typ.ellipse', image: 'komentarze.typ.image', group: 'komentarze.typ.group', line: 'komentarze.typ.line', path: 'komentarze.typ.path', polygon: 'komentarze.typ.polygon' })[String(o.type).toLowerCase()] || 'komentarze.typ.element');
}

// ---------- Dane ----------

async function wczytaj() {
  if (!projektId || !stan.uzytkownik) return;
  const id = projektId;
  wczytywanie = km.komentarzeProjektu(id).then((w) => {
    if (id !== projektId) return;
    komentarze = w.filter((k) => !k.usunieto);
    odswiez();
  }).catch(() => { /* projekt jeszcze nie na koncie albo brak sieci – spróbujemy przy następnej okazji */ });
  return wczytywanie;
}

function odswiez() {
  const ile = watki().filter((k) => !k.rozwiazany).length;
  for (const l of $$('.licznik-komentarzy')) { l.textContent = String(ile); l.hidden = !ile; }
  zmiana();
  rysujPinezki();
  pinezkiPodgladu();
}

export function wlaczKomentarze(projekt) {
  if (projekt?.id === projektId) return;
  projektId = projekt?.id || null;
  komentarze = [];
  edytowany = null;
  osoby = [];
  otwartyWatek = null;
  szkic = null;
  ustawTryb(false);
  odswiez();
  if (!projektId || !stan.uzytkownik) { km.przestanSluchacKomentarzy(); if (dlg.open) dlg.close(); return; }
  wczytaj();
  km.sluchajKomentarzy(projektId, () => wczytaj()).catch(() => {});
  odswiezOsoby();
}

// Osoby projektu do podpowiedzi @wzmianek – przy każdym otwarciu panelu i nowym komentarzu (dochodzą nowe osoby).
// Pole z „@Bar” wpisanym, zanim lista doszła, dostaje podpowiedzi od razu (#184) – React rysuje je z magazynu.
function odswiezOsoby() {
  const id = projektId;
  if (!id) return;
  osobyProjektu(id).then((l) => {
    if (id !== projektId) return;
    osoby = l.filter((o) => o.nazwa && o.typ !== 'zaproszenie' && !o.ja).map((o) => o.nazwa);
    zmiana();
  }).catch(() => {});
}

document.addEventListener('seriodruk:projekt', (e) => wlaczKomentarze(e.detail));
// Nowy projekt trafia na konto dopiero po pierwszym zapisie – wtedy komentarze zaczynają działać.
document.addEventListener('seriodruk:zapisano-na-koncie', () => { if (projektId && !komentarze.length) wczytaj(); });

// ---------- Panel (rysuje React: interfejs/src/okna/Komentarze.tsx) ----------

let edytowany = null; // id komentarza, którego treść właśnie poprawiam
let nowyWidoczny = false; // formularz nowego komentarza
let fokusNowego = 0; // rośnie przy każdym nowym szkicu – React czyści pole i daje w nim kursor
const sluchacze = new Set();
let widokPamiec = null;
function zmiana() {
  widokPamiec = null;
  sluchacze.forEach((f) => f());
}

const zmieniony = (x) => Boolean(x.zmieniono && x.utworzono && new Date(x.zmieniono) - new Date(x.utworzono) > 2000);

// Gotowe do narysowania dane panelu: wątki po filtrze, opisy miejsc i uprawnienia.
function widok() {
  const nr = numery();
  const ja = stan.uzytkownik?.id;
  const wlasciciel = !stan.projekt?.wspolpraca_chmury;
  const widoczne = watki().filter((k) => (filtr === 'wszystkie' ? true
    : filtr === 'moje' ? (k.autor === ja && k.zrodlo === 'konto') || odpowiedzi(k.id).some((o) => o.autor === ja) || (k.wzmianki || []).includes(ja)
      : !k.rozwiazany));
  return {
    filtr,
    osoby,
    edytowany,
    nowy: nowyWidoczny && szkic ? { opis: szkic.opis, fokus: fokusNowego } : null,
    pusto: widoczne.length ? '' : komentarze.length ? tt('komentarze.brakKomentarzyWTym') : tt('komentarze.nieMaJeszczeKomentarzy'),
    watki: widoczne.map((k) => {
      const st = strona(k.strona_id);
      return {
        id: k.id,
        nr: nr.get(k.id),
        rozwiazany: Boolean(k.rozwiazany),
        otwarty: otwartyWatek === k.id,
        autor: k.autor_nazwa || '',
        ai: k.zrodlo === 'ai',
        gdzie: `${nazwaStrony(k.strona_id)}${k.element_id ? ` · ${opisElementu(st, k.element_id)}` : ''}`,
        kiedy: kiedy(k.utworzono),
        tresc: k.tresc || '',
        zmieniony: zmieniony(k),
        moj: Boolean(k.moj),
        mozeUsunac: Boolean(k.moj || wlasciciel),
        stronaJest: Boolean(st),
        odpowiedzi: odpowiedzi(k.id).map((o) => ({
          id: o.id, autor: o.autor_nazwa || '', ai: o.zrodlo === 'ai', kiedy: kiedy(o.utworzono), tresc: o.tresc || '',
          zmieniony: zmieniony(o), moj: Boolean(o.moj), mozeUsunac: Boolean(o.moj || wlasciciel),
        })),
      };
    }),
  };
}

export async function otworzKomentarze({ watek = null } = {}) {
  if (!stan.projekt) return;
  if (!stan.uzytkownik) { powiadom(tt('komentarze.komentarzeSaDostepnePo'), true); return; }
  otworzOkno();
  if (watek) { otwartyWatek = watek; filtr = 'wszystkie'; }
  odswiezOsoby();
  zmiana();
  await (wczytywanie || wczytaj());
  if (watek) idzDo(watek);
}

function otworzOkno() {
  if (dlg.open) return;
  dlg.classList.toggle('obok-strony', naKomputerze());
  if (naKomputerze()) dlg.show(); else dlg.showModal();
}

async function idzDo(id) {
  const k = komentarze.find((x) => x.id === id);
  if (!k) return;
  otwartyWatek = id;
  zmiana();
  if (wPodgladzie()) {
    document.querySelector(`#podglad-tresc .podglad-strona[data-strona="${CSS.escape(k.strona_id || '')}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    pinezkiPodgladu();
  } else if (document.body.dataset.ekran === 'edytor') {
    const i = stan.projekt.strony.findIndex((s) => s.id === k.strona_id);
    if (i >= 0 && (stan.tryb !== 'strona' || !(naPlotnie?.strony || []).includes(k.strona_id))) await przejdzDoStrony(i);
    if (k.element_id && edytor.canvas.getObjects().some((o) => o.id === k.element_id)) edytor.zaznacz(k.element_id);
    rysujPinezki();
  }
  // Na telefonie zasłonka zostaje – strona widoczna nad nią. Lista przewija się do wątku po narysowaniu.
  requestAnimationFrame(() => dlg.querySelector(`.watek-komentarza[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }));
}

// Czynność z panelu: błąd kończy się komunikatem, wynik – true, gdy się udało.
async function wykonaj(f) {
  try {
    await f();
    return true;
  } catch (err) {
    powiadom(tt('komentarze.nieUdaloSie', { x: err.message || err }), true);
    return false;
  }
}

export const akcjeKomentarzy = {
  sluchaj(f) { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan() { return widokPamiec ??= widok(); },
  filtruj(f) { filtr = f; zmiana(); },
  async otworz(id) {
    if (otwartyWatek === id) { otwartyWatek = null; edytowany = null; zmiana(); rysujPinezki(); pinezkiPodgladu(); return; }
    await idzDo(id);
  },
  async pokaz(id) {
    await idzDo(id);
    if (!naKomputerze()) dlg.close();
  },
  rozwiaz: (id) => wykonaj(async () => {
    const k = komentarze.find((x) => x.id === id);
    await km.rozwiazKomentarz(id, !k?.rozwiazany);
    await wczytaj();
  }),
  async usun(id) {
    if (!await potwierdz(tt('komentarze.usunacWatek'), tt('komentarze.komentarzIWszystkieOdpowiedzi'), tt('komentarze.usun'), true)) return false;
    return wykonaj(async () => { await km.usunKomentarz(id); await wczytaj(); });
  },
  zmien(watek, id) { edytowany = id; otwartyWatek = watek; zmiana(); },
  anulujZmiane() { edytowany = null; zmiana(); },
  zapiszZmiane: (id, tresc) => wykonaj(async () => {
    await km.zmienKomentarz(id, tresc);
    edytowany = null;
    await wczytaj();
  }),
  usunOdpowiedz: (id) => wykonaj(async () => { await km.usunKomentarz(id); await wczytaj(); }),
  odpowiedz: (watek, tresc) => wykonaj(async () => {
    await km.dodajKomentarz({ projekt: projektId, tresc, watek });
    otwartyWatek = watek;
    await wczytaj();
  }),
  async dodaj(tresc) {
    if (!szkic) return false;
    try {
      const k = await km.dodajKomentarz({ projekt: projektId, strona: szkic.strona, element: szkic.element, x: szkic.x, y: szkic.y, tresc });
      szkic = null;
      nowyWidoczny = false;
      otwartyWatek = k?.id || null; // nowy wątek jest otwarty i mój – widać go w filtrach „Nierozwiązane” i „Moje”
      await wczytaj();
      return true;
    } catch (err) {
      powiadom(tt('komentarze.nieUdaloSieDodac', { x: err.message || err }), true);
      return false;
    }
  },
  anulujNowy() { szkic = null; nowyWidoczny = false; zmiana(); rysujPinezki(); pinezkiPodgladu(); },
  nowy() {
    ustawTryb(true);
    if (!naKomputerze()) dlg.close();
  },
  zamknij() { dlg.close(); },
};

flushSync(() => zamontuj('komentarze', dlg, { akcje: akcjeKomentarzy }));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
// Esc zamyka panel obok strony (bez tła); React zatrzymuje Esc w poprawianym komentarzu (preventDefault).
dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !dlg.matches(':modal')) { e.preventDefault(); dlg.close(); } });
dlg.addEventListener('close', () => { if (!tryb) szkic = null; nowyWidoczny = false; zmiana(); rysujPinezki(); });

// ---------- Nowy komentarz ----------

function pokazSzkic() {
  if (!szkic) return;
  otworzOkno();
  odswiezOsoby();
  nowyWidoczny = true;
  fokusNowego += 1;
  zmiana();
  rysujPinezki();
  pinezkiPodgladu();
}

function szkicZPunktu(stronaId, x, y, elementId = null) {
  const st = strona(stronaId);
  szkic = {
    strona: stronaId, element: elementId, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10,
    opis: `${nazwaStrony(stronaId)}${elementId ? ` · ${opisElementu(st, elementId)}` : ''}`,
  };
  ustawTryb(false);
  pokazSzkic();
}

// Narzędzie „Komentarz”: zaznaczony element – komentarz od razu przy nim; inaczej czeka na kliknięcie strony.
export function narzedzieKomentarz() {
  if (!stan.projekt) return;
  if (!stan.uzytkownik) { powiadom(tt('komentarze.komentarzeSaDostepnePo'), true); return; }
  if (tryb) { ustawTryb(false); return; }
  if (!wPodgladzie()) {
    if (stan.tryb !== 'strona') { powiadom(tt('komentarze.komentarzeDodajeSieNa'), true); return; }
    const akt = edytor.aktywny;
    if (akt && !akt.zWzorca && akt.type !== 'activeSelection' && akt.id) {
      const c = akt.getCenterPoint();
      const i = edytor.stronaW(c.x);
      const id = naPlotnie?.strony?.[i];
      if (id) { szkicZPunktu(id, c.x - edytor.strony[i].x, c.y, akt.id); return; }
    }
  }
  ustawTryb(true);
}

function ustawTryb(wl) {
  tryb = Boolean(wl);
  for (const b of $$('[data-akcja="komentarz"]')) b.setAttribute('aria-pressed', String(tryb));
  document.body.classList.toggle('tryb-komentarza', tryb);
  if (tryb) powiadom(wPodgladzie() ? tt('komentarze.kliknijMiejsceNaStronie') : tt('komentarze.kliknijMiejsceAlboElement'));
}

document.addEventListener('keydown', (e) => { if (tryb && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); ustawTryb(false); } }, true);

// Kliknięcie na płótnie w trybie komentarza.
function podlaczPlotno() {
  const c = edytor.canvas;
  if (!c || c._komentarze) return;
  c._komentarze = true;
  c.on('mouse:down', (opt) => {
    if (!tryb || wPodgladzie()) return;
    const p = opt.scenePoint || c.getScenePoint?.(opt.e) || c.getPointer(opt.e);
    const i = edytor.stronaW(p.x);
    const id = naPlotnie?.strony?.[i];
    if (!id) return;
    const cel = opt.target && !opt.target.zWzorca && opt.target.id ? opt.target : null;
    setTimeout(() => c.discardActiveObject().requestRenderAll(), 0);
    szkicZPunktu(id, p.x - edytor.strony[i].x, p.y, cel?.id || null);
  });
  let ramka = 0;
  c.on('after:render', () => { if (!ramka) ramka = requestAnimationFrame(() => { ramka = 0; rysujPinezki(); }); });
}

// ---------- Pinezki na płótnie ----------

function warstwaPlotna() {
  const arkusz = $('#kontener-plotna .arkusz');
  if (!arkusz) return null;
  let w = arkusz.querySelector('.pinezki-komentarzy');
  if (!w) {
    w = document.createElement('div');
    w.className = 'pinezki-komentarzy';
    w.addEventListener('click', (e) => {
      const p = e.target.closest('[data-watek]');
      if (p) otworzKomentarze({ watek: p.dataset.watek });
    });
    arkusz.append(w);
  }
  return w;
}

function rysujPinezki() {
  if (edytor?.canvas) podlaczPlotno();
  const w = warstwaPlotna();
  if (!w) return;
  const na = stan.tryb === 'strona' ? (naPlotnie?.strony || []) : [];
  if (!projektId || !edytor?.canvas || !na.length || document.body.dataset.ekran !== 'edytor') { w.replaceChildren(); return; }
  const c = edytor.canvas;
  const v = c.viewportTransform;
  const plotno = c.upperCanvasEl.getBoundingClientRect();
  const baza = w.parentElement.getBoundingClientRect();
  const dx = plotno.left - baza.left;
  const dy = plotno.top - baza.top;
  const nr = numery();
  const punkty = [];
  for (const k of watki()) {
    if (k.rozwiazany && otwartyWatek !== k.id) continue;
    const i = na.indexOf(k.strona_id);
    if (i < 0) continue;
    let sx = edytor.strony[i].x + (k.x ?? 10);
    let sy = k.y ?? 10;
    const o = k.element_id && c.getObjects().find((x) => x.id === k.element_id);
    if (o) { const r = o.getBoundingRect(); sx = r.left + r.width; sy = r.top; } // współrzędne sceny (mm)
    punkty.push({ k, x: dx + sx * v[0] + v[4], y: dy + sy * v[3] + v[5] });
  }
  if (szkic && na.includes(szkic.strona)) {
    const i = na.indexOf(szkic.strona);
    punkty.push({ szkic: true, x: dx + (edytor.strony[i].x + szkic.x) * v[0] + v[4], y: dy + szkic.y * v[3] + v[5] });
  }
  w.replaceChildren(...punkty.map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pinezka-komentarza${p.szkic ? ' szkic' : ''}${p.k?.rozwiazany ? ' rozwiazany' : ''}${p.k && otwartyWatek === p.k.id ? ' wybrana' : ''}`;
    b.style.left = `${Math.round(p.x)}px`;
    b.style.top = `${Math.round(p.y)}px`;
    if (p.k) {
      b.dataset.watek = p.k.id;
      b.textContent = String(nr.get(p.k.id));
      b.title = `${p.k.autor_nazwa}: ${p.k.tresc.slice(0, 80)}`;
      b.setAttribute('aria-label', tt('komentarze.komentarz', { get: nr.get(p.k.id), slice: p.k.tresc.slice(0, 80) }));
    } else {
      b.textContent = '+';
      b.setAttribute('aria-label', tt('komentarze.nowyKomentarz'));
    }
    return b;
  }));
}

// ---------- Pinezki w podglądzie ----------

export function pinezkiPodgladu() {
  const korzen = $('#podglad-tresc');
  if (!korzen) return;
  for (const p of $$('.pinezka-komentarza', korzen)) p.remove();
  if (!projektId || !wPodgladzie() || document.body.classList.contains('podglad-publiczny')) return;
  const nr = numery();
  const juz = new Set();
  const punkty = watki().filter((k) => !k.rozwiazany || otwartyWatek === k.id).map((k) => ({ k }));
  if (szkic) punkty.push({ szkic });
  for (const p of punkty) {
    const s = p.k || p.szkic;
    const fig = korzen.querySelector(`.podglad-strona[data-strona="${CSS.escape(s.strona_id || s.strona || '')}"] .podglad-kartka`);
    if (!fig) continue;
    const { w, h } = wymiaryStrony(s.strona_id || s.strona);
    let x = s.x ?? 10;
    let y = s.y ?? 10;
    if (p.k?.element_id) {
      const o = strona(p.k.strona_id)?.obiekty?.find((ob) => ob.id === p.k.element_id);
      if (o) { x = (o.left || 0) + (o.width || 0) * Math.abs(o.scaleX ?? 1); y = o.top || 0; }
    }
    const b = document.createElement('span');
    b.className = `pinezka-komentarza${p.szkic ? ' szkic' : ''}${p.k?.rozwiazany ? ' rozwiazany' : ''}${p.k && otwartyWatek === p.k.id ? ' wybrana' : ''}`;
    b.style.left = `${Math.max(0, Math.min(100, (x / w) * 100))}%`;
    b.style.top = `${Math.max(0, Math.min(100, (y / h) * 100))}%`;
    if (p.k) {
      if (juz.has(p.k.id)) continue;
      juz.add(p.k.id);
      b.dataset.watek = p.k.id;
      b.textContent = String(nr.get(p.k.id));
      b.title = `${p.k.autor_nazwa}: ${p.k.tresc.slice(0, 80)}`;
      b.setAttribute('role', 'button');
    } else b.textContent = '+';
    fig.append(b);
  }
}

// Podgląd: kliknięcie pinezki otwiera wątek; w trybie komentarza – kliknięcie strony zaczyna nowy komentarz
// (przed kliknięciem „edytuj tę stronę”).
$('#podglad-tresc')?.addEventListener('click', (e) => {
  const pin = e.target.closest('.pinezka-komentarza[data-watek]');
  if (pin) { e.preventDefault(); e.stopPropagation(); otworzKomentarze({ watek: pin.dataset.watek }); return; }
  if (!tryb || !wPodgladzie()) return;
  const kartka = e.target.closest('.podglad-kartka');
  const fig = kartka?.closest('.podglad-strona[data-strona]');
  if (!fig) return;
  e.preventDefault();
  e.stopPropagation();
  const r = kartka.getBoundingClientRect();
  const { w, h } = wymiaryStrony(fig.dataset.strona);
  szkicZPunktu(fig.dataset.strona, ((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h);
}, true);

// Podgląd buduje strony od nowa (zoom, zmiana projektu) – pinezki wracają po każdym przebudowaniu.
{
  const korzen = $('#podglad-tresc');
  let ramka = 0;
  if (korzen) {
    new MutationObserver(() => {
      if (!ramka) ramka = requestAnimationFrame(() => { ramka = 0; pinezkiPodgladu(); });
    }).observe(korzen, { childList: true });
  }
}
