// Stan górnych pasków ekranów poza edytorem (logowanie, projekty, Ustawienia) i zachęty do instalacji.
// Paski rysuje React (interfejs/src/ekrany/Paski.tsx); tu tylko mały magazyn, który uzupełniają stare moduły:
// js/aplikacja.js (pełny ekran), js/instalacja.js (instalacja), js/app/logowanie.js (konto), js/app/wspolpraca.js
// (zaproszenia). Moduł bez zależności, żeby każdy mógł go zaimportować bez ryzyka kolejności.

let stan = {
  /** Przycisk pełnego ekranu: czy go pokazać i czy pełny ekran jest włączony. */
  pelnyEkran: { widoczny: false, wlaczony: false },
  /** Czy da się zainstalować aplikację (przycisk „Zainstaluj”). */
  zainstaluj: false,
  /** Czy pokazać kartę zachęty do instalacji nad listą projektów. */
  zacheta: false,
  /** Zalogowany użytkownik (null – bez konta). */
  konto: null,
  /** Liczba zaproszeń do projektów czekających na odpowiedź. */
  zaproszenia: 0,
};
const sluchacze = new Set();

export const stanPaska = () => stan;
export function sluchajPaska(f) {
  sluchacze.add(f);
  return () => sluchacze.delete(f);
}
export function ustawPasek(zmiana) {
  stan = { ...stan, ...zmiana };
  sluchacze.forEach((f) => f());
}
