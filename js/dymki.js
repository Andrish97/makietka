// Własne dymki z podpowiedzią zamiast systemowych (atrybut „title”).
//
// W HTML i w kodzie podpowiedź nadal siedzi w atrybucie „title” – to jedyne źródło tekstu, więc
// kod, który go zmienia (np. przycisk pełnego ekranu), działa bez zmian. Gdy dymek się pokazuje,
// „title” chwilowo przechodzi do „data-dymek” (inaczej przeglądarka pokazałaby też swój),
// a po schowaniu wraca. Dymek:
// - przy myszy pokazuje się po 400 ms, przy przejściu klawiszem Tab – od razu;
// - znika przy wyjściu, kliknięciu, Esc i przewijaniu;
// - stoi pod elementem (albo nad nim, gdy brakuje miejsca), więc nie zasłania wskaźnika;
// - na ekranie dotykowym stuknięcie to zwykłe kliknięcie; przytrzymanie przycisku na pasku (pół sekundy) pokazuje dymek
//   zamiast kliknięcia – na telefonie nie ma najechania, a przyciski pasków to często same ikony (przegląd 1.01.2027).
//
// Trzy odmiany, zawsze w tym samym wyglądzie (katalog komponentów):
// - sama nazwa                      – „Pełny ekran”;
// - nazwa ze skrótem                – „Cofnij  [Ctrl+Z]”;
// - nazwa z opisem (i skrótem)      – „Podgląd  [Shift+W]” + linia „Podgląd całego projektu bez edycji”;
//   tak samo powód, dla którego czynność teraz nie działa (wyłączona pozycja menu, data-powod).
// Nazwa to aria-label albo napis przycisku, opis – reszta „title”. Skrót bierze się z rejestru akcji (data-akcja,
// js/akcje.js – ten sam co w menu i w tabeli skrótów); skrót dopisany w nawiasie na końcu „title” – „(Ctrl+Z)” –
// nie powtarza się w opisie.

import { skrotAkcji } from './akcje.js';
import { skrotDlaCzlowieka } from './skroty.js';

const OPOZNIENIE = 400;
let dymek = null; // element dymku
let cel = null; // element, którego dotyczy pokazany albo czekający dymek
let zegar = null;
let pokazany = false;
let obserwator = null;
let zDotyku = false; // dymek pokazany przytrzymaniem palca – znika sam, nie przy „wyjściu” wskaźnika

function element() {
  if (!dymek) {
    dymek = document.createElement('div');
    dymek.className = 'dymek';
    dymek.id = 'dymek';
    dymek.setAttribute('role', 'tooltip');
  }
  return dymek;
}

const tekstCelu = (el) => el.getAttribute('title') || el.dataset.dymek || '';

const KLAWISZ = String.raw`(?:(?:Ctrl|Shift|Alt|Cmd|Option|⌘|⌥|⇧)\s*\+\s*)*(?:F\d{1,2}|Delete|Backspace|Esc|Enter|Tab|Spacja|Space|PgUp|PgDn|Home|End|[A-Z0-9?\[\].,'=+−←→↑↓-])`;
const SKROT_NA_KONCU = new RegExp(String.raw`\s*\((${KLAWISZ}(?:\s*(?:/|,)\s*${KLAWISZ})*)\)\s*$`);
const INTERAKTYWNY = 'button, a, summary, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="tab"]';
const wielka = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

// Treść podpowiedzi: { nazwa, skrot, opis }. Eksport do testów i katalogu komponentów.
export function rozbierzPodpowiedz(el, tekst = tekstCelu(el)) {
  let tresc = String(tekst || '').trim();
  let skrot = '';
  const m = SKROT_NA_KONCU.exec(tresc);
  if (m) { skrot = m[1].replace(/\s*\+\s*/g, '+'); tresc = tresc.slice(0, m.index).trim(); }
  skrot = (el.dataset.akcja && skrotAkcji(el.dataset.akcja)) || el.dataset.skrot || skrotDlaCzlowieka(skrot);
  let nazwa = '';
  if (el.matches(INTERAKTYWNY)) {
    nazwa = (el.getAttribute('aria-label') || '').trim();
    if (!nazwa) {
      const napis = (el.querySelector('.pozycja-tekst, .tytul-pozycji')?.textContent || el.innerText || '').split('\n')[0].trim();
      if (napis.length <= 40) nazwa = napis;
    }
  }
  const powod = (el.disabled || el.getAttribute('aria-disabled') === 'true') ? (el.dataset.powod || '') : '';
  if (!nazwa || nazwa.toLocaleLowerCase() === tresc.toLocaleLowerCase()) return { nazwa: tresc || nazwa, skrot, opis: powod };
  let opis = tresc;
  // „Wzorce: wspólne elementy…” przy nazwie „Wzorce” – opis bez powtórzonej nazwy.
  const l = nazwa.length;
  if (opis.toLocaleLowerCase().startsWith(nazwa.toLocaleLowerCase()) && /^\s*[:–—,-]\s*/.test(opis.slice(l))) opis = wielka(opis.slice(l).replace(/^\s*[:–—,-]\s*/, ''));
  return { nazwa, skrot, opis: powod || opis };
}

