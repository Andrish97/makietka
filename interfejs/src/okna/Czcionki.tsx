// Okno „Czcionki” (#dlg-czcionki, plan przejścia na React – etap okien edytora): treść w React, okno <dialog>
// zostaje w index.html. Wgrywanie, „Moje czcionki”, zmiana nazwy rodziny i pobieranie zestawu są w
// js/okno-czcionek.js (stan i akcje), same czcionki w js/czcionki.js i js/moje-czcionki.js.
import { useSyncExternalStore, type CSSProperties, type KeyboardEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { Dzialy } from '../komponenty/Dzialy';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface CzcionkaWlasna { id: string; rodzina: string; waga: number; kursywa: boolean; opis: string }
export interface CzcionkaMoja { rodzina: string; opis: string; styl: CSSProperties | null }
export interface CzcionkaZestawu { nazwa: string; opis: string }
export interface StanCzcionek { wlasne: CzcionkaWlasna[]; moje: CzcionkaMoja[]; zestaw: CzcionkaZestawu[] }
export interface AkcjeCzcionek {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanCzcionek;
  zamknij: () => void;
  wgraj: () => void;
  usun: (id: string) => void;
  zmienRodzine: (id: string, nazwa: string) => void;
  dodajZMoich: (rodzina: string) => void;
  usunZMoich: (rodzina: string) => void;
  pobierzZestaw: (rodziny?: string[]) => void;
}

export function OknoCzcionek({ akcje }: { akcje: AkcjeCzcionek }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const zatwierdz = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } };
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="czcionki-tytul">{t('dlgCzcionki.czcionki')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="czcionki-zamknij" data-ikona="zamknij" aria-label={t('czcionkiZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      {/* Działy (komponenty/Dzialy.tsx): czcionki projektu, moje czcionki z innych projektów, zestaw Makietki. */}
      <Dzialy etykieta={t('dlgCzcionki.dzialy')} dzialy={[
        { id: 'projekt', nazwa: t('dlgCzcionki.dzialProjekt'), ikona: 'tekst', licznik: new Set(s.wlasne.map((c) => c.rodzina)).size },
        { id: 'moje', nazwa: t('dlgCzcionki.dzialMoje'), ikona: 'chmura', licznik: s.moje.length },
        { id: 'zestaw', nazwa: t('dlgCzcionki.dzialZestaw'), ikona: 'pobierz', licznik: s.zestaw.length },
      ]}>
      {/* Stały napis ze słownika (z <code>) – bez danych użytkownika. */}
      <p data-dzial="projekt" className="ciche" dangerouslySetInnerHTML={{ __html: t('czcionkiOkno.wstep') }} />
      <fieldset data-dzial="projekt" className="grupa-pol">
        <legend>{t('dlgCzcionki.wlasneCzcionkiProjektu')}</legend>
        {s.wlasne.length > 0 && <ul className="lista-czcionek" id="czcionki-wlasne">
          {s.wlasne.map((c) => (
            <li key={c.id}>
              <span className="probka" style={{ fontFamily: `"${c.rodzina}"`, fontWeight: c.waga, fontStyle: c.kursywa ? 'italic' : 'normal' }}>{t('oknoCzcionek.zazolcGeslaJazn0123')}</span>
              <label className="pole"><span>{t('czcionkiOkno.rodzina')}</span>
                <input key={c.rodzina} data-rodzina={c.id} maxLength={60} aria-label={t('oknoCzcionek.nazwaRodzinyCzcionki')} defaultValue={c.rodzina}
                  onBlur={(e) => { if (e.target.value !== c.rodzina) akcje.zmienRodzine(c.id, e.target.value); }} onKeyDown={zatwierdz} />
              </label>
              <span className="opis">{c.opis}</span>
              <button type="button" className="przycisk-ikona" data-usun={c.id} data-ikona="kosz" title={t('czcionkiOkno.usunCzcionkeZProjektu')} aria-label={t('czcionkiOkno.usunCzcionke')} onClick={() => akcje.usun(c.id)}><Ikona nazwa="kosz" /></button>
            </li>
          ))}
        </ul>}
        {!s.wlasne.length && <p className="podpowiedz" id="czcionki-pusto">{t('czcionkiPusto.nieWgranoJeszczeZadnej')}</p>}
        <div className="rzad-przyciskow"><Przycisk id="czcionki-wgraj" rodzaj="glowny" ikona="wyslij" onClick={akcje.wgraj}>{t('czcionkiWgraj.wgrajPlikiCzcionek')}</Przycisk></div>
      </fieldset>
      <fieldset data-dzial="moje" className="grupa-pol">
        <legend>{t('dlgCzcionki.mojeCzcionkiZInnych')}</legend>
        {s.moje.length > 0 && <ul className="lista-czcionek moje" id="czcionki-moje">
          {s.moje.map((c) => (
            <li key={c.rodzina} data-rodzina={c.rodzina}>
              <span className="probka" style={c.styl ?? undefined}>{c.rodzina}</span>
              <span className="opis">{c.opis}</span>
              <Przycisk data-dodaj={c.rodzina} onClick={() => akcje.dodajZMoich(c.rodzina)}>{t('czcionkiOkno.dodajDoProjektu')}</Przycisk>
              <button type="button" className="przycisk-ikona" data-zapomnij={c.rodzina} data-ikona="kosz" title={t('oknoCzcionek.usunZMoichCzcionek')} aria-label={t('oknoCzcionek.usunZMoichCzcionek2')} onClick={() => akcje.usunZMoich(c.rodzina)}><Ikona nazwa="kosz" /></button>
            </li>
          ))}
        </ul>}
        {!s.moje.length && <p className="podpowiedz" id="czcionki-moje-pusto">{t('czcionkiMojePusto.tuPojawiaSieCzcionki')}</p>}
      </fieldset>
      <fieldset data-dzial="zestaw" className="grupa-pol">
        <legend>{t('dlgCzcionki.zestawCzcionekMakietki')}</legend>
        <p className="podpowiedz">{t('dlgCzcionki.oficjalnyZestawAplikacjiTen')}</p>
        <ul className="lista-czcionek zestaw" id="czcionki-zestaw">
          {s.zestaw.map((c) => (
            <li key={c.nazwa} data-rodzina={c.nazwa}>
              <span className="nazwa-rodziny" data-bez-tlumaczenia="">{c.nazwa}</span>
              <span className="probka" style={{ fontFamily: `"${c.nazwa}"` }}>{t('oknoCzcionek.zazolcGeslaJazn')}</span>
              <span className="opis">{c.opis}</span>
              <button type="button" className="przycisk-ikona" data-ikona="pobierz" title={t('oknoCzcionek.pobierzPlikiCzcionki', { nazwa: c.nazwa })} aria-label={t('oknoCzcionek.pobierzPlikiCzcionki', { nazwa: c.nazwa })} onClick={() => akcje.pobierzZestaw([c.nazwa])}><Ikona nazwa="pobierz" /></button>
            </li>
          ))}
        </ul>
        <div className="rzad-przyciskow"><Przycisk id="czcionki-pobierz-zestaw" ikona="pobierz" onClick={() => akcje.pobierzZestaw()}>{t('czcionkiPobierzZestaw.pobierzCalyZestawZip')}</Przycisk></div>
      </fieldset>
      </Dzialy>
    </div>
  );
}
