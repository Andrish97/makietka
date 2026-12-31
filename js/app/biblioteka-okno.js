// Okno „Biblioteka” (decyzje #131A, #134): wyszukiwarka u góry, kategorie jako przyciski, kafelki elementów.
// Kliknięcie wstawia element na środek bieżącej strony; na komputerze kafelek można też przeciągnąć na
// stronę – element staje w miejscu upuszczenia. Na komputerze okno jest panelem obok strony (zostaje otwarte
// do kolejnych wstawień), na telefonie i tablecie – zasłonką, która zamyka się po wstawieniu.

import { $, zapytajOWybor } from '../ui.js';
import { moznaWzor } from '../wzor-wypelnienia.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';
import { kategorieBiblioteki, szukajWBibliotece, elementBiblioteki } from '../biblioteka.js';
import { ustawDomyslneDaneWykresu } from '../biblioteka-elementy.js';
import { edytor, stan } from './kontekst.js';
import { t } from '../jezyk.js';

export const TYP_PRZECIAGANIA = 'application/x-makietka-biblioteka';

const dlg = $('#dlg-biblioteka');
let kategoria = 'ksztalty';
let zapytanie = '';

// Wykres z biblioteki: pierwsza tabela danych – podpisy z pierwszej kolumny, liczby z kolumn z liczbami.
ustawDomyslneDaneWykresu(() => {
  const t = stan.projekt?.tabele?.[0];
  if (!t) return {};
  const liczbowe = t.kolumny.filter((_, k) => t.wiersze.some((w) => /\d/.test(String(w[k] ?? ''))) && t.wiersze.every((w) => /^\s*-?[\d\s.,]*%?\s*$/.test(String(w[k] ?? ''))));
  const etykiety = t.kolumny.find((n) => !liczbowe.includes(n)) || t.kolumny[0];
  return { tabela: t.id, etykiety, wartosci: liczbowe.filter((n) => n !== etykiety).slice(0, 3) };
});

const naKomputerze = () => window.matchMedia('(pointer: fine)').matches && window.innerWidth > 860;

// ---------- Widok (React rysuje go w interfejs/src/okna/Biblioteka.tsx) ----------
const sluchacze = new Set();
let widok = { kategorie: [], kategoria, zapytanie: '', pozycje: [], pusto: '', przeciagalne: false };
function rysuj() {
  const z = zapytanie.trim();
  // Z wpisanym słowem szukamy we wszystkich kategoriach – nie trzeba zgadywać, gdzie leży strzałka.
  const trafione = szukajWBibliotece(z, z ? null : kategoria);
  const pozycje = [];
  // Długie kategorie (#155): nagłówki grup (Podstawowe, Wielokąty…) – tylko przy przeglądaniu kategorii. Ta sama
  // grupa może wrócić niżej (gotowe sekcje w kolejności szablonów), więc klucz zawiera też pierwszy element.
  let grupa = null;
  for (const { kategoria: k, element: e } of trafione) {
    if (!z && e.grupa && e.grupa !== grupa) { grupa = e.grupa; pozycje.push({ typ: 'grupa', klucz: `g:${k.id}:${e.grupa}:${e.id}`, nazwa: e.grupa }); }
    pozycje.push({
      typ: 'element', klucz: `${k.id}|${e.id}`, kategoria: k.id, id: e.id, nazwa: e.nazwa, opis: e.opis || '', podglad: e.podglad, duzy: Boolean(e.duzy),
      wlasny: Boolean(e.akcje?.length), akcje: (e.akcje || []).map((a) => ({ nazwa: a.nazwa, ikona: a.ikona })),
    });
  }
  const k = !z && kategorieBiblioteki().find((x) => x.id === kategoria);
  widok = {
    kategorie: kategorieBiblioteki().map((x) => ({ id: x.id, nazwa: x.nazwa, ikona: x.ikona })),
    kategoria, zapytanie, pozycje, pusto: k?.pusto || '', przeciagalne: naKomputerze(),
  };
  for (const f of sluchacze) f();
}

// Kategoria z danymi z konta (Moje elementy): lista odświeża się przy otwarciu i po każdej zmianie.
export function odswiezBiblioteke() {
  if (!dlg.open) return;
  rysuj();
}

export function otworzBiblioteke(idKategorii = null) {
  if (idKategorii) kategoria = idKategorii;
  zapytanie = '';
  flushSync(rysuj);
  for (const k of kategorieBiblioteki()) k.odswiez?.().then(odswiezBiblioteke).catch(() => {});
  const pole = $('#szukaj-w-bibliotece');
  if (dlg.open) { pole.focus(); return; }
  dlg.classList.toggle('obok-strony', naKomputerze());
  if (naKomputerze()) dlg.show(); else dlg.showModal();
  if (naKomputerze()) pole.focus();
}

// Wstawia element biblioteki (kliknięcie albo upuszczenie na stronę).
export function wstawZBiblioteki(idKategorii, idElementu, punkt = null) {
  const e = elementBiblioteki(idKategorii, idElementu);
  if (!e) return null;
  // Wzór przy zaznaczonym kształcie (#182): wypełnić kształt albo wstawić tło na całą stronę.
  const akt = edytor.aktywny;
  const wzor = idKategorii === 'tla' && /^wzor-/.test(idElementu) ? idElementu.slice(5) : null;
  if (wzor && !punkt && moznaWzor(akt)) {
    return (async () => {
      const wybor = await zapytajOWybor(t('kod.bibliotekaOkno.wzor'), t('kod.bibliotekaOkno.wzorPytanie', { nazwa: e.nazwa.replace(/^Wzór: /, '') }), t('Wypełnij zaznaczony kształt'), t('Wstaw na stronę'));
      if (!wybor) return null;
      if (!naKomputerze()) dlg.close();
      if (wybor === 'nie') return e.wstaw(edytor, punkt);
      edytor.ustawWzor(akt, wzor);
      edytor.zaznacz(akt.id);
      edytor.zatwierdz();
      return akt;
    })();
  }
  const obj = e.wstaw(edytor, punkt);
  if (!naKomputerze()) dlg.close();
  return obj;
}

flushSync(() => zamontuj('biblioteka', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    kategoria: (id) => { kategoria = id; zapytanie = ''; rysuj(); },
    szukaj: (tekst) => { zapytanie = tekst; rysuj(); },
    wstaw: (k, id) => wstawZBiblioteki(k, id),
    akcjaKafla: (k, id, i) => elementBiblioteki(k, id)?.akcje?.[i]?.fn(),
    przeciagnij: (e, k, id) => { e.dataTransfer.setData(TYP_PRZECIAGANIA, `${k}|${id}`); e.dataTransfer.effectAllowed = 'copy'; },
    zamknij: () => dlg.close(),
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.matches(':modal')) { e.preventDefault(); dlg.close(); } });