function wypelnij(d, el, tekst) {
  const { nazwa, skrot, opis } = rozbierzPodpowiedz(el, tekst);
  d.classList.toggle('dymek-z-opisem', Boolean(opis));
  d.classList.toggle('dymek-ze-skrotem', Boolean(skrot));
  if (!skrot && !opis) { d.textContent = nazwa; return; }
  const glowa = document.createElement('span');
  glowa.className = 'dymek-glowa';
  const n = document.createElement('span');
  n.className = 'dymek-nazwa';
  n.textContent = nazwa;
  glowa.append(n);
  if (skrot) { const k = document.createElement('kbd'); k.textContent = skrot; glowa.append(k); }
  d.replaceChildren(glowa);
  if (opis) { const o = document.createElement('span'); o.className = 'dymek-opis'; o.textContent = opis; d.append(o); }
}

function ustaw() {
  const d = element();
  const r = cel.getBoundingClientRect();
  d.style.left = '0px';
  d.style.top = '0px';
  const szer = d.offsetWidth;
  const wys = d.offsetHeight;
  const odstep = 6;
  let top = r.bottom + odstep;
  if (top + wys > window.innerHeight - 4 && r.top - odstep - wys >= 4) top = r.top - odstep - wys;
  const left = Math.max(4, Math.min(r.left + r.width / 2 - szer / 2, window.innerWidth - szer - 4));
  d.style.left = `${Math.round(left)}px`;
  d.style.top = `${Math.round(Math.max(4, top))}px`;
}

function pokaz() {
  zegar = null;
  if (!cel || !cel.isConnected) { cel = null; return; }
  const tekst = tekstCelu(cel);
  if (!tekst) return;
  // „title” do „data-dymek” – przeglądarka nie pokaże swojego dymku.
  if (cel.hasAttribute('title')) { cel.dataset.dymek = cel.getAttribute('title'); cel.removeAttribute('title'); }
  const d = element();
  wypelnij(d, cel, tekst);
  // W otwartym oknie dialogowym dymek musi być w tym oknie, inaczej leżałby pod nim.
  // W menu na wierzchu (popover, np. menu pod prawym przyciskiem) – w tym menu, z tego samego powodu.
  (cel.closest('[popover]') || cel.closest('dialog[open]') || document.body).append(d);
  const opis = cel.getAttribute('aria-describedby') || '';
  if (!opis.split(' ').includes('dymek')) cel.setAttribute('aria-describedby', `${opis} dymek`.trim());
  ustaw();
  pokazany = true;
  // Kod zmienia „title” w trakcie (np. pełny ekran): nowy tekst trafia do dymku.
  obserwator = new MutationObserver(() => {
    if (!cel?.hasAttribute('title')) return;
    cel.dataset.dymek = cel.getAttribute('title');
    cel.removeAttribute('title');
    wypelnij(d, cel, cel.dataset.dymek);
    ustaw();
  });
  obserwator.observe(cel, { attributes: true, attributeFilter: ['title'] });
}

export function schowajDymek() {
  clearTimeout(zegar);
  zegar = null;
  obserwator?.disconnect();
  obserwator = null;
  if (cel) {
    // Zwrot „title” – chyba że kod w międzyczasie ustawił nowy.
    if (cel.dataset.dymek !== undefined) {
      if (!cel.hasAttribute('title')) cel.setAttribute('title', cel.dataset.dymek);
      delete cel.dataset.dymek;
    }
    const opis = (cel.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== 'dymek').join(' ');
    if (opis) cel.setAttribute('aria-describedby', opis); else cel.removeAttribute('aria-describedby');
  }
  cel = null;
  pokazany = false;
  zDotyku = false;
  dymek?.remove();
}

