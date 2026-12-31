// Okno „Obrazy projektu”: jedno miejsce na wszystkie obrazy projektu – wstawione na strony i wgrane tutaj.
// Wczytuje się dopiero przy pierwszym użyciu. Logika plików: js/obrazy-projektu.js.
//
// Dwa tryby: zarządzanie (menu ⋯ → Obrazy projektu, panel obrazu) – zaznaczanie, kopiowanie nazw, zmiana
// nazwy, podmiana pliku, usuwanie; wybór (narzędzie „Obraz”, „Podmień zdjęcie”) – stuknięcie obrazu
// i „Wstaw” albo „Podmień” używa obrazu, który już jest w projekcie, bez kopii.

import {
  $, powiadom, potwierdz, zapytajONazwe,
} from '../ui.js';
import { oznaczObsluzone } from '../menu-kontekstowe.js';
import { adresZasobu, stanPliku, brakiPlikow } from '../zasoby.js';
import { kopiaRobocza } from '../obrazy.js';
import { wczytajMiniature, zapiszMiniature } from '../miniatury-obrazow.js';
import { postep } from '../postep.js';
import { rozpakujZip } from '../obrazy-wspolne.js';
import * as chmura from '../chmura.js';
import {
  obrazyProjektu, skrotPliku, takiSam, poNazwie, wolnaNazwa, dodajPlik, uzycia, uzyciaWszystkich, opisUzycia, wHistorii,
  przepnij, komorkiObrazu, przepiszDane, usunObraz, nowaWersja, rozmiarZasobu, powtorzenia, utraconyTakiSam, dopasujDoWymiarow,
} from '../obrazy-projektu.js';
import {
  stan, edytor, historia, ustawPanel,
} from './kontekst.js';
import {
  zapiszBiezacyCel, zaladujCel, zaplanujZapis, odlaczPlotno, ponowPobieranieObrazow,
} from './zapis.js';
import { generujMiniatury, przejdzDoStrony } from './lista-stron.js';
import { edytujWzorzec } from './wzorce.js';
import { panel } from './skladniki.js';
import { t as tt, jezykDat } from '../jezyk.js';
import { zapytajODuplikatObrazu } from '../okna-pytan.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const okno = $('#dlg-obrazy');
const plikWgraj = $('#pliki-zasoby');
const plikPodmien = $('#plik-podmiana-okno');
let podmieniany = null; // id obrazu, którego plik podmieniamy
let przywracany = false; // podmiana przywraca plik obrazu, który przepadł (inny komunikat)
let wybor = null; // tryb wyboru: { etykieta, fn(id) }
const zaznaczone = new Set();
let kotwica = null; // ostatnio kliknięty obraz (zakres z Shift)
let trybZaznaczania = false; // telefon: stuknięcie przełącza zaznaczenie
let przytrzymano = 0;

