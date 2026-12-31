import { t as tt } from './jezyk.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { wszystkieAkcje, pozycjaAkcji, skrotAkcji } from './akcje.js';
// Paleta poleceń (Ctrl+K / ⌘K, decyzja #103): wyszukiwarka działań aplikacji dla samodzielnej pracy – zamiast
// szukać przycisku w menu wpisujesz kilka liter („pdf”, „dane”, „wzorce”, „obraz”) i Enter.
// Lista powstaje z przycisków z data-akcja widocznych na bieżącym ekranie (także z menu ⋯ i menu konta),
// więc obejmuje to samo, co da się kliknąć, i nic nie trzeba dopisywać przy nowych przyciskach.
// Do tego czynności z rejestru akcji (js/akcje.js), które nie mają teraz przycisku na ekranie (np. „Na wierzch”,
// „Grupuj”) – ze skrótem, jak w menu pod prawym przyciskiem.

const normalizuj = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');

function widoczny(el) {
  if (el.disabled || el.closest('dialog:not([open])') || el.closest('#paleta-polecen')) return false;
  const menu = el.closest('.menu');
  if (menu) {
    const wlasciciel = menu.parentElement;
    return Boolean(wlasciciel && wlasciciel.offsetParent !== null && !wlasciciel.closest('[hidden]'));
  }
  return el.offsetParent !== null;
}

function etykieta(el) {
  const tekst = (el.textContent || '').replace(/\s+/g, ' ').trim();
  return (el.getAttribute('aria-label') || '').trim() || tekst || (el.title || '').split(/[(–.]/)[0].trim();
}

// Polecenia bez przycisku na ekranie (np. „Wstaw kod QR” – #128, potem kategoria Biblioteki):
// { nazwa, opis, wykonaj, dostepne?: () => bool }. Dopisuje je moduł, który umie je wykonać. Nazwa (polski napis)
// i opis (klucz tłumaczenia) tłumaczymy przy otwarciu palety – w bieżącym języku, nie w tym z chwili startu.
const dodatkowe = [];
export function dodajPolecenie(p) { dodatkowe.push(p); }

// Polecenia dostępne teraz: [{ nazwa, opis, el?, wykonaj? }].
export function polecenia() {
  const wynik = [];
  for (const p of dodatkowe) if (!p.dostepne || p.dostepne()) wynik.push({ nazwa: tt(p.nazwa), opis: p.opis ? tt(p.opis) : '', wykonaj: p.wykonaj });
  const byly = new Set();
  const akcjeNaEkranie = new Set();
  for (const el of document.querySelectorAll('button[data-akcja], [role="menuitem"][data-akcja]')) {
    if (!widoczny(el)) continue;
    const nazwa = etykieta(el);
    if (!nazwa || nazwa.length < 2) continue;
    akcjeNaEkranie.add(el.dataset.akcja);
    // ta sama nazwa i opis = to samo polecenie (np. „Powiększ” na pasku i w menu widoku)
    const klucz = `${normalizuj(nazwa)}|${normalizuj(el.title)}`;
    if (byly.has(klucz)) continue;
    byly.add(klucz);
    // opis z dymka, chyba że to tylko nazwa ze skrótem („Tekst (T)”) – skrót i tak stoi obok nazwy
    const opis = el.title && el.title.replace(/\s*\([^)]*\)\s*$/, '') !== nazwa ? el.title : '';
    wynik.push({ nazwa, opis, el, skrot: skrotAkcji(el.dataset.akcja) });
  }
  for (const a of wszystkieAkcje()) {
    if (a.id === 'paleta' || akcjeNaEkranie.has(a.id)) continue;
    const p = pozycjaAkcji(a.id);
    if (!p || p.wylaczone) continue;
    if (wynik.some((x) => normalizuj(x.nazwa) === normalizuj(p.tekst))) continue; // np. skrót Ctrl+= obok przycisku „Powiększ”
    wynik.push({ nazwa: p.tekst, opis: p.opis && p.opis !== p.tekst ? p.opis : '', skrot: p.skrot, wykonaj: p.wykonaj });
  }
  return wynik;
}

function pasuje(p, zapytanie) {
  const z = normalizuj(zapytanie).trim();
  if (!z) return 1;
  const t = normalizuj(`${p.nazwa} ${p.opis}`);
  if (normalizuj(p.nazwa).startsWith(z)) return 3;
  if (t.split(/\s+/).some((s) => s.startsWith(z))) return 2;
  return t.includes(z) ? 1 : 0;
}

// Okno rysuje React (interfejs/src/okna/Paleta.tsx); tu lista, dopasowanie i wykonanie.
const sluchacze = new Set();
let widok = { zapytanie: '', widoczne: [], wybrany: 0, nr: 0 };
let wszystkie = [];
let pasujace = [];
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };

function szukaj(zapytanie) {
  pasujace = wszystkie.map((p) => ({ p, w: pasuje(p, zapytanie) })).filter((x) => x.w > 0)
    .sort((a, b) => b.w - a.w).slice(0, 12).map((x) => x.p);
  ustaw({ zapytanie, wybrany: 0, widoczne: pasujace.map(({ nazwa, opis, skrot }) => ({ nazwa, opis, skrot })) });
}

let okno = null;
function zbuduj() {
  okno = document.getElementById('paleta-polecen');
  flushSync(() => zamontuj('paleta', okno, {
    akcje: {
      sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
      stan: () => widok,
      szukaj,
      wybierz: (wybrany) => ustaw({ wybrany }),
      wykonaj: (i) => {
        const p = pasujace[i];
        if (!p) return;
        okno.close();
        if (p.wykonaj) p.wykonaj(); else p.el.click();
      },
    },
  }));
  okno.addEventListener('click', (e) => { if (e.target === okno) okno.close(); });
}

export function otworzPalete() {
  if (!okno) zbuduj();
  if (okno.open || document.querySelector('dialog[open]')) return;
  wszystkie = polecenia();
  okno.setAttribute('aria-label', tt('paletaPolecen.szukajPolecenia'));
  flushSync(() => { ustaw({ nr: widok.nr + 1 }); szukaj(''); });
  okno.showModal();
  okno.querySelector('.paleta-pole')?.focus();
}

export function wlaczPalete() {
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      otworzPalete();
    }
  });
}
