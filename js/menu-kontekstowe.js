// Własne menu pod prawym przyciskiem myszy w całej aplikacji – zamiast menu przeglądarki.
//
// Otwiera się: prawym przyciskiem, klawiszem Menu albo Shift+F10 (na elemencie z fokusem) i przytrzymaniem palca
// na ekranie dotykowym. Na telefonie wyjeżdża od dołu jak zasłonka. Shift z prawym przyciskiem daje menu przeglądarki
// (np. podpowiedzi pisowni w polu tekstowym).
//
// Co jest w menu, mówią dostawcy: dodajMenuKontekstowe(selektor, buduj). Wygrywa dostawca najbliższego elementu
// pod wskaźnikiem; buduj(el, info) zwraca listę pozycji, null (nic tu – szukaj wyżej) albo { przycisk } (otwórz
// menu tego przycisku ⋯ w miejscu wskaźnika – lista stron, karty projektów: to samo menu co pod przyciskiem).
// Zamiast listy można oddać { pozycje, pole } – pole tekstowe, do którego wraca fokus i zaznaczenie przed wykonaniem
// (np. ukryte pole pisanego tekstu na stronie). Pusta lista: nic się nie otwiera, menu przeglądarki też nie.
// Element z data-wlasne-przytrzymanie sam obsługuje przytrzymanie palca (np. zaznaczanie kilku obrazów).
// Pozycja: { akcja: 'id' } (z rejestru akcji, js/akcje.js) albo { ikona, tekst, skrot?, opis?, wykonaj,
// wylaczone?, powod?, niebezpieczna?, zaznaczona? }, '-' (kreska).
// Wbudowani dostawcy: pola tekstowe (wytnij, kopiuj, wklej…), linki, elementy list z przyciskiem ⋯ i reszta okna.

import { ikona } from './ikony.js';
import { pozycjaAkcji, skrotAkcji } from './akcje.js';
import { skrotDlaCzlowieka } from './skroty.js';
import { zamknijMenu, powiadom } from './ui.js';
import { t } from './jezyk.js';
import { przytrzymaniePokazujeDymek } from './dymki.js';

const PRZYTRZYMANIE_MS = 550;
const dostawcy = [];
const obsluzone = new WeakSet();
let otwarte = null; // { menu, cel, pole, poprzedniFokus }
let ostatnieOtwarcie = 0;
let ostatniePrzytrzymanie = 0;

// Kod, który sam obsłużył prawy przycisk (np. podpowiedzi pisowni na stronie), oznacza zdarzenie – menu się nie otworzy.
export function oznaczObsluzone(e) { if (e) obsluzone.add(e); }

export function dodajMenuKontekstowe(selektor, buduj) {
  dostawcy.push({ selektor, buduj });
}

export const menuOtwarte = () => Boolean(otwarte);

export function zamknijMenuKontekstowe({ przywrocFokus = false } = {}) {
  if (!otwarte) return;
  const { menu, poprzedniFokus } = otwarte;
  otwarte = null;
  try { if (menu.matches(':popover-open')) menu.hidePopover(); } catch { /* bez popover */ }
  menu.remove();
  if (przywrocFokus && poprzedniFokus?.isConnected) poprzedniFokus.focus({ preventScroll: true });
}

// ---------- Pole tekstowe ----------

export const POLE = 'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="password"], input[type="number"], textarea, [contenteditable=""], [contenteditable="true"]';

function zaznaczenieWPolu(pole) {
  if (pole.isContentEditable) return String(window.getSelection() || '');
  try { return pole.value.slice(pole.selectionStart ?? 0, pole.selectionEnd ?? 0); } catch { return ''; }
}

function zapamietajPole(pole) {
  if (pole.isContentEditable) {
    const s = window.getSelection();
    return { pole, zakres: s.rangeCount ? s.getRangeAt(0).cloneRange() : null };
  }
  try { return { pole, start: pole.selectionStart, koniec: pole.selectionEnd }; } catch { return { pole }; }
}

function przywrocPole(z) {
  if (!z?.pole?.isConnected) return;
  z.pole.focus({ preventScroll: true });
  if (z.zakres) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(z.zakres); }
  else if (z.start != null) { try { z.pole.setSelectionRange(z.start, z.koniec); } catch { /* np. type=number */ } }
}

async function wklejDoPola() {
  const skrot = skrotDlaCzlowieka('Ctrl+V');
  try {
    const tekst = await navigator.clipboard.readText();
    if (tekst) document.execCommand('insertText', false, tekst);
  } catch {
    powiadom(t('menuKontekstowe.wklejKlawiszem', { skrot }));
  }
}

