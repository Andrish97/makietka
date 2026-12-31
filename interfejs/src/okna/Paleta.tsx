// Paleta poleceń (Ctrl+K / ⌘K, #103): pole szukania i lista pasujących działań. Listę poleceń (przyciski na ekranie
// i rejestr akcji), dopasowanie i wykonanie trzyma js/paleta-polecen.js – tu tylko pole, lista i klawisze.
import { useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface PozycjaPalety { nazwa: string; opis: string; skrot?: string }
export interface StanPalety { zapytanie: string; widoczne: PozycjaPalety[]; wybrany: number; nr: number }
export interface AkcjePalety {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanPalety;
  szukaj: (zapytanie: string) => void;
  wybierz: (i: number) => void;
  wykonaj: (i: number) => void;
}

export function Paleta({ akcje }: { akcje: AkcjePalety }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const id = useId();
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => { lista.current?.children[s.wybrany]?.scrollIntoView({ block: 'nearest' }); }, [s.wybrany, s.widoczne]);
  const klawisz = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); akcje.wybierz(Math.min(s.widoczne.length - 1, s.wybrany + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); akcje.wybierz(Math.max(0, s.wybrany - 1)); }
    else if (e.key === 'Enter' && s.widoczne[s.wybrany]) { e.preventDefault(); akcje.wykonaj(s.wybrany); }
  };
  return (
    <>
      <input key={s.nr} type="search" className="paleta-pole" value={s.zapytanie} placeholder={t('paletaPolecen.szukajPoleceniaNpPdf')}
        aria-label={t('paletaPolecen.szukajPolecenia')} autoComplete="off" spellCheck={false} role="combobox" aria-expanded
        aria-controls={`${id}-lista`} aria-activedescendant={s.widoczne.length ? `${id}-${s.wybrany}` : undefined}
        onChange={(e) => akcje.szukaj(e.target.value)} onKeyDown={klawisz} />
      <ul ref={lista} id={`${id}-lista`} className="paleta-lista" role="listbox" aria-label={t('paletaPolecen.polecenia')}>
        {s.widoczne.map((p, i) => (
          <li key={`${i}-${p.nazwa}`} id={`${id}-${i}`} role="option" aria-selected={i === s.wybrany} onClick={() => akcje.wykonaj(i)}>
            <span>{p.nazwa}{p.skrot && <kbd>{p.skrot}</kbd>}</span>
            {p.opis && <span className="ciche">{p.opis}</span>}
          </li>
        ))}
      </ul>
      <p className="paleta-pusto ciche" hidden={s.widoczne.length > 0}>{t('paletaPolecen.nicNiePasuje')}</p>
    </>
  );
}
