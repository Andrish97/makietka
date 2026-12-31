// Stan paska podglądu bez edycji (#ekran-podgladu). Pasek rysuje React (interfejs/src/ekrany/PasekPodgladu.tsx);
// tu tylko mały magazyn, który uzupełniają stare moduły: js/podglad.js (nazwa, opis, powiększenie),
// js/app/udostepnione.js (podgląd z linku) i js/app/podglad-ekran.js (Druk / Slajdy komiksu).
// Moduł bez zależności, żeby każdy mógł go zaimportować bez ryzyka kolejności.

let stan = {
  /** Nazwa projektu (napis użytkownika – bez tłumaczenia). */
  tytul: '',
  /** „12 stron · …” – liczba stron i źródło podglądu. */
  opis: '',
  /** Powiększenie podglądu, np. „100%”. */
  zoom: '100%',
  /** Przełącznik Druk / Slajdy komiksu (#460). */
  wersja: { widoczna: false, slajdy: false, zajeta: false },
};
const sluchacze = new Set();

export const stanPaskaPodgladu = () => stan;
export function sluchajPaskaPodgladu(f) {
  sluchacze.add(f);
  return () => sluchacze.delete(f);
}
export function ustawPasekPodgladu(zmiana) {
  stan = { ...stan, ...zmiana };
  sluchacze.forEach((f) => f());
}
