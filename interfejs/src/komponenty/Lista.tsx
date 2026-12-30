// Własna lista rozwijana (bez systemowego <select>): ten sam wygląd (.wybor, .wybor-przycisk, .wybor-lista,
// .wybor-opcja) i to samo położenie co w starej części – okienko stawia otworzOkienko z js/kontrolki.js
// (pod przyciskiem albo nad nim; na telefonie zasłonka od dołu). Klawiatura: strzałki, Home/End, Enter/spacja,
// Esc, pisanie liter przeskakuje do pasującej pozycji.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { otworzOkienko, zamknijOkienko } from '../../../js/kontrolki.js';

export interface OpcjaListy<W extends string> { wartosc: W; tekst: string; wylaczona?: boolean }

export interface ListaProps<W extends string> {
  opcje: OpcjaListy<W>[];
  wartosc: W;
  onZmiana: (w: W) => void;
  /** Etykieta dla czytnika ekranu (gdy lista nie jest w <Pole>). */
  etykieta?: string;
  wylaczona?: boolean;
}

const Strzalka = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export function Lista<W extends string>({ opcje, wartosc, onZmiana, etykieta, wylaczona }: ListaProps<W>): ReactNode {
  const przycisk = useRef<HTMLButtonElement>(null);
  const [okienko, ustawOkienko] = useState<HTMLDivElement | null>(null);
  const dostepne = opcje.filter((o) => !o.wylaczona);
  const [aktywna, ustawAktywna] = useState(0);
  const wpis = useRef({ tekst: '', czas: 0 });
  const idListy = useId();
  const wybrana = opcje.find((o) => o.wartosc === wartosc);

  const zamknij = () => { zamknijOkienko(); };
  const otworz = () => {
    if (wylaczona) return;
    const el = document.createElement('div');
    el.className = 'wybor-lista';
    el.setAttribute('role', 'listbox');
    el.id = idListy;
    el.tabIndex = -1;
    ustawAktywna(Math.max(0, dostepne.findIndex((o) => o.wartosc === wartosc)));
    ustawOkienko(el);
  };
  // Okienko stawiamy po wyrenderowaniu pozycji – dopiero wtedy ma wysokość (nad czy pod przyciskiem).
  useLayoutEffect(() => {
    if (!okienko || !przycisk.current) return;
    otworzOkienko(okienko, przycisk.current, { szerokoscJakPrzycisk: true, zaslonka: true, poZamknieciu: () => { ustawOkienko(null); } });
    okienko.focus({ preventScroll: true });
  }, [okienko]);
  useEffect(() => () => { if (okienko?.isConnected) zamknijOkienko(); }, [okienko]);
  useEffect(() => { okienko?.querySelector('.aktywna')?.scrollIntoView({ block: 'nearest' }); }, [aktywna, okienko]);

  const wybierz = (w: W) => {
    zamknij();
    przycisk.current?.focus();
    if (w !== wartosc) onZmiana(w);
  };

  useEffect(() => {
    if (!okienko) return;
    const klawisz = (e: KeyboardEvent) => {
      e.stopPropagation(); // klawisze w otwartej liście nie są skrótami edytora
      const krok = (o: number) => { e.preventDefault(); ustawAktywna((a) => Math.min(dostepne.length - 1, Math.max(0, a + o))); };
      if (e.key === 'ArrowDown') krok(1);
      else if (e.key === 'ArrowUp') krok(-1);
      else if (e.key === 'Home') krok(-dostepne.length);
      else if (e.key === 'End') krok(dostepne.length);
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const o = dostepne[aktywna]; if (o) wybierz(o.wartosc); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); zamknij(); przycisk.current?.focus(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const teraz = Date.now();
        wpis.current = { tekst: teraz - wpis.current.czas > 700 ? e.key : wpis.current.tekst + e.key, czas: teraz };
        const szukane = wpis.current.tekst.toLocaleLowerCase('pl');
        const i = dostepne.findIndex((o) => o.tekst.trim().toLocaleLowerCase('pl').startsWith(szukane));
        if (i >= 0) ustawAktywna(i);
      }
    };
    okienko.addEventListener('keydown', klawisz);
    return () => okienko.removeEventListener('keydown', klawisz);
  });

  return (
    <span className="wybor">
      <button
        ref={przycisk}
        type="button"
        className="wybor-przycisk"
        aria-haspopup="listbox"
        aria-expanded={Boolean(okienko)}
        aria-controls={okienko ? idListy : undefined}
        aria-label={etykieta ? `${etykieta}: ${wybrana?.tekst ?? ''}` : undefined}
        disabled={wylaczona}
        onClick={(e) => { e.preventDefault(); if (okienko) zamknij(); else otworz(); }}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); otworz(); } }}
      >
        <span className="wybor-tekst" title={wybrana?.tekst}>{wybrana?.tekst ?? ''}</span>
        <Strzalka />
      </button>
      {okienko && createPortal(
        opcje.map((o) => {
          const i = dostepne.indexOf(o);
          return (
            <div
              key={o.wartosc}
              role="option"
              className={['wybor-opcja', i === aktywna && 'aktywna'].filter(Boolean).join(' ')}
              aria-selected={o.wartosc === wartosc}
              aria-disabled={o.wylaczona || undefined}
              title={o.tekst}
              data-wartosc={o.wartosc}
              onPointerMove={() => { if (i >= 0 && i !== aktywna) ustawAktywna(i); }}
              onClick={() => { if (!o.wylaczona) wybierz(o.wartosc); }}
            >
              {o.tekst}
            </div>
          );
        }),
        okienko,
      )}
    </span>
  );
}
