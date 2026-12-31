// Sejf kluczy AI w aplikacji (#241): okno hasła do kluczy, otwieranie sejfu konta (raz naraz) i przeniesienie kluczy
// zapisanych dawniej jawnie w pamięci przeglądarki. Używa go czat AI (js/app/czat-ai.js) i okno „Sztuczna
// inteligencja” w ustawieniach konta (js/app/dostep-ai.js). Szyfrowanie – js/sejf-kluczy.js.

import { $, powiadom } from '../ui.js';
import * as chmura from '../chmura.js';
import { utworzSejf } from '../sejf-kluczy.js';
import { stan } from './kontekst.js';
import { t } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const PAMIEC = 'makietka-czat-ai';
const czytaj = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const zapisz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bez pamięci */ } };
const ustawienia = () => czytaj(PAMIEC, { dostawca: 'anthropic', rola: 'edycja', dostawcy: {} });

// ---------- Sejf kluczy (#241) ----------

let sejf = null;
let kontoSejfu = null;
// Sejf zalogowanego konta (null bez logowania).
export function sejfKonta() {
  const id = stan.uzytkownik?.id;
  if (!id) return null;
  if (!sejf || kontoSejfu !== id) { sejf = utworzSejf(chmura, id); kontoSejfu = id; }
  return sejf;
}

// Okno hasła do kluczy (React: interfejs/src/okna/SejfAi.tsx): założenie sejfu albo otwarcie go na tym urządzeniu.
// Zwraca true, gdy sejf jest otwarty.
const sluchaczeSejfu = new Set();
let widokSejfu = { zakladanie: true, powod: '', blad: '', trwa: false, nr: 0 };
let biezace = null; // { s, ok } – trwające pytanie o hasło
const ustawSejf = (z) => { widokSejfu = { ...widokSejfu, ...z }; for (const f of sluchaczeSejfu) f(); };
let dlgSejfu = null;
function oknoSejfuDom() {
  if (dlgSejfu) return dlgSejfu;
  dlgSejfu = $('#dlg-sejf-ai');
  flushSync(() => zamontuj('sejfAi', dlgSejfu, {
    akcje: {
      sluchaj: (f) => { sluchaczeSejfu.add(f); return () => sluchaczeSejfu.delete(f); },
      stan: () => widokSejfu,
      zatwierdz: async (haslo, powtorz) => {
        if (!biezace || widokSejfu.trwa) return;
        ustawSejf({ trwa: true, blad: '' });
        try {
          if (widokSejfu.zakladanie) {
            if (haslo !== powtorz) throw new Error('Hasła się różnią.');
            await biezace.s.zaloz(haslo);
          } else await biezace.s.otworz(haslo);
          const { ok } = biezace;
          biezace = null;
          dlgSejfu.close('tak');
          ok(true);
        } catch (er) { ustawSejf({ blad: er.message }); } finally { ustawSejf({ trwa: false }); }
      },
      usun: async () => {
        if (!biezace) return;
        const { s, ok } = biezace;
        biezace = null;
        await s.usun();
        dlgSejfu.close('nie');
        powiadom(t('sejfAi.zapisaneKluczeUsunieteWklej'));
        ok(false);
      },
      zamknij: () => dlgSejfu.close('nie'),
    },
  }));
  dodajUchwyt(dlgSejfu); // React wyczyścił okno przy pierwszym rysowaniu
  dlgSejfu.addEventListener('close', () => { if (biezace) { const { ok } = biezace; biezace = null; ok(false); } });
  return dlgSejfu;
}
function oknoSejfu(tryb, powod = '') {
  const dlg = oknoSejfuDom();
  return new Promise((ok) => {
    biezace = { s: sejfKonta(), ok };
    flushSync(() => ustawSejf({ zakladanie: tryb === 'brak', powod, blad: '', trwa: false, nr: widokSejfu.nr + 1 }));
    dlg.returnValue = '';
    dlg.showModal();
    dlg.querySelector('input[name="haslo"]')?.focus();
  });
}

// Sejf gotowy do użycia (otwarty); pyta o hasło, gdy trzeba. Klucze sprzed sejfu (w pamięci przeglądarki) przenosi.
let otwieranie = null; // jedno otwieranie naraz (zmiana pola klucza potrafi przyjść dwa razy)
export function otwartySejf(opcje = {}) {
  if (!otwieranie) otwieranie = otworzSejfRaz(opcje).finally(() => { otwieranie = null; });
  return otwieranie;
}
async function otworzSejfRaz({ pytaj = true, powod = '' } = {}) {
  const s = sejfKonta();
  if (!s) return null;
  let st = await s.stan();
  if (st !== 'otwarty') {
    if (!pytaj) return null;
    if (!(await oknoSejfu(st, powod))) return null;
    st = 'otwarty';
  }
  const u = ustawienia();
  let przeniesiono = false;
  for (const [id, d] of Object.entries(u.dostawcy || {})) {
    if (!d?.klucz) continue;
    await s.ustaw(id, d.klucz);
    delete d.klucz;
    przeniesiono = true;
  }
  if (przeniesiono) zapisz(PAMIEC, u);
  return s;
}
// Czy użytkownik ma klucz Google Gemini (obrazy i teksty AI w oknach) – bez pytania o hasło (uwaga F3).
export async function maKluczGemini() {
  const s = sejfKonta();
  if (!s) return false;
  try { return await s.ma('gemini'); } catch { return false; }
}
// Czy sejf jest już otwarty na tym urządzeniu – bez pytania o hasło (zadania od łącznika, #442).
export async function sejfOtwartyTutaj() {
  const s = sejfKonta();
  if (!s) return false;
  try { return await s.stan() === 'otwarty'; } catch { return false; }
}
export const maKluczeDoPrzeniesienia = () => Object.values(ustawienia().dostawcy || {}).some((d) => d?.klucz);
