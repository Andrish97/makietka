// Przycisk z katalogu komponentów (css/style/components.css: .przycisk, .glowny, .maly, .niebezpieczny) w React.
// Wygląd daje ten sam silnik stylów – komponent tylko składa klasy, nie ma własnych kolorów ani stylów.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
// Ten sam rejestr akcji co w starej części (moduł zewnętrzny – nie trafia do paczki, patrz vite.config.js).
import { nazwaAkcji } from '../../../js/akcje.js';
import { Ikona } from './Ikona';

export type RodzajPrzycisku = 'zwykly' | 'glowny' | 'niebezpieczny';

export interface PrzyciskProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  rodzaj?: RodzajPrzycisku;
  maly?: boolean;
  /** Id czynności z rejestru akcji (js/akcje.js) – trafia do data-akcja, tak jak w starej części. */
  akcja?: string;
  /** Ikona z js/ikony.js przed napisem. */
  ikona?: string;
  pelny?: boolean;
  duzy?: boolean;
  /** Bez treści: napis z rejestru akcji (nazwa czynności). */
  children?: ReactNode;
}

export function Przycisk({ rodzaj = 'zwykly', maly = false, pelny = false, duzy = false, akcja, ikona, className, type = 'button', children, ...reszta }: PrzyciskProps) {
  const klasy = ['przycisk', rodzaj !== 'zwykly' && rodzaj, maly && 'maly', duzy && 'duzy', pelny && 'pelny', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={klasy} data-akcja={akcja} {...reszta}>
      {ikona && <Ikona nazwa={ikona} />}
      {children ?? (akcja ? nazwaAkcji(akcja) : null)}
    </button>
  );
}
