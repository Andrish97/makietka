// Skąd wziąć obraz: z urządzenia albo z obrazów projektu. Pytanie zadaje narzędzie „Obraz” na pasku
// wstawiania i przycisk „Podmień zdjęcie” we właściwościach. Gdy w projekcie nie ma obrazów do wyboru,
// od razu otwiera się wybór pliku.
//
// Wybór pliku z urządzenia musi zacząć się w tym samym kliknięciu (przeglądarki otwierają okno pliku
// tylko w odpowiedzi na działanie użytkownika), dlatego przyciski wołają funkcje od razu, bez czekania.
// Treść okna rysuje React (interfejs/src/okna/ZrodloObrazu.tsx); tu zostaje stan i czynności.

import { $ } from '../ui.js';
import { stan } from './kontekst.js';
import { obrazyProjektu } from '../obrazy-projektu.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-zrodlo-obrazu');
let biezace = null;
let widok = { tytul: '' };
const sluchacze = new Set();
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };
const wybierz = (klucz) => { const b = biezace; biezace = null; dlg.close(); b?.[klucz](); };
const akcje = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => widok,
  zUrzadzenia: () => wybierz('zUrzadzenia'),
  zProjektu: () => wybierz('zProjektu'),
  zamknij: () => dlg.close(),
};
let zamontowane = false;

// tytul: nagłówek okna; zUrzadzenia(): otwiera wybór pliku; zProjektu(): otwiera okno obrazów w trybie wyboru;
// pomin: id obrazu, którego nie liczymy jako „do wyboru” (np. ten, który właśnie podmieniamy).
export function wybierzZrodloObrazu({ tytul, zUrzadzenia, zProjektu, pomin = null }) {
  const inne = obrazyProjektu(stan.projekt).filter(([id]) => id !== pomin);
  if (!inne.length) { zUrzadzenia(); return; }
  biezace = { zUrzadzenia, zProjektu };
  if (!zamontowane) { flushSync(() => zamontuj('zrodloObrazu', dlg, { akcje })); dodajUchwyt(dlg); zamontowane = true; }
  flushSync(() => ustaw({ tytul }));
  dlg.returnValue = '';
  dlg.showModal();
}

dlg.addEventListener('close', () => { biezace = null; });