function zacznij(el, odRazu) {
  if (el === cel) return;
  schowajDymek();
  cel = el;
  if (odRazu) pokaz(); else zegar = setTimeout(pokaz, OPOZNIENIE);
}

const zTytulem = (el) => el?.closest?.('[title], [data-dymek]');
// Paski, na których przytrzymanie palcem pokazuje dymek (tu nie ma własnych menu przytrzymania).
const PASKI_DOTYKU = '.pasek-narzedzi, .pasek-edytora, .pasek-podgladu, .kontrolki-widoku, [role="toolbar"], [role="tablist"]';
const PRZYTRZYMANIE = 500;
// Przycisk paska, na którym przytrzymanie pokazuje dymek – menu przytrzymania (menu-kontekstowe.js) go pomija.
export function przytrzymaniePokazujeDymek(cel) {
  const el = zTytulem(cel);
  return Boolean(el && el.matches(INTERAKTYWNY) && el.closest(PASKI_DOTYKU) && tekstCelu(el));
}

function wlaczPrzytrzymanie() {
  let czekaj = null;
  let start = null;
  let zjedzKlik = false;
  const przerwij = () => { clearTimeout(czekaj); czekaj = null; };
  document.addEventListener('pointerdown', (e) => {
    przerwij();
    zjedzKlik = false;
    if (e.pointerType !== 'touch') return;
    if (!przytrzymaniePokazujeDymek(e.target)) return;
    const el = zTytulem(e.target);
    start = { x: e.clientX, y: e.clientY };
    czekaj = setTimeout(() => {
      czekaj = null;
      zacznij(el, true);
      zDotyku = true;
      zjedzKlik = true;
      setTimeout(() => { if (cel === el) schowajDymek(); }, 2500);
    }, PRZYTRZYMANIE);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (czekaj && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) przerwij();
  }, true);
  document.addEventListener('pointerup', przerwij, true);
  document.addEventListener('pointercancel', przerwij, true);
  // Po pokazaniu dymku puszczenie palca nie klika przycisku (ani nie otwiera menu systemowego).
  document.addEventListener('click', (e) => { if (zjedzKlik) { zjedzKlik = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('contextmenu', (e) => { if (zjedzKlik || czekaj) e.preventDefault(); }, true);
}

export function wlaczDymki() {
  // Po dotknięciu przeglądarka potrafi wysłać „myszowe” pointerover w miejscu palca – na tym, co właśnie się tam
  // otworzyło (np. stopka okna makiety) – i dymek zostawał na ekranie. Przez chwilę po dotyku takie zdarzenia pomijamy.
  let czasDotyku = -Infinity;
  document.addEventListener('pointerover', (e) => {
    if ((e.pointerType !== 'mouse' && e.pointerType !== 'pen') || zDotyku) return;
    if (performance.now() - czasDotyku < 1500) return;
    const el = zTytulem(e.target);
    if (el && tekstCelu(el)) zacznij(el, false);
    else if (cel && !cel.contains(e.target)) schowajDymek();
  }, true);
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || zDotyku) return;
    if (cel && (!e.relatedTarget || !cel.contains(e.relatedTarget))) schowajDymek();
  }, true);
  // Po dotknięciu (telefon, tablet) fokus, który okno przenosi samo (np. na główny przycisk po otwarciu), bywa
  // :focus-visible – dymek wisiał wtedy nad stopką okna makiety. Dymek z fokusu tylko po klawiaturze.
  let poDotyku = false;
  document.addEventListener('pointerdown', (e) => { poDotyku = e.pointerType === 'touch'; if (poDotyku) czasDotyku = performance.now(); schowajDymek(); }, true);
  document.addEventListener('keydown', () => { poDotyku = false; }, true);
  document.addEventListener('focusin', (e) => {
    if (poDotyku) return;
    const el = zTytulem(e.target);
    // Tylko przy przejściu klawiaturą – po kliknięciu myszą fokus też przychodzi, ale dymek nie jest wtedy potrzebny.
    if (el === e.target && tekstCelu(el) && el.matches(':focus-visible')) zacznij(el, true);
  });
  document.addEventListener('focusout', (e) => { if (cel && e.target === cel && pokazany) schowajDymek(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (pokazany || zegar)) schowajDymek(); }, true);
  document.addEventListener('scroll', () => { if (pokazany || zegar) schowajDymek(); }, true);
  window.addEventListener('blur', schowajDymek);
  wlaczPrzytrzymanie();
}
