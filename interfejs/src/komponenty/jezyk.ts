// Język interfejsu w komponentach React. Stara część tłumaczy napisy na stronie sama (js/jezyk.js), ale
// korzenie React mają data-bez-tlumaczenia: napisy dają t(), a po zmianie języka (zdarzenie „jezyk”) komponent
// rysuje się od nowa.
import { useSyncExternalStore } from 'react';

const sluchaj = (f: () => void) => {
  document.addEventListener('jezyk', f);
  return () => document.removeEventListener('jezyk', f);
};
const jezykStrony = () => document.documentElement.lang || 'pl';

/** Bieżący język (pl, en, uk…); komponent, który go używa, odświeża się po zmianie języka. */
export function useJezyk(): string {
  return useSyncExternalStore(sluchaj, jezykStrony, jezykStrony);
}
