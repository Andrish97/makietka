// Układ „lista i szczegóły” (components.css: .lista-szczegoly, .ls-*): lista pozycji po lewej, szczegóły wybranej
// po prawej; nagłówek mówi, czy to istniejąca pozycja, czy nowa; „Nowy …” to osobna pozycja pod listą.
// Na wąskim ekranie (<820 px, CSS) to dwa widoki: lista, a po wyborze pozycji albo „Nowy …” szczegóły z przyciskiem
// powrotu (.ls-wstecz, tekst wstecz). Na szerokim ekranie widok nie ma znaczenia.
const t = tJs as (k: string) => string;
import { useState, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from './Ikona';

export interface PozycjaListy { id: string; tytul: ReactNode; opis?: ReactNode[] }

export function ListaSzczegoly({ tytulListy, pozycje, wybrana, onWybierz, dodaj, rodzaj, tytul, przyciski, children, wstecz }: {
  tytulListy: ReactNode;
  pozycje: PozycjaListy[];
  wybrana: string | null;
  onWybierz: (id: string) => void;
  dodaj?: { tekst: ReactNode; onDodaj: () => void };
  rodzaj: ReactNode;
  tytul: ReactNode;
  przyciski?: ReactNode;
  children?: ReactNode;
  /** Napis przycisku powrotu do listy na wąskim ekranie (np. „Wszystkie linki”). */
  wstecz?: ReactNode;
}) {
  const [szczegoly, ustawSzczegoly] = useState(false);
  return (
    <div className={`lista-szczegoly z-lista${szczegoly ? ' ls-widok-szczegoly' : ''}`}>
      <div className="ls-kolumna-listy">
        <h3 className="ls-tytul-listy">{tytulListy}</h3>
        <ul className="ls-lista lista-linkow">
          {pozycje.map((p) => (
            <li key={p.id}>
              <button type="button" className="link-wybor" aria-current={p.id === wybrana || undefined} onClick={() => { onWybierz(p.id); ustawSzczegoly(true); }}>
                <strong>{p.tytul}</strong>
                {p.opis?.map((o, i) => <span key={i} className="ciche">{o}</span>)}
              </button>
            </li>
          ))}
          {dodaj && (
            <li className="nowy">
              <button type="button" className="link-wybor ls-dodaj" onClick={() => { dodaj.onDodaj(); ustawSzczegoly(true); }}><Ikona nazwa="plus" /><span>{dodaj.tekst}</span></button>
            </li>
          )}
        </ul>
      </div>
      <section className="ls-szczegoly">
        <header className="ls-naglowek">
          <button type="button" className="przycisk maly ls-wstecz" onClick={() => ustawSzczegoly(false)}><Ikona nazwa="wstecz" />{wstecz ?? t('Wstecz')}</button>
          <span className="ls-rodzaj">{rodzaj}</span><h3 className="ls-tytul">{tytul}</h3></header>
        {children}
        {przyciski && <div className="przyciski-dialogu ls-przyciski">{przyciski}</div>}
      </section>
    </div>
  );
}
