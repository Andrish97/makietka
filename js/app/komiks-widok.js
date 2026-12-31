// Jeden widok komiksu (Andrzej 31.12: „żeby ten układ był jednocześnie edytorem… zbliżony do edytora w całej postaci”).
// Komiks to tryb edytora, nie osobne okno: z lewej obok stron – scenariusz (strony → kadry → kwestie), na środku ta sama
// strona co zawsze, z prawej – kadr. Zaznaczenie jest wspólne: kadr kliknięty w scenariuszu zaznacza się na stronie,
// a kadr albo dymek zaznaczony na stronie podświetla się w scenariuszu. Dane i czynności tu, React tylko rysuje
// (interfejs/src/komiks/PanelScenariusza.tsx). Szkic: /mnt/project-files/komiks-ai/szkic-jeden-widok-*.png.

import { stan, edytor } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { scenariuszZTabeli, scenariuszDoTabeli, UJECIA, EMOCJE, idUjecia } from '../komiks-scenariusz.js';
import { wierszDymka, kolumnyDialogu } from '../dialogi.js';
import { zaplanujZapis } from './zapis.js';
import * as K from './komiks-narzedzia.js';
import { akcjeScen } from './komiks-sceny.js';
import { karty, strojPostaci } from '../postacie.js';
import { poNazwie } from '../obrazy-projektu.js';
import { adresZasobu } from '../zasoby.js';
import { opisKosztu, maWTle } from '../ai-koszty.js';
import { jakoscKomiksu } from '../komiks-ai.js';
import * as C from './komiks-nowa-czesc.js';
import { zlecWTle, odbierzWTle, stanWTle, pilnujWTle, sluchajWTle } from './komiks-w-tle.js';

let wybrany = null; // „strona/kadr” scenariusza
let biezacy = null;
let zakladka = 'scenariusz';
let rysuje = false; // „Narysuj brakujące” w toku
// Prawy panel komiksu: null – kadr; 'postacie' | 'miejsca' | 'rekwizyty' | 'styl' – karty świata z paska narzędzi.
let prawy = null;
let kartaStart = null; // karta otwarta od razu (kliknięta w kadrze)
let nrPanelu = 0; // nowy panel świata = nowy formularz // lewy panel w komiksie: scenariusz albo strony
const sluchacze = new Set();
const powiadom = () => { biezacy = null; sluchacze.forEach((f) => f()); };

// Kadr scenariusza, do którego należy element strony: kadr ujęcia (z_ujecia) albo dymek ze scenariusza (z_dialogu).
export function refZObiektu(o) {
  if (!o) return null;
  if (o.z_ujecia && o.kadr_nr != null) return `${o.z_ujecia.strona}/${o.z_ujecia.kadr}`;
  const k = String(o.z_dialogu?.klucz || '');
  if (k) { const [s, kd] = k.split('|').map((x) => parseInt(x, 10)); if (s > 0) return `${s}/${Math.max(1, kd || 1)}`; }
  if (o.kadr_nr != null) { const st = stan.projekt?.strony?.[stan.indeks]; const nr = stronaScenariusza(st); if (nr) return `${nr}/${o.kadr_nr}`; }
  return null;
}
// Numer strony scenariusza dla strony edytora (kadry ujęć mówią wprost; bez nich – kolejność stron komiksu).
function stronaScenariusza(st, p = stan.projekt) {
  const u = (st?.obiekty || []).find((o) => o.z_ujecia);
  if (u) return u.z_ujecia.strona;
  const i = K.stronyKomiksu(p).indexOf(st);
  return i >= 0 ? i + 1 : null;
}
// Strona edytora z kadrem „strona/kadr” i sam kadr (obiekt strony).
function gdzieKadr(ref, p = stan.projekt) {
  const [s, k] = ref.split('/').map(Number);
  for (const st of K.stronyKomiksu(p)) {
    const o = (st.obiekty || []).find((x) => x.kadr_nr != null && x.z_ujecia?.strona === s && x.z_ujecia.kadr === k);
    if (o) return { st, id: o.id };
  }
  const st = K.stronaZeScenariusza(s, p);
  const o = st && !(st.obiekty || []).some((x) => x.z_ujecia) ? (st.obiekty || []).find((x) => x.kadr_nr === k) : null;
  return st ? { st, id: o?.id || null } : null;
}

