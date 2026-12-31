// Lista rozwijana na zwykłym <select> – dla okien, w których stary kod i testy sięgają po pole formularza
// (form.elements, nazwa pola). Wygląd i okienko daje ten sam własny wybór co wszędzie (js/kontrolki.js), który
// obudowuje <select> i przenosi go do własnego pojemnika – dlatego pole powstaje poza Reactem, w pustym <span>.
// Gdzie nikt nie sięga po pole formularza, lepsza jest Lista (komponenty/Lista.tsx).
import { useLayoutEffect, useRef } from 'react';

export interface OpcjaWyboru { wartosc: string; tekst: string; ukryta?: boolean }

// pole: opcjonalny data-pole na <select> (gdy stary kod albo testy szukają pola po nim, a nie po nazwie).
export function PoleWyboru({ name, opcje, wartosc, onZmiana, wylaczone, pole: dataPole }: { name: string; opcje: OpcjaWyboru[]; wartosc: string; onZmiana: (w: string) => void; wylaczone?: boolean; pole?: string }) {
  const miejsce = useRef<HTMLSpanElement>(null);
  const pole = useRef<HTMLSelectElement | null>(null);
  const zmiana = useRef(onZmiana);
  zmiana.current = onZmiana;
  useLayoutEffect(() => {
    const el = miejsce.current!;
    const sel = document.createElement('select');
    sel.name = name;
    if (dataPole) sel.dataset.pole = dataPole;
    sel.addEventListener('change', () => zmiana.current(sel.value));
    el.append(sel);
    pole.current = sel;
    return () => { el.replaceChildren(); pole.current = null; };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  const klucz = JSON.stringify(opcje);
  useLayoutEffect(() => {
    const sel = pole.current;
    if (!sel) return;
    sel.replaceChildren(...opcje.map((o) => { const op = new Option(o.tekst, o.wartosc); op.hidden = Boolean(o.ukryta); return op; }));
  }, [klucz]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const sel = pole.current;
    if (!sel) return;
    if (sel.value !== wartosc) sel.value = wartosc;
    sel.disabled = Boolean(wylaczone);
  }, [wartosc, wylaczone, klucz]);
  return <span className="pole-wyboru" ref={miejsce} />;
}
