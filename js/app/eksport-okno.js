// Okno „Eksport” (silnik eksportów, krok 1): spis formatów z js/eksport-formaty.js, okno rysuje React
// (interfejs/src/okna/Eksport.tsx). Wybrany format zapamiętany na urządzeniu; wykonanie przez rejestr akcji
// (data-akcja formatu) – te same czynności co z dawnego podmenu „Inne formaty i import”.
import { $ } from '../ui.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';
import { GRUPY_EKSPORTU, FORMATY_EKSPORTU, formatEksportu } from '../eksport-formaty.js';

const dlg = $('#dlg-eksport');
const PAMIEC = 'makietka-eksport-format';
const pamietany = () => { try { return localStorage.getItem(PAMIEC); } catch { return null; } };

const sluchacze = new Set();
let widok = { grupy: GRUPY_EKSPORTU, formaty: FORMATY_EKSPORTU, wybrany: formatEksportu(pamietany())?.id || 'pdf', szczegoly: false };
const ustaw = (zmiany) => { widok = { ...widok, ...zmiany }; for (const f of sluchacze) f(); };

// Czynność formatu przez rejestr akcji – jak kliknięcie przycisku z data-akcja.
function wykonaj(akcja) {
  const b = Object.assign(document.createElement('button'), { hidden: true });
  b.dataset.akcja = akcja;
  document.body.append(b);
  b.click();
  b.remove();
}

flushSync(() => zamontuj('eksport', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    wybierz: (id) => { ustaw({ wybrany: id, szczegoly: true }); try { localStorage.setItem(PAMIEC, id); } catch { /* tryb prywatny */ } },
    doListy: () => ustaw({ szczegoly: false }),
    eksportuj: () => { const id = widok.wybrany; dlg.close(); wykonaj(id); },
    zamknij: () => dlg.close(),
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

// format – od razu ten format (np. 'pdf'); bez – ostatnio wybrany.
export function otworzEksport(format = null) {
  ustaw({ ...(formatEksportu(format) ? { wybrany: format } : {}), szczegoly: Boolean(formatEksportu(format)) });
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[aria-current="true"]')?.focus();
}
