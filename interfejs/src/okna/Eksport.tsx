// Okno „Eksport” (#dlg-eksport; silnik eksportów, krok 1): wszystkie formaty w jednym miejscu, w układzie
// „Lista i szczegóły” – po lewej formaty w grupach (Druk, Obrazy, Inne programy, Tekst), po prawej do czego służy
// wybrany format, co obejmuje i jaki plik powstanie. „Eksportuj” wykonuje go od razu, „Dalej…” otwiera okno jego
// ustawień (PDF, druk w domu, obrazy stron, seria). Spis formatów: js/eksport-formaty.js, okno: js/app/eksport-okno.js.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface FormatEksportu { id: string; grupa: string; ikona: string; nazwa: string; opis: string; zakres: 'projekt' | 'strona' | 'wybor'; dalej?: boolean; rozszerzenie: string }
export interface StanEksportu {
  grupy: { id: string; nazwa: string }[];
  formaty: FormatEksportu[];
  wybrany: string;
  szczegoly: boolean; // wąski ekran: widok szczegółów zamiast listy
}
export interface AkcjeEksportu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanEksportu;
  wybierz: (id: string) => void;
  doListy: () => void;
  eksportuj: () => void;
  zamknij: () => void;
}

const ZAKRES = { projekt: 'eksport.zakresProjekt', strona: 'eksport.zakresStrona', wybor: 'eksport.zakresWybor' } as const;

export function OknoEksportu({ akcje }: { akcje: AkcjeEksportu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const f = s.formaty.find((x) => x.id === s.wybrany) || s.formaty[0];
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="eksport-tytul">{t('eksport.tytul')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('eksport.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className={`lista-szczegoly z-lista okno-eksportu${s.szczegoly ? ' ls-widok-szczegoly' : ''}`}>
        <div className="ls-kolumna-listy">
          {s.grupy.map((g) => (
            <div key={g.id} className="grupa-eksportu">
              <h3 className="ls-tytul-listy">{t(g.nazwa)}</h3>
              <ul className="ls-lista lista-linkow lista-formatow" data-grupa={g.id}>
                {s.formaty.filter((x) => x.grupa === g.id).map((x) => (
                  <li key={x.id}>
                    <button type="button" className="link-wybor format-wybor" data-format={x.id} aria-current={x.id === f.id ? 'true' : undefined} onClick={() => akcje.wybierz(x.id)}>
                      <Ikona nazwa={x.ikona} /><span className="format-nazwa">{t(x.nazwa)}</span>{x.rozszerzenie && x.rozszerzenie !== t(x.nazwa) && <small className="format-plik">{x.rozszerzenie}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="ls-szczegoly">
          <div className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" onClick={akcje.doListy}><Ikona nazwa="wstecz" />{t('eksport.wszystkie')}</button>
            <span className="ls-rodzaj">{t(s.grupy.find((g) => g.id === f.grupa)?.nazwa || '')}</span>
            <h3 className="ls-tytul" id="eksport-format">{t(f.nazwa)}</h3>
          </div>
          <p className="opis-formatu-eksportu">{t(f.opis)}</p>
          <dl className="fakty-eksportu">
            <dt>{t('eksport.zakres')}</dt><dd>{t(ZAKRES[f.zakres])}</dd>
            <dt>{t('eksport.plik')}</dt><dd>{f.rozszerzenie || t('eksport.plikBezPliku')}</dd>
          </dl>
        </div>
      </div>
      {/* Przyciski zawsze w stopce na samym dole okna (na wąskim ekranie tylko w widoku szczegółów – components.css). */}
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <Przycisk onClick={akcje.zamknij}>{t('eksport.anuluj')}</Przycisk>
        <Przycisk rodzaj="glowny" id="eksport-wykonaj" ikona={f.dalej ? undefined : 'pobierz'} onClick={akcje.eksportuj}>{t(f.dalej ? 'eksport.dalej' : 'eksport.eksportuj')}</Przycisk>
      </div>
    </div>
  );
}
