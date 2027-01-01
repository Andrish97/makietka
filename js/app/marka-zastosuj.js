// „Zastosuj markę do projektu” (#131D): kolory i czcionki projektu → kolory i czcionki marki, z podglądem
// (para „było → będzie” dla każdego koloru i czcionki) i jednym krokiem cofania. Rzecz całego projektu –
// w menu ⋯ projektu i w Bibliotece (kategoria „Marka”).

import { uzyteKolory, uzyteCzcionki } from '../kontrolki.js';
import {
  biezacaMarka, wczytajMarke, markaPusta, propozycjaMapowania, zastosujMapowanie, koloryDodatkoweZMarki, zastosujStyleMarki,
  listaZestawow, idZestawuMarki, zestawMarki, powiadomOZmianieZestawu,
} from '../zestaw-marki.js';
import { zastosujStylWProjekcie } from '../style-tekstu.js';
import { uid } from '../projekt.js';
import { $, powiadom } from '../ui.js';
import { stan, edytor } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis, cofnijKrok } from './zapis.js';
import { panel } from './skladniki.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-marka-zastosuj');
let mapa = null;
let wybrany = null; // id zestawu do zastosowania (#211)
const marka = () => (wybrany && zestawMarki(wybrany)) || biezacaMarka();

// Treść okna rysuje React (interfejs/src/okna/MarkaZastosuj.tsx); tu zostaje stan i czynności.
let widok = { zestawy: [], wybrany: '', kolory: [], opcjeKolorow: [], czcionki: [], style: [], pokazKolory: false, pokazCzcionki: false, styleTak: true, moznaZastosowac: false };
const sluchacze = new Set();
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };
const akcje = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => widok,
  wybierzZestaw: (id) => { wybrany = id; rysujMapowanie(); },
  ustawKolor: (kolor, w) => { mapa.kolory[kolor] = w; ustaw({ kolory: widok.kolory.map((k) => (k.kolor === kolor ? { ...k, wybor: w } : k)) }); },
  ustawCzcionke: (nazwa, w) => { mapa.czcionki[nazwa] = w; ustaw({ czcionki: widok.czcionki.map((c) => (c.nazwa === nazwa ? { ...c, wybor: w } : c)) }); },
  ustawStyle: (styleTak) => ustaw({ styleTak }),
  zamknij: () => dlg.close(),
};
let zamontowane = false;

export async function otworzZastosowanieMarki() {
  await wczytajMarke();
  const zestawy = listaZestawow();
  wybrany = idZestawuMarki();
  if (markaPusta(marka()) && !zestawy.some((z) => !z.pusty)) {
    // Bez czerwonego komunikatu: okno zestawu otwiera się od razu, a wskazówka stoi w nim, pod zestawem.
    (await import('../marka-okno.js')).otworzMarke({ wskazowka: tt('markaZastosuj.zestawMarkiJestPusty') });
    return;
  }
  if (!zamontowane) { flushSync(() => zamontuj('markaZastosuj', dlg, { akcje })); dodajUchwyt(dlg); zamontowane = true; }
  zapiszBiezacyCel();
  widok = { ...widok, zestawy: zestawy.map((z) => ({ wartosc: z.id, tekst: z.pusty ? tt('markaZastosujOkno.pusty', { nazwa: z.nazwa }) : z.nazwa })) };
  rysujMapowanie();
  if (!dlg.open) dlg.showModal();
}

// Mapowanie dla wybranego zestawu – od nowa przy zmianie zestawu.
function rysujMapowanie() {
  const m = zestawMarki(wybrany) || biezacaMarka();
  const kolory = uzyteKolory(stan.projekt, 24);
  const czcionki = uzyteCzcionki(stan.projekt);
  mapa = propozycjaMapowania(kolory, czcionki, m);
  const cele = [...new Set([m.czcionki.naglowek, m.czcionki.tekst].filter(Boolean))];
  const opcjeCzcionek = cele.map((c) => ({ wartosc: c, tekst: tt(c === m.czcionki.naglowek ? 'markaZastosujOkno.naglowki' : 'markaZastosujOkno.tekst', { nazwa: c }) }));
  // Style tekstu marki (#167): które zaktualizują styl projektu o tej samej nazwie, a które dojdą.
  const klucz = (t) => String(t || '').trim().toLocaleLowerCase('pl');
  const istniejace = new Set((stan.projekt.style || []).map((s) => klucz(s.nazwa)));
  for (const k of kolory) mapa.kolory[k.kolor] = mapa.kolory[k.kolor] || k.kolor;
  flushSync(() => ustaw({
    wybrany: wybrany || '',
    kolory: kolory.map((k) => ({ kolor: k.kolor, ile: k.ile, wybor: mapa.kolory[k.kolor] })),
    opcjeKolorow: m.kolory.map((k) => ({ wartosc: k.kolor, tekst: k.nazwa || k.kolor })),
    czcionki: czcionki.map((c) => ({ nazwa: c.nazwa, ile: c.ile, wybor: mapa.czcionki[c.nazwa] || c.nazwa, opcje: opcjeCzcionek })),
    style: m.style.map((s) => ({ nazwa: s.nazwa, czcionka: s.czcionka, kolor: s.kolor, rozmiar: String(s.rozmiar).replace('.', ','), nowy: !istniejace.has(klucz(s.nazwa)) })),
    pokazKolory: Boolean(kolory.length && m.kolory.length),
    pokazCzcionki: Boolean(czcionki.length && (m.czcionki.naglowek || m.czcionki.tekst)),
    styleTak: true,
    moznaZastosowac: !markaPusta(m),
  }));
}

async function zastosuj() {
  zapiszBiezacyCel();
  const p = stan.projekt;
  let n = zastosujMapowanie(p, mapa);
  // Style tekstu marki → style projektu (te same nazwy – aktualizacja z zachowaniem powiązań, reszta dochodzi).
  if (widok.styleTak && marka().style.length) {
    const { dodane, zmienione } = zastosujStyleMarki(p, marka(), () => uid('st'));
    for (const st of zmienione) zastosujStylWProjekcie(p, st);
    n += dodane.length + zmienione.length;
  }
  // Kolory marki z CMYK (Pantone) trafiają do kolorów dodatkowych projektu (#127) – osobne płyty w PDF.
  const spoty = koloryDodatkoweZMarki(marka());
  // Projekt zapamiętuje zestaw – to jego marka w wyborze koloru, czcionkach i Bibliotece (#211).
  if (wybrany && p.zestaw_marki !== wybrany) { p.zestaw_marki = wybrany; n += 1; powiadomOZmianieZestawu(); }
  if (spoty.length) {
    p.kolory_dodatkowe = [...(p.kolory_dodatkowe || [])];
    for (const s of spoty) if (!p.kolory_dodatkowe.some((x) => x.nazwa === s.nazwa)) p.kolory_dodatkowe.push(s);
  }
  if (!n) { powiadom(tt('markaZastosuj.nicSieNieZmienilo')); return; }
  stan.miniatury.clear();
  await zaladujCel();
  if (!edytor.aktywny) panel.zbuduj();
  zaplanujZapis();
  powiadom(tt('markaZastosuj.zastosowanoMarkeKolorowCzcionek', { n, x: tt('markaZastosujOkno.zmian', { n }) }), false, { etykieta: tt('markaZastosuj.cofnij'), fn: () => cofnijKrok(-1) });
}

dlg.addEventListener('close', () => { if (dlg.returnValue === 'ok') zastosuj(); dlg.returnValue = ''; });