// Karty świata (powtarzalność – Andrzej 31.12: „ubrania, rekwizyty, postacie, miejsca… ma to być powtarzalne”): każda
// karta to jeden obraz wzorcowy używany we wszystkich kadrach. Karta bez obrazu = AI zgaduje wygląd za każdym razem.
const bez = (x) => String(x || '').trim().toLowerCase();
function kartaWidoku(p, rodzaj, k) {
  const id = k.obraz ? poNazwie(p, k.obraz) : null;
  return { rodzaj, wiersz: k.wiersz, nazwa: (rodzaj === 'postacie' ? k.imie : k.nazwa) || '', adres: id ? adresZasobu(p.zasoby[id]) : null, postac: k.postac || '' };
}
function swiat(p) {
  const r = Object.fromEntries(['postacie', 'miejsca', 'stroje', 'rekwizyty'].map((x) => [x, karty(p, x).map((k) => kartaWidoku(p, x, k))]));
  r.bezObrazu = ['postacie', 'miejsca', 'stroje', 'rekwizyty'].reduce((n, x) => n + r[x].filter((k) => !k.adres).length, 0);
  return r;
}
// Karty użyte w kadrze: miejsce, postacie w strojach z tej strony, rekwizyty – te same obrazy w każdym kadrze.
function kartyKadru(p, s, kd, sw) {
  const znajdz = (lista, nazwa) => lista.find((k) => bez(k.nazwa) === bez(nazwa));
  const wynik = [];
  const m = kd.miejsce && znajdz(sw.miejsca, kd.miejsce);
  wynik.push(m || (kd.miejsce ? { rodzaj: 'miejsca', wiersz: null, nazwa: kd.miejsce, adres: null } : null));
  for (const imie of kd.wKadrze || []) {
    wynik.push(znajdz(sw.postacie, imie) || { rodzaj: 'postacie', wiersz: null, nazwa: imie, adres: null });
    const wybor = (s.stroje || []).find((x) => bez(x.imie) === bez(imie))?.stroj;
    const st = strojPostaci(p, imie, wybor);
    if (st) wynik.push({ ...kartaWidoku(p, 'stroje', st), nazwa: `${imie}: ${st.nazwa}` });
  }
  for (const r of kd.rekwizyty || []) wynik.push(znajdz(sw.rekwizyty, r) || { rodzaj: 'rekwizyty', wiersz: null, nazwa: r, adres: null });
  return wynik.filter(Boolean);
}

function policz() {
  const p = stan.projekt;
  const tb = p ? K.scenariuszProjektu() : null;
  const panel = { prawy, kartaStart, nrPanelu };
  if (!tb) return { jest: false, strony: [], wybrany, zakladka, swiat: null, brakujace: { n: 0, koszt: '' }, rysuje, ...panel };
  const naStronie = new Set();
  for (const st of K.stronyKomiksu(p)) for (const o of st.obiekty || []) if (o.kadr_nr != null && o.z_ujecia) naStronie.add(`${o.z_ujecia.strona}/${o.z_ujecia.kadr}`);
  const sw = swiat(p);
  const brak = [];
  const strony = scenariuszZTabeli(tb).map((s) => ({
    nr: s.nr,
    miejsce: s.kadry.find((kd) => kd.miejsce)?.miejsce || '',
    kadry: s.kadry.map((kd) => {
      const ref = `${s.nr}/${kd.nr}`;
      const idObr = K.obrazUjecia(p, s.nr, kd.nr);
      return { ref, nr: kd.nr, ujecie: kd.ujecie, idUjecia: idUjecia(kd.ujecie) || '', opis: kd.opis, postacie: kd.wKadrze,
        gra: kd.wKadrze.map((imie) => { const g = (kd.gra || []).find((x) => x.imie.toLowerCase() === imie.toLowerCase()); return { imie, emocja: g?.emocja || '', robi: g?.robi || '' }; }),
        kwestie: kd.kwestie.map((q) => ({ postac: q.postac, tekst: q.tekst, rodzaj: q.rodzaj })),
        obraz: Boolean(idObr), starszy: Boolean(idObr && K.starszyWyglad(p, idObr)), naStronie: naStronie.has(ref), karty: kartyKadru(p, s, kd, sw) };
    }),
  }));
  for (const st of strony) for (const kd of st.kadry) if (!kd.obraz) brak.push({ strona: st.nr, kadr: kd.nr });
  let koszt = ''; let kosztWTle = '';
  const wTleMozna = maWTle(jakoscKomiksu(p));
  try {
    const poz = brak.length ? K.pozycjeUjec(brak) : [];
    koszt = poz.length ? opisKosztu(K.szacujUjecia(poz), biezacyJezyk()) : '';
    kosztWTle = poz.length && wTleMozna ? opisKosztu(K.szacujUjecia(poz, undefined, { wTle: true }), biezacyJezyk()) : '';
  } catch { koszt = ''; }
  const wt = stanWTle(p);
  const wTle = { mozna: wTleMozna, koszt: kosztWTle, czeka: wt.kadrow, od: wt.od ? new Date(wt.od).toLocaleTimeString(biezacyJezyk(), { hour: '2-digit', minute: '2-digit' }) : '' };
  const j = biezacyJezyk();
  const slownik = { ujecia: Object.entries(UJECIA).map(([id, u]) => ({ id, nazwa: u[j] || u.pl })), emocje: Object.values(EMOCJE).map((e) => e[j] || e.pl) };
  return { jest: true, strony, wybrany, zakladka, swiat: sw, brakujace: { n: brak.length, koszt }, wTle, rysuje, slownik, ...panel };
}

