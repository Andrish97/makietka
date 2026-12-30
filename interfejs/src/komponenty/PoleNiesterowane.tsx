// Pola formularza, których wartość trzyma stary kod (form.elements, .value =), a nie React – dla dużych okien,
// które React tylko rysuje (np. Ustawienia sekcji). Własny wybór i wybór koloru (js/kontrolki.js) obudowują
// zwykłe <select> i <input type="color"> i przenoszą je do własnego pojemnika, więc pola powstają poza Reactem,
// w pustym <span>. Zmiana języka podmienia tylko napisy opcji – wybrana wartość zostaje.
import { useLayoutEffect, useRef } from 'react';
import type { OpcjaWyboru } from './PoleWyboru';

/** opcje pominięte: listę wypełnia stary kod (np. formaty, papiery). */
export function WyborNiesterowany({ name, opcje }: { name: string; opcje?: OpcjaWyboru[] }) {
  const miejsce = useRef<HTMLSpanElement>(null);
  const pole = useRef<HTMLSelectElement | null>(null);
  useLayoutEffect(() => {
    const el = miejsce.current!;
    const sel = document.createElement('select');
    sel.name = name;
    if (opcje) sel.append(...opcje.map((o) => new Option(o.tekst, o.wartosc)));
    el.append(sel);
    pole.current = sel;
    return () => { el.replaceChildren(); pole.current = null; };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  const napisy = JSON.stringify(opcje?.map((o) => o.tekst) ?? null);
  useLayoutEffect(() => {
    const sel = pole.current;
    if (!sel || !opcje) return;
    for (const o of opcje) {
      const op = [...sel.options].find((x) => x.value === o.wartosc);
      if (op && op.text !== o.tekst) op.text = o.tekst;
    }
  }, [napisy]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="pole-wyboru" ref={miejsce} />;
}

export function KolorNiesterowany({ name, poczatkowy }: { name: string; poczatkowy: string }) {
  const miejsce = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = miejsce.current!;
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.name = name;
    inp.value = poczatkowy;
    el.append(inp);
    return () => { el.replaceChildren(); };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="pole-koloru" ref={miejsce} />;
}
