// Okienka w osobnych oknach aplikacji na komputer (desktop/src/okna.cjs). Ustawienia konta, Instrukcja i Kontakt
// otwierają się tam w osobnym oknie systemu z natywnym zamykaniem; w przeglądarce i na telefonie nic się nie zmienia.
// Okno okienka ładuje tę samą aplikację z ?okno=<nazwa> i pokazuje tylko to okienko; gdy okienko się kończy
// (zamknięta instrukcja, wysłany formularz, wylogowanie), zamyka się całe okno.

const most = typeof window !== 'undefined' ? window.makietkaDesktop : null;
const OKIENKA = ['konto', 'instrukcja', 'kontakt'];
const z = most && new URLSearchParams(location.search).get('okno');

/** Nazwa okienka, gdy strona działa w jego osobnym oknie; null w oknie głównym i w przeglądarce. */
export const OKNO = OKIENKA.includes(z) ? z : null;

/** Ekran adresu (trasa.odczytaj().ekran), który należy do okienka. */
export const okienkoEkranu = (ekran) => (OKIENKA.includes(ekran) ? ekran : null);

/**
 * Otwiera okienko w osobnym oknie, jeśli to aplikacja na komputer. Zwraca false, gdy trzeba je pokazać
 * jak dotąd (przeglądarka albo strona jest już w oknie tego okienka).
 */
export function wOsobnymOknie(nazwa, adres) {
  if (!most?.otworzOkno || !OKIENKA.includes(nazwa) || OKNO === nazwa) return false;
  most.otworzOkno(nazwa, adres);
  return true;
}

/** Zamyka okno okienka (w oknie głównym i w przeglądarce nic nie robi). */
export function zamknijOkno() {
  if (OKNO) most?.zamknijOkno?.();
}

/** Okienko w osobnym oknie: zamknięcie jego dialogu zamyka okno. */
export function pilnujZamknieciaOkna() {
  const dialog = { instrukcja: 'dlg-instrukcja', kontakt: 'dlg-kontakt' }[OKNO];
  if (dialog) document.getElementById(dialog)?.addEventListener('close', zamknijOkno);
}
