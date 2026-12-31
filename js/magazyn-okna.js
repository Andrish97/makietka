// Mały magazyn stanu okna rysowanego przez React (wzorzec z interfejs/src/okna): stary moduł trzyma stan i czynności,
// React tylko rysuje. sluchaj/stan idą do useSyncExternalStore, ustaw zmienia stan i budzi okno.
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

export function magazyn(poczatek) {
  const sluchacze = new Set();
  let stan = poczatek;
  return {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => stan,
    ustaw: (z) => { stan = { ...stan, ...z }; for (const f of sluchacze) f(); },
  };
}

// Okno <dialog id> z wyspą Reacta: montowane raz (przy pierwszym otwarciu). Gdy okna nie ma w index.html, powstaje
// tu – z data-bez-tlumaczenia (napisy daje t() w komponencie) i nagłówkiem <h2 id="<id bez dlg->-tytul">.
export function oknoWyspy(id, wyspa, akcje, { klasa = '' } = {}) {
  let dlg = document.getElementById(id);
  if (dlg?.dataset.wyspa === wyspa) return dlg;
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = id; document.body.append(dlg); }
  if (klasa) dlg.className = klasa;
  dlg.dataset.wyspa = wyspa;
  dlg.setAttribute('data-bez-tlumaczenia', '');
  dlg.setAttribute('aria-labelledby', `${id.replace(/^dlg-/, '')}-tytul`);
  flushSync(() => zamontuj(wyspa, dlg, { akcje }));
  dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
  return dlg;
}
export { flushSync };
