// Dane usługodawcy w dokumentach (prywatnosc.html, privacy.html, regulamin.html, terms.html): administrator wpisuje
// je w panelu admin.makietka.app (zakładka „Konta”), baza wydaje je funkcją uslugodawca() (migracja
// 20261231230000_egzekwowanie_regulaminu.sql). Element z data-uslugodawca dostaje „imię i nazwisko (firma), adres”,
// a z data-uslugodawca="nazwa" samo imię i nazwisko (firmę) – polityka prywatności podaje adres tylko w regulaminie.
// Bez danych albo bez sieci zostaje tekst zastępczy z pliku.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './konfiguracja.js';

export async function daneUslugodawcy() {
  const odp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/uslugodawca`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'content-type': 'application/json' },
    body: '{}',
  });
  if (!odp.ok) throw new Error(`uslugodawca: ${odp.status}`);
  return odp.json();
}

export const opisUslugodawcy = (d) => [d?.nazwa, d?.adres].map((x) => String(x || '').trim()).filter(Boolean).join(', ');

export async function wstawUslugodawce(korzen = document) {
  const miejsca = [...korzen.querySelectorAll('[data-uslugodawca]')];
  if (!miejsca.length) return false;
  let dane = null;
  try { dane = await daneUslugodawcy(); } catch { return false; }
  if (!opisUslugodawcy(dane)) return false;
  for (const m of miejsca) {
    const opis = m.dataset.uslugodawca === 'nazwa' ? String(dane?.nazwa || '').trim() : opisUslugodawcy(dane);
    if (!opis) continue;
    m.textContent = opis;
    m.classList.remove('uzupelnij');
  }
  return true;
}

if (typeof document !== 'undefined' && document.querySelector('[data-uslugodawca]')) wstawUslugodawce();
