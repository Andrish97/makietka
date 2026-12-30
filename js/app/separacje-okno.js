// Okno „Podgląd separacji” (#131C): strona z podglądu rozbita na płyty druku – C, M, Y, K, kolory dodatkowe
// i uszlachetnienia (#127) – z przełączaniem płyt, jedną płytą w szarości, nadrukiem uszlachetnień
// i zaznaczeniem łącznego pokrycia farbą powyżej limitu (TAC). Rdzeń obliczeń: js/separacje.js. Treść okna rysuje React
// (interfejs/src/okna/Separacje.tsx); tu stan, liczenie i płótno.

import { $ } from '../ui.js';
import { postep } from '../postep.js';
import { rozwin } from '../serie.js';
import { naPlotnieCelu } from '../zlozenie.js';
import { spotyDruku, mapaSpotow, uzyteKoloryDruku, stanUszlachetnien, cmykNaRgb } from '../kolory-druku.js';
import { rozbij, obrazPlyt, maskaZRoznicy, PLYTY_CMYK, ustawSilnikTac } from '../separacje.js';
import { wczytajWarunki } from '../pdf-x.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const SZEROKOSC = 900; // px – obraz strony do rozbicia (wystarcza do oceny, liczy się szybko)
const dlg = $('#dlg-separacje');
let stan = null; // { projekt, ciag, i, rozbite, kolory, wlaczone, uszl:Set }
let liczy = 0;

// Ustawienia i opisy widoczne w oknie (React).
let widok = { numer: '', wynik: '', plyty: [], jedna: false, nadruk: true, tac: false, limit: '300', profil: '' };
const sluchacze = new Set();
function ustaw(zmiany) {
  widok = { ...widok, ...zmiany };
  for (const f of sluchacze) f();
}
const limitPokrycia = () => Number(widok.limit) || 300;

// Umowne kolory płyt uszlachetnień na podglądzie.
const KOLOR_USZL = { Spot_UV: [80, 170, 255], Foil_Gold: [212, 175, 55], Foil_Silver: [168, 172, 178], Foil_Copper: [184, 115, 72], Emboss: [140, 120, 100], Debossing: [140, 120, 100], White: [180, 190, 205] };

async function przelicznik() {
  const id = widok.profil;
  if (!id) { ustawSilnikTac(null); return undefined; }
  const s = (await wczytajWarunki(id)).silnik();
  ustawSilnikTac(s); // „Sprawdź przed drukiem” liczy pokrycie farbą tym samym profilem
  return (k) => s.wektor(k[0], k[1], k[2]);
}

// Obraz strony i maski uszlachetnień → płyty.
async function przelicz() {
  const nr = ++liczy;
  // Postęp w oknie (#159): obraz strony, maska każdego uszlachetnienia, rozbicie na płyty.
  const ileUszl = uzyteKoloryDruku(stan.projekt).uszlachetnienia.length;
  const pasek = postep(tt('separacjeOkno.liczeniePlytDruku'), { razem: ileUszl + 2 });
  try { await przeliczZPaskiem(nr, pasek); } finally { pasek.koniec(); }
}
async function przeliczZPaskiem(nr, pasek) {
  const { projekt, ciag } = stan;
  const egz = ciag.egzemplarze[stan.i];
  ustaw({ numer: tt('separacjeOkno.stronaZ', { x: stan.i + 1, egzemplarzeIle: ciag.egzemplarze.length }), wynik: tt('separacjeOkno.liczePlyty') });
  const odczyt = (p) => p.getContext().getImageData(0, 0, p.getWidth(), p.getHeight());
  const opcje = { szerokoscPx: SZEROKOSC, spad: true, ciag, oryginaly: false };
  // Strona bez efektów uszlachetnień (to nie farba) – sama farba CMYK i kolory dodatkowe.
  stanUszlachetnien.eksport = true;
  let obraz;
  try { obraz = await naPlotnieCelu(projekt, egz, opcje, (p) => odczyt(p)); } finally { stanUszlachetnien.eksport = false; }
  pasek.krok(1);
  const maski = new Map();
  for (const u of uzyteKoloryDruku(projekt).uszlachetnienia) {
    if (nr !== liczy) return;
    stanUszlachetnien.maska = u.plyta;
    try {
      const d = await naPlotnieCelu(projekt, egz, opcje, (p) => {
        const tlo = p.backgroundColor;
        p.backgroundColor = '#ffffff';
        p.renderAll();
        const wynik = odczyt(p);
        p.backgroundColor = tlo;
        return wynik;
      });
      maski.set(u.plyta, maskaZRoznicy(d.data, d.width, d.height));
    } finally { stanUszlachetnien.maska = null; }
    pasek.krok();
  }
  if (nr !== liczy) return;
  const spoty = new Map();
  for (const [hex, s] of mapaSpotow(spotyDruku(projekt))) spoty.set(hex, { nazwa: s.nazwa, odcien: s.t });
  const limit = limitPokrycia();
  stan.rozbite = rozbij(obraz.data, obraz.width, obraz.height, { spoty, maski, limit, przelicz: await przelicznik() });
  if (nr !== liczy) return;
  // Kolory płyt: farby CMYK, spoty z zapasu CMYK, uszlachetnienia – umowne.
  const kolory = new Map(PLYTY_CMYK.map((p) => [p.id, p.kolor]));
  for (const s of spotyDruku(projekt)) kolory.set(s.nazwa, cmykNaRgb(s.cmyk || [0, 0, 0, 100]));
  const uszl = new Set();
  for (const u of uzyteKoloryDruku(projekt).uszlachetnienia) {
    kolory.set(u.plyta, KOLOR_USZL[u.plyta] || [80, 170, 255]);
    uszl.add(u.plyta);
  }
  stan.kolory = kolory;
  stan.uszl = uszl;
  if (!stan.wlaczone) stan.wlaczone = new Set(stan.rozbite.plyty.keys());
  for (const id of stan.rozbite.plyty.keys()) if (!stan.znane?.has(id)) stan.wlaczone.add(id);
  stan.znane = new Set(stan.rozbite.plyty.keys());
  pokazListe();
  rysuj();
}

