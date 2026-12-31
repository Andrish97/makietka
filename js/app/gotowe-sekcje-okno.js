// Okno „Gotowe sekcje” (#166): galeria szablonów całych dokumentów z miniaturami rysowanymi prawdziwym
// rendererem, filtr kategorii i szukanie; szczegóły szablonu z podglądem w formacie projektu, pytaniami
// (rok, liczba stron), kolorami (marka albo paleta) i wstawieniem jako nowa sekcja – jednym krokiem cofania.
// Otwierają je: lista stron („Gotowa” obok „Sekcja”), Biblioteka (kategoria „Gotowe sekcje”) i nowy projekt
// („Zacznij od gotowego szablonu” – wtedy w oknie „Nowy projekt” ta sama galeria pokazuje SZABLONY PROJEKTÓW,
// czyli całe zestawy sekcji z js/szablony-projektow.js – to osobna rzecz od szablonów sekcji, #208).

import { $, powiadom } from '../ui.js';
import { normalizuj, nowyProjekt } from '../projekt.js';
import { rozwin } from '../serie.js';
import { przeliczOkladki } from '../okladka.js';
import { renderujCel } from '../zlozenie.js';
import { biezacaMarka, markaPusta } from '../zestaw-marki.js';
import {
  SZABLONY_SEKCJI, KATEGORIE_SEKCJI, PALETY, szablonSekcji, domyslneOpcje, wstawGotowaSekcje, paletaZMarki, svgSchematu,
  usunPustyStart, projektPusty,
} from '../gotowe-sekcje.js';
import {
  SZABLONY_PROJEKTOW, KATEGORIE_PROJEKTOW, szablonProjektu, domyslneOpcjeProjektu, zbudujProjekt, sekcjeSzablonu,
} from '../szablony-projektow.js';
import { stan, biezacaSekcja } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis } from './zapis.js';
import { ustawZakladke, generujMiniatury } from './lista-stron.js';
import { t as tt } from '../jezyk.js';
import { magazyn, flushSync } from '../magazyn-okna.js';
import { zamontuj } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

// Galerię rysuje React (interfejs/src/okna/Gotowe.tsx) w pojemniku .gotowe, który wędruje między własnym oknem
// a oknem „Nowy projekt”.
const dlgGotowe = $('#dlg-gotowe-sekcje');
const tresc = dlgGotowe.querySelector('.gotowe');
const okno = () => tresc.closest('dialog');

// nowy: { nazwa(), utworz(projekt) } – galeria szablonów projektów w oknie „Nowy projekt”.
let tryb = { zastapPusty: false, nowy: null };
const miniatury = new Map(); // klucz (szablon|format|paleta) → { url, stron, sekcji }
const m = magazyn({
  projekty: false, karty: [], kategorie: [], miniatury: {}, kategoria: '', zapytanie: '', szczegol: null, odpowiedzi: {},
  paleta: '', palety: Object.entries(PALETY).map(([id, v]) => ({ id, nazwa: v.nazwa })), maMarke: false, wlasnyFormat: true, formatCelu: null,
  podglad: [], trwaPodglad: false, bladPodgladu: '', podsumowanie: null, trwa: false, nr: 0,
});

// ---------- Kolory, format i budowa próbna ----------

const marka = () => { try { const x = biezacaMarka(); return markaPusta(x) ? null : x; } catch { return null; } };
function paleta(szablon, wybor = m.stan().paleta) {
  if (wybor === 'marka') return paletaZMarki(marka()) || PALETY[szablon.paleta];
  return PALETY[wybor] || PALETY[szablon.paleta] || PALETY.granat;
}
const czcionkiMarki = () => {
  const x = marka();
  return x ? { tytul: x.czcionki.naglowek || undefined, tekst: x.czcionki.tekst || undefined } : {};
};
const wydrukCelu = () => (!tryb.nowy && stan.projekt ? biezacaSekcja().wydruk : null);
// Szablon z karty: w oknie „Nowy projekt” – szablon projektu, w edytorze – szablon sekcji.
const szablon = (id) => (tryb.nowy ? szablonProjektu(id) : szablonSekcji(id));

