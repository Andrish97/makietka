// Menu pod prawym przyciskiem na stronie w edytorze (js/menu-kontekstowe.js) i czynności edytora w rejestrze akcji.
//
// Czynności biorą się z tabeli skrótów (js/skroty.js, pole id): ta sama nazwa, ten sam skrót i to samo działanie
// w menu, w palecie poleceń, pod klawiszem i w podpowiedzi przycisku z tym samym data-akcja.
// Menu zależy od miejsca: element (wytnij, kopiuj, warstwy, grupa, blokada, wygląd, usuń), puste miejsce strony
// (wklej, zaznacz wszystko, wstawianie, widok) albo pisany tekst (schowek, pogrubienie, kursywa, podkreślenie).

import { SKROTY } from '../skroty.js';
import { zarejestrujAkcje } from '../akcje.js';
import { dodajMenuKontekstowe, menuPola, podlaczElement } from '../menu-kontekstowe.js';
import { toZaznaczenie } from '../fabric-ustawienia.js';
import { stan, edytor } from './kontekst.js';
import { t } from '../jezyk.js';

// Krótsze nazwy w menu niż opisy w liście skrótów (opis zostaje w podpowiedzi pozycji).
const NAZWY = {
  cofnij: 'menuKontekstowe.cofnij',
  ponow: 'skroty.ponow',
  wytnij: 'skroty.wytnij',
  kopiuj: 'skroty.kopiuj',
  wklej: 'menuKontekstowe.wklej',
  duplikuj: 'skroty.duplikuj',
  usun: 'skroty.usun',
  znajdz: 'skroty.znajdzIZamien',
  malarz: 'menuKontekstowe.kopiujWyglad',
  'malarz-naloz': 'menuKontekstowe.nalozWyglad',
  'zaznacz-wszystko': 'menuKontekstowe.zaznaczWszystko',
  'dodaj-tekst': 'skroty.tekst',
  'dodaj-prostokat': 'skroty.prostokat',
  'dodaj-elipse': 'skroty.elipsa',
  'dodaj-linie': 'skroty.linia',
  'dodaj-wielokat': 'skroty.wielokat',
  'wstaw-obraz': 'skroty.obrazZDysku',
  prowadnice: 'menuKontekstowe.liniePomocnicze',
  siatka: 'menuKontekstowe.siatka',
  'do-siatki': 'skroty.przyciaganieDoSiatki',
  linijki: 'menuKontekstowe.linijki',
  podglad: 'skroty.podgladBezEdycji',
  skroty: 'menuKontekstowe.skrotyKlawiszowe',
};
const IKONY = {
  cofnij: 'cofnij', ponow: 'ponow', wytnij: 'nozyczki', kopiuj: 'kopiuj', wklej: 'wklej', duplikuj: 'plus', usun: 'kosz',
  znajdz: 'znajdz', malarz: 'malarz', 'malarz-naloz': 'malarz', 'zaznacz-wszystko': 'zaznacz', grupuj: 'grupuj', rozgrupuj: 'rozgrupuj',
  'warstwa-wyzej': 'wyzej', 'warstwa-nizej': 'nizej', 'na-wierzch': 'wyzej', 'na-spod': 'nizej', zablokuj: 'klodka',
  pogrubienie: 'pogrubienie', kursywa: 'kursywa', podkreslenie: 'podkreslenie',
  'dodaj-tekst': 'tekst', 'dodaj-prostokat': 'prostokat', 'dodaj-elipse': 'elipsa', 'dodaj-linie': 'linia', 'dodaj-wielokat': 'wielokat',
  'wstaw-obraz': 'obraz', rysuj: 'rysuj', pioro: 'pioro', powieksz: 'plus', pomniejsz: 'minus', dopasuj: 'dopasuj',
  prowadnice: 'prowadnice', siatka: 'siatka', linijki: 'prowadnice', podglad: 'oko', 'panel-prawy': 'warstwy', ostrzezenia: 'uwaga',
  'nowa-strona': 'strony', skroty: 'pomoc', zapisz: 'chmura',
};

// Puste miejsce strony i szare pole wokół niej.
const MENU_PUSTEGO = [
  { akcja: 'wklej' }, { akcja: 'zaznacz-wszystko' }, '-',
  { akcja: 'dodaj-tekst' }, { akcja: 'dodaj-prostokat' }, { akcja: 'dodaj-elipse' }, { akcja: 'wstaw-obraz' }, '-',
  { akcja: 'prowadnice' }, { akcja: 'siatka' }, { akcja: 'linijki' }, '-',
  { akcja: 'cofnij' }, { akcja: 'ponow' },
];

const wEdytorze = () => document.body.dataset.ekran === 'edytor' && Boolean(stan.projekt) && Boolean(edytor);
const obiekty = () => { const a = edytor?.aktywny; return !a ? [] : (toZaznaczenie(a) ? a.getObjects() : [a]); };

