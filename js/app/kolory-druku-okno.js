// Okno „Kolory projektu” (decyzje #127, #167): kolory użyte w projekcie (zamiana jednym kliknięciem), tryb
// kolorów w druku (pełny kolor, skala szarości, cz/b + 1 kolor), kolory dodatkowe (spot) i przegląd wykończeń
// druku. Kolory w projekcie i tryb druku ustawia się dla całego projektu albo dla jednej sekcji („Dotyczy”):
// np. okładka w pełnym kolorze, a środek czarno-biały. Sekcja bez własnego trybu drukuje się jak projekt.
// Treść okna rysuje React (interfejs/src/okna/KoloryDruku.tsx); tu stan i zmiany projektu.

import { $, potwierdz, powiadom } from '../ui.js';
import { stan } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis, cofnijKrok } from './zapis.js';
import { panel } from './skladniki.js';
import {
  TRYBY_KOLOROW, hexSpotu, koloryDodatkowe, trybKolorow, koloryPozaTrybem, najblizszyDozwolony, przekolorujProjekt, zmienZapasSpotu,
  koloryWZakresie, zamienKolorWZakresie, mapaSpotow, uzyteKoloryDruku, sekcjaBiezaca,
} from '../kolory-druku.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-kolory-druku');
const OPISY = {
  pelny: 'Cztery farby CMYK i – jeśli są – kolory dodatkowe na osobnych płytach.',
  szarosc: 'Wszystko jedną czarną farbą: kolory i zdjęcia idą w PDF jako odcienie czerni.',
  czb1: 'Czerń i jeden kolor dodatkowy, np. kalendarz czarno-biały z czerwonymi niedzielami. Pozostałe kolory idą odcieniami czerni.',
};

// Zakres okna: 'projekt' albo id sekcji.
let zakres = 'projekt';
const sekcjaZakresu = () => (zakres === 'projekt' ? null : stan.projekt?.sekcje.find((s) => s.id === zakres) || null);

// Zmiana projektu z okna: płótno oddaje treść, projekt się zmienia, płótno wczytuje się od nowa (kolory elementów).
async function zmien(fn) {
  zapiszBiezacyCel();
  const wynik = fn(stan.projekt);
  stan.miniatury.clear();
  await zaladujCel();
  panel.zbuduj();
  zaplanujZapis();
  rysuj();
  return wynik;
}

const sluchacze = new Set();
let widok = {
  zakresy: [], zakres: 'projekt', pokazZakres: false, uzyteTytul: '', uzyteOpis: '', uzyte: [], wSekcji: false, tryb: 'pelny', trybOpis: '',
  pokazSpotTrybu: false, spotyTrybu: [], spotTrybu: '', spotTrybuWylaczony: false, zle: '', spoty: [], wykonczenia: [],
};