export const akcjeWidoku = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => { biezacy ||= policz(); return biezacy; },
  odswiez: powiadom,
  // Kadr wybrany w scenariuszu: przejście na jego stronę i zaznaczenie kadru na płótnie.
  wybierz: async (ref) => {
    wybrany = ref; prawy = null; zaznaczPasek(); powiadom();
    const g = gdzieKadr(ref);
    if (!g) return;
    const i = stan.projekt.strony.indexOf(g.st);
    if (i >= 0 && i !== stan.indeks) await window.seriodruk?.przejdzDoStrony(i);
    const c = edytor.canvas;
    const o = g.id ? c?.getObjects().find((x) => x.id === g.id) : null;
    if (o) { c.setActiveObject(o); c.requestRenderAll(); }
    wybrany = ref; powiadom();
  },
  // Swobodny układ: połączenie z sąsiednim kadrem, kadr na spad, podział linią (kadr zaznaczony na stronie).
  ukladKadru: async (ref, co) => {
    await akcjeWidoku.wybierz(ref);
    const g = gdzieKadr(ref);
    const o = g?.id ? edytor.canvas?.getObjects().find((x) => x.id === g.id) : null;
    if (!o) return;
    if (co === 'polacz') K.zacznijLaczenie(o);
    else if (co === 'spad') K.przelaczSpadKadru(o);
    else if (co === 'podziel') K.zacznijPodzial();
  },
  ustawZakladke: (z) => {
    zakladka = z;
    document.body.classList.toggle('lewy-scenariusz', z === 'scenariusz');
    for (const b of document.querySelectorAll('[data-lewy]')) b.setAttribute('aria-selected', String(b.dataset.lewy === z));
    powiadom();
  },
  otworzTabele: () => K.otworzScenariusz(),
  napiszZAi: () => K.oknoScenariuszaAi(),
  studio: (sekcja, opcje = {}) => import('./komiks-okno.js').then((m) => m.oknoKomiksu(sekcja, opcje)),
  // Postacie / Miejsca / Rekwizyty / Styl z paska narzędzi – w prawym panelu (zakładka „Kadr”); ponownie – powrót do kadru.
  swiat: async (rodzaj, karta = null) => {
    prawy = rodzaj && !(rodzaj === prawy && !karta) ? rodzaj : null;
    kartaStart = prawy ? karta : null;
    nrPanelu += 1;
    if (prawy) {
      const { akcjeObsady } = await import('./komiks-obsada.js');
      akcjeObsady.start({ zaznaczony: edytor.canvas?.getActiveObject() || null, poZmianie: () => { powiadom(); akcjeScen.odswiez(); } });
      (await import('./dok-warstw.js')).ustawZakladkePrawa('kadr');
    }
    zaznaczPasek();
    powiadom();
  },
  // Karta kliknięta w kadrze: od razu jej formularz (nowa karta, gdy kadr wymienia nazwę bez karty).
  karta: ({ rodzaj, wiersz, nazwa, postac }) => akcjeWidoku.swiat(rodzaj === 'stroje' ? 'postacie' : rodzaj, { rodzaj, wiersz, nazwa, postac }),
  wrocDoKadru: () => { prawy = null; kartaStart = null; zaznaczPasek(); powiadom(); },
  // „Narysuj brakujące”: wszystkie kadry bez obrazu – sceny raz, kadry jako wycinki (gdy rysowanie scen włączone).
  narysujBrakujace: async () => {
    const st = akcjeWidoku.stan();
    const brak = st.strony.flatMap((x) => x.kadry.filter((k) => !k.obraz).map((k) => ({ strona: x.nr, kadr: k.nr })));
    if (!brak.length || rysuje) return;
    rysuje = true; powiadom();
    try { await K.rysujUjecia(K.pozycjeUjec(brak)); } finally { rysuje = false; powiadom(); akcjeScen.odswiez(); }
  },
  // Opis ujęcia krok po kroku w zakładce „Kadr” (Andrzej 31.12: „opis, który klarownie nas prowadzi”): ujęcie
  // (przybliżenie albo kąt), emocja i działanie każdej postaci, co się dzieje – prosto do wiersza scenariusza.
  zmienKadr: (ref, { ujecie, gra, opis } = {}) => {
    const tb = K.scenariuszProjektu();
    if (!tb || !ref) return;
    const [nrS, nrK] = ref.split('/').map(Number);
    const sc = scenariuszZTabeli(tb);
    const kd = sc.find((x) => x.nr === nrS)?.kadry.find((x) => x.nr === nrK);
    if (!kd) return;
    if (ujecie !== undefined) kd.ujecie = UJECIA[ujecie] ? UJECIA[ujecie][biezacyJezyk()] || UJECIA[ujecie].pl : '';
    if (gra !== undefined) {
      const inne = (kd.gra || []).filter((g) => !gra.some((x) => x.imie.toLowerCase() === g.imie.toLowerCase()));
      kd.gra = [...gra.map((g) => ({ ...((kd.gra || []).find((x) => x.imie.toLowerCase() === g.imie.toLowerCase()) || {}), ...g })), ...inne];
    }
    if (opis !== undefined) kd.opis = String(opis).trim();
    scenariuszDoTabeli(tb, sc);
    zaplanujZapis();
    powiadom();
    akcjeScen.odswiez();
  },
  // „W tle za pół ceny”: kadry bez obrazu idą do rysowania w tle; wynik odbiera otwarty projekt.
  narysujWTle: async () => {
    const st = akcjeWidoku.stan();
    const brak = st.strony.flatMap((x) => x.kadry.filter((k) => !k.obraz).map((k) => ({ strona: x.nr, kadr: k.nr })));
    if (!brak.length || rysuje) return;
    rysuje = true; powiadom();
    try {
      const w = await zlecWTle(K.pozycjeUjec(brak));
      import('../ui.js').then(({ powiadom: p }) => p(t('komiksWTle.zlecone', { n: w.zlecone, zl: opisKosztu(w.zl, biezacyJezyk()) })));
    } catch (e) { import('../ui.js').then(({ powiadom: p }) => p(e?.message || String(e), true)); } finally { rysuje = false; powiadom(); akcjeScen.odswiez(); }
  },
  odbierzWTle: async () => { await odbierzWTle(); powiadom(); akcjeScen.odswiez(); },
  // „Nowa część historii”: nowa sekcja komiksu w tym projekcie albo nowy projekt z wybranymi kartami
  nazwyCzesci: () => ({ sekcja: C.nazwaKolejnejCzesci(), projekt: `${stan.projekt?.nazwa || ''} – ${C.nazwaKolejnejCzesci()}` }),
  utworzCzesc: async ({ gdzie, nazwa, zostaw }) => {
    const { powiadom: info } = await import('../ui.js');
    try {
      if (gdzie === 'sekcja') {
        const { indeks } = C.nowaCzescWSekcji({ nazwa });
        await window.seriodruk?.przejdzDoStrony?.(indeks);
      } else await C.nowaCzescWProjekcie({ nazwa, zostaw });
      info(t('komiksCzesc.gotowe', { nazwa }));
    } catch (e) { info(e?.message || String(e), true); throw e; }
  },
  t: (k, z) => t(k, z),
  jezyk: () => biezacyJezyk(),
};

