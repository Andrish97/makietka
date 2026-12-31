// Pole koloru z własnym wyborem koloru Makietki. Wybór koloru (js/kontrolki.js) dokłada się do zwykłego
// <input type="color"> i przenosi go do własnej obudowy – w drzewie Reacta to by się kłóciło, więc pole powstaje
// poza Reactem, w pustym <span>, którego zawartości React nie dotyka. Wartość i zmiana jak w zwykłym polu.
import { useLayoutEffect, useRef } from 'react';

export function PoleKoloru({ wartosc, onZmiana, etykieta, id, nazwa }: { wartosc: string; onZmiana: (kolor: string) => void; etykieta?: string; id?: string; nazwa?: string }) {
  const miejsce = useRef<HTMLSpanElement>(null);
  const pole = useRef<HTMLInputElement | null>(null);
  const zmiana = useRef(onZmiana);
  zmiana.current = onZmiana;
  useLayoutEffect(() => {
    const el = miejsce.current!;
    const inp = document.createElement('input');
    inp.type = 'color';
    if (id) inp.id = id;
    if (nazwa) inp.name = nazwa;
    inp.addEventListener('change', () => zmiana.current(inp.value));
    el.append(inp);
    pole.current = inp;
    return () => { el.replaceChildren(); pole.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- id i nazwa pola stałe
  useLayoutEffect(() => {
    const inp = pole.current;
    if (!inp) return;
    if (inp.value !== wartosc) inp.value = wartosc;
    if (etykieta) inp.setAttribute('aria-label', etykieta);
  }, [wartosc, etykieta]);
  return <span className="pole-koloru" ref={miejsce} />;
}
