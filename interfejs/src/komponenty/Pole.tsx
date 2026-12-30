// Pola formularza z katalogu komponentów (label.pole, .rzad, .przelacznik). Same klasy, bez własnych stylów.
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';

export function Pole({ etykieta, children, className }: { etykieta: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={['pole', className].filter(Boolean).join(' ')}>
      <span>{etykieta}</span>
      {children}
    </label>
  );
}

type Tekst = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { etykieta: ReactNode; type?: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | 'number' };

export function PoleTekstu({ etykieta, type = 'text', ...reszta }: Tekst) {
  return <Pole etykieta={etykieta}><input type={type} {...reszta} /></Pole>;
}

export function PoleWielowierszowe({ etykieta, ...reszta }: TextareaHTMLAttributes<HTMLTextAreaElement> & { etykieta: ReactNode }) {
  return <Pole etykieta={etykieta}><textarea {...reszta} /></Pole>;
}

export function Rzad({ children }: { children: ReactNode }) {
  return <div className="rzad">{children}</div>;
}

export interface PrzelacznikProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  etykieta: ReactNode;
  wlaczony: boolean;
  onZmiana: (wlaczony: boolean) => void;
}

export function Przelacznik({ etykieta, wlaczony, onZmiana, ...reszta }: PrzelacznikProps) {
  return (
    <label className="przelacznik">
      <input type="checkbox" checked={wlaczony} onChange={(e) => onZmiana(e.target.checked)} {...reszta} />
      <span>{etykieta}</span>
    </label>
  );
}