export function zarejestrujAkcjeEdytora(k, { wklej, maDoWklejenia }) {
  const nicZaznaczonego = () => t('menuKontekstowe.nicZaznaczonego');
  for (const s of SKROTY) {
    if (!s.id || !s.akcja) continue;
    zarejestrujAkcje(s.id, {
      nazwa: () => (NAZWY[s.id] ? t(NAZWY[s.id]) : s.opis),
      opis: s.opis,
      ikona: IKONY[s.id] || '',
      widoczna: wEdytorze,
      niebezpieczna: s.id === 'usun',
      wykonaj: () => s.akcja(k, null),
      dostepna: () => {
        if (s.zaznaczenie && !edytor.aktywny) return nicZaznaczonego();
        if (s.tekst && edytor.aktywny?.type !== 'textbox') return t('menuKontekstowe.tylkoDlaTekstu');
        if (s.kiedy && !s.kiedy(k)) return false;
        return true;
      },
      ...(['siatka', 'do-siatki', 'linijki'].includes(s.id) ? { zaznaczona: () => Boolean(k.widok.widok?.()?.[s.id.replace('-', '_')]) } : {}),
      ...(s.id === 'prowadnice' ? { zaznaczona: () => Boolean(edytor.pokazProwadnice) } : {}),
      ...(s.id === 'zablokuj' ? { nazwa: () => (obiekty().length && obiekty().every((o) => o.zablokowany) ? t('menuKontekstowe.odblokuj') : t('menuKontekstowe.zablokuj')) } : {}),
    });
  }
  // Wklejanie z klawiatury obsługuje zdarzenie „paste” (schowek systemu); z menu – element skopiowany w aplikacji.
  zarejestrujAkcje('wklej', {
    nazwa: () => t('menuKontekstowe.wklej'),
    opis: SKROTY.find((s) => s.id === 'wklej')?.opis,
    ikona: 'wklej',
    widoczna: wEdytorze,
    wykonaj: () => wklej(),
    dostepna: () => (maDoWklejenia() ? true : t('menuKontekstowe.nicDoWklejenia')),
  });
}

function celPodWskaznikiem(e) {
  if (!e || e.clientX === undefined) return edytor.aktywny;
  try {
    // Fabric 7 oddaje { target, … }, starsze wersje – sam element.
    const r = edytor.canvas.findTarget(e);
    const o = typeof r?.onSelect === 'function' ? r : r?.target;
    return typeof o?.onSelect === 'function' && o.selectable !== false && o.evented !== false ? o : null;
  } catch { return null; }
}

export function podlaczMenuPlotna() {
  // Fabric zatrzymuje zdarzenie menu na płótnie – podpinamy się bezpośrednio.
  podlaczElement(edytor.canvas.upperCanvasEl);
  dodajMenuKontekstowe('canvas', (el, info) => {
    if (!wEdytorze() || el !== edytor.canvas.upperCanvasEl) return null;
    const akt = edytor.aktywny;
    // Pisany tekst: na dotyku menu zaznaczania ma własne (js/app/tekst-dotyk.js); myszą – schowek i krój.
    if (akt?.isEditing) {
      if (info.zrodlo === 'dotyk') return [];
      const pole = akt.hiddenTextarea;
      const pozycje = pole ? menuPola(pole) : [];
      return { pole, pozycje: [...pozycje, '-', { akcja: 'pogrubienie' }, { akcja: 'kursywa' }, { akcja: 'podkreslenie' }] };
    }
    if (info.zrodlo === 'dotyk' && akt?.type === 'textbox' && akt.containsPoint?.(edytor.canvas.getScenePoint(info.zdarzenie))) return [];
    // Prawy przycisk zaznacza element pod wskaźnikiem (jak w programach graficznych); obok – odznacza.
    if (info.zrodlo !== 'klawiatura') {
      const pod = celPodWskaznikiem(info.zdarzenie);
      const zaznaczone = edytor.canvas.getActiveObjects();
      if (pod && !zaznaczone.includes(pod) && pod !== akt) { edytor.canvas.setActiveObject(pod); edytor.canvas.requestRenderAll(); }
      else if (!pod && akt) { edytor.canvas.discardActiveObject(); edytor.canvas.requestRenderAll(); }
    }
    const zazn = edytor.aktywny;
    if (zazn) {
      const wiele = toZaznaczenie(zazn);
      return [
        { akcja: 'wytnij' }, { akcja: 'kopiuj' }, { akcja: 'wklej' }, { akcja: 'duplikuj' }, '-',
        { akcja: 'na-wierzch' }, { akcja: 'warstwa-wyzej' }, { akcja: 'warstwa-nizej' }, { akcja: 'na-spod' }, '-',
        wiele ? { akcja: 'grupuj' } : null, zazn.type === 'group' ? { akcja: 'rozgrupuj' } : null, { akcja: 'zablokuj' }, '-',
        { akcja: 'malarz' }, { akcja: 'malarz-naloz' }, '-',
        { akcja: 'usun' },
      ].filter(Boolean);
    }
    return MENU_PUSTEGO;
  });
  // Szare pole wokół strony: to samo co puste miejsce strony (bez paska narzędzi i linijek, które mają swoje).
  dodajMenuKontekstowe('.kontener-plotna', (el, info) => {
    if (!wEdytorze() || info.zdarzenie?.target?.closest?.('button, input, select, .pasek-narzedzi, .linijka, [role="toolbar"]')) return null;
    if (info.zrodlo !== 'klawiatura' && edytor.aktywny && !edytor.aktywny.isEditing) { edytor.canvas.discardActiveObject(); edytor.canvas.requestRenderAll(); }
    return MENU_PUSTEGO;
  });
}