// Cały widok okna z projektu (React rysuje go w interfejs/src/okna/KoloryDruku.tsx).
function rysuj() {
  const p = stan.projekt;
  if (!p) return;
  if (zakres !== 'projekt' && !p.sekcje.some((s) => s.id === zakres)) zakres = 'projekt';
  const sek = sekcjaZakresu();
  // Kolory w projekcie albo w sekcji – kliknięcie zamienia kolor wszędzie, gdzie występuje.
  const uzyte = koloryWZakresie(p, zakres);
  const spotyMapa = mapaSpotow(koloryDodatkowe(p));
  // Tryb druku: sekcja bez własnego trybu – „Jak w projekcie”.
  const wlasny = sek ? sek.tryb_kolorow || null : null;
  const tryb = trybKolorow(p, sek);
  const dziedziczony = sek && !wlasny ? tt('kod.koloryDruku.jakWProjekcie', { tryb: tt(TRYBY_KOLOROW.find((x) => x.id === trybKolorow(p)).nazwa).toLowerCase() }) : '';
  const spoty = koloryDodatkowe(p);
  const zle = koloryPozaTrybem(p);
  const { uszlachetnienia } = uzyteKoloryDruku(p);
  widok = {
    zakresy: [{ wartosc: 'projekt', tekst: 'Cały projekt' }, ...p.sekcje.map((s) => ({ wartosc: s.id, tekst: tt('koloryDrukuOkno.sekcja', { nazwa: s.nazwa, x: s.tryb_kolorow ? tt('koloryDrukuOkno.wlasnyDrukKolorow') : '' }) }))],
    zakres,
    pokazZakres: !(p.sekcje.length < 2 && zakres === 'projekt'),
    uzyteTytul: sek ? tt('koloryDrukuOkno.koloryWSekcji', { nazwa: sek.nazwa }) : tt('koloryDrukuOkno.koloryWProjekcie'),
    uzyteOpis: uzyte.length
      ? (sek ? tt('koloryDrukuOkno.kliknijKolorZebyZamienic2') : tt('koloryDrukuOkno.kliknijKolorZebyZamienic'))
      : (sek ? tt('koloryDrukuOkno.naStronachTejSekcji') : tt('koloryDrukuOkno.wProjekcieNieMa')),
    uzyte: uzyte.slice(0, 40).map(({ kolor, ile }) => {
      const spot = spotyMapa.get(kolor);
      return { kolor, ile: `${ile} ${ile === 1 ? 'raz' : 'razy'}`, nazwa: spot ? `${spot.nazwa}${spot.t < 1 ? ` ${Math.round(spot.t * 100)}%` : ''}` : kolor };
    }),
    wSekcji: Boolean(sek),
    tryb: sek && !wlasny ? 'dziedzicz' : tryb,
    trybOpis: OPISY[tryb] + dziedziczony,
    pokazSpotTrybu: !(tryb !== 'czb1' || (sek && !wlasny)),
    spotyTrybu: spoty.length ? spoty.map((x) => ({ wartosc: x.id, tekst: x.nazwa })) : [{ wartosc: '', tekst: 'Najpierw dodaj kolor dodatkowy' }],
    spotTrybu: (sek ? sek.kolor_trybu : p.kolor_trybu) || '',
    spotTrybuWylaczony: !spoty.length,
    zle: zle.length ? tt('koloryDrukuOkno.doTrybuDrukuPojda', { zleIle: zle.length, x: zle.length === 1 ? tt('koloryDrukuOkno.kolorNiePasuje') : tt('koloryDrukuOkno.kolorowNiePasuje') }) : '',
    spoty: spoty.map((x) => ({ id: x.id, nazwa: x.nazwa, cmyk: [...x.cmyk], probka: hexSpotu(x, 1) })),
    wykonczenia: uszlachetnienia.map((u) => ({
      etykieta: u.etykieta,
      opis: tt('koloryDrukuOkno.plytaWPdf', { ile: u.ile, x: u.ile === 1 ? tt('koloryDrukuOkno.element') : (u.ile < 5 ? tt('koloryDrukuOkno.elementy') : tt('koloryDrukuOkno.elementow')), plyta: u.plyta }),
    })),
  };
  for (const f of sluchacze) f();
}

const spotWgId = (p, id) => koloryDodatkowe(p).find((x) => x.id === id);
const naDozwolone = (p) => przekolorujProjekt(p, (k, sek) => najblizszyDozwolony(k, p, sek));