function pokazListe() {
  const { rozbite, kolory, uszl } = stan;
  ustaw({
    plyty: [...rozbite.plyty.keys()].map((id) => {
      const nazwa = PLYTY_CMYK.some((p) => p.id === id) ? tt(`separacjeOkno.plyta${id}`) : id;
      return { id, kolor: kolory.get(id) || [0, 0, 0], napis: uszl.has(id) ? tt('separacjeOkno.uszlachetnienieNadruk', { nazwa }) : nazwa, wlaczona: stan.wlaczone.has(id) };
    }),
  });
}

function rysuj() {
  const rozbite = stan?.rozbite;
  if (!rozbite) return;
  const limit = limitPokrycia();
  const piksele = obrazPlyt(rozbite, {
    wlaczone: stan.wlaczone, kolory: stan.kolory, jedna: widok.jedna,
    tac: widok.tac ? limit : null,
    nadruk: widok.nadruk ? stan.uszl : new Set(),
  });
  const plotno = $('#separacje-plotno');
  plotno.width = rozbite.w; plotno.height = rozbite.h;
  plotno.getContext("2d").putImageData(new window.ImageData(piksele, rozbite.w, rozbite.h), 0, 0);
  const ponad = [...rozbite.tac].filter((v) => v > limit + 0.5).length;
  const procent = (ponad / (rozbite.w * rozbite.h)) * 100;
  ustaw({ wynik: tt('separacjeOkno.najwiekszePokrycieFarbaNa', { tacMax: rozbite.tacMax, x: ponad ? tt('separacjeOkno.ponadDrukarniaMozeProsic', { limit, x: procent < 0.1 ? tt('separacjeOkno.pojedynczeMiejsca') : tt('separacjeOkno.strony', { replace: procent.toFixed(1).replace('.', ',') }) }) : tt('separacjeOkno.miesciSieWLimicie', { limit }) }) });
}

// Otwiera okno na stronie o kluczu `klucz` (egzemplarz widoczny w podglądzie).
export function otworzSeparacje(projekt, klucz = null) {
  const ciag = rozwin(projekt);
  const i = Math.max(0, ciag.egzemplarze.findIndex((e) => e.klucz === klucz));
  stan = { projekt, ciag, i, rozbite: null, wlaczone: null };
  if (!dlg.open) dlg.showModal();
  przelicz().catch((e) => { ustaw({ wynik: tt('separacjeOkno.nieUdaloSiePoliczyc', { message: e.message }) }); });
}
export const zamknijSeparacje = () => dlg.close();
// Stan okna – dla testów.
export const stanSeparacji = () => stan;

const krok = (d) => {
  if (!stan) return;
  const n = stan.ciag.egzemplarze.length;
  stan.i = (stan.i + d + n) % n;
  przelicz().catch(() => {});
};
flushSync(() => zamontuj('separacje', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    krok,
    przelaczPlyte: (id, wlaczona) => {
      if (!stan) return;
      if (wlaczona) stan.wlaczone.add(id); else stan.wlaczone.delete(id);
      ustaw({ plyty: widok.plyty.map((p) => (p.id === id ? { ...p, wlaczona } : p)) });
      rysuj();
    },
    ustaw: (z) => { ustaw(z); rysuj(); },
    ustawProfil: (profil) => { ustaw({ profil }); if (stan) przelicz().catch((e) => { ustaw({ wynik: e.message }); }); },
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
dlg.addEventListener('close', () => { stan = null; liczy += 1; });
