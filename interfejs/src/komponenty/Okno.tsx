// Okno (dialog) w jednym układzie dla całej aplikacji: nagłówek z tytułem i zamknięciem, treść, stopka
// z przyciskami ZAWSZE na samym dole, pod linią (zasada UI; klasy z katalogu komponentów: .naglowek-dialogu,
// .przyciski-dialogu). Esc i ✕ wołają onZamknij. Na telefonie okno staje się zasłonką (js/zaslonki.js).
import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../../../js/jezyk.js';
import { Ikona } from './Ikona';

export interface OknoProps {
  tytul: ReactNode;
  otwarte: boolean;
  onZamknij: () => void;
  /** Przyciski stopki (główny jako ostatni, po prawej). */
  przyciski?: ReactNode;
  id?: string;
  className?: string;
  children?: ReactNode;
}

export function Okno({ tytul, otwarte, onZamknij, przyciski, id, className, children }: OknoProps) {
  const okno = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = okno.current;
    if (!d) return;
    if (otwarte && !d.open) d.showModal();
    if (!otwarte && d.open) d.close();
  }, [otwarte]);
  return (
    <dialog
      ref={okno}
      id={id}
      className={className}
      onCancel={(e) => { e.preventDefault(); onZamknij(); }}
      onClose={() => { if (otwarte) onZamknij(); }}
    >
      <form method="dialog" className="formularz" onSubmit={(e) => e.preventDefault()}>
        <div className="naglowek-dialogu">
          <h2>{tytul}</h2>
          <button type="button" className="przycisk-ikona x-okna" aria-label={t('kontrolki.zamknij')} onClick={onZamknij}><Ikona nazwa="zamknij" /></button>
        </div>
        {children}
        {przyciski && <div className="przyciski-dialogu">{przyciski}</div>}
      </form>
    </dialog>
  );
}