// Projekt próbny z samą sekcją szablonu – do miniatur i podglądu (nie dotyka projektu użytkownika).
async function projektProbny(sz, { odpowiedzi, wlasnyFormat, wybor } = {}) {
  if (tryb.nowy) {
    // Szablon projektu: cały projekt; podgląd – pierwsza strona każdej sekcji.
    const p = await zbudujProjekt(sz.id, { nazwa: 'Podgląd', odpowiedzi, paleta: paleta(sz, wybor), czcionki: czcionkiMarki() });
    const ciag = rozwin(p);
    const egz = ciag.egzemplarze.filter((e) => !e.pusta);
    const pierwsze = p.sekcje.map((sek) => egz.find((e) => e.strona.sekcja === sek.id)).filter(Boolean);
    return { p, ciag, egz, pierwsze };
  }
  const wydruk = wydrukCelu() || { szerokosc_mm: 148, wysokosc_mm: 210, spad_mm: 3, marginesy: { gora: 12, dol: 12, wewnetrzny: 12, zewnetrzny: 12 } };
  const p = normalizuj(nowyProjekt('Podgląd', wydruk));
  if (sz.okladka) {
    // Okładka potrzebuje środka – próbny blok 120 stron, żeby grzbiet był widoczny.
    p.strony[0].seria = undefined;
    for (let i = 1; i < 120; i += 1) p.strony.push({ ...p.strony[0], id: `s_pr${i}`, obiekty: [] });
  }
  const { sekcja } = await wstawGotowaSekcje(p, sz.id, { wydruk, wlasnyFormat, odpowiedzi, paleta: paleta(sz, wybor), czcionki: czcionkiMarki() });
  przeliczOkladki(p);
  const ciag = rozwin(p);
  const egz = ciag.egzemplarze.filter((e) => e.strona.sekcja === sekcja.id && !e.pusta);
  return { p, ciag, egz, pierwsze: egz.slice(0, 3) };
}

// ---------- Galeria ----------

function karty() {
  const zrodlo = tryb.nowy ? SZABLONY_PROJEKTOW : SZABLONY_SEKCJI;
  return zrodlo.map((x) => ({ id: x.id, nazwa: x.nazwa, opis: x.opis, slowa: x.slowa, kategoria: x.kategoria, dane: Boolean(x.dane), svg: svgSchematu(tryb.nowy ? szablonSekcji(x.blok || 'okladka-ksiazki') : x) }));
}
const kluczMiniatury = (sz) => `${tryb.nowy ? 'projekt:' : ''}${sz.id}|${wydrukCelu()?.szerokosc_mm}x${wydrukCelu()?.wysokosc_mm}|${marka() ? 'marka' : ''}`;
const zapisaneMiniatury = () => Object.fromEntries(karty().map((k) => [k.id, miniatury.get(kluczMiniatury(szablon(k.id)))]).filter(([, v]) => v));

// Miniatury rysowane po kolei, gdy karta jest widoczna.
const kolejka = [];
let rysuje = false;
async function rysujKolejke() {
  if (rysuje) return;
  rysuje = true;
  while (kolejka.length && okno()?.open) {
    const id = kolejka.shift();
    const sz = szablon(id);
    if (!sz) continue;
    const klucz = kluczMiniatury(sz);
    try {
      let x = miniatury.get(klucz);
      if (!x) {
        const { p, ciag, egz } = await projektProbny(sz, { wlasnyFormat: true, wybor: marka() ? 'marka' : '' });
        x = { url: await renderujCel(p, egz[0], { szerokoscPx: 220, spad: false, ciag, format: 'jpeg', jakosc: 0.8 }), stron: egz.length, sekcji: p.sekcje.length };
        miniatury.set(klucz, x);
      }
      if (szablon(id)) m.ustaw({ miniatury: { ...m.stan().miniatury, [id]: x } });
    } catch (e) { console.error(e); }
    await new Promise((r) => setTimeout(r, 0));
  }
  rysuje = false;
}
const obserwator = new IntersectionObserver((wpisy) => {
  for (const w of wpisy) {
    if (!w.isIntersecting) continue;
    obserwator.unobserve(w.target);
    if (!kolejka.includes(w.target.dataset.id)) kolejka.push(w.target.dataset.id);
  }
  rysujKolejke();
}, { root: null, rootMargin: '200px' });

