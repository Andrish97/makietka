// Okno „Współpraca” (#dlg-wspolpraca, decyzja #86; plan przejścia na React – etap okien edytora).
// Układ „Lista i szczegóły” (components.css .lista-szczegoly): po lewej osoby z dostępem i „Zaproś osobę”,
// po prawej zaproszenie albo szczegóły wybranej osoby (rola, odebranie dostępu, czekające zaproszenie).
// Dane i czynności są w js/app/wspolpraca.js (magazyn akcjeWspolpracy). Pole adresu, podpowiedzi nazw i wybór
// roli zaproszenia prowadzi stary kod przez identyfikatory, więc formularz zostaje w drzewie (ukryty, gdy
// wybrana jest osoba), a pola są niesterowane.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { WyborNiesterowany } from '../komponenty/PoleNiesterowane';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface OsobaWspolpracy {
  id: string;
  typ: 'wlasciciel' | 'wspolpracownik' | 'zaproszenie';
  tytul: string;
  opis: string;
  znak: string;
  kolor: string | null;
  rola: string;
  kod: string | null;
  ja: boolean;
}
export interface StanWspolpracy {
  projekt: string;
  wlasciciel: boolean;
  opis: string;
  osoby: OsobaWspolpracy[] | null;
  blad: string;
  /** 'zapros' – nowe zaproszenie, 'dostep' – mój dostęp (nie jestem właścicielem), inaczej id osoby. */
  wybrana: string;
  widok: 'lista' | 'szczegoly';
  gotowe: { link: string; opis: string; mail: string | null; udostepnij: boolean } | null;
}
export interface AkcjeWspolpracy {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanWspolpracy;
  wybierz: (id: string) => void;
  doListy: () => void;
  zmienRole: (id: string, rola: 'edycja' | 'odczyt') => void;
  odbierz: (id: string) => void;
  kopiujLink: (kod: string) => void;
  wyslijPonownie: (id: string) => void;
  cofnij: (id: string) => void;
  udostepnij: () => void;
}

const RODZAJ: Record<OsobaWspolpracy['typ'], string> = {
  wlasciciel: 'wspolpracaOkno.wlasciciel',
  wspolpracownik: 'wspolpracaOkno.osobaZDostepem',
  zaproszenie: 'wspolpracaOkno.czekajaceZaproszenie',
};

function Awatar({ o }: { o: OsobaWspolpracy }) {
  return <span className="awatar-maly" style={o.kolor ? { background: o.kolor } : undefined} aria-hidden="true">{o.znak}</span>;
}