export function menuPola(pole) {
  const tylkoOdczyt = pole.readOnly || pole.disabled || (pole.isContentEditable === false && pole.matches('[contenteditable]'));
  const zaznaczone = zaznaczenieWPolu(pole).length > 0;
  const haslo = pole.type === 'password';
  const brakZaznaczenia = t('menuKontekstowe.najpierwZaznaczTekst');
  const odczyt = t('menuKontekstowe.poleTylkoDoOdczytu');
  const wylacz = (warunek, powod) => (warunek ? { wylaczone: true, powod } : {});
  return [
    { ikona: 'cofnij', tekst: t('menuKontekstowe.cofnij'), skrot: skrotDlaCzlowieka('Ctrl+Z'), wykonaj: () => document.execCommand('undo'), ...wylacz(tylkoOdczyt, odczyt) },
    { ikona: 'ponow', tekst: t('menuKontekstowe.ponow'), skrot: skrotDlaCzlowieka('Ctrl+Shift+Z'), wykonaj: () => document.execCommand('redo'), ...wylacz(tylkoOdczyt, odczyt) },
    '-',
    { ikona: 'nozyczki', tekst: t('menuKontekstowe.wytnij'), skrot: skrotDlaCzlowieka('Ctrl+X'), wykonaj: () => document.execCommand('cut'), ...wylacz(tylkoOdczyt || !zaznaczone || haslo, tylkoOdczyt ? odczyt : brakZaznaczenia) },
    { ikona: 'kopiuj', tekst: t('menuKontekstowe.kopiuj'), skrot: skrotDlaCzlowieka('Ctrl+C'), wykonaj: () => document.execCommand('copy'), ...wylacz(!zaznaczone || haslo, brakZaznaczenia) },
    { ikona: 'wklej', tekst: t('menuKontekstowe.wklej'), skrot: skrotDlaCzlowieka('Ctrl+V'), wykonaj: wklejDoPola, ...wylacz(tylkoOdczyt, odczyt) },
    '-',
    { ikona: 'zaznacz', tekst: t('menuKontekstowe.zaznaczWszystko'), skrot: skrotDlaCzlowieka('Ctrl+A'), wykonaj: () => (pole.isContentEditable ? document.execCommand('selectAll') : pole.select()) },
  ];
}

// ---------- Rysowanie menu ----------

function przycisk(p, zamknij) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', p.zaznaczona === undefined ? 'menuitem' : 'menuitemcheckbox');
  if (p.zaznaczona !== undefined) b.setAttribute('aria-checked', String(p.zaznaczona));
  if (p.akcja) b.dataset.akcjaMenu = p.akcja;
  b.innerHTML = `${p.ikona ? ikona(p.ikona, { rozmiar: 18 }) : '<span class="ikona-pusta" aria-hidden="true"></span>'}<span class="pozycja-tekst"></span>`;
  b.querySelector('.pozycja-tekst').textContent = p.tekst;
  if (p.skrot) { const k = document.createElement('kbd'); k.textContent = p.skrot; b.append(k); }
  if (p.niebezpieczna) b.classList.add('niebezpieczna');
  // Wyłączona pozycja zostaje w kolejności klawiatury i pokazuje podpowiedź z powodem (zwykły „disabled” by ją zgasił).
  if (p.wylaczone) { b.setAttribute('aria-disabled', 'true'); if (p.powod) b.title = p.powod; }
  else if (p.opis && p.opis !== p.tekst) b.title = p.opis;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    if (p.wylaczone) return;
    zamknij(p);
  });
  return b;
}

// Pod wskaźnikiem; gdy brakuje miejsca – nad nim; gdy i tam brakuje – tyle wyżej, ile trzeba.
function przesuniecie(y, wys, okno) {
  if (y + wys <= okno - 8) return y;
  if (y - wys >= 8) return y - wys;
  return Math.max(8, okno - 8 - wys);
}

function ustawPolozenie(menu, x, y) {
  if (document.documentElement.dataset.urzadzenie === 'telefon') { menu.classList.add('menu-kontekstowe-zaslonka'); return; }
  menu.style.left = '0px';
  menu.style.top = '0px';
  const m = menu.getBoundingClientRect();
  const left = x + m.width > window.innerWidth - 8 ? Math.max(8, x - m.width) : x;
  const top = przesuniecie(y, m.height, window.innerHeight);
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}

