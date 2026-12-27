// Menu programu na macOS (desktop/src/menu.cjs): pełne menu systemu z rejestru akcji (js/akcje.js). Aplikacja
// wysyła stan pozycji (nazwa w bieżącym języku, skrót, czy działa, znaczek przełącznika), a program układa z niego
// menu; kliknięcie wraca tu i wykonuje tę samą czynność co przycisk. Stan odświeża się po zmianie ekranu, po
// kliknięciu i po klawiszu – wysyłany tylko, gdy się zmienił. W przeglądarce i poza macOS moduł nic nie robi.

import { wszystkieAkcje, stanAkcji, wykonajAkcje } from './akcje.js';
import { SKROTY } from './skroty.js';
import { t } from './jezyk.js';

const wartosc = (v) => (typeof v === 'function' ? v() : v);
const KLAWISZE = new Map(SKROTY.filter((s) => s.id && s.klawisze).map((s) => [s.id, s.klawisze[0]]));

/**
 * Czynności spoza rejestru, które mają przycisk z data-akcja (js/aplikacja.js): nazwa z tych samych napisów
 * co przycisk, dostępność według ekranu.
 */
function czynnosciEkranow(zalogowany, ekran) {
  // zalogowany: konto albo praca bez konta (projekty lokalne) – lista projektów jest w obu.
  const wProjekcie = ['edytor', 'podglad', 'konto', 'admin'].includes(ekran);
  return {
    'nowy-projekt': { tekst: t('ekranProjektow.nowyProjekt'), wylaczone: !zalogowany || ekran !== 'projekty' },
    'nowy-z-szablonu': { tekst: t('pustoProjekty.zGotowegoSzablonu'), wylaczone: !zalogowany || ekran !== 'projekty' },
    'importuj-projekt': { tekst: t('pustoProjekty.importujZPliku'), wylaczone: !zalogowany || ekran !== 'projekty' },
    'do-projektow': { tekst: t('ekranEdytora.wrocDoListyProjektow'), wylaczone: !zalogowany || !wProjekcie },
  };
}

export function stanMenu({ zalogowany = false, bezKonta = false, ekran = document.body.dataset.ekran } = {}) {
  const akcje = czynnosciEkranow(zalogowany || bezKonta, ekran);
  for (const a of wszystkieAkcje()) {
    if (a.widoczna && !a.widoczna()) continue;
    const tekst = wartosc(a.nazwa);
    if (!tekst) continue;
    akcje[a.id] = {
      tekst: String(tekst),
      klawisze: a.skrot || KLAWISZE.get(a.id) || undefined,
      wylaczone: !stanAkcji(a.id).dziala,
      ...(a.zaznaczona ? { zaznaczona: Boolean(a.zaznaczona()) } : {}),
    };
  }
  return { zalogowany, akcje };
}

/** obsluga – czynności przycisków (data-akcja) z js/aplikacja.js; zalogowany() – czy jest sesja. */
export function wlaczMenuProgramu({ obsluga, zalogowany, bezKonta = () => false }) {
  const most = window.makietkaDesktop;
  if (!most?.ustawMenu || most.platforma !== 'darwin') return;
  let ostatni = '';
  let zaplanowane = 0;
  const wyslij = () => {
    zaplanowane = 0;
    try {
      const s = stanMenu({ zalogowany: Boolean(zalogowany()), bezKonta: Boolean(bezKonta()) });
      const opis = JSON.stringify(s);
      if (opis === ostatni) return;
      ostatni = opis;
      most.ustawMenu(s);
    } catch (e) { console.warn('Menu programu:', e); }
  };
  const odswiez = () => { if (!zaplanowane) zaplanowane = setTimeout(wyslij, 150); };
  most.onAkcjaMenu((id) => {
    if (!wykonajAkcje(id) && typeof obsluga[id] === 'function') obsluga[id]();
    odswiez();
  });
  new MutationObserver(odswiez).observe(document.body, { attributes: true, attributeFilter: ['data-ekran'] });
  for (const z of ['click', 'keyup', 'hashchange', 'focus']) window.addEventListener(z, odswiez, true);
  document.addEventListener('jezyk', odswiez);
  odswiez();
}