export function OknoWspolpracy({ akcje: a }: { akcje: AkcjeWspolpracy }) {
  useJezyk();
  const s = useSyncExternalStore(a.sluchaj, a.stan);
  const osoba = s.osoby?.find((o) => o.id === s.wybrana) ?? null;
  const zapros = s.wybrana === 'zapros';
  const naglowek = zapros
    ? { rodzaj: t('wspolpracaOkno.noweZaproszenie'), tytul: t('formZaproszenia.zaprosOsobe') }
    : osoba
      ? { rodzaj: t(RODZAJ[osoba.typ]), tytul: osoba.ja ? `${osoba.tytul} ${t('wspolpracaOkno.ty')}` : osoba.tytul }
      : { rodzaj: t('wspolpracaOkno.udostepnionyProjekt'), tytul: t('wspolpracaOkno.twojDostep') };
  const zarzadzam = s.wlasciciel && osoba && !osoba.ja;
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="wspolpraca-tytul">{t('wspolpracaOkno.tytul')} <span className="ciche" id="wspolpraca-projekt">{s.projekt && `„${s.projekt}”`}</span></h2>
        <button type="button" className="przycisk-ikona x-okna" data-akcja="wspolpraca-zamknij" aria-label={t('dlgWspolpraca.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className={`lista-szczegoly z-lista${s.widok === 'szczegoly' ? ' ls-widok-szczegoly' : ''}`}>
        <div className="ls-kolumna-listy">
          <h3 className="ls-tytul-listy">{t('dlgWspolpraca.osobyZDostepem')}</h3>
          <ul className="ls-lista lista-linkow lista-osob" id="wspolpraca-osoby">
            {!s.wlasciciel && (
              <li className="osoba-dostep">
                <button type="button" className="link-wybor" aria-current={s.wybrana === 'dostep' || undefined} onClick={() => a.wybierz('dostep')}>
                  <strong>{t('wspolpracaOkno.twojDostep')}</strong><span className="ciche">{t('wspolpracaOkno.coMogeIOpuszczenie')}</span>
                </button>
              </li>
            )}
            {s.osoby === null && !s.blad && <li className="szkielet-wiersza">{t('wspolpraca.wczytuje')}</li>}
            {s.blad && <li className="podpowiedz">{s.blad}</li>}
            {s.osoby?.map((o) => (
              <li key={o.id} className={`osoba osoba-${o.typ}`}>
                <button type="button" className="link-wybor osoba-wybor" aria-current={s.wybrana === o.id || undefined} onClick={() => a.wybierz(o.id)}>
                  <Awatar o={o} />
                  <span className="osoba-tekst"><strong>{o.ja ? `${o.tytul} ${t('wspolpracaOkno.ty')}` : o.tytul}</strong><span className="ciche">{o.opis}</span></span>
                </button>
              </li>
            ))}
          </ul>
          {s.wlasciciel && (
            <ul className="ls-lista">
              <li className="nowy">
                <button type="button" className="link-wybor ls-dodaj" aria-current={zapros || undefined} onClick={() => a.wybierz('zapros')}>
                  <Ikona nazwa="plus" /><span>{t('formZaproszenia.zaprosOsobe')}</span>
                </button>
              </li>
            </ul>
          )}
        </div>
        <section className="ls-szczegoly" aria-labelledby="wspolpraca-szczegoly-tytul">
          <header className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" onClick={() => a.doListy()}><Ikona nazwa="wstecz" />{t('dlgWspolpraca.osobyZDostepem')}</button>
            <span className="ls-rodzaj">{naglowek.rodzaj}</span>
            <h3 className="ls-tytul" id="wspolpraca-szczegoly-tytul">{naglowek.tytul}</h3>
          </header>
          <p className="ciche" id="wspolpraca-opis" hidden={!(zapros || s.wybrana === 'dostep')}>{s.opis}</p>

          {/* Zaproszenie: formularz zostaje w drzewie (pole i podpowiedzi prowadzi js/app/wspolpraca.js). */}
          <form className="grupa-pol bez-ramki" id="form-zaproszenia" noValidate hidden={!s.wlasciciel || !zapros}>
            <div className="rzad rzad-zaproszenia">
              <div className="pole pole-z-podpowiedziami">
                <label htmlFor="wspolpraca-email"><span>{t('formZaproszenia.eMailAlboNazwa')}</span></label>
                <input type="text" id="wspolpraca-email" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={254} required placeholder={t('wspolpracaEmail.npOlaPrzykladPl')}
                  role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wspolpraca-podpowiedzi" />
                <ul className="lista-podpowiedzi" id="wspolpraca-podpowiedzi" role="listbox" hidden></ul>
              </div>
              <label className="pole"><span>{t('formZaproszenia.rola')}</span>
                <WyborNiesterowany id="wspolpraca-rola" opcje={[{ wartosc: 'edycja', tekst: t('wspolpracaRola.mozeEdytowac') }, { wartosc: 'odczyt', tekst: t('wspolpracaRola.mozeOgladac') }]} />
              </label>
            </div>
          </form>
          {zapros && s.gotowe && (
            <fieldset className="grupa-pol" id="wspolpraca-gotowe">
              <legend>{t('wspolpracaGotowe.zaproszenieGotowe')}</legend>
              <p className="podpowiedz" id="wspolpraca-gotowe-opis">{s.gotowe.opis}</p>
              <label className="pole"><span>{t('wspolpracaGotowe.linkDoZaproszeniaWazny')}</span>
                <span className="z-przyciskiem">
                  <input id="wspolpraca-link" type="text" readOnly value={s.gotowe.link} />
                  <button type="button" className="przycisk-ikona" data-akcja="wspolpraca-kopiuj" title={t('wspolpracaGotowe.kopiujLink')} aria-label={t('wspolpracaGotowe.kopiujLinkDoZaproszenia')}><Ikona nazwa="kopiuj" /></button>
                </span>
              </label>
              {(s.gotowe.mail || s.gotowe.udostepnij) && (
                <div className="rzad-przyciskow">
                  {s.gotowe.mail && <a className="przycisk" id="wspolpraca-mail" href={s.gotowe.mail}><Ikona nazwa="koperta" />{t('wspolpracaMail.wyslijZeSwojejPoczty')}</a>}
                  {s.gotowe.udostepnij && <button type="button" className="przycisk" id="wspolpraca-udostepnij" onClick={() => a.udostepnij()}><Ikona nazwa="wyslij" />{t('wspolpracaUdostepnij.udostepnij')}</button>}
                </div>
              )}
            </fieldset>
          )}

          {osoba && (
            <div className="osoba-szczegoly">
              <div className={`osoba-karta osoba-${osoba.typ}`}><Awatar o={osoba} /><p className="ciche">{osoba.opis}</p></div>
              {zarzadzam && osoba.typ === 'wspolpracownik' && (
                <label className="pole"><span>{t('formZaproszenia.rola')}</span>
                  <Lista etykieta={t('wspolpraca.rola', { kto: osoba.tytul })} wartosc={osoba.rola === 'odczyt' ? 'odczyt' : 'edycja'} onZmiana={(r) => a.zmienRole(osoba.id, r)}
                    opcje={[{ wartosc: 'edycja', tekst: t('wspolpracaRola.mozeEdytowac') }, { wartosc: 'odczyt', tekst: t('wspolpracaRola.mozeOgladac') }]} />
                </label>
              )}
              {zarzadzam && osoba.typ === 'zaproszenie' && (
                <div className="rzad-przyciskow">
                  {osoba.kod && <button type="button" className="przycisk" onClick={() => a.kopiujLink(osoba.kod!)}><Ikona nazwa="kopiuj" />{t('wspolpracaOkno.kopiujLink')}</button>}
                  <button type="button" className="przycisk" onClick={() => a.wyslijPonownie(osoba.id)}><Ikona nazwa="wyslij" />{t('wspolpracaOkno.wyslijPonownie')}</button>
                </div>
              )}
            </div>
          )}

        </section>
      </div>
      {/* Zasada Andrzeja: przyciski okna zawsze w stopce na samym dole. Czynność wybranej pozycji (zaproś, odbierz,
          cofnij, opuść) stoi w stopce: usuwające po lewej, „Zaproś” jako główny po prawej, obok „Gotowe”; na wąskim ekranie stopka jest tylko w widoku szczegółów (components.css). */}
      <div className="przyciski-dialogu" id="wspolpraca-stopka">
        {zarzadzam && osoba.typ === 'wspolpracownik' && <button type="button" className="przycisk niebezpieczny ls-akcja-stopki" id="wspolpraca-odbierz" onClick={() => a.odbierz(osoba.id)}>{t('wspolpracaOkno.odbierzDostep')}</button>}
        {zarzadzam && osoba.typ === 'zaproszenie' && <button type="button" className="przycisk niebezpieczny ls-akcja-stopki" id="wspolpraca-cofnij" onClick={() => a.cofnij(osoba.id)}>{t('wspolpracaOkno.cofnij')}</button>}
        {s.wybrana === 'dostep' && <button type="button" className="przycisk niebezpieczny ls-akcja-stopki" data-akcja="wspolpraca-opusc"><Ikona nazwa="wyloguj" />{t('wspolpracaStopka.opuscProjekt')}</button>}
        <span className="odstep" />
        <button type="button" className="przycisk" data-akcja="wspolpraca-zamknij">{t('wspolpracaOkno.gotowe')}</button>
        {zapros && <button type="submit" form="form-zaproszenia" className="przycisk glowny ls-akcja-stopki" id="wspolpraca-zapros"><Ikona nazwa="koperta" />{t('wspolpracaZapros.zapros')}</button>}
      </div>
    </div>
  );
}
