// Okno „Wzorce stron” (#dlg-wzorce, plan przejścia na React – etap okien edytora): treść w React, <dialog> zostaje
// w index.html. Listę wzorców projektu (#lista-wzorcow, z miniaturami) rysuje dalej wspólny kod listy stron
// (js/app/lista-stron.js) – React zostawia ją pustą. Menu wzorca (#menu-wzorca) pokazuje i ustawia lista-stron.js;
// kliknięcia obsługuje js/app/edytor-start.js (data-op, data-standard, data-akcja).
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { Dzialy } from '../komponenty/Dzialy';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface KartaWzorca { klucz: string; nazwa: string; opis: string; svg: string; tytul: string }
export interface GrupaWzorcow { nazwa: string; karty: KartaWzorca[] }
export interface StanWzorcow { sekcja: string; grupy: GrupaWzorcow[] }
export interface AkcjeWzorcow { sluchaj: (f: () => void) => () => void; stan: () => StanWzorcow; zamknij: () => void }

// Stały napis ze słownika z pogrubieniem (bez danych użytkownika poza nazwą sekcji, która trafia jako tekst niżej).
const html = (klucz: string) => ({ __html: t(klucz) });

export function OknoWzorcow({ akcje }: { akcje: AkcjeWzorcow }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <>
      <div className="formularz">
        <div className="naglowek-dialogu">
          <h2 id="wzorce-tytul">{t('dlgWzorce.wzorceStron')}</h2>
          <button type="button" className="przycisk-ikona x-okna" id="wzorce-zamknij" aria-label={t('wzorceZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
        </div>
        <Dzialy etykieta={t('dlgWzorce.dzialy')} dzialy={[
          { id: 'projekt', nazwa: t('dlgWzorce.wTymProjekcie'), ikona: 'wzorzec' },
          ...s.grupy.map((g, i) => ({ id: `g${i}`, nazwa: g.nazwa, licznik: g.karty.length, naglowek: i === 0 ? t('dlgWzorce.gotoweWzorce') : undefined })),
        ]}>
          {/* Co to jest i po co (#164): rysunek „jeden wzorzec → wiele stron” i trzy krótkie zdania. */}
          <div data-dzial="projekt" className="wzorce-wyjasnienie">
            <svg className="wzorce-rysunek" viewBox="0 0 220 86" aria-hidden="true">
              <rect className="wr-kartka wr-wzor" x="4" y="8" width="52" height="70" rx="2" /><rect className="wr-pas" x="10" y="14" width="40" height="3" rx="1" /><text x="30" y="73" className="wr-nr">{'{nr}'}</text>
              <text x="30" y="46" className="wr-podpis">{t('dlgWzorce.wzorzec')}</text>
              <path className="wr-strzalka" d="M64 43h22m-6-6 6 6-6 6" />
              <g><rect className="wr-kartka" x="96" y="8" width="36" height="50" rx="2" /><rect className="wr-pas" x="100" y="12" width="28" height="2.4" rx="1" /><rect className="wr-tresc" x="101" y="18" width="26" height="26" rx="1" /><text x="114" y="54" className="wr-nr">1</text></g>
              <g><rect className="wr-kartka" x="138" y="16" width="36" height="50" rx="2" /><rect className="wr-pas" x="142" y="20" width="28" height="2.4" rx="1" /><rect className="wr-tresc" x="143" y="26" width="26" height="14" rx="1" /><text x="156" y="62" className="wr-nr">2</text></g>
              <g><rect className="wr-kartka" x="180" y="24" width="36" height="50" rx="2" /><rect className="wr-pas" x="184" y="28" width="28" height="2.4" rx="1" /><rect className="wr-tresc" x="185" y="34" width="26" height="20" rx="1" /><text x="198" y="70" className="wr-nr">3</text></g>
            </svg>
            <ul className="wzorce-punkty">
              <li dangerouslySetInnerHTML={html('wzorceOkno.punkt1')} />
              <li dangerouslySetInnerHTML={html('wzorceOkno.punkt2')} />
              <li id="wzorce-sekcja-opis">{t('wzorceOkno.punkt3', { sekcja: s.sekcja })}</li>
            </ul>
          </div>
          <fieldset data-dzial="projekt" className="grupa-pol">
            <legend>{t('dlgWzorce.wTymProjekcie')}</legend>
            <ol className="galeria-wzorcow" id="lista-wzorcow" />
            <div className="rzad-przyciskow"><Przycisk akcja="wzorzec-dodaj" ikona="plus">{t('dlgWzorce.narysujWlasnyWzorzec')}</Przycisk></div>
          </fieldset>
          {/* Gotowe wzorce: każda grupa to osobny dział. Kliknięcie karty obsługuje js/app/edytor-start.js (data-standard w #dlg-wzorce). */}
          {s.grupy.map((g, i) => (
            <fieldset key={g.nazwa} data-dzial={`g${i}`} className="grupa-pol">
              <legend>{g.nazwa}</legend>
              <p className="podpowiedz">{t('dlgWzorce.dopasowujaSieDoFormatu')}</p>
              <ul className="galeria-wzorcow standardowe" id={i === 0 ? 'wzorce-standardowe' : undefined}>
                {g.karty.map((w) => (
                  <li key={w.klucz} className="wzorzec standardowy">
                    {/* Cała karta jest przyciskiem: podgląd, nazwa, opis i „+ Dodaj” (#109, #164). Podgląd – SVG z kodu. */}
                    <button type="button" className="karta-wzorca dodaj-standardowy" data-standard={w.klucz} title={w.tytul} aria-label={w.tytul}>
                      <span className="podglad-wzorca" dangerouslySetInnerHTML={{ __html: w.svg }} />
                      <span className="opis-wzorca"><strong className="nazwa" data-bez-tlumaczenia>{w.nazwa}</strong><small>{w.opis}</small></span>
                      <span className="znak-dodaj"><Ikona nazwa="plus" rozmiar={16} /><span>{t('wzorce.dodaj')}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </Dzialy>
      </div>
      {/* Menu wzorca: pokazuje je i ustawia (data-id, wyłączone pozycje) js/app/lista-stron.js – React go nie odświeża. */}
      <div className="menu menu-strony" id="menu-wzorca" role="menu" hidden>
        <button role="menuitem" data-akcja="wzorzec-nazwa">{t('menuWzorca.zmienNazwe')}</button>
        <button role="menuitem" data-akcja="wzorzec-duplikuj">{t('menuWzorca.duplikuj')}</button>
        <button role="menuitem" data-akcja="wzorzec-gora" title={t('menuWzorca.wzorzecWyzejNaLiscie')}>{t('menuWzorca.przesunWyzej')}</button>
        <button role="menuitem" data-akcja="wzorzec-dol">{t('menuWzorca.przesunNizej')}</button>
        <hr />
        <button role="menuitem" className="niebezpieczny" data-akcja="wzorzec-usun">{t('menuWzorca.usunWzorzec')}</button>
      </div>
    </>
  );
}