const mb = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toLocaleString(jezykDat(), { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} kB`);
const usunZKonta = (sciezka) => (stan.uzytkownik ? chmura.usunZasobZKonta(sciezka, { projekt: stan.projekt?.id }) : null); // plik kopii z łącznika zostaje

// ---------- Stan okna (rysuje React: interfejs/src/okna/Obrazy.tsx) ----------

let lista = []; // wpisy obrazów z ostatniego przeliczenia (bez zaznaczenia i miniatur – te dochodzą osobno)
let nieuzywane = 0;
let porzadek = ''; // opis powtórzonych obrazów (pasek „Uporządkuj”)
const gotoweMiniatury = new Map(); // id → { url, wymiary } albo { brak: true }
const sluchacze = new Set();
let widokPamiec = null;
let ramka = 0;
function zmiana() {
  widokPamiec = null;
  sluchacze.forEach((f) => f());
}
// Miniatury przychodzą po jednej – rysowanie raz na klatkę.
function zmianaWKlatce() {
  if (!ramka) ramka = requestAnimationFrame(() => { ramka = 0; zmiana(); });
}
const kolejnosc = () => lista.map((o) => o.id);

function miniaturaWidoku(id) {
  const m = gotoweMiniatury.get(id);
  return m ? { url: m.url, wymiary: m.wymiary, brak: m.brak } : null;
}

function widok() {
  const n = zaznaczone.size;
  const { utracone, niepobrane } = stan.projekt ? brakiPlikow(stan.projekt) : { utracone: [], niepobrane: [] };
  let opisZaznaczenia;
  if (wybor) opisZaznaczenia = n ? tt('obrazyOkno.wybrany', { x: stan.projekt.zasoby[[...zaznaczone][0]]?.nazwa }) : tt('obrazyOkno.stuknijObrazAPotem', { etykieta: wybor.etykieta });
  else opisZaznaczenia = n ? tt('obrazyOkno.zaznaczone', { n }) : (trybZaznaczania ? tt('obrazyOkno.stukajObrazyZebyJe') : tt('obrazyOkno.kliknijObrazZebyGo'));
  const braki = [];
  if (utracone.length) braki.push(tt('obrazyOkno.utraconeOpis', { n: utracone.length }));
  if (niepobrane.length) braki.push(tt('obrazyOkno.niepobraneOpis', { n: niepobrane.length }));
  return {
    wybor: wybor ? { etykieta: wybor.etykieta } : null,
    obrazy: lista.map((o) => ({ ...o, zaznaczony: zaznaczone.has(o.id), miniatura: miniaturaWidoku(o.id) })),
    ileZaznaczonych: n,
    opisZaznaczenia,
    trybZaznaczania,
    nieuzywane,
    porzadek,
    braki: wybor ? null : (braki.length ? { opis: braki.join(' '), utracone: utracone.length, niepobrane: niepobrane.length } : null),
  };
}

// opcje.wybierz: { etykieta: 'Wstaw' | 'Podmień', fn(id) } – tryb wyboru jednego obrazu.
export function otworzObrazy(opcje = {}) {
  wybor = opcje.wybierz || null;
  zaznaczone.clear();
  kotwica = null;
  trybZaznaczania = false;
  okno.classList.toggle('tryb-wyboru', Boolean(wybor));
  if (!okno.open) okno.showModal(); // najpierw otwarte – miniatury rysują się tylko w otwartym oknie
  rysuj();
}

function rysuj() {
  const p = stan.projekt;
  if (!p) return;
  const obrazy = obrazyProjektu(p);
  for (const id of [...zaznaczone]) if (!p.zasoby[id]) zaznaczone.delete(id);
  miniaturRazem -= kolejkaMiniatur.length; // niezrobione z poprzedniego rysowania nie liczą się do postępu
  kolejkaMiniatur.length = 0;
  nieuzywane = 0;
  const wszystkie = uzyciaWszystkich(p);
  lista = obrazy.map(([id, z]) => {
    const u = uzycia(p, id, wszystkie);
    if (!u.uzyty) nieuzywane += 1;
    // Obraz bez pliku: zostaje na liście i na stronach (elementy, kadr, dane), ale świeci na czerwono
    // i ma pod ręką „Wgraj ponownie”. Chwilowy brak sieci to nie utrata – tylko cicha informacja.
    const r = rozmiarZasobu(z);
    const m = gotoweMiniatury.get(id);
    if (m && (m.brak || m.z !== z)) gotoweMiniatury.delete(id); // plik się pobrał albo go podmieniono – jeszcze raz
    if (!gotoweMiniatury.has(id)) pokazMiniature(id, z, r);
    return { id, nazwa: z.nazwa, uzyty: u.uzyty, uzycie: opisUzycia(u), stan: stanPliku(p, id) || null, rozmiar: r ? mb(r) : '', pokaz: Boolean(u.pierwsze) };
  });
  zmiana();
  nastepnaMiniatura(); // także pusta lista: postęp poprzednich miniatur się zamyka
  sprawdzPowtorzenia();
}

// Starsze projekty: kopie tego samego pliku i obrazy o tej samej nazwie (sprzed tego okna).
let nrSprawdzenia = 0;
async function sprawdzPowtorzenia() {
  const nr = (nrSprawdzenia += 1);
  if (wybor) { porzadek = ''; zmiana(); return; }
  let w;
  try { w = await powtorzenia(stan.projekt); } catch { return; }
  if (nr !== nrSprawdzenia) return;
  const kopie = w.kopie.reduce((n, [, k]) => n + k.length, 0);
  const nazwy = w.nazwy.reduce((n, [, k]) => n + k.length, 0);
  const czesci = [];
  if (kopie) czesci.push(tt('obrazyOkno.tekst', { kopie }));
  if (nazwy) czesci.push(tt('obrazyOkno.tekst2', { nazwy }));
  porzadek = czesci.length ? tt('obrazyOkno.tenProjektMaPowtorzone', { join: czesci.join(' i ') }) : '';
  zmiana();
}

async function uporzadkuj() {
  const p = stan.projekt;
  const { kopie, nazwy } = await powtorzenia(p);
  if (!kopie.length && !nazwy.length) { rysuj(); return; }
  const tresc = [];
  if (kopie.length) tresc.push(tt('dawne.kopieTegoSamegoPlikuStana'));
  if (nazwy.length) tresc.push(tt('dawne.obrazyOTejSamejNazwie'));
  if (!await potwierdz(tt('obrazyOkno.uporzadkowacObrazyProjektu'), tresc.join(' '), tt('obrazyOkno.uporzadkuj'))) return;
  const pasek = postep(tt('obrazyOkno.porzadkowanieObrazow'));
  try {
    // Nowe nazwy najpierw (nowy identyfikator na obraz – patrz nowaWersja), potem jedno przepięcie wszędzie.
    const przemianowane = [];
    for (const [, inne] of nazwy) {
      for (const id of inne) przemianowane.push([id, await nowaWersja(p, id, { nazwa: wolnaNazwa(p, p.zasoby[id].nazwa) })]);
    }
    const zbedne = [...kopie.flatMap(([, k]) => k), ...przemianowane.map(([id]) => id)];
    await zmienWszedzie((s) => {
      for (const [zostaje, k] of kopie) {
        for (const kopia of k) {
          // Komórki tabel wskazujące kopię jej nazwą dostają nazwę obrazu, który zostaje.
          if (p.zasoby[kopia] && p.zasoby[zostaje]) przepiszDane(s, komorkiObrazu(s, kopia), p.zasoby[zostaje].nazwa);
          przepnij(s, kopia, zostaje);
        }
      }
      for (const [stare, nowe] of przemianowane) przepnij(s, stare, nowe);
    }, async (pp) => { for (const id of zbedne) await usunObraz(pp, id, usunZKonta); });
    const ileKopii = kopie.reduce((n, [, k]) => n + k.length, 0);
    powiadom(tt('obrazyOkno.uporzadkowanoObrazy', { join: [ileKopii ? tt('obrazyOkno.scaloneKopie', { ileKopii }) : '', przemianowane.length ? tt('obrazyOkno.noweNazwy', { przemianowaneIle: przemianowane.length }) : ''].filter(Boolean).join(', ') }));
  } catch (e) {
    powiadom(tt('obrazyOkno.nieUdaloSieUporzadkowac', { message: e.message }), true);
  } finally {
    pasek.koniec();
  }
  rysuj();
}

// Miniatury powstają po kolei (najwyżej dwie naraz, od góry listy): przy kilkudziesięciu dużych zdjęciach
// przygotowanie wszystkich kopii roboczych naraz zatykało przeglądarkę i okno długo się otwierało.
const kolejkaMiniatur = [];
let miniaturWToku = 0;
// Postęp miniatur: pojawia się tylko, gdy robienie trwa (pierwsze otwarcie okna z dużymi zdjęciami).
let pasekMiniatur = null;
let miniaturGotowych = 0;
let miniaturRazem = 0;
function pokazMiniature(id, z, rozmiar) {
  kolejkaMiniatur.push(() => zrobMiniature(id, z, rozmiar));
  miniaturRazem += 1;
  if (!pasekMiniatur) pasekMiniatur = postep(tt('obrazyOkno.miniaturyObrazow'), { razem: miniaturRazem, opoznienie: 700 });
  nastepnaMiniatura();
}
function nastepnaMiniatura() {
  while (miniaturWToku < 2 && kolejkaMiniatur.length) {
    const zadanie = kolejkaMiniatur.shift();
    miniaturWToku += 1;
    zadanie().catch(() => {}).finally(() => {
      miniaturWToku -= 1;
      miniaturGotowych += 1;
      pasekMiniatur?.krok(miniaturGotowych, miniaturRazem);
      nastepnaMiniatura();
    });
  }
  if (!kolejkaMiniatur.length && !miniaturWToku && pasekMiniatur) {
    pasekMiniatur.koniec();
    pasekMiniatur = null;
    miniaturGotowych = 0;
    miniaturRazem = 0;
  }
}

// Prawdziwa miniatura (najwyżej 320 px): przy kilkudziesięciu dużych zdjęciach przeglądarka nie trzyma w oknie
// pełnych obrazów i nie pomniejsza ich przy każdym przewinięciu (okno „laguje”). Robiona raz i zapisywana na
// urządzeniu (js/miniatury-obrazow.js) – kolejne otwarcia okna, także po odświeżeniu strony, są natychmiastowe.
// Pomniejszanie idzie poza głównym wątkiem (createImageBitmap z docelowym rozmiarem), gdy znamy wymiary pliku.
// Wymiary – zawsze oryginału.
const miniatury = new Map(); // klucz pliku → { url, szer, wys }
const BOK_MINIATURY = 320;
async function miniaturaZasobu(z) {
  const src = kopiaRobocza(z) || adresZasobu(z);
  const klucz = z.skrot || z.sciezka || src;
  if (!klucz) return null;
  if (miniatury.has(klucz)) return miniatury.get(klucz);
  const zapisana = (z.skrot || z.sciezka) ? await wczytajMiniature(klucz) : null;
  if (zapisana?.blob) {
    const w = { url: URL.createObjectURL(zapisana.blob), szer: z.szer || zapisana.szer || null, wys: z.wys || zapisana.wys || null };
    miniatury.set(klucz, w);
    return w;
  }
  if (!src) return null;
  let wynik = { url: src, szer: z.szer || null, wys: z.wys || null };
  try {
    const plik = await (await fetch(src)).blob();
    const zOryginalu = src === adresZasobu(z);
    // Znane wymiary: przeglądarka pomniejsza przy rozpakowaniu, w tle. Inaczej – rozpakowanie całego pliku.
    const znane = zOryginalu && z.szer && z.wys ? { szer: z.szer, wys: z.wys } : null;
    const skalaZnana = znane ? Math.min(1, BOK_MINIATURY / Math.max(znane.szer, znane.wys)) : 1;
    const bmp = znane && skalaZnana < 1
      ? await window.createImageBitmap(plik, { resizeWidth: Math.max(1, Math.round(znane.szer * skalaZnana)), resizeHeight: Math.max(1, Math.round(znane.wys * skalaZnana)), resizeQuality: 'medium' })
      : await window.createImageBitmap(plik);
    if (zOryginalu && !(wynik.szer && wynik.wys)) wynik = { ...wynik, szer: bmp.width, wys: bmp.height };
    const skala = Math.min(1, BOK_MINIATURY / Math.max(bmp.width, bmp.height));
    if (skala < 1 || (znane && skalaZnana < 1)) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * skala));
      c.height = Math.max(1, Math.round(bmp.height * skala));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => { c.toBlob(ok, 'image/webp', 0.85); });
      if (blob) {
        wynik.url = URL.createObjectURL(blob);
        if (z.skrot || z.sciezka) zapiszMiniature(klucz, { blob, szer: wynik.szer, wys: wynik.wys });
      }
    }
    bmp.close?.();
  } catch { /* np. SVG – pokazujemy plik wprost */ }
  miniatury.set(klucz, wynik);
  return wynik;
}

async function zrobMiniature(id, z, rozmiar) {
  if (!okno.open || stan.projekt?.zasoby[id] !== z) return;
  const m = await miniaturaZasobu(z);
  if (!m) { gotoweMiniatury.set(id, { z, brak: true }); zmianaWKlatce(); return; }
  // Wymiary w pikselach: z zasobu albo z wczytanego pliku (gdy miniatura to sam oryginał).
  let { szer, wys } = m;
  if (!(szer && wys) && m.url === adresZasobu(z)) {
    const img = new Image();
    await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = m.url; });
    szer = img.naturalWidth || null;
    wys = img.naturalHeight || null;
  }
  gotoweMiniatury.set(id, { z, url: m.url, wymiary: szer && wys ? `${szer} × ${wys} px${rozmiar ? ` · ${mb(rozmiar)}` : ''}` : '' });
  zmianaWKlatce();
}

// ---------- Zaznaczanie ----------

const odswiezZaznaczenie = () => zmiana();

function kliknietyObraz(id, e) {
  if (wybor) {
    zaznaczone.clear();
    zaznaczone.add(id);
  } else if (e.shiftKey && kotwica && zaznaczone.size) {
    const ids = kolejnosc();
    const [a, b] = [ids.indexOf(kotwica), ids.indexOf(id)].sort((x, y) => x - y);
    if (!(e.ctrlKey || e.metaKey)) zaznaczone.clear();
    for (const x of ids.slice(a, b + 1)) zaznaczone.add(x);
  } else if (e.ctrlKey || e.metaKey || trybZaznaczania || e.przelacz) {
    if (zaznaczone.has(id)) zaznaczone.delete(id); else zaznaczone.add(id);
    kotwica = id;
  } else {
    const tylkoTen = zaznaczone.size === 1 && zaznaczone.has(id);
    zaznaczone.clear();
    if (!tylkoTen) zaznaczone.add(id);
    kotwica = id;
  }
  odswiezZaznaczenie();
}

// Nazwy do schowka – jedna pod drugą, żeby wkleić je jako kolejne komórki kolumny (tabela, Excel).
async function doSchowka(tekst) {
  try { await navigator.clipboard.writeText(tekst); return true; } catch { /* starsza przeglądarka albo brak zgody */ }
  const pole = document.createElement('textarea');
  pole.value = tekst;
  pole.setAttribute('readonly', '');
  Object.assign(pole.style, { position: 'fixed', opacity: '0', left: '0', top: '0' });
  document.body.append(pole);
  pole.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  pole.remove();
  return ok;
}

async function kopiujNazwy(ids) {
  const nazwy = ids.map((id) => stan.projekt.zasoby[id]?.nazwa).filter(Boolean);
  if (!nazwy.length) return;
  if (!await doSchowka(nazwy.join('\n'))) { powiadom(tt('obrazyOkno.nieUdaloSieSkopiowac'), true); return; }
  powiadom(nazwy.length === 1 ? tt('obrazyOkno.skopiowanoNazwe', { x: nazwy[0] }) : tt('obrazyOkno.skopiowanoWklejJeW', { nazwyIle: nazwy.length }));
}

// ---------- Zmiany obejmujące strony (przepięcie elementów) ----------

// fn(projekt) zmienia strony, wzorce albo tabele. Zmiana trafia też do każdego kroku historii cofania:
// pliki nie należą do historii, więc cofnięcie nie może przywrócić elementu wskazującego plik, którego nie ma.
async function zmienWszedzie(fn, poZmianie = () => {}) {
  const p = stan.projekt;
  const zaznaczony = edytor.aktywny?.id;
  zapiszBiezacyCel();
  odlaczPlotno();
  if (stan.doHistorii) { clearTimeout(stan.timerHistorii); stan.doHistorii = false; historia.zapisz(p); }
  fn(p);
  historia.przelicz(p, fn);
  await poZmianie(p);
  stan.miniatury.clear();
  await zaladujCel();
  if (zaznaczony) edytor.zaznacz(zaznaczony);
  panel.zbuduj();
  generujMiniatury();
  zaplanujZapis({ historia: false });
}

async function podmienNa(id, plik) {
  const p = stan.projekt;
  const noweId = await nowaWersja(p, id, { blob: plik, nazwa: plik.name });
  await zmienWszedzie((s) => przepnij(s, id, noweId), (pp) => usunObraz(pp, id, usunZKonta));
  if (zaznaczone.delete(id)) zaznaczone.add(noweId);
  return noweId;
}

// Ponowne wgranie pliku obrazu, który przepadł: nazwa zostaje (dane dalej pasują), elementy na stronach
// zostają na miejscach z tym samym kadrem – także gdy nowy plik ma inną rozdzielczość w tych samych proporcjach.
export async function przywrocPlik(id, plik) {
  const p = stan.projekt;
  const z = p.zasoby[id];
  const stare = { szer: z.szer, wys: z.wys };
  const noweId = await nowaWersja(p, id, { blob: new File([plik], z.nazwa, { type: plik.type }), nazwa: z.nazwa });
  const nowe = { szer: p.zasoby[noweId].szer, wys: p.zasoby[noweId].wys };
  await zmienWszedzie((s) => { przepnij(s, id, noweId); dopasujDoWymiarow(s, noweId, stare, nowe); }, (pp) => usunObraz(pp, id, usunZKonta));
  if (zaznaczone.delete(id)) zaznaczone.add(noweId);
  return noweId;
}

// Kilka plików naraz do utraconych obrazów: po treści (ten sam plik), potem po nazwie. Zwraca niedopasowane.
async function przywrocPliki(pliki) {
  const p = stan.projekt;
  const przywrocone = [];
  const reszta = [];
  for (const plik of pliki) {
    const id = utraconyTakiSam(p, await skrotPliku(plik)) || ((x) => (x && stanPliku(p, x) === 'utracony' ? x : null))(poNazwie(p, plik.name));
    if (!id) { reszta.push(plik); continue; }
    const nazwa = p.zasoby[id].nazwa;
    await przywrocPlik(id, plik);
    przywrocone.push(nazwa);
  }
  return { przywrocone, reszta };
}

async function zmienNazwe(id) {
  const p = stan.projekt;
  const z = p.zasoby[id];
  const nowa = await zapytajONazwe(tt('obrazyOkno.zmienNazweObrazu'), tt('obrazyOkno.nazwaPlikuZRozszerzeniem'), z.nazwa);
  if (!nowa || nowa === z.nazwa) return;
  const kolizja = poNazwie(p, nowa, id);
  if (kolizja) { powiadom(tt('obrazyOkno.obrazMaJuzTe', { nazwa: p.zasoby[kolizja].nazwa }), true); return; }
  const u = uzycia(p, id);
  if (u.dane.length && !await potwierdz(tt('obrazyOkno.zmienicNazweObrazuZ'), tt('obrazyOkno.tabeleDanychWskazujaTen', { join: u.dane.map((n) => `„${n}”`).join(', '), nazwa: z.nazwa, nowa }), tt('obrazyOkno.zmienNazwe'))) return;
  try {
    const noweId = await nowaWersja(p, id, { nazwa: nowa });
    // Komórki liczone bez nowego wpisu – żeby nazwa bez rozszerzenia nie stała się chwilowo niejednoznaczna.
    const komorki = (s) => komorkiObrazu({ ...s, zasoby: Object.fromEntries(Object.entries(s.zasoby).filter(([k]) => k !== noweId)) }, id);
    await zmienWszedzie((s) => { const k = komorki(s); przepnij(s, id, noweId); przepiszDane(s, k, nowa); }, (pp) => usunObraz(pp, id, usunZKonta));
    if (zaznaczone.delete(id)) zaznaczone.add(noweId);
    powiadom(tt('obrazyOkno.nazwaZmienionaNa', { nowa }));
  } catch (e) {
    powiadom(e.message, true);
  }
  rysuj();
}

async function pokaz(id) {
  const u = uzycia(stan.projekt, id);
  if (!u.pierwsze) return;
  okno.close();
  if (document.body.dataset.panel) ustawPanel('');
  if (u.pierwsze.wzorzec) await edytujWzorzec(u.pierwsze.wzorzec);
  else await przejdzDoStrony(stan.projekt.strony.findIndex((s) => s.id === u.pierwsze.strona));
  const o = edytor.canvas.getObjects().find((x) => x.zasob === id);
  if (o?.id) edytor.zaznacz(o.id);
}

// Usuwa obrazy, których nigdzie nie ma. Użytych nie rusza – mówi, gdzie są.
async function usun(ids, { tytulZbiorczy = null } = {}) {
  const p = stan.projekt;
  const wszystkie = uzyciaWszystkich(p);
  const uzyte = ids.map((id) => [id, uzycia(p, id, wszystkie)]).filter(([, u]) => u.uzyty);
  const wolne = ids.filter((id) => !uzyte.some(([x]) => x === id));
  const opisUzytych = uzyte.map(([id, u]) => `„${p.zasoby[id].nazwa}” (${opisUzycia(u)})`).join(', ');
  if (!wolne.length) {
    const tresc = tt('obrazyOkno.najpierwUsunGoZe', { x: uzyte.length === 1 ? tt('obrazyOkno.tenObrazJestUzyty') : tt('obrazyOkno.teObrazySaUzyte'), opisUzytych });
    const [id, u] = uzyte[0];
    if (uzyte.length === 1 && u.pierwsze) {
      if (await potwierdz(tt('obrazyOkno.obrazJestWUzyciu'), tresc, tt('obrazyOkno.pokaz'), false, tt('obrazyOkno.zamknij'))) await pokaz(id);
    } else await potwierdz(uzyte.length === 1 ? tt('obrazyOkno.obrazJestWUzyciu') : tt('obrazyOkno.obrazySaWUzyciu'), tresc, tt('obrazyOkno.ok'), false, tt('obrazyOkno.zamknij'));
    return;
  }
  const wHist = wolne.some((id) => wHistorii(historia, id));
  const czesci = [tt('obrazyOkno.zProjektuZTego', { x: wolne.length === 1 ? tt('obrazyOkno.plikZniknie') : tt('obrazyOkno.plikiZnikna') })];
  if (uzyte.length) czesci.push(tt('obrazyOkno.wUzyciu2', { x: uzyte.length === 1 ? tt('obrazyOkno.jestIZostaje') : tt('obrazyOkno.saIZostaja'), opisUzytych }));
  if (wHist) czesci.push(tt('dawne.czescBylaNiedawnoNaStronach'));
  const tytul = tytulZbiorczy || (wolne.length === 1 ? tt('obrazyOkno.usunacObraz', { nazwa: p.zasoby[wolne[0]].nazwa }) : tt('obrazyOkno.usunac', { wolneIle: wolne.length }));
  if (!await potwierdz(tytul, czesci.join(' '), tt('obrazyOkno.usun'), true)) return;
  for (const id of wolne) { await usunObraz(p, id, usunZKonta); zaznaczone.delete(id); }
  zaplanujZapis({ historia: false });
  powiadom(tt('obrazyOkno.usunieto', { wolneIle: wolne.length, x: uzyte.length ? tt('obrazyOkno.wUzyciu', { uzyteIle: uzyte.length, x: uzyte.length === 1 ? tt('obrazyOkno.zostal') : tt('obrazyOkno.zostaly') }) : '' }));
  rysuj();
}

function usunNieuzywane() {
  const p = stan.projekt;
  const wszystkie = uzyciaWszystkich(p);
  const ids = obrazyProjektu(p).filter(([id]) => !uzycia(p, id, wszystkie).uzyty).map(([id]) => id);
  if (ids.length) usun(ids, { tytulZbiorczy: tt('obrazyOkno.usunac2', { idsIle: ids.length }) });
}

function zatwierdzWybor(id = [...zaznaczone][0]) {
  if (!wybor || !id || !stan.projekt.zasoby[id]) return;
  if (stanPliku(stan.projekt, id) === 'utracony') { powiadom(tt('obrazyOkno.najpierwWgrajPonownie'), true); return; }
  const { fn } = wybor;
  okno.close();
  fn(id);
}

// ---------- Wgrywanie ----------

// Pytanie o plik, którego nazwa już jest w projekcie (inna treść). Zwraca { wybor: 'zastap'|'oba'|'pomin', dlaWszystkich }.
async function zapytajODuplikat(istniejacy, plik, zostalo) {
  const z = stan.projekt.zasoby[istniejacy];
  const nowy = URL.createObjectURL(plik);
  try {
    return await zapytajODuplikatObrazu({
      opis: tt('obrazyOkno.wProjekcieJestJuz', { nazwa: z.nazwa, name: plik.name }),
      stary: kopiaRobocza(z) || adresZasobu(z) || '',
      nowy,
      nowaNazwa: tt('obrazyOkno.zachowajObaNowyJako', { wolnaNazwa: wolnaNazwa(stan.projekt, plik.name) }),
      zostalo,
    });
  } finally { URL.revokeObjectURL(nowy); }
}

// Archiwa ZIP: obrazy ze środka jak zwykłe pliki (te same limity i pomijane pliki co w łączniku AI).
const TYPY = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
const czyArchiwum = (f) => /\.zip$/i.test(f.name) || /zip/.test(f.type);
async function rozpakujArchiwa(pliki) {
  const wynik = [];
  for (const f of pliki) {
    if (!czyArchiwum(f)) { wynik.push(f); continue; }
    try {
      const { pliki: zeSrodka } = await rozpakujZip(new Uint8Array(await f.arrayBuffer()));
      if (!zeSrodka.length) powiadom(tt('obrazyOkno.wArchiwumNieMa', { name: f.name }), true);
      for (const x of zeSrodka) wynik.push(new File([x.bajty], x.nazwa, { type: TYPY[x.nazwa.split('.').pop().toLowerCase()] }));
    } catch (e) {
      powiadom(tt('obrazyOkno.archiwum', { name: f.name, message: e.message }), true);
    }
  }
  return wynik;
}

export async function wgrajObrazy(wybrane) {
  const p = stan.projekt;
  const pasek = postep(wybrane.some((f) => /\.zip$/i.test(f.name)) ? tt('obrazyOkno.rozpakowywanieArchiwum') : tt('obrazyOkno.wgrywanieObrazow'));
  try {
    return await wgrajObrazyZPostepem(p, wybrane, pasek);
  } finally {
    pasek.koniec();
  }
}

async function wgrajObrazyZPostepem(p, wybrane, pasek) {
  const pliki = await rozpakujArchiwa(wybrane);
  const obrazy = pliki.filter((f) => f.type.startsWith('image/'));
  const wynik = { dodane: [], zastapione: [], takieSame: [], pominiete: [], przywrocone: [] };
  let dlaWszystkich = null;
  pasek.opis(tt('obrazyOkno.wgrywanieObrazow'));
  pasek.razem(obrazy.length);
  for (const [n, plik] of obrazy.entries()) {
    pasek.krok(n);
    const skrot = await skrotPliku(plik);
    // Plik obrazu, który przepadł (ta sama treść albo nazwa) – wraca na swoje miejsce bez pytania.
    const utracony = utraconyTakiSam(p, skrot) || ((x) => (x && stanPliku(p, x) === 'utracony' ? x : null))(poNazwie(p, plik.name));
    if (utracony) { wynik.przywrocone.push(p.zasoby[utracony].nazwa); await przywrocPlik(utracony, plik); continue; }
    const ten = await takiSam(p, plik, skrot);
    if (ten) { wynik.takieSame.push([plik.name, p.zasoby[ten].nazwa, ten]); continue; }
    const kolizja = poNazwie(p, plik.name);
    if (!kolizja) { wynik.dodane.push([plik.name, await dodajPlik(p, plik, plik.name, skrot)]); continue; }
    let decyzja = dlaWszystkich;
    if (!decyzja) {
      const odp = await zapytajODuplikat(kolizja, plik, obrazy.length - n - 1);
      decyzja = odp.wybor;
      if (odp.dlaWszystkich) dlaWszystkich = decyzja;
    }
    if (decyzja === 'zastap') { await podmienNa(kolizja, plik); wynik.zastapione.push(plik.name); } else if (decyzja === 'oba') {
      const nazwa = wolnaNazwa(p, plik.name);
      wynik.dodane.push([nazwa, await dodajPlik(p, plik, nazwa, skrot)]);
    } else wynik.pominiete.push(plik.name);
  }
  pasek.krok(obrazy.length);
  if (wynik.dodane.length) {
    stan.miniatury.clear();
    generujMiniatury();
    zaplanujZapis({ historia: false });
  }
  const czesci = [];
  if (wynik.dodane.length) czesci.push(tt('obrazyOkno.wgrano', { dodaneIle: wynik.dodane.length, x: wynik.dodane.length === 1 ? ` („${wynik.dodane[0][0]}”)` : '' }));
  if (wynik.przywrocone.length) czesci.push(tt('obrazyOkno.przywrocono', { n: wynik.przywrocone.length, x: wynik.przywrocone.length === 1 ? ` („${wynik.przywrocone[0]}”)` : '' }));
  if (wynik.zastapione.length) czesci.push(tt('obrazyOkno.zastapiono', { zastapioneIle: wynik.zastapione.length }));
  if (wynik.takieSame.length === 1) czesci.push(tt('obrazyOkno.tenObrazJuzJest', { x: wynik.takieSame[0][1] }));
  else if (wynik.takieSame.length) czesci.push(tt('obrazyOkno.wProjekcieNieDodano', { takieSameIle: wynik.takieSame.length }));
  if (wynik.pominiete.length) czesci.push(tt('obrazyOkno.pominieto', { pominieteIle: wynik.pominiete.length }));
  if (obrazy.length < pliki.length) czesci.push(tt('obrazyOkno.obrazem', { x: pliki.length - obrazy.length }));
  if (czesci.length) powiadom(czesci.join(' '));
  if (okno.open) {
    // Nowo wgrane (i te, które już były) zostają zaznaczone – „Kopiuj nazwy” od razu da ich nazwy.
    const nowe = [...wynik.dodane.map(([, id]) => id), ...wynik.takieSame.map(([, , id]) => id)];
    if (nowe.length && !wybor) { zaznaczone.clear(); for (const id of nowe) zaznaczone.add(id); }
    if (nowe.length === 1 && wybor) { zaznaczone.clear(); zaznaczone.add(nowe[0]); }
    rysuj();
  }
  return wynik;
}

// ---------- Czynności okna (dla React) ----------

export const akcjeObrazow = {
  sluchaj(f) { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan() { return widokPamiec ??= widok(); },
  klik(id, e) {
    if (!stan.projekt.zasoby[id]) return;
    if (Date.now() - przytrzymano < 400) return; // po przytrzymaniu (telefon) kliknięcie już nic nie robi
    kliknietyObraz(id, e);
  },
  przelacz(id) { if (stan.projekt.zasoby[id]) kliknietyObraz(id, { przelacz: true }); },
  // Telefon: przytrzymanie obrazu włącza zaznaczanie kilku (jak w galerii).
  przytrzymaj(id) {
    if (wybor || !stan.projekt.zasoby[id]) return;
    trybZaznaczania = true;
    przytrzymano = Date.now();
    zaznaczone.add(id);
    kotwica = id;
    zmiana();
  },
  // Menu pod prawym przyciskiem zaraz po przytrzymaniu – zjada je zaznaczanie.
  menuKontekstowe(e) { if (Date.now() - przytrzymano < 1500) { e.preventDefault(); oznaczObsluzone(e); } },
  zatwierdz: (id) => zatwierdzWybor(id),
  kopiuj: (id) => kopiujNazwy([id]),
  pokaz: (id) => pokaz(id),
  zmienNazwe: (id) => zmienNazwe(id),
  podmien: (id) => wybierzPodmiane(id),
  usun: (id) => usun([id]),
  ponow: () => ponow(),
  podmienEtykieta: (id) => (stanPliku(stan.projekt, id) === 'utracony' ? tt('obrazyOkno.wgrajPonownie') : tt('obrazyOkno.podmienPlik')),
  trybZaznaczania() { trybZaznaczania = !trybZaznaczania; zmiana(); },
  odznacz() { zaznaczone.clear(); trybZaznaczania = false; zmiana(); },
  kopiujZaznaczone: () => kopiujNazwy(kolejnosc().filter((id) => zaznaczone.has(id))),
  usunZaznaczone: () => usun(kolejnosc().filter((id) => zaznaczone.has(id))),
  usunNieuzywane: () => usunNieuzywane(),
  uporzadkuj: () => uporzadkuj(),
  wgraj: () => plikWgraj.click(),
  wgrajBrakujace: () => plikBrakujace.click(),
  zamknij: () => okno.close(),
};

flushSync(() => zamontuj('obrazy', okno, { akcje: akcjeObrazow }));
dodajUchwyt(okno); // React wyczyścił okno przy pierwszym rysowaniu
okno.addEventListener('close', () => { wybor = null; okno.classList.remove('tryb-wyboru'); });
// Obrazy wgrane albo usunięte przez AI (albo na innym urządzeniu) – otwarte okno pokazuje bieżącą listę.
document.addEventListener('seriodruk:zasoby', () => { if (okno.open) rysuj(); });

// Panel obrazu: „Wgraj ponownie” przy obrazie, którego plik przepadł.
export function wgrajPonownie(id) {
  if (stan.projekt?.zasoby[id]) wybierzPodmiane(id);
}

function wybierzPodmiane(id) {
  podmieniany = id;
  przywracany = stanPliku(stan.projekt, id) === 'utracony';
  plikPodmien.click();
}

// Obraz, którego nie udało się pobrać z konta (brak sieci): jeszcze jedna próba dla wszystkich takich.
async function ponow() {
  const pasek = postep(tt('obrazyOkno.pobieranieObrazow'));
  try {
    const { niepobrane, utracone } = await ponowPobieranieObrazow();
    if (niepobrane.length) powiadom(tt('obrazyOkno.dalejNiepobrane', { n: niepobrane.length }), true);
    else if (utracone.length) powiadom(tt('obrazyOkno.utraconeOpis', { n: utracone.length }), true);
    else powiadom(tt('obrazyOkno.pobranoWszystkie'));
  } finally {
    pasek.koniec();
  }
  if (okno.open) rysuj();
}

// Wybór kilku plików do utraconych obrazów (pasek „Wgraj brakujące…”).
const plikBrakujace = document.createElement('input');
plikBrakujace.type = 'file';
plikBrakujace.accept = 'image/*';
plikBrakujace.multiple = true;
plikBrakujace.hidden = true;
plikBrakujace.id = 'pliki-brakujace';
document.body.append(plikBrakujace); // nie w oknie – jego treść rysuje React
plikBrakujace.addEventListener('change', async (e) => {
  const pliki = [...e.target.files].filter((f) => f.type.startsWith('image/'));
  e.target.value = '';
  if (!pliki.length) return;
  const pasek = postep(tt('obrazyOkno.wgrywanieObrazow'));
  try {
    const { przywrocone, reszta } = await przywrocPliki(pliki);
    const czesci = [];
    if (przywrocone.length) czesci.push(tt('obrazyOkno.przywrocono', { n: przywrocone.length, x: przywrocone.length === 1 ? ` („${przywrocone[0]}”)` : '' }));
    if (reszta.length) czesci.push(tt('obrazyOkno.niePasujaDoUtraconych', { n: reszta.length }));
    powiadom(czesci.join(' '), !przywrocone.length);
  } catch (err) {
    powiadom(err.message, true);
  } finally {
    pasek.koniec();
  }
  rysuj();
});

plikPodmien.addEventListener('change', async (e) => {
  const plik = e.target.files[0];
  const id = podmieniany;
  const przywroc = przywracany;
  podmieniany = null;
  przywracany = false;
  if (!plik || !id || !stan.projekt.zasoby[id]) { e.target.value = ''; return; }
  if (!plik.type.startsWith('image/')) { e.target.value = ''; powiadom(tt('obrazyOkno.toNieJestPlik'), true); return; }
  const stara = stan.projekt.zasoby[id].nazwa;
  // Nazwa zostaje (dane dalej pasują) – także gdy nowy plik jest innego rodzaju (np. PNG zamiast JPG).
  try {
    if (przywroc) {
      await przywrocPlik(id, plik);
      powiadom(tt('obrazyOkno.przywrocono', { n: 1, x: ` („${stara}”)` }));
    } else {
      await podmienNa(id, new File([plik], stara, { type: plik.type }));
      powiadom(tt('obrazyOkno.podmienionoPlikObrazu', { stara }));
    }
  } catch (err) {
    powiadom(err.message, true);
  }
  e.target.value = '';
  rysuj();
});