export function pokazMenuKontekstowe(pozycje, { x = 0, y = 0, cel = null, pole = null } = {}) {
  zamknijMenuKontekstowe();
  zamknijMenu();
  const lista = [];
  for (const p of pozycje) {
    if (p === '-') { if (lista.length && lista.at(-1) !== '-') lista.push('-'); continue; }
    const r = p && p.akcja && !p.tekst ? pozycjaAkcji(p.akcja, p) : p;
    if (r && !r.ukryta) lista.push(r);
  }
  while (lista.at(-1) === '-') lista.pop();
  if (!lista.length) return null;

  const menu = document.createElement('div');
  menu.className = 'menu menu-kontekstowe';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', t('menuKontekstowe.menu'));
  const zapisanePole = pole ? zapamietajPole(pole) : null;
  const zamknij = (p) => {
    zamknijMenuKontekstowe();
    if (zapisanePole) przywrocPole(zapisanePole);
    p.wykonaj?.();
  };
  if (document.documentElement.dataset.urzadzenie === 'telefon') {
    const u = document.createElement('div');
    u.className = 'uchwyt-menu';
    u.setAttribute('aria-hidden', 'true');
    menu.append(u);
  }
  for (const p of lista) menu.append(p === '-' ? document.createElement('hr') : przycisk(p, zamknij));
  // Kliknięcie w menu nie zabiera fokusu polu tekstowemu (zaznaczenie zostaje do wycięcia i skopiowania).
  menu.addEventListener('pointerdown', (e) => { if (zapisanePole) e.preventDefault(); });
  menu.addEventListener('contextmenu', (e) => { e.preventDefault(); oznaczObsluzone(e); });
  menu.addEventListener('keydown', (e) => {
    // Klawisze w menu nie trafiają do skrótów aplikacji (strzałka nie przesuwa zaznaczonego elementu strony).
    e.stopPropagation();
    const przyciski = [...menu.querySelectorAll('button')];
    const i = przyciski.indexOf(document.activeElement);
    const idz = (n) => { e.preventDefault(); przyciski[(n + przyciski.length) % przyciski.length]?.focus(); };
    if (e.key === 'ArrowDown') idz(i + 1);
    else if (e.key === 'ArrowUp') idz(i - 1);
    else if (e.key === 'Home') idz(0);
    else if (e.key === 'End') idz(przyciski.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); zamknijMenuKontekstowe({ przywrocFokus: true }); }
    else if (e.key === 'Tab') { e.preventDefault(); zamknijMenuKontekstowe({ przywrocFokus: true }); }
  });

  // Warstwa nad wszystkim (popover). Przy elemencie w otwartym oknie menu musi być w tym oknie – poza nim okno
  // modalne robi resztę strony nieczynną, także popover.
  const wPopover = typeof menu.showPopover === 'function';
  if (wPopover) menu.popover = 'manual';
  (cel?.closest?.('dialog[open]') || document.body).append(menu);
  if (wPopover) menu.showPopover();
  ustawPolozenie(menu, x, y);
  otwarte = { menu, cel, pole, poprzedniFokus: pole || (document.activeElement !== document.body ? document.activeElement : null) };
  ostatnieOtwarcie = Date.now();
  if (!pole) (menu.querySelector('button:not([aria-disabled])') || menu.querySelector('button'))?.focus({ preventScroll: true });
  return menu;
}

// ---------- Menu przycisku ⋯ w miejscu wskaźnika ----------

// Menu aplikacji (.menu) otwarte przyciskiem ⋯ przestawione do miejsca wskaźnika; po zamknięciu wraca na swoje miejsce.
function otworzMenuPrzycisku(przyciskMenu, x, y) {
  przyciskMenu.click();
  const menu = [...document.querySelectorAll('.menu:not([hidden]):not(.menu-kontekstowe)')].find((m) => m.offsetParent !== null || getComputedStyle(m).position === 'fixed');
  if (!menu) return;
  const styl = menu.getAttribute('style');
  Object.assign(menu.style, { position: 'fixed', right: 'auto', bottom: 'auto', translate: 'none', left: '0px', top: '0px' });
  const m = menu.getBoundingClientRect();
  menu.style.left = `${Math.round(x + m.width > window.innerWidth - 8 ? Math.max(8, x - m.width) : x)}px`;
  menu.style.top = `${Math.round(przesuniecie(y, m.height, window.innerHeight))}px`;
  menu.querySelector('button:not(:disabled), [role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  const przywroc = () => {
    if (styl === null) menu.removeAttribute('style'); else menu.setAttribute('style', styl);
  };
  if (menu.classList.contains('menu-przycisku')) return; // menu budowane za każdym razem – i tak zniknie
  const obs = new MutationObserver(() => { if (menu.hidden || !menu.isConnected) { obs.disconnect(); przywroc(); } });
  obs.observe(menu, { attributes: true, attributeFilter: ['hidden'] });
}

