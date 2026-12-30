// Formularz kontaktowy (decyzja #95) – jak w Familiadzie: wiadomość idzie do Workera api.makietka.app/kontakt
// (pułapka na boty, Cloudflare Turnstile, limity na IP i adres), trafia do skrzynki kontakt@makietka.app
// w panelu administratora (bez maila do nadawcy, decyzja #95h). Działa też bez logowania (ekran logowania).

import { SUPABASE_URL } from '../konfiguracja.js';
import { supabase } from '../chmura.js';
import { $, powiadom } from '../ui.js';
import { stan } from './kontekst.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

// Klucz witryny Cloudflare Turnstile (publiczny; sekret jest w Workerze jako TURNSTILE_SECRET). Pusty – bez Turnstile:
// formularz chronią wtedy pułapka i limity. Wpisz tu klucz po dodaniu witryny makietka.app w Cloudflare → Turnstile.
export const KLUCZ_TURNSTILE = '';

const dlg = $('#dlg-kontakt');
let widget = null;

// Załączniki (#116): do 5 plików, razem do 10 MB – tak samo pilnuje Worker.
const MAKS_PLIKOW = 5;
const MAKS_RAZEM = 10 * 1024 * 1024;

// Stan okna dla treści w React (interfejs/src/ekrany/Kontakt.tsx).
let stanKontaktu = { komunikat: '', blad: false, zajety: false, pliki: [], turnstile: false };
const sluchacze = new Set();
function ustaw(zmiany) {
  stanKontaktu = { ...stanKontaktu, ...zmiany };
  for (const f of sluchacze) f();
}

function dodajPliki(nowe) {
  const pliki = [...stanKontaktu.pliki];
  for (const f of nowe) {
    if (pliki.length >= MAKS_PLIKOW) { powiadom(tt('kontakt.najwyzejZalacznikow', { MAKS_PLIKOW }), true); break; }
    if (pliki.reduce((n, x) => n + x.size, 0) + f.size > MAKS_RAZEM) { powiadom(tt('kontakt.sieNieZmiesciZalaczniki', { name: f.name }), true); continue; }
    pliki.push(f);
  }
  ustaw({ pliki });
}

// Treść okna rysuje się od razu (flushSync) – otworzKontakt zaraz po wczytaniu modułu ustawia kursor w polu.
flushSync(() => zamontuj('kontakt', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => stanKontaktu,
    wyslij: (f) => wyslij(f),
    dodajPliki,
    usunPlik: (i) => ustaw({ pliki: stanKontaktu.pliki.filter((_, j) => j !== i) }),
  },
}));
const form = $('#form-kontakt');
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

function turnstile() {
  if (!KLUCZ_TURNSTILE) return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((ok) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => ok(window.turnstile || null);
    s.onerror = () => ok(null);
    document.head.append(s);
  });
}

// adresPrzed – formularz otwarty z adresu #/kontakt: po zamknięciu adres wraca na poprzedni ekran (#406).
let adresPrzed = null;
dlg.addEventListener('close', () => {
  if (/^#\/(kontakt|contact)/.test(location.hash)) history.replaceState(null, '', adresPrzed || '#/');
});

export async function otworzKontakt(opcje = {}) {
  if (opcje.adresPrzed) adresPrzed = opcje.adresPrzed;
  ustaw({ komunikat: '', blad: false });
  if (stan.uzytkownik?.email && !form.email.value) form.email.value = stan.uzytkownik.email;
  if (!dlg.open) dlg.showModal();
  (form.email.value ? form.tresc : form.email).focus();
  const t = await turnstile();
  ustaw({ turnstile: Boolean(t) });
  if (t && widget === null) widget = t.render($('#kontakt-turnstile'), { sitekey: KLUCZ_TURNSTILE, language: 'pl', theme: 'auto' });
}

async function wyslij() {
  if (!form.checkValidity()) { form.reportValidity(); return; }
  ustaw({ zajety: true, blad: false, komunikat: tt('kontakt.wysylam') });
  const pliki = stanKontaktu.pliki;
  try {
    // Zwykłe zapytanie (text/plain albo multipart z plikami) – bez osobnego zapytania wstępnego CORS.
    const naglowki = pliki.length ? {} : { 'content-type': 'text/plain;charset=UTF-8' };
    if (stan.uzytkownik) {
      const token = (await (await supabase()).auth.getSession()).data.session?.access_token;
      if (token) naglowki.authorization = `Bearer ${token}`;
    }
    const odp = await fetch(`${SUPABASE_URL.replace(/\/+$/, '')}/kontakt`, {
      method: 'POST',
      headers: naglowki,
      body: (() => {
        const dane = JSON.stringify({
          email: form.email.value.trim(), temat: form.temat.value.trim(), tresc: form.tresc.value.trim(), www: form.www.value,
          turnstile: widget !== null ? window.turnstile?.getResponse(widget) : undefined,
        });
        if (!pliki.length) return dane;
        const fd = new window.FormData();
        fd.append('dane', dane);
        for (const f of pliki) fd.append('pliki', f, f.name);
        return fd;
      })(),
    });
    const w = await odp.json().catch(() => ({}));
    if (!odp.ok) throw new Error(w.blad || tt('kod.kontakt.nieWyslano', { status: odp.status }));
    form.temat.value = '';
    form.tresc.value = '';
    ustaw({ pliki: [], komunikat: '' });
    dlg.close();
    powiadom(tt('kontakt.dziekujemyZgloszenieDotarloOdpowiemy'));
  } catch (err) {
    ustaw({ komunikat: err.message === 'Failed to fetch' ? tt('kontakt.brakPolaczeniaSprobujZa') : err.message, blad: true });
    if (widget !== null) window.turnstile?.reset(widget);
  } finally {
    ustaw({ zajety: false });
  }
}
