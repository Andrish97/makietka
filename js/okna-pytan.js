// Krótkie pytania w React (interfejs/src/okna/Pytania.tsx), <dialog> zostaje w index.html:
// „Obraz o tej nazwie już jest” (wgrywanie obrazów) i „Dozwolone wartości” kolumny (okno danych).
// Moduł trzyma stan okna (mały magazyn), React tylko rysuje; odpowiedź to returnValue przycisku.
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';
import { zglosOknaPytan } from './ui.js';

function magazyn(nazwa, selektor, poczatek, czynnosci) {
  let widok = poczatek;
  const sluchacze = new Set();
  let dlg = null;
  const ustaw = (zmiana) => { widok = { ...widok, ...zmiana }; flushSync(() => { for (const f of sluchacze) f(); }); };
  return {
    stan: () => widok,
    ustaw,
    okno() {
      if (dlg) return dlg;
      dlg = document.querySelector(selektor);
      const akcje = { sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); }, stan: () => widok, ...czynnosci(ustaw) };
      flushSync(() => zamontuj(nazwa, dlg, { akcje }));
      dodajUchwyt(dlg);
      return dlg;
    },
  };
}

const duplikat = magazyn('obraz-duplikat', '#dlg-obraz-duplikat',
  { opis: '', stary: '', nowy: '', nowaNazwa: '', wszystkie: false, pokazWszystkie: false },
  (ustaw) => ({ ustawWszystkie: (wszystkie) => ustaw({ wszystkie }) }));

// Pytanie o plik, którego nazwa już jest w projekcie. Zwraca { wybor: 'zastap'|'oba'|'pomin', dlaWszystkich }.
export function zapytajODuplikatObrazu({ opis, stary, nowy, nowaNazwa, zostalo }) {
  const dlg = duplikat.okno();
  duplikat.ustaw({ opis, stary, nowy, nowaNazwa, wszystkie: false, pokazWszystkie: zostalo > 0 });
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((ok) => dlg.addEventListener('close', () => {
    ok({ wybor: ['zastap', 'oba'].includes(dlg.returnValue) ? dlg.returnValue : 'pomin', dlaWszystkich: duplikat.stan().wszystkie });
    duplikat.ustaw({ stary: '', nowy: '' });
  }, { once: true }));
}

const listaKolumny = magazyn('lista-kolumny', '#dlg-lista-kolumny',
  { tytul: '', wartosci: '', moznaUsunac: false, fokus: 0 },
  (ustaw) => ({ ustawWartosci: (wartosci) => ustaw({ wartosci }) }));

// Lista dozwolonych wartości kolumny: zwraca listę wartości, [] (usuń listę) albo null (anulowano).
export function zapytajOListeKolumny(tytul, wartosci) {
  const dlg = listaKolumny.okno();
  dlg.returnValue = '';
  dlg.showModal();
  listaKolumny.ustaw({ tytul, wartosci: wartosci.join('\n'), moznaUsunac: wartosci.length > 0, fokus: listaKolumny.stan().fokus + 1 });
  return new Promise((ok) => dlg.addEventListener('close', () => {
    if (dlg.returnValue === 'usun') ok([]);
    else if (dlg.returnValue === 'tak') ok([...new Set(listaKolumny.stan().wartosci.split(/[;\n]/).map((v) => v.trim()).filter(Boolean))]);
    else ok(null);
  }, { once: true }));
}

const potwierdzenie = magazyn('potwierdzenie', '#dlg-potwierdz',
  { tytul: '', tresc: '', tak: '', nie: '', niebezpieczne: false }, () => ({}));

// Wspólne potwierdzenie (js/ui.js). Zwraca returnValue: 'tak' | 'nie' | '' (Esc, uchwyt, tło).
export function zapytajPotwierdzenie({ tytul, tresc, tak = '', nie = '', niebezpieczne = false }) {
  const dlg = potwierdzenie.okno();
  potwierdzenie.ustaw({ tytul, tresc, tak, nie, niebezpieczne });
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((ok) => dlg.addEventListener('close', () => ok(dlg.returnValue), { once: true }));
}

const nazwa = magazyn('nazwa', '#dlg-nazwa', { tytul: '', etykieta: '', wartosc: '', nr: 0 }, () => ({}));

// Pytanie o nazwę (js/ui.js): przycięta nazwa albo null (anulowano, puste pole).
export function zapytajNazwe(tytul, etykieta, wartosc = '') {
  const dlg = nazwa.okno();
  dlg.returnValue = '';
  dlg.showModal();
  nazwa.ustaw({ tytul, etykieta, wartosc: wartosc ?? '', nr: nazwa.stan().nr + 1 });
  return new Promise((ok) => dlg.addEventListener('close', () => {
    const v = (dlg.querySelector('input[name="wartosc"]')?.value ?? '').trim();
    ok(dlg.returnValue === 'tak' && v ? v : null);
  }, { once: true }));
}

// ui.js (potwierdz, zapytajOWybor, zapytajONazwe) otwiera okna od razu, bez czekania na import().
zglosOknaPytan({ zapytajPotwierdzenie, zapytajNazwe });
