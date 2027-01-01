// Okno „Zestaw marki” (#131D, #211) i podsumowanie w Ustawieniach konta. Bez edytora: działa z ustawień konta
// i z Biblioteki. Dane i zapis: js/zestaw-marki.js. Okno rysuje React (interfejs/src/okna/Marka.tsx) w układzie
// „Lista i szczegóły”: zestawy po lewej, wybrany zestaw po prawej.

import { CZCIONKI } from './czcionki.js';
import { cmykNaRgb } from './kolory-druku.js';
import {
  biezacaMarka, wczytajMarke, zapiszMarke, dodajLogo, usunLogo, normalizujMarke, markaPusta, ROLE_STYLOW, gotowyStylMarki, normalizujStylMarki,
  listaZestawow, idZestawuMarki, wybierzZestaw, dodajZestaw, zmienNazweZestawu, usunZestaw,
} from './zestaw-marki.js';
import { t as tt } from './jezyk.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

const hexZCmyk = (c) => `#${cmykNaRgb(c.map((v) => v / 100)).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const wProjekcie = () => document.body.dataset.ekran === 'edytor' || document.body.dataset.ekran === 'podglad';

const sluchacze = new Set();
let widok = {
  wersja: 0, zestawy: [], wProjekcie: false, robocza: null, czcionki: CZCIONKI.map((c) => c.nazwa), role: ROLE_STYLOW.map(([r]) => r),
  komunikat: '', blad: false, otwartyStyl: null, szczegoly: false, trwa: false,
};
const ustaw = (z) => { widok = { ...widok, ...z, wersja: widok.wersja + 1 }; for (const f of sluchacze) f(); };
const komunikat = (tekst, blad = false) => ustaw({ komunikat: tekst, blad });
const robocza = () => widok.robocza;

function zaladujRobocza(z = {}) {
  const m = normalizujMarke(JSON.parse(JSON.stringify(biezacaMarka())));
  m.kolory.forEach((k, i) => { k.id ||= `km${i}${Date.now().toString(36)}`; });
  ustaw({ robocza: m, zestawy: listaZestawow(), wProjekcie: wProjekcie(), otwartyStyl: null, ...z });
}
const zapiszRobocza = () => zapiszMarke({ ...robocza(), loga: biezacaMarka().loga });

// Mały podgląd logo (do 160 px) – w spisie i w Bibliotece.
async function podgladLogo(blob) {
  try {
    const bmp = await window.createImageBitmap(blob);
    const s = Math.min(1, 160 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * s));
    c.height = Math.max(1, Math.round(bmp.height * s));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } catch { return ''; }
}

// ---------- Zestawy (#211) ----------
// Przejście na inny zestaw: zmiany w obecnym najpierw zapisane, potem wybór (projekt go zapamiętuje).
async function przejdzNaZestaw(id) {
  if (id === idZestawuMarki()) { ustaw({ szczegoly: true }); return; }
  ustaw({ trwa: true });
  try {
    await zapiszRobocza();
    await wybierzZestaw(id);
    document.dispatchEvent(new CustomEvent('zestaw-marki-wybrany', { detail: id }));
    zaladujRobocza({ szczegoly: true, komunikat: '' });
  } catch (blad) { komunikat(blad.message, true); } finally { ustaw({ trwa: false }); }
}
async function nowyZestaw(kopia) {
  const ui = await import('./ui.js');
  const nazwa = await ui.zapytajONazwe(tt(kopia ? 'marka.kopiaZestawu' : 'marka.nowyZestawMarki'), tt('marka.nazwaZestawuNp'), kopia ? tt('marka.kopiaNazwy', { nazwa: biezacaMarka().nazwa || 'Marka' }) : tt('marka.nowaMarka'));
  if (!nazwa) return;
  try {
    await zapiszRobocza();
    const id = await dodajZestaw(nazwa, { kopiaZ: kopia ? idZestawuMarki() : null });
    document.dispatchEvent(new CustomEvent('zestaw-marki-wybrany', { detail: id }));
    zaladujRobocza({ szczegoly: true, komunikat: '' });
  } catch (blad) { komunikat(blad.message, true); }
}
async function zmienNazwe() {
  const ui = await import('./ui.js');
  const id = idZestawuMarki();
  const nazwa = await ui.zapytajONazwe(tt('marka.zmienNazweZestawu'), tt('marka.nazwaZestawu'), biezacaMarka().nazwa || '');
  if (!nazwa) return;
  try { await zmienNazweZestawu(id, nazwa); ustaw({ zestawy: listaZestawow() }); } catch (blad) { komunikat(blad.message, true); }
}
async function usunTenZestaw() {
  const ui = await import('./ui.js');
  const nazwa = biezacaMarka().nazwa || 'zestaw';
  if (!await ui.potwierdz(tt('kod.marka.usunacZestaw', { nazwa }), tt('Kolory, czcionki, style i logo tego zestawu znikną z konta. Projekty, które go używały, przejdą na zestaw w użyciu; to, co już jest na ich stronach, zostaje.'), tt('Usuń zestaw'), true)) return;
  try {
    await usunZestaw(idZestawuMarki());
    document.dispatchEvent(new CustomEvent('zestaw-marki-wybrany', { detail: null }));
    zaladujRobocza({ szczegoly: false });
  } catch (blad) { komunikat(blad.message, true); }
}

async function dodajLoga(pliki) {
  for (const plik of pliki) {
    try {
      komunikat(tt('markaOkno.wysylanie', { name: plik.name }));
      const loga = (await dodajLogo(plik, plik.name, await podgladLogo(plik))).loga;
      ustaw({ robocza: { ...robocza(), loga } });
      komunikat('');
    } catch (blad) { komunikat(blad.message, true); }
  }
}

async function zapisz() {
  const dlg = document.getElementById('dlg-marka');
  ustaw({ trwa: true });
  try {
    await zapiszRobocza();
    dlg.close('ok');
    pokazPodsumowanieMarki();
    (await import('./ui.js')).powiadom(tt('marka.zapisano'));
  } catch (blad) {
    komunikat(tt('kod.marka.nieZapisano', { blad: blad.message }), true);
  } finally { ustaw({ trwa: false }); }
}

let dlg = null;
function okno() {
  if (dlg) return dlg;
  dlg = document.getElementById('dlg-marka');
  flushSync(() => zamontuj('marka', dlg, {
    akcje: {
      sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
      stan: () => widok,
      zmien: (f) => { f(robocza()); ustaw({}); },
      kolorZCmyk: hexZCmyk,
      normalizujStyl: (st) => normalizujStylMarki(st),
      dodajKolor: () => {
        robocza().kolory.push({ id: `km${Date.now().toString(36)}`, nazwa: '', kolor: '#1c2541' });
        flushSync(() => ustaw({}));
        dlg.querySelector('#marka-kolory li:last-child input.nazwa')?.focus();
      },
      gotoweStyle: () => {
        for (const [rola] of ROLE_STYLOW) if (!robocza().style.some((st) => st.rola === rola)) robocza().style.push(gotowyStylMarki(rola, robocza()));
        ustaw({});
      },
      wlasnyStyl: () => {
        const m = robocza();
        const st = normalizujStylMarki({ id: `sm${Date.now().toString(36)}`, nazwa: tt('kod.marka.mojStyl', { n: m.style.filter((x) => !x.rola).length + 1 }), czcionka: m.czcionki.tekst || 'Inter', rozmiar: 11, interlinia: 1.35 });
        m.style.push(st);
        flushSync(() => ustaw({ otwartyStyl: st.id }));
        dlg.querySelector('#marka-style li:last-child [data-pole="nazwa"]')?.select();
      },
      otworzStyl: (id) => ustaw({ otwartyStyl: id }),
      dodajLoga,
      usunLogo: async (id) => {
        try { ustaw({ robocza: { ...robocza(), loga: (await usunLogo(id)).loga } }); } catch (e) { komunikat(e.message, true); }
      },
      wybierzZestaw: przejdzNaZestaw,
      nowyZestaw,
      zmienNazwe,
      usunZestaw: usunTenZestaw,
      doListy: () => ustaw({ szczegoly: false }),
      zapisz,
      zamknij: () => dlg.close('nie'),
    },
  }));
  dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
  return dlg;
}

// wskazowka: spokojna uwaga pod zestawem (nie błąd), np. gdy „Zastosuj markę” trafia tu z pustym zestawem.
export async function otworzMarke({ wskazowka = '' } = {}) {
  await wczytajMarke();
  const d = okno();
  // na wąskim ekranie od razu szczegóły bieżącego zestawu, gdy jest jeden; przy kilku – lista
  flushSync(() => zaladujRobocza({ komunikat: wskazowka, blad: false, szczegoly: listaZestawow().length <= 1 }));
  if (!d.open) d.showModal();
}

// Podsumowanie w Ustawieniach konta: próbki kolorów, czcionki, liczba logo. Sekcję „Zestaw marki” rysuje React
// (interfejs/src/ekrany/UstawieniaMarki.tsx) z danych przekazanych do js/konto.js.
export async function pokazPodsumowanieMarki() {
  const m = biezacaMarka();
  const zestawy = listaZestawow();
  const ile = zestawy.length > 1 ? tt('markaOkno.zestawy', { zestawyIle: zestawy.length }) : '';
  const konto = await import('./konto.js');
  konto.ustawPodsumowanie('marka', (markaPusta(m) ? tt('markaOkno.pusty') : tt('markaOkno.podsumowanie', { kolory: m.kolory.length, style: m.style.length, loga: m.loga.length })) + ile);
  konto.ustawMarke({
    pusta: markaPusta(m),
    wUzyciu: zestawy.length > 1 ? (m.nazwa || '') : null,
    zestawy: zestawy.map((z) => z.nazwa),
    kolory: m.kolory.map((k) => ({ kolor: k.kolor, nazwa: k.nazwa || k.kolor })),
    naglowek: m.czcionki.naglowek || '',
    tekst: m.czcionki.tekst || '',
    style: m.style.length,
    loga: m.loga.length,
  });
}

export async function odswiezMarkeWUstawieniach() {
  try { await wczytajMarke(); } catch { /* bez konta – pusto */ }
  pokazPodsumowanieMarki();
}

// Podsumowanie w wierszu listy Ustawień w nowym języku.
document.addEventListener('jezyk', () => { pokazPodsumowanieMarki().catch(() => {}); });