flushSync(() => zamontuj('kolory-druku', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    ustawZakres: (z) => { zakres = z; rysuj(); },
    zamienKolor: async (kolor, nowy) => {
      const n = await zmien((proj) => zamienKolorWZakresie(proj, zakres, kolor, nowy));
      if (n) powiadom(tt('koloryDrukuOkno.zamienionoKolorW', { n, x: n === 1 ? 'miejscu' : 'miejscach' }), false, { etykieta: tt('koloryDrukuOkno.cofnij'), fn: () => cofnijKrok(-1) });
    },
    ustawTryb: (v) => zmien((p) => {
      const sek = sekcjaZakresu();
      if (sek) {
        if (v === 'dziedzicz') { delete sek.tryb_kolorow; delete sek.kolor_trybu; return; }
        sek.tryb_kolorow = v;
        if (v === 'czb1') sek.kolor_trybu = sek.kolor_trybu || p.kolor_trybu || koloryDodatkowe(p)[0]?.id || null;
        else delete sek.kolor_trybu;
        return;
      }
      p.tryb_kolorow = v;
      if (p.tryb_kolorow === 'czb1' && !p.kolor_trybu) p.kolor_trybu = koloryDodatkowe(p)[0]?.id || null;
    }),
    ustawSpotTrybu: (id) => zmien((p) => { const sek = sekcjaZakresu(); if (sek) sek.kolor_trybu = id || null; else p.kolor_trybu = id || null; }),
    zamienNaDozwolone: () => zmien(naDozwolone),
    nazwijSpot: (id, nazwa) => zmien((p) => { const x = spotWgId(p, id); if (x) x.nazwa = nazwa.trim().slice(0, 60) || x.nazwa; }),
    zmienCmyk: (id, j, wartosc) => zmien((p) => {
      const x = spotWgId(p, id);
      if (!x) return;
      const nowy = [...x.cmyk];
      nowy[j] = Math.min(100, Math.max(0, Number(wartosc) || 0));
      zmienZapasSpotu(p, x, nowy);
    }),
    usunSpot: async (id) => {
      const x = spotWgId(stan.projekt, id);
      if (!x || !await potwierdz(tt('koloryDrukuOkno.usunacKolorDodatkowy'), tt('koloryDrukuOkno.elementyWKolorzeZostana', { nazwa: x.nazwa }), tt('koloryDrukuOkno.usun'), true)) return;
      zmien((proj) => {
        proj.kolory_dodatkowe = koloryDodatkowe(proj).filter((y) => y.id !== id);
        if (proj.kolor_trybu === id) proj.kolor_trybu = proj.kolory_dodatkowe[0]?.id || null;
        for (const sek of proj.sekcje) if (sek.kolor_trybu === id) sek.kolor_trybu = proj.kolory_dodatkowe[0]?.id || null;
      });
    },
    dodajSpot: () => zmien((p) => {
      const n = koloryDodatkowe(p).length + 1;
      p.kolory_dodatkowe = [...koloryDodatkowe(p), { id: `kd${Date.now().toString(36)}`, nazwa: `PANTONE ${n === 1 ? '186 C' : `kolor ${n}`}`, cmyk: [0, 100, 81, 4] }];
      if (p.tryb_kolorow === 'czb1' && !p.kolor_trybu) p.kolor_trybu = p.kolory_dodatkowe[0].id;
    }),
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

// zakresStart: 'sekcja' – okno otwiera się na sekcji bieżącej strony (np. z podpowiedzi przy elemencie).
export function otworzKoloryDruku({ zakresStart = null } = {}) {
  if (!stan.projekt) return;
  if (!dlg.open) zakres = zakresStart === 'sekcja' && stan.projekt.sekcje.length > 1 ? (sekcjaBiezaca(stan.projekt)?.id || 'projekt') : 'projekt';
  rysuj();
  if (!dlg.open) dlg.showModal();
}

// Naprawa z „Sprawdź przed drukiem”: kolory spoza trybu (projektu albo sekcji) → najbliższe dozwolone.
export function zamienKoloryNaDozwolone() {
  return zmien(naDozwolone);
}

// Pole koloru prosi o to okno („Kolory projektu…” w wyborze koloru).
document.addEventListener('makietka:kolory-druku', () => otworzKoloryDruku());
// Kolor dodatkowy dodany prosto z wyboru koloru albo z Właściwości – do zapisu projektu (#167).
document.addEventListener('makietka:kolor-dodatkowy', () => { zaplanujZapis(); if (dlg.open) rysuj(); });

export { TRYBY_KOLOROW };
