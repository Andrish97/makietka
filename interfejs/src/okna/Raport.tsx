// Okno raportu przeniesienia (#dlg-raport-przeniesienia, #232): przed zapisem dla innego programu albo po odczycie
// z niego – co przeszło bez zmian, co zamieniło się w obraz, co uproszczono, co się nie przeniosło i co zrobić po
// stronie programu. „Pokaż” zamyka okno i zaznacza pierwszy taki element. Dane: js/app/raport-okno.js (grupy
// z klasy Raport w js/raport-przeniesienia.js). Opisy z modułów danych są po polsku – t() zna je ze słownika.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface PozycjaRaportu { powod: string; ile: number; strony: number[]; pokaz: boolean }
export interface StanRaportu {
  tytul: string;
  wstep: string;
  ok: number;
  grupy: { rodzaj: string; nazwa: string; pozycje: PozycjaRaportu[] }[];
  przycisk: string;
  anuluj: string;
}
export interface AkcjeRaportu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanRaportu;
  pokaz: (rodzaj: string, i: number) => void;
  zamknij: () => void;
}

const gdzie = (strony: number[]) => (strony.length
  ? ` – ${t('raportPrzeniesienia.gdzie', { n: strony.length, lista: strony.length > 10 ? `${strony.slice(0, 10).join(', ')}…` : strony.join(', ') })}`
  : '');

export function OknoRaportu({ akcje }: { akcje: AkcjeRaportu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="raport-tytul">{t(s.tytul)}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('raportPrzeniesienia.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      {s.wstep && <p className="ciche raport-wstep">{t(s.wstep)}</p>}
      <p className="raport-ok">{t('raportPrzeniesienia.bezZmianIle', { n: s.ok })}</p>
      <div className="raport-lista">
        {s.grupy.map((g) => (
          <section key={g.rodzaj} className="raport-grupa">
            <h3>{t(g.nazwa)}</h3>
            <ul className={`lista-uwag raport-${g.rodzaj}`}>
              {g.pozycje.map((x, i) => (
                <li key={`${x.powod}-${i}`}>
                  <span>{`${t(x.powod)}${x.ile > 1 ? ` (${x.ile})` : ''}${gdzie(x.strony)}`}</span>
                  {x.pokaz && <button type="button" className="przycisk maly" title={t('raportPrzeniesienia.zamknijOknoIPokaz')} onClick={() => akcje.pokaz(g.rodzaj, i)}>{t('raportPrzeniesienia.pokaz')}</button>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!s.grupy.length && <p>{t('raportPrzeniesienia.wszystkoPrzeszloBezZmian')}</p>}
      </div>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        {s.anuluj && <button className="przycisk" value="nie">{t(s.anuluj)}</button>}
        <button className="przycisk glowny" value="tak">{t(s.przycisk)}</button>
      </div>
    </form>
  );
}