// ---------- Wybór dostawcy ----------

function glebokosc(el) { let n = 0; for (let x = el; x; x = x.parentElement) n += 1; return n; }

function zbudujDla(cel, info) {
  const kandydaci = [];
  dostawcy.forEach((d, i) => {
    const el = cel.closest?.(d.selektor);
    if (el) kandydaci.push({ d, el, g: glebokosc(el), i });
  });
  kandydaci.sort((a, b) => b.g - a.g || b.i - a.i);
  for (const { d, el } of kandydaci) {
    const wynik = d.buduj(el, info);
    if (wynik) return { wynik, el };
  }
  return null;
}

// info: { x, y, zrodlo: 'mysz' | 'dotyk' | 'klawiatura', zdarzenie }
export function otworzDla(cel, info) {
  if (!(cel instanceof Element)) return false;
  if (cel.closest('.menu-kontekstowe')) return true;
  const z = zbudujDla(cel, info);
  if (!z) return false;
  if (z.wynik.przycisk) { otworzMenuPrzycisku(z.wynik.przycisk, info.x, info.y); ostatnieOtwarcie = Date.now(); return true; }
  if (z.wynik.pozycje) { pokazMenuKontekstowe(z.wynik.pozycje, { x: info.x, y: info.y, cel, pole: z.wynik.pole || null }); return true; }
  const pole = cel.closest(POLE);
  pokazMenuKontekstowe(z.wynik, { x: info.x, y: info.y, cel, pole: pole && z.el === pole ? pole : null });
  return true;
}

function polozenieZFokusu(el) {
  const r = (el && el !== document.body ? el : document.documentElement).getBoundingClientRect();
  return { x: Math.round(Math.min(r.left + 12, window.innerWidth - 20)), y: Math.round(Math.min(r.bottom, window.innerHeight - 20)) };
}

// ---------- Wbudowani dostawcy ----------

function wbudowani() {
  // Reszta okna: wyszukiwarka poleceń, instrukcja, pełny ekran (i to, co dopisze ekran, np. skróty w edytorze).
  dodajMenuKontekstowe('body', () => [{ akcja: 'paleta' }, { akcja: 'skroty' }, { akcja: 'instrukcja' }, '-', { akcja: 'pelny-ekran' }]);
  // Element listy z przyciskiem ⋯ (strona, sekcja, wzorzec, karta projektu): to samo menu co pod przyciskiem.
  dodajMenuKontekstowe('li, tr, [role="listitem"], [role="row"], .karta', (el) => {
    const b = [...el.querySelectorAll('[aria-haspopup="menu"]')].find((x) => x.closest('li, tr, [role="listitem"], [role="row"], .karta') === el && !x.disabled);
    return b ? { przycisk: b } : null;
  });
  // Link: otwórz, otwórz w nowej karcie, kopiuj adres.
  dodajMenuKontekstowe('a[href]', (a) => {
    const href = a.getAttribute('href') || '';
    if (!href || href === '#' || href.startsWith('javascript:')) return null;
    const adres = a.href;
    return [
      { ikona: 'link', tekst: t('menuKontekstowe.otworzLink'), wykonaj: () => a.click() },
      { ikona: 'dalej', tekst: t('menuKontekstowe.otworzWNowejKarcie'), wykonaj: () => window.open(adres, '_blank', 'noopener') },
      '-',
      { ikona: 'kopiuj', tekst: t('menuKontekstowe.kopiujAdres'), wykonaj: () => navigator.clipboard?.writeText(adres).then(() => powiadom(t('menuKontekstowe.skopiowanoAdres')), () => powiadom(t('menuKontekstowe.nieUdaloSieSkopiowac'), true)) },
    ];
  });
  dodajMenuKontekstowe(POLE, (pole) => menuPola(pole));
}

// ---------- Włączenie ----------

