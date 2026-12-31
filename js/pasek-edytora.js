// Stan górnego paska edytora (#ekran-edytora .pasek-edytora). Pasek rysuje React (interfejs/src/ekrany/PasekEdytora.tsx);
// tu tylko mały magazyn, który uzupełniają stare moduły: js/app/zapis.js (stan zapisu), js/app/panel-strony.js
// (format sekcji, Druk / Slajdy komiksu), js/app/lista-stron.js (liczba wzorców). Pole nazwy projektu jest
// niesterowane – wpisuje i czyta je js/app/zapis.js i js/app/edytor-start.js przez #nazwa-projektu.
// Moduł bez zależności, żeby każdy mógł go zaimportować bez ryzyka kolejności.

let stan = {
  /** Stan zapisu: rodzaj (ok | zapis | offline | blad), ikona i napis; pusty – nic nie pokazuje. */
  zapis: { rodzaj: '', ikona: '', tekst: '' },
  /** Liczba wzorców projektu (licznik przy „Wzorce”). */
  wzorce: 0,
  /** Przycisk formatu: „Główna · A5 · lewa”, wyłączony w trybie wzorca. */
  format: { opis: '', wylaczony: false },
  /** Przełącznik Druk / Slajdy komiksu (#462). */
  wersja: { widoczna: false, slajdy: false },
};
const sluchacze = new Set();

export const stanPaskaEdytora = () => stan;
export function sluchajPaskaEdytora(f) {
  sluchacze.add(f);
  return () => sluchacze.delete(f);
}
export function ustawPasekEdytora(zmiana) {
  stan = { ...stan, ...zmiana };
  sluchacze.forEach((f) => f());
}