// ---------- Szczegóły ----------

let czasPodgladu = null;
function pokazSzczegoly(id) {
  const sz = szablon(id);
  if (!sz) return;
  const cel = wydrukCelu();
  m.ustaw({
    szczegol: { id, nazwa: sz.nazwa, opis: sz.opis, dane: Boolean(sz.dane), pytania: sz.pytania || [], format: sz.format || undefined, paletaSzablonu: sz.paleta },
    odpowiedzi: tryb.nowy ? domyslneOpcjeProjektu(sz) : domyslneOpcje(sz),
    wlasnyFormat: true, formatCelu: cel ? { szerokosc_mm: cel.szerokosc_mm, wysokosc_mm: cel.wysokosc_mm } : null,
    podglad: [], bladPodgladu: '', podsumowanie: null,
  });
  odswiezPodglad();
}

const wlasnyFormat = (sz) => Boolean(tryb.nowy) || m.stan().wlasnyFormat || !sz.format;

function odswiezPodglad() {
  clearTimeout(czasPodgladu);
  czasPodgladu = setTimeout(async () => {
    const id = m.stan().szczegol?.id;
    const sz = id && szablon(id);
    if (!sz) return;
    const odpowiedzi = m.stan().odpowiedzi;
    m.ustaw({ trwaPodglad: true });
    try {
      const { p, ciag, egz, pierwsze } = await projektProbny(sz, { odpowiedzi, wlasnyFormat: wlasnyFormat(sz) });
      const obrazy = [];
      for (const e of pierwsze.slice(0, 5)) obrazy.push(await renderujCel(p, e, { szerokoscPx: 260, spad: false, ciag, format: 'jpeg', jakosc: 0.85 }).catch(() => null));
      if (m.stan().szczegol?.id !== sz.id) return;
      const sek = tryb.nowy ? (p.sekcje.find((x) => x.typ === 'blok') || p.sekcje.at(-1)) : p.sekcje.at(-1);
      m.ustaw({
        podglad: obrazy.filter(Boolean), bladPodgladu: '',
        podsumowanie: { stron: egz.length, szer: Math.round(sek.wydruk.szerokosc_mm), wys: Math.round(sek.wydruk.wysokosc_mm), ...(tryb.nowy ? { sekcje: sekcjeSzablonu(sz, odpowiedzi) } : {}) },
      });
    } catch (e) {
      console.error(e);
      m.ustaw({ bladPodgladu: e.message, podglad: [] });
    } finally { m.ustaw({ trwaPodglad: false }); }
  }, 120);
}

function pokazGalerie() {
  m.ustaw({ szczegol: null });
  rysujKolejke();
}

// ---------- Wstawienie ----------

async function wstaw() {
  const id = m.stan().szczegol?.id;
  const sz = id && szablon(id);
  if (!sz) return;
  const opcje = { wlasnyFormat: wlasnyFormat(sz), odpowiedzi: m.stan().odpowiedzi, paleta: paleta(sz), czcionki: czcionkiMarki() };
  if (tryb.nowy) {
    // Szablon projektu (#208): cały projekt naraz, potem otwarcie go jak każdego nowego projektu.
    const { utworz, nazwa } = tryb.nowy;
    m.ustaw({ trwa: true });
    try {
      const projekt = await zbudujProjekt(sz.id, { ...opcje, nazwa: nazwa() || sz.nazwa });
      okno().close('szablon');
      // Galeria wraca do swojego okna od razu, nie dopiero po imporcie w zdarzeniu close okna „Nowy projekt”.
      schowajZNowegoProjektu();
      await utworz(projekt);
      powiadom(tt('gotoweSekcjeOkno.utworzonoProjektZSzablonu', { nazwa: tt(sz.nazwa), join: sekcjeSzablonu(sz, opcje.odpowiedzi).join(', ') }));
    } catch (e) {
      console.error(e);
      powiadom(tt('gotoweSekcjeOkno.nieUdaloSieUtworzyc', { message: e.message }), true);
    } finally { m.ustaw({ trwa: false }); }
    return;
  }
  if (!stan.projekt) return;
  if (sz.okladka && stan.projekt.sekcje.some((x) => x.okladka)) {
    powiadom(tt('gotoweSekcjeOkno.projektMaJuzOkladke'), true);
    return;
  }
  zapiszBiezacyCel();
  const p = stan.projekt;
  const pusty = tryb.zastapPusty && projektPusty(p);
  const indeks = p.sekcje.indexOf(biezacaSekcja());
  const { sekcja, strony } = await wstawGotowaSekcje(p, sz.id, { wydruk: biezacaSekcja().wydruk, ...opcje, poIndeksie: indeks });
  if (pusty) usunPustyStart(p, sekcja);
  przeliczOkladki(p);
  if (dlgGotowe.open) dlgGotowe.close();
  stan.miniatury.clear();
  stan.tryb = 'strona';
  stan.indeks = Math.max(0, p.strony.indexOf(strony[0]));
  ustawZakladke('strony');
  await zaladujCel({ dopasuj: true });
  generujMiniatury();
  zaplanujZapis();
  const zDanymi = sz.dane ? ` ${tt('gotowe.trescZDanych')}` : '';
  powiadom(tt('gotoweSekcjeOkno.wstawionoSekcjeCofnijCtrl', { nazwa: sekcja.nazwa, zDanymi }));
}