// Zdarzenie menu (prawy przycisk, Android: przytrzymanie). Element, który zatrzymuje zdarzenie u siebie (płótno
// strony robi to w Fabric), podpina się sam: podlaczElement(el).
export function obsluzZdarzenieMenu(e) {
  if (obsluzone.has(e)) return;
  if (e.shiftKey && e.button === 2) return; // Shift + prawy przycisk: menu przeglądarki
  // Przytrzymanie palca już otworzyło menu (Android wysyła jeszcze swoje zdarzenie).
  if (Date.now() - ostatniePrzytrzymanie < 800) { e.preventDefault(); return; }
  const dotyk = e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents;
  const klawiatura = !dotyk && e.button !== 2 && !e.clientX && !e.clientY;
  const cel = klawiatura ? (document.activeElement || e.target) : e.target;
  const { x, y } = klawiatura ? polozenieZFokusu(cel) : { x: e.clientX, y: e.clientY };
  e.preventDefault();
  otworzDla(cel, { x, y, zrodlo: dotyk ? 'dotyk' : (klawiatura ? 'klawiatura' : 'mysz'), zdarzenie: e });
}

// Dla elementu, który sam zatrzymuje zdarzenie menu: decyzja zapada po innych obsługach na tym elemencie
// (np. podpowiedzi pisowni), które mogły je oznaczyć jako obsłużone.
export function podlaczElement(el) {
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); setTimeout(() => obsluzZdarzenieMenu(e)); });
}

export function wlaczMenuKontekstowe() {
  wbudowani();

  document.addEventListener('contextmenu', obsluzZdarzenieMenu);

  // Klawisz Menu i Shift+F10 tak samo w każdej przeglądarce (Safari nie wysyła wtedy zdarzenia menu).
  document.addEventListener('keydown', (e) => {
    if (!(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
    e.preventDefault();
    const cel = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
    const { x, y } = polozenieZFokusu(cel);
    otworzDla(cel, { x, y, zrodlo: 'klawiatura', zdarzenie: e });
  });

  // Przytrzymanie palca (iPhone i iPad nie wysyłają zdarzenia menu).
  let zegar = null;
  let start = null;
  let poPrzytrzymaniu = 0;
  const przerwij = () => { clearTimeout(zegar); zegar = null; start = null; };
  document.addEventListener('pointerdown', (e) => {
    przerwij();
    if (e.pointerType !== 'touch' || e.target.closest?.('.menu-kontekstowe, input, textarea, select, [contenteditable], [data-wlasne-przytrzymanie]')) return;
    if (przytrzymaniePokazujeDymek(e.target)) return; // przycisk paska: przytrzymanie pokazuje jego podpowiedź (dymki.js)
    start = { x: e.clientX, y: e.clientY, cel: e.target, e, czas: Date.now() };
    zegar = setTimeout(() => {
      const s = start;
      przerwij();
      // Miniatura mogła się w tym czasie przerysować (zaślepka → obraz): wtedy element spod palca.
      if (s && !s.cel?.isConnected) s.cel = document.elementFromPoint(s.x, s.y);
      // Android sam wysyła zdarzenie menu po przytrzymaniu – gdy już coś otworzyło, nic nie robimy.
      if (!s?.cel?.isConnected || ostatnieOtwarcie >= s.czas) return;
      const otwartoPrzed = ostatnieOtwarcie;
      if (otworzDla(s.cel, { x: s.x, y: s.y, zrodlo: 'dotyk', zdarzenie: s.e }) && ostatnieOtwarcie !== otwartoPrzed) {
        poPrzytrzymaniu = Date.now();
        ostatniePrzytrzymanie = poPrzytrzymaniu;
        navigator.vibrate?.(10);
      }
    }, PRZYTRZYMANIE_MS);
  }, true);
  document.addEventListener('pointermove', (e) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) przerwij(); }, true);
  document.addEventListener('pointerup', przerwij, true);
  document.addEventListener('pointercancel', przerwij, true);
  // Puszczenie palca po przytrzymaniu nie „klika” elementu pod spodem.
  document.addEventListener('click', (e) => {
    if (Date.now() - poPrzytrzymaniu < 600 && !e.target.closest?.('.menu-kontekstowe')) { e.preventDefault(); e.stopPropagation(); poPrzytrzymaniu = 0; }
  }, true);

  // Zamykanie: klik obok, przewinięcie, zmiana rozmiaru okna, wyjście z okna.
  document.addEventListener('pointerdown', (e) => { if (otwarte && !e.target.closest?.('.menu-kontekstowe')) zamknijMenuKontekstowe(); }, true);
  // Przewinięcie zaraz po otwarciu to zwykle fokus pola przesuwający panel do widoku – menu zostaje.
  document.addEventListener('scroll', (e) => { if (otwarte && !otwarte.menu.contains(e.target) && Date.now() - ostatnieOtwarcie > 300) zamknijMenuKontekstowe(); }, true);
  window.addEventListener('resize', () => zamknijMenuKontekstowe());
  window.addEventListener('blur', () => zamknijMenuKontekstowe());
}

export { skrotAkcji };
