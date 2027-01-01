// Długie okno podzielone na działy (components.css: .dzialy, .dz-*). Na komputerze lista działów po lewej, treść
// wybranego działu po prawej – okno ma stałą wysokość, więc przełączanie działów nie zmienia jego rozmiaru. Na wąskim
// ekranie (<820 px, CSS) działy to przewijany w poziomie rząd nad treścią.
// Treść zostaje w DOM (stary kod sięga do pól przez form.elements i id): element działu ma data-dzial="id", a nieaktywne
// działy chowa CSS po atrybucie data-dzial-aktywny, którego React nie dotyka. Dział, którego wszystkie elementy stary
// kod schował (hidden), znika z listy. Pole z błędem przy zapisie (zdarzenie invalid) przełącza na swój dział.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Ikona } from './Ikona';

export interface Dzial {
  id: string;
  nazwa: ReactNode;
  ikona?: string;
  /** Napis działu brany z DOM (np. legenda ustawiana przez stary kod) – zastępuje nazwę, gdy niepusty. */
  nazwaZ?: string;
  /** Liczba pozycji w dziale (np. wgranych czcionek) – mały licznik przy nazwie. */
  licznik?: number;
  /** Nagłówek grupy działów na liście (np. „Gotowe wzorce”) – stoi nad tym działem; na wąskim ekranie go nie ma. */
  naglowek?: ReactNode;
}

export function Dzialy({ dzialy, children, etykieta, poziomo = false }: {
  dzialy: Dzial[]; children: ReactNode; etykieta: string;
  /** Rząd zakładek nad treścią także na komputerze – dla działów w części okna (np. szczegóły w „Lista i szczegóły”). */
  poziomo?: boolean;
}) {
  const tresc = useRef<HTMLDivElement>(null);
  const [aktywny, ustawAktywny] = useState(dzialy[0]?.id);
  const [ukryte, ustawUkryte] = useState<string[]>([]);
  const [napisy, ustawNapisy] = useState<Record<string, string>>({});

  // Widoczność działów i napisy z DOM – śledzone, bo stary kod zmienia je po otwarciu okna (typ sekcji itp.).
  useEffect(() => {
    const el = tresc.current;
    if (!el) return undefined;
    const przelicz = () => {
      const u = dzialy.filter((d) => {
        const czesci = [...el.querySelectorAll<HTMLElement>(`:scope > [data-dzial="${d.id}"]`)];
        return czesci.length > 0 && czesci.every((c) => c.hidden);
      }).map((d) => d.id);
      ustawUkryte((s) => (s.join() === u.join() ? s : u));
      const n: Record<string, string> = {};
      for (const d of dzialy) if (d.nazwaZ) n[d.id] = el.querySelector(d.nazwaZ)?.textContent?.trim() || '';
      ustawNapisy((s) => (JSON.stringify(s) === JSON.stringify(n) ? s : n));
    };
    przelicz();
    const obs = new MutationObserver(przelicz);
    obs.observe(el, { attributes: true, attributeFilter: ['hidden'], subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, [dzialy]);

  const widoczne = dzialy.filter((d) => !ukryte.includes(d.id));
  const biezacy = widoczne.some((d) => d.id === aktywny) ? aktywny : widoczne[0]?.id;

  useLayoutEffect(() => {
    const el = tresc.current;
    if (!el) return;
    for (const c of el.querySelectorAll<HTMLElement>(':scope > [data-dzial]')) c.toggleAttribute('data-dzial-aktywny', c.dataset.dzial === biezacy);
  });

  // Rząd działów na telefonie przewija się do wybranego.
  useEffect(() => {
    const b = tresc.current?.parentElement?.querySelector<HTMLElement>(`[data-dzial-przycisk="${biezacy}"]`);
    const rzad = b?.parentElement;
    if (!b || !rzad || rzad.scrollWidth <= rzad.clientWidth) return;
    rzad.scrollTo({ left: b.offsetLeft - (rzad.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [biezacy]);

  // Pole z błędem przy zapisie: przełączenie na jego dział – „pokaz-pole” z własnego sprawdzania formularzy
  // (js/kontrolki.js) albo invalid z przeglądarki (nie bubbluje, więc nasłuch w fazie przechwytywania). Od razu w DOM:
  // zaraz potem fokus idzie na to pole, a ukrytego nie da się pokazać.
  const biezacyRef = useRef(biezacy);
  biezacyRef.current = biezacy;
  useEffect(() => {
    const el = tresc.current;
    if (!el) return undefined;
    const naBlad = (e: Event) => {
      const dz = (e.target as HTMLElement).closest<HTMLElement>('[data-dzial]')?.dataset.dzial;
      if (!dz || dz === biezacyRef.current) return;
      for (const c of el.querySelectorAll<HTMLElement>(':scope > [data-dzial]')) c.toggleAttribute('data-dzial-aktywny', c.dataset.dzial === dz);
      biezacyRef.current = dz;
      ustawAktywny(dz);
    };
    el.addEventListener('invalid', naBlad, true);
    el.addEventListener('pokaz-pole', naBlad);
    return () => { el.removeEventListener('invalid', naBlad, true); el.removeEventListener('pokaz-pole', naBlad); };
  }, []);

  // Okno otwarte od nowa zaczyna od pierwszego działu.
  useEffect(() => {
    const dlg = tresc.current?.closest('dialog');
    if (!dlg) return undefined;
    const naStart = () => { if (dlg.open) ustawAktywny(dzialy[0]?.id); };
    const obs = new MutationObserver(naStart);
    obs.observe(dlg, { attributes: true, attributeFilter: ['open'] });
    return () => obs.disconnect();
  }, [dzialy]);

  const wybierz = (id: string) => {
    ustawAktywny(id);
    // Nowy dział od góry – także gdy przewija się całe okno (zasłonka na telefonie).
    const dlg = tresc.current?.closest('dialog');
    dlg?.querySelectorAll<HTMLElement>('*').forEach((e) => { if (e.scrollTop && e.contains(tresc.current)) e.scrollTop = 0; });
    if (dlg) dlg.scrollTop = 0;
  };

  const klawisz = (e: React.KeyboardEvent, i: number) => {
    const kier = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!kier) return;
    e.preventDefault();
    const nast = widoczne[(i + kier + widoczne.length) % widoczne.length];
    wybierz(nast.id);
    (e.currentTarget.parentElement?.querySelectorAll('button')[(i + kier + widoczne.length) % widoczne.length] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className={`dzialy${poziomo ? ' dz-poziomo' : ''}`}>
      <div className="dz-lista" role="tablist" aria-label={etykieta} aria-orientation={poziomo ? 'horizontal' : 'vertical'}>
        {widoczne.map((d, i) => [
          d.naglowek ? <span key={`n:${d.id}`} className="dz-naglowek" aria-hidden="true">{d.naglowek}</span> : null,
          <button key={d.id} type="button" role="tab" className="dz-pozycja" data-dzial-przycisk={d.id} aria-selected={d.id === biezacy} tabIndex={d.id === biezacy ? 0 : -1} onClick={() => wybierz(d.id)} onKeyDown={(e) => klawisz(e, i)}>
            {d.ikona && <Ikona nazwa={d.ikona} />}
            <span>{napisy[d.id] || d.nazwa}</span>
            {d.licznik ? <span className="dz-licznik">{d.licznik}</span> : null}
          </button>,
        ])}
      </div>
      <div className="dz-tresc" ref={tresc} role="tabpanel">
        {children}
      </div>
    </div>
  );
}