// ---------- Otwieranie ----------

let zamontowane = false;
function zamontujGalerie() {
  if (zamontowane) return;
  zamontowane = true;
  flushSync(() => zamontuj('gotowe', tresc, {
    akcje: {
      sluchaj: m.sluchaj, stan: m.stan,
      ustaw: (z) => { m.ustaw(z); if ('paleta' in z || 'wlasnyFormat' in z) odswiezPodglad(); },
      obserwuj: (el) => { if (el) obserwator.observe(el); },
      pokaz: pokazSzczegoly,
      doGalerii: pokazGalerie,
      odpowiedz: (klucz, wartosc) => { m.ustaw({ odpowiedzi: { ...m.stan().odpowiedzi, [klucz]: wartosc } }); odswiezPodglad(); },
      wstaw,
      zamknij: () => okno()?.close(),
    },
  }));
  dodajUchwyt(dlgGotowe);
  // Enter w szukaniu i pytaniach nie wysyła formularza „Nowy projekt”.
  tresc.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); });
}

function przygotuj() {
  zamontujGalerie();
  kolejka.length = 0;
  flushSync(() => m.ustaw({
    projekty: Boolean(tryb.nowy), karty: karty(), kategorie: tryb.nowy ? KATEGORIE_PROJEKTOW : KATEGORIE_SEKCJI, miniatury: zapisaneMiniatury(),
    kategoria: '', zapytanie: '', szczegol: null, maMarke: Boolean(marka()), paleta: marka() ? 'marka' : '', nr: m.stan().nr + 1,
  }));
}

// Galeria szablonów projektów w oknie „Nowy projekt” (#208): miejsce – element w tym oknie; nazwa() – nazwa
// z formularza; utworz(projekt) – otwiera i zapisuje zbudowany projekt.
export function pokazWNowymProjekcie(miejsce, { nazwa, utworz }) {
  tryb = { zastapPusty: false, nowy: { nazwa, utworz } };
  if (tresc.parentElement !== miejsce) miejsce.append(tresc);
  przygotuj();
  rysujKolejke();
}

// Powrót galerii do jej własnego okna (wybrany „Pustej strony” albo zamknięte „Nowy projekt”).
export function schowajZNowegoProjektu() {
  if (tresc.parentElement === dlgGotowe) return;
  dlgGotowe.append(tresc);
  kolejka.length = 0;
  if (tryb.nowy) tryb = { zastapPusty: false, nowy: null };
}

export function otworzGotoweSekcje({ szablon: id = null, zastapPusty = false } = {}) {
  if (!stan.projekt) return;
  schowajZNowegoProjektu();
  tryb = { zastapPusty, nowy: null };
  przygotuj();
  if (!dlgGotowe.open) dlgGotowe.showModal();
  if (id) pokazSzczegoly(id);
  else rysujKolejke();
}

dlgGotowe.addEventListener('close', () => { kolejka.length = 0; });