export function tekstDoScenariusza(o) {
  const klucz = o?.z_dialogu?.klucz;
  const tb = klucz ? (stan.projekt?.tabele || []).find((x) => x.id === o.z_dialogu.tabela) || K.scenariuszProjektu() : null;
  if (!tb) return false;
  const nr = wierszDymka(tb, klucz);
  const k = kolumnyDialogu(tb);
  const tekst = String(o.text ?? '').trim();
  if (nr < 0 || !tekst || String(tb.wiersze[nr][k.tekst] ?? '').trim() === tekst) return false;
  tb.wiersze[nr][k.tekst] = tekst;
  o.set?.({ z_dialogu: { ...o.z_dialogu, wiersz: nr } });
  zaplanujZapis();
  return true;
}

function zaznaczPasek() {
  for (const b of document.querySelectorAll('[data-komiks-swiat]')) b.setAttribute('aria-pressed', String(b.dataset.komiksSwiat === prawy));
}

// Podpięcie do edytora (raz): zaznaczenie na płótnie → kadr w scenariuszu; zmiany strony → odświeżenie.
let podlaczone = false;
export function podlaczWidok() {
  const c = edytor.canvas;
  if (podlaczone || !c) return;
  podlaczone = true;
  pilnujWTle();
  sluchajWTle(() => { powiadom(); akcjeScen.odswiez(); });
  const zZaznaczenia = () => {
    const ref = refZObiektu(c.getActiveObject());
    // kadr albo dymek zaznaczony na stronie – prawy panel wraca do kadru
    if (ref && (ref !== wybrany || prawy)) { wybrany = ref; prawy = null; zaznaczPasek(); powiadom(); }
  };
  c.on('selection:created', zZaznaczenia);
  c.on('selection:updated', zZaznaczenia);
  c.on('object:modified', () => { powiadom(); akcjeScen.odswiez(); });
  // Tekst dymka poprawiony na stronie wraca do scenariusza (Andrzej: tekst dymka nie może żyć w dwóch miejscach).
  c.on('text:editing:exited', (e) => { if (tekstDoScenariusza(e?.target)) powiadom(); });
  akcjeScen.sluchaj(() => { biezacy = null; sluchacze.forEach((f) => f()); }); // obraz kadru narysowany – kropka w scenariuszu
  document.body.classList.toggle('lewy-scenariusz', zakladka === 'scenariusz');
}

