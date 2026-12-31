// Panel „Komiks” w prawej kolumnie (zamiast dawnego studia „Komiks krok po kroku” – Andrzej 31.12: ma zostać jeden
// widok): tryb i format, strony z ujęć, dymki, gotowy komiks. Bloki trybu, stron i wyglądu dymków rysuje stary kod
// (js/app/komiks-tryb.js, komiks-ujecia-okno.js, komiks-dymki-wyglad.js) – tu tylko miejsce na nie.
import { useEffect, useRef } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
export type CzescKomiksu = 'tryb' | 'strony' | 'dymki' | 'gotowe';
export interface AkcjePaneluKomiksu {
  buduj: (co: 'tryb' | 'strony' | 'dymki', el: HTMLElement) => (() => void) | void;
  ustawDymki: () => void;
  podglad: () => void;
  pdf: () => void;
  webtoon: () => void;
}

function Wstawka({ co, akcje }: { co: 'tryb' | 'strony' | 'dymki'; akcje: AkcjePaneluKomiksu }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const sprzatnij = akcje.buduj(co, el);
    return () => { sprzatnij?.(); el.replaceChildren(); };
  }, [co, akcje]);
  return <div ref={ref} className={`wstawka-komiksu wstawka-${co}`} />;
}

export function PanelKomiksu({ akcje, otwarta, onWroc, tryb = '' }: { akcje: AkcjePaneluKomiksu; otwarta: CzescKomiksu | null; onWroc: () => void; tryb?: string }) {
  useJezyk();
  const czesc = (id: CzescKomiksu, tytul: string, tresc: React.ReactNode) => (
    <details className="czesc-komiksu" data-czesc={id} open={otwarta ? otwarta === id : id === 'tryb'}>
      <summary>{tytul}</summary>
      {tresc}
    </details>
  );
  return (
    <div className="panel-komiksu">
      <header className="naglowek-swiata">
        <h3>{t('komiksPanel.tytul')}</h3>
        <button type="button" className="link-wroc" data-akcja-swiata="wroc" onClick={onWroc}>{t('komiksWidok.wrocDoKadru')}</button>
      </header>
      {czesc('tryb', t('komiksPanel.tryb'), <Wstawka co="tryb" akcje={akcje} />)}
      {czesc('strony', t('komiksPanel.strony'), <Wstawka key={tryb} co="strony" akcje={akcje} />)}
      {czesc('dymki', t('komiksPanel.dymki'), <>
        <p className="ciche">{t('komiksOkno.dymkiOpis')}</p>
        <div className="rzad-przyciskow"><Przycisk maly ikona="dymek" data-krok-akcja="dymki" onClick={akcje.ustawDymki}>{t('komiks.ustawDymki')}</Przycisk></div>
        <Wstawka co="dymki" akcje={akcje} />
      </>)}
      {czesc('gotowe', t('komiksPanel.gotowe'), <>
        <p className="ciche">{t('komiksOkno.gotoweOpis')}</p>
        <div className="rzad-przyciskow">
          <Przycisk maly ikona="oko" data-krok-akcja="podglad" onClick={akcje.podglad}>{t('komiksOkno.podglad')}</Przycisk>
          <Przycisk maly ikona="pdf" data-krok-akcja="pdf" onClick={akcje.pdf}>{t('komiksOkno.pdf')}</Przycisk>
          <Przycisk maly ikona="pobierz" data-krok-akcja="webtoon" onClick={akcje.webtoon}>{t('pasekNarzedzi.komiksWebtoon')}</Przycisk>
        </div>
      </>)}
    </div>
  );
}
