// Strażnik rozmiaru okna: ekran, który potrzebuje minimum miejsca, przy za małym oknie pokazuje planszę
// (#blokada-ekranu) zamiast rozjechanego układu, a ekran pod nią jest nieaktywny (inert – skróty i Tab nie
// trafiają do ukrytego edytora). Reaguje na zmianę rozmiaru, obrót, powiększenie i zmianę ekranu.
//
// Zasady są w tabeli ZASADY (ekran → najmniejsze okno). Ekran spoza tabeli działa w każdym oknie – lista
// projektów, logowanie, konto i udostępniony podgląd działają też na telefonie, w obu ułożeniach.
// Progi są ostrożne: plansza nie odbiera niczego, co działa dziś. Węższy podział „tylko na komputerze”
// to osobna decyzja (plan).
//
// Kolejność decyzji (stanOkna):
//   1. klawiatura ekranowa obniża okno, ale to nie jest za małe okno – wysokości wtedy nie sprawdzamy;
//   2. ekran dotykowy mniejszy niż próg – „za mały ekran” (nie pomoże ani obrót, ani powiększenie);
//   3. za wąskie okno – obrót, gdy pomoże (dotyk, okno na cały ekran, w poziomie się zmieści), inaczej „za wąskie okno”;
//   4. za niskie okno – obrót, gdy pomoże (dotyk, okno na cały ekran, w pionie się zmieści), inaczej
//      „za mało miejsca na wysokość”.
// Komputer nigdy nie dostaje prośby o obrót.

import { urzadzenie } from './urzadzenie.js';
import { t } from './jezyk.js';

export const ZASADY = {
  // Edytor jest ułożony do pionu; od 480 px wysokości mieszczą się pasek, strona i dolne zakładki
  // (ten sam próg co dawna plansza w CSS). 280 px szerokości – złożony telefon z dwoma ekranami.
  edytor: { minSzer: 280, minWys: 480 },
};

/**
 * Stan okna dla zasady. p: { dotyk, szer, wys, krotszyBok, dluzszyBok, klawiatura }.
 * Wynik: 'ok' | 'obroc' | 'ekran' | 'waskie' | 'niskie'.
 */
export function stanOkna(p, { minSzer = 0, minWys = 0 } = {}) {
  const klawiatura = p.klawiatura > 0;
  const wymagaWys = minWys > 0 && !klawiatura;
  // Ekran, którego żadne ułożenie nie pomieści (oba progi naraz w jednym z dwóch ułożeń).
  const pionOk = p.krotszyBok >= minSzer && (!wymagaWys || p.dluzszyBok >= minWys);
  const poziomOk = p.dluzszyBok >= minSzer && (!wymagaWys || p.krotszyBok >= minWys);
  // Tylko urządzenie dotykowe: na komputerze okno da się powiększyć (a zgłoszony ekran bywa oknem przeglądarki).
  if (p.dotyk && !pionOk && !poziomOk) return 'ekran';
  const pion = p.szer < p.wys;
  // Obrót pomaga tylko oknu na cały ekran. Okno widoku podzielonego (tablet) po obrocie nadal byłoby za małe –
  // wtedy „za wąskie” / „za niskie”. Wysokość z zapasem na pasek adresu i kart przeglądarki.
  const pelnaSzer = p.szer >= p.krotszyBok * 0.85;
  const pelnaWys = p.wys >= p.krotszyBok * 0.6;
  if (p.szer < minSzer) return p.dotyk && pion && pelnaSzer && poziomOk ? 'obroc' : 'waskie';
  if (wymagaWys && p.wys < minWys) return p.dotyk && !pion && pelnaWys && pionOk ? 'obroc' : 'niskie';
  return 'ok';
}

const TEKSTY = {
  obroc: ['blokadaEkranu.obrocUrzadzenie', 'blokadaEkranu.obrocOpis'],
  ekran: ['blokadaEkranu.zaMalyEkran', 'blokadaEkranu.zaMalyEkranOpis'],
  waskie: ['blokadaEkranu.zaWaskieOkno', 'blokadaEkranu.zaWaskieOknoOpis'],
  niskie: ['blokadaEkranu.zaMaloMiejscaNa', 'blokadaEkranu.zaMaloMiejscaOpis'],
};

// Ekran → element, który plansza przykrywa (dostaje inert).
const ELEMENTY = { edytor: 'ekran-edytora' };

function profil() {
  const u = urzadzenie();
  const sw = window.screen?.width || window.innerWidth;
  const sh = window.screen?.height || window.innerHeight;
  return { dotyk: u.dotyk, szer: window.innerWidth, wys: window.innerHeight, krotszyBok: Math.min(sw, sh), dluzszyBok: Math.max(sw, sh), klawiatura: u.klawiatura };
}

let ostatni = null; // `${ekran}:${stan}`
export function sprawdzOkno() {
  const ekran = document.body?.dataset.ekran || '';
  const zasada = ZASADY[ekran];
  const stan = zasada ? stanOkna(profil(), zasada) : 'ok';
  const klucz = `${ekran}:${stan}`;
  if (klucz === ostatni) return stan;
  ostatni = klucz;
  const plansza = document.getElementById('blokada-ekranu');
  if (!plansza) return stan;
  if (stan === 'ok') delete document.body.dataset.blokada;
  else {
    const [tytul, opis] = TEKSTY[stan];
    const h = plansza.querySelector('h2');
    const p = plansza.querySelector('p');
    h.setAttribute('data-i18n', tytul); h.textContent = t(tytul);
    p.setAttribute('data-i18n', opis); p.textContent = t(opis);
    document.body.dataset.blokada = stan;
  }
  for (const [e, id] of Object.entries(ELEMENTY)) document.getElementById(id)?.toggleAttribute('inert', stan !== 'ok' && e === ekran);
  return stan;
}

let czeka = false;
const pozniej = () => { if (czeka) return; czeka = true; requestAnimationFrame(() => { czeka = false; sprawdzOkno(); }); };

export function wlaczStraznikaOkna() {
  document.addEventListener('urzadzenie', pozniej);
  window.addEventListener('resize', pozniej);
  window.visualViewport?.addEventListener('resize', pozniej);
  // Zmiana ekranu (pokazEkran ustawia data-ekran na <body>).
  new MutationObserver(pozniej).observe(document.body, { attributes: true, attributeFilter: ['data-ekran'] });
  sprawdzOkno();
}
