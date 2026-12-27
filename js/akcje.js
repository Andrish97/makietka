// Rejestr akcji: jedna czynność = jedna nazwa (id), z której biorą przycisk, pozycja menu pod prawym przyciskiem,
// paleta poleceń (Ctrl+K), skrót klawiszowy i podpowiedź. Dzięki temu ta sama czynność wszędzie nazywa się tak samo,
// ma ten sam skrót i działa tak samo – a każda czynność z klawiatury ma swój przycisk albo pozycję menu.
//
// id jest takie samo jak data-akcja przycisku i id wiersza w tabeli skrótów (js/skroty.js).
// Akcja: { nazwa, opis?, ikona?, skrot?, wykonaj, dostepna?, niebezpieczna?, zaznaczona?, paleta? }
//   nazwa, opis       – napis albo funkcja zwracająca napis (żeby zmiana języka działała bez przeładowania);
//   skrot             – tylko gdy skrótu nie ma w tabeli skrótów (np. Ctrl+K palety);
//   dostepna()        – true, false albo napis z powodem, dla którego teraz nie działa (pokazuje się w podpowiedzi);
//   widoczna()        – false: czynności nie ma w tym miejscu (np. skróty edytora na liście projektów);
//   zaznaczona()      – dla przełączników (siatka, linijki…): pozycja menu dostaje znaczek;
//   paleta            – czynność bez przycisku na ekranie trafia też do palety poleceń.

import { skrotCzynnosci, skrotDlaCzlowieka } from './skroty.js';

const rejestr = new Map();
const wartosc = (v) => (typeof v === 'function' ? v() : v);

export function zarejestrujAkcje(id, akcja) {
  rejestr.set(id, { id, ...akcja });
}

export function zarejestrujAkcjeWiele(lista) {
  for (const [id, a] of Object.entries(lista)) zarejestrujAkcje(id, a);
}

export const akcja = (id) => rejestr.get(id) || null;
export const nazwaAkcji = (id) => wartosc(rejestr.get(id)?.nazwa) || '';
export const wszystkieAkcje = () => [...rejestr.values()];

// Skrót czynności do pokazania (podpowiedź, menu, paleta): z rejestru albo z tabeli skrótów.
export function skrotAkcji(id) {
  const a = rejestr.get(id);
  if (a?.skrot) return skrotDlaCzlowieka(a.skrot);
  return skrotCzynnosci(id);
}

// Stan czynności teraz: { dziala, powod }.
export function stanAkcji(id) {
  const a = rejestr.get(id);
  if (!a) return { dziala: false, powod: '' };
  const d = a.dostepna ? a.dostepna() : true;
  return { dziala: d === true, powod: typeof d === 'string' ? d : '' };
}

export function wykonajAkcje(id, ...arg) {
  const a = rejestr.get(id);
  if (!a || !stanAkcji(id).dziala) return false;
  a.wykonaj(...arg);
  return true;
}

// Pozycja menu (js/menu-kontekstowe.js) z czynności rejestru; nadpisz – np. inna nazwa w tym miejscu.
export function pozycjaAkcji(id, nadpisz = {}) {
  const a = rejestr.get(id);
  if (!a || (a.widoczna && !a.widoczna())) return null;
  const { dziala, powod } = stanAkcji(id);
  return {
    akcja: id,
    ikona: wartosc(a.ikona) || '',
    tekst: wartosc(a.nazwa),
    opis: wartosc(a.opis) || '',
    skrot: skrotAkcji(id),
    wykonaj: (...arg) => a.wykonaj(...arg),
    wylaczone: !dziala,
    powod,
    niebezpieczna: Boolean(a.niebezpieczna),
    zaznaczona: a.zaznaczona ? Boolean(a.zaznaczona()) : undefined,
    ...nadpisz,
  };
}
