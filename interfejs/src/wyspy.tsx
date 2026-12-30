// Wejście nowego interfejsu (React). Plan przejścia: React przejmuje stronę kawałkami („wyspy”) –
// zamontuj(nazwa, element) renderuje wskazany komponent w elemencie istniejącej strony, reszta działa po staremu.
// Nowa wyspa = komponent dopisany do WYSPY.
import { createRoot, type Root } from 'react-dom/client';
import { StrictMode, type ComponentType } from 'react';
import { Przycisk } from './komponenty/Przycisk';
import { PrzykladPrzyciskow } from './katalog/PrzykladPrzyciskow';
import { PrzykladKomponentow } from './katalog/PrzykladKomponentow';
import { EkranLogowania } from './ekrany/Logowanie';

const WYSPY: Record<string, ComponentType<any>> = {
  'katalog-przyciski': PrzykladPrzyciskow,
  'katalog-komponenty': PrzykladKomponentow,
  logowanie: EkranLogowania,
};

const korzenie = new WeakMap<Element, Root>();

export function zamontuj(nazwa: string, element: Element, wlasciwosci: Record<string, unknown> = {}): Root {
  const Komponent = WYSPY[nazwa];
  if (!Komponent) throw new Error(`Nieznana wyspa interfejsu: ${nazwa}`);
  const korzen = korzenie.get(element) ?? createRoot(element);
  korzenie.set(element, korzen);
  korzen.render(<StrictMode><Komponent {...wlasciwosci} /></StrictMode>);
  element.setAttribute('data-react', nazwa);
  return korzen;
}

export function odmontuj(element: Element): void {
  korzenie.get(element)?.unmount();
  korzenie.delete(element);
  element.removeAttribute('data-react');
}

export { Przycisk };
export { Okno } from './komponenty/Okno';
export { Lista } from './komponenty/Lista';
export { ListaSzczegoly } from './komponenty/ListaSzczegoly';
export { Pole, PoleTekstu, PoleWielowierszowe, Przelacznik, Rzad } from './komponenty/Pole';
export { Segmenty } from './komponenty/Segmenty';
