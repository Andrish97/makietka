// Sekcja „Miejsce” w ustawieniach konta (#90, #92, #93, #100): Twoje pliki wobec limitu konta, projekty wobec
// limitu, rozbicie Twoich plików, użycie projektów (funkcja bazy uzycie_projektow) i „Posprzątaj…”.
// Bez danych całej aplikacji – te są tylko w panelu administratora. Sekcję rysuje React
// (interfejs/src/ekrany/UstawieniaMiejsca.tsx); tu stan i czynności (mały magazyn akcjeMiejsca).

import { potwierdz } from './ui.js';
import { postep } from './postep.js';
import * as chmura from './chmura.js';
import {
  miejsce, planSprzatania, posprzataj, rozmiar, udzialKonta, ostrzezenie,
} from './miejsce.js';
import { t, jezykDat } from './jezyk.js';

const procent = (x) => `${(Math.min(100, Math.round(x * 1000) / 10)).toLocaleString(jezykDat())}%`;
const pliki = (n) => {
  if (n === 1) return 'plik';
  const j = n % 10;
  const d = n % 100;
  return j >= 2 && j <= 4 && (d < 12 || d > 14) ? 'pliki' : 'plików';
};

// m – wynik miejsce(); uzycie – wynik uzycie_projektow(); bledy jako klucze tłumaczeń.
let stan = { m: null, blad: '', uzycie: null, bladUzycia: '', sortowanie: 'rozmiar', komunikat: '', zajety: false };
const sluchacze = new Set();
function ustaw(zmiany) {
  stan = { ...stan, ...zmiany };
  sluchacze.forEach((f) => f());
}

function podsumuj(tekst) {
  import('./konto.js').then((k) => k.ustawPodsumowanie('miejsce', tekst)).catch(() => {});
}
// Podsumowanie w wierszu listy Ustawień w nowym języku.
document.addEventListener('jezyk', () => { if (stan.m) podsumuj(opisKonta(stan.m)); });

/** Opis zajętości konta: „1,2 MB z 2 GB (0,1%)”. */
export const opisKonta = (m) => t('miejsceUstawienia.zajeteZLimitu', { zajete: rozmiar(m.konto), limit: rozmiar(m.limit_konta), procent: procent(udzialKonta(m)) });

export async function pokazMiejsce({ swieze = true } = {}) {
  let m;
  try { m = await miejsce({ swieze }); } catch {
    ustaw({ blad: 'miejsceUstawienia.nieUdaloSieSprawdzic' });
    return;
  }
  ustaw({ m, blad: '' });
  podsumuj(opisKonta(m));
  try {
    const sb = await chmura.supabase();
    const { data: uzycie, error } = await sb.rpc('uzycie_projektow');
    if (error) throw new Error(error.message);
    ustaw({ uzycie: uzycie || { wlasne: [], u_innych: [] }, bladUzycia: '' });
  } catch {
    ustaw({ bladUzycia: 'uzycieKonta.nieUdaloSieWczytac' });
  }
}

let trwa = false;
async function sprzataj() {
  if (trwa) return;
  trwa = true;
  ustaw({ zajety: true, komunikat: t('miejsceUstawienia.sprawdzamCoMoznaUsunac') });
  try {
    const plan = await planSprzatania();
    if (!plan.ile) { ustaw({ komunikat: t('miejsceUstawienia.nieMaCzegoSprzatac') }); return; }
    const tak = await potwierdz(
      t('miejsceUstawienia.posprzatacKonto'),
      t('miejsceUstawienia.usuneKtorychZadenProjekt', { ile: plan.ile, pliki: pliki(plan.ile), rozmiar: rozmiar(plan.bajty) }),
      t('miejsceUstawienia.posprzataj'),
    );
    if (!tak) { ustaw({ komunikat: '' }); return; }
    ustaw({ komunikat: t('miejsceUstawienia.sprzatam') });
    const karta = postep(t('miejsceUstawienia.sprzatanieKonta'), { razem: plan.ile });
    try { await posprzataj(plan, (gotowe) => karta.krok(gotowe)); } finally { karta.koniec(); }
    ustaw({ komunikat: t('miejsceUstawienia.posprzataneZwolniono', { rozmiar: rozmiar(plan.bajty) }) });
    await pokazMiejsce();
  } catch (e) {
    ustaw({ komunikat: t('miejsceUstawienia.nieUdaloSiePosprzatac', { message: e.message }) });
  } finally {
    trwa = false;
    ustaw({ zajety: false });
  }
}

export const akcjeMiejsca = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => stan,
  sortuj: (sortowanie) => ustaw({ sortowanie }),
  sprzataj,
  // Pomocnicze do rysowania (te same liczby i napisy co dawniej).
  rozmiar, udzialKonta, ostrzezenie, opisKonta,
  data: (d) => (d ? new Date(d).toLocaleDateString(jezykDat(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—'),
};