// Scenariusz w lewym panelu (raz montowany; potem tylko odświeżany przy zmianie strony i danych).
let zamontowany = false;
export async function pokazWidokKomiksu() {
  podlaczWidok();
  const el = document.getElementById('scenariusz-komiksu');
  if (!el) return;
  if (!zamontowany) {
    zamontowany = true;
    const { zamontuj } = await import('../react/wyspy.js');
    zamontuj('komiks-scenariusz', el, { akcje: akcjeWidoku });
    const kadr = document.getElementById('kadr-komiksu');
    const { akcjeObsady } = await import('./komiks-obsada.js');
    if (kadr) zamontuj('komiks-kadr', kadr, { akcje: akcjeWidoku, sceny: akcjeScen, obsada: akcjeObsady });
    for (const b of document.querySelectorAll('[data-lewy]')) b.addEventListener('click', () => akcjeWidoku.ustawZakladke(b.dataset.lewy));
    for (const b of document.querySelectorAll('[data-komiks-swiat]')) b.addEventListener('click', () => akcjeWidoku.swiat(b.dataset.komiksSwiat));
  }
  for (const b of document.querySelectorAll('[data-lewy]')) b.setAttribute('aria-selected', String(b.dataset.lewy === zakladka));
  powiadom(); akcjeScen.odswiez();
}
