// Przerwa techniczna (migracja 20261230170000_przerwa_techniczna.sql): administrator włącza ją w panelu
// admin.makietka.app, np. na czas przenosin danych. Konto jest wtedy tylko do odczytu – baza i przekaźnik plików
// odrzucają zapisy. Aplikacja pokazuje stały pasek u góry ekranu z przewidywanym końcem, a zmiany projektów
// zapisuje tylko na urządzeniu (js/app/zapis.js); po przerwie idą na konto same (zdarzenie „makietka:przerwa”).
//
// Stan sprawdzamy przy starcie, co minutę (karta na wierzchu), po powrocie do karty i po odzyskaniu sieci,
// a od razu – gdy baza odrzuci zapis z powodu przerwy (zgloszonaPrzerwa).

import * as chmura from './chmura.js';
import { stalyKomunikat } from './postep.js';
import { ikona } from './ikony.js';
import { t, jezykDat } from './jezyk.js';

const CO_ILE_MS = 60 * 1000;
const NAJCZESCIEJ_MS = 10 * 1000;

let biezacy = { wlaczona: false };
let ostatnio = 0;
let zdejmij = null;
let pasek = null;

export const trwaPrzerwa = () => Boolean(biezacy.wlaczona);
export const stanPrzerwy = () => ({ ...biezacy });

// Czy błąd z bazy albo przekaźnika plików to odmowa z powodu przerwy.
export const bladPrzerwy = (e) => e?.code === 'MKP01' || e?.kod === 'przerwa_techniczna' || /przerwa_techniczna/.test(String(e?.message || ''));

// Tekst paska. s: { koniec, tresc }; teraz – do porównania z przewidywanym końcem (czas z bazy, nie z urządzenia).
export function opisPrzerwy(s, { teraz = new Date(), jezyk = 'pl-PL' } = {}) {
  const koniec = s?.koniec ? new Date(s.koniec) : null;
  const tegoDnia = koniec && koniec.toDateString() === new Date(teraz).toDateString();
  const kiedy = koniec && koniec.toLocaleString(jezyk, tegoDnia ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const glowny = !koniec ? t('przerwa.trwa')
    : koniec > new Date(teraz) ? t('przerwa.trwaDo', { kiedy })
      : t('przerwa.przedluza');
  return { glowny, dopisek: t('przerwa.zmianyNaUrzadzeniu'), tresc: String(s?.tresc || '').trim() };
}

function rysuj() {
  if (!biezacy.wlaczona) {
    zdejmij?.();
    zdejmij = null;
    pasek = null;
    document.documentElement.removeAttribute('data-przerwa');
    return;
  }
  document.documentElement.setAttribute('data-przerwa', '');
  if (!pasek) {
    pasek = document.createElement('div');
    pasek.className = 'pasek-przerwy';
    pasek.setAttribute('role', 'status');
    pasek.innerHTML = `${ikona('uwaga', { rozmiar: 16 })}<span class="przerwa-tekst"><strong></strong> <span class="przerwa-dopisek"></span> <span class="przerwa-tresc" data-bez-tlumaczenia></span></span>`;
    zdejmij = stalyKomunikat(pasek);
  }
  // Czas „teraz” z bazy, poprawiony o czas od odczytu – zegar urządzenia bywa przestawiony.
  const teraz = new Date(Date.now() + (biezacy.przesuniecie || 0));
  const o = opisPrzerwy(biezacy, { teraz, jezyk: jezykDat() });
  pasek.querySelector('strong').textContent = o.glowny;
  pasek.querySelector('.przerwa-dopisek').textContent = o.dopisek;
  const tresc = pasek.querySelector('.przerwa-tresc');
  tresc.textContent = o.tresc;
  tresc.hidden = !o.tresc;
  pasek.title = [o.glowny, o.tresc, o.dopisek].filter(Boolean).join(' ');
}

function ustaw(s) {
  const byla = trwaPrzerwa();
  const teraz = s?.teraz ? Date.parse(s.teraz) : NaN;
  biezacy = {
    wlaczona: Boolean(s?.wlaczona),
    od: s?.od || null,
    koniec: s?.koniec || null,
    tresc: s?.tresc || '',
    przesuniecie: Number.isFinite(teraz) ? teraz - Date.now() : 0,
  };
  rysuj();
  if (byla !== biezacy.wlaczona) document.dispatchEvent(new CustomEvent('makietka:przerwa', { detail: stanPrzerwy() }));
}

export async function sprawdzPrzerwe({ wymus = false } = {}) {
  if (!chmura.chmuraSkonfigurowana()) return trwaPrzerwa();
  if (!wymus && Date.now() - ostatnio < NAJCZESCIEJ_MS) return trwaPrzerwa();
  ostatnio = Date.now();
  try {
    const sb = await chmura.supabase();
    const { data, error } = await sb.rpc('stan_przerwy');
    if (error) throw error;
    ustaw(data);
  } catch { /* bez sieci albo starsza baza bez funkcji – zostaje ostatni znany stan */ }
  return trwaPrzerwa();
}

// Baza odrzuciła zapis z powodu przerwy – pasek od razu, bez czekania na następne sprawdzenie.
export function zgloszonaPrzerwa() {
  if (!trwaPrzerwa()) ustaw({ ...biezacy, wlaczona: true });
  sprawdzPrzerwe({ wymus: true }).catch(() => {});
}

let wlaczone = false;
export function wlaczPrzerwe() {
  if (wlaczone || typeof document === 'undefined') return;
  wlaczone = true;
  sprawdzPrzerwe({ wymus: true });
  setInterval(() => { if (document.visibilityState === 'visible') sprawdzPrzerwe({ wymus: true }); }, CO_ILE_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sprawdzPrzerwe(); });
  window.addEventListener('online', () => sprawdzPrzerwe({ wymus: true }));
  // Zmiana języka – pasek w nowym języku (czas też w formacie języka).
  document.addEventListener('jezyk', rysuj);
}
