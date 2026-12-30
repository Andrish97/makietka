// Okno „Zastosuj markę do projektu” (#dlg-marka-zastosuj, plan przejścia na React – etap okien edytora): treść
// w React, <dialog> zostaje w index.html. Propozycja mapowania i samo zastosowanie są w js/app/marka-zastosuj.js.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista, type OpcjaListy } from '../komponenty/Lista';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface WierszKoloru { kolor: string; ile: number; wybor: string }
export interface WierszCzcionki { nazwa: string; ile: number; wybor: string; opcje: OpcjaListy<string>[] }
export interface WierszStylu { nazwa: string; czcionka: string; kolor: string; rozmiar: string; nowy: boolean }
export interface StanMarkiZastosuj {
  zestawy: OpcjaListy<string>[]; wybrany: string;
  kolory: WierszKoloru[]; opcjeKolorow: OpcjaListy<string>[]; czcionki: WierszCzcionki[]; style: WierszStylu[];
  pokazKolory: boolean; pokazCzcionki: boolean; styleTak: boolean; moznaZastosowac: boolean;
}
export interface AkcjeMarkiZastosuj {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanMarkiZastosuj;
  wybierzZestaw: (id: string) => void;
  ustawKolor: (kolor: string, w: string) => void;
  ustawCzcionke: (nazwa: string, w: string) => void;
  ustawStyle: (tak: boolean) => void;
  zamknij: () => void;
}

export function OknoMarkiZastosuj({ akcje }: { akcje: AkcjeMarkiZastosuj }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz" id="form-marka-zastosuj">
      <div className="naglowek-dialogu">
        <h2 id="marka-zastosuj-tytul">{t('markaZastosujTytul.zastosujMarkeDoProjektu')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('formMarkaZastosuj.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('formMarkaZastosuj.koloryICzcionkiProjektu')}</p>
      {s.zestawy.length > 1 && (
        <div className="pole" id="marka-zastosuj-zestaw-pole"><span>{t('markaZastosujZestawPole.zestawMarki')}</span>
          <Lista opcje={s.zestawy} wartosc={s.wybrany} onZmiana={akcje.wybierzZestaw} etykieta={t('markaZastosujZestawPole.zestawMarki')} />
        </div>
      )}
      <fieldset className="grupa-pol" hidden={!s.pokazKolory}><legend>{t('formMarkaZastosuj.kolory')}</legend>
        <ul className="mapowanie-marki mapowanie-kolory" id="marka-mapa-kolory">
          {s.kolory.map((k) => (
            <li key={k.kolor}>
              <span className="probka" style={{ background: k.kolor }} /><span className="ciche nazwa-mapowania">{k.kolor} · {k.ile}×</span><span aria-hidden="true">→</span>
              <span className="probka po" style={{ background: k.wybor }} />
              <Lista opcje={[{ wartosc: k.kolor, tekst: t('markaZastosujOkno.bezZmian') }, ...s.opcjeKolorow]} wartosc={k.wybor} onZmiana={(w) => akcje.ustawKolor(k.kolor, w)} etykieta={t('markaZastosujOkno.kolorMarkiDla', { kolor: k.kolor })} />
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="grupa-pol" hidden={!s.pokazCzcionki}><legend>{t('formMarkaZastosuj.czcionki')}</legend>
        <ul className="mapowanie-marki mapowanie-czcionki" id="marka-mapa-czcionki">
          {s.czcionki.map((c) => (
            <li key={c.nazwa}>
              <span className="czcionka-proba" style={{ fontFamily: `'${c.nazwa}'` }}>Aa</span>
              <span className="nazwa-mapowania"><span data-bez-tlumaczenia>{c.nazwa}</span> <span className="ciche">· {c.ile}×</span></span><span aria-hidden="true">→</span>
              <Lista opcje={[{ wartosc: c.nazwa, tekst: t('markaZastosujOkno.bezZmian') }, ...c.opcje]} wartosc={c.wybor} onZmiana={(w) => akcje.ustawCzcionke(c.nazwa, w)} etykieta={t('markaZastosujOkno.czcionkaMarkiDla', { nazwa: c.nazwa })} />
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="grupa-pol" hidden={!s.style.length}><legend>{t('formMarkaZastosuj.styleTekstu')}</legend>
        <label className="przelacznik"><input type="checkbox" id="marka-style-tak" checked={s.styleTak} onChange={(e) => akcje.ustawStyle(e.target.checked)} /><span>{t('formMarkaZastosuj.przeniesStyleTekstuMarki')}</span></label>
        <ul className="mapowanie-marki mapowanie-style" id="marka-mapa-style">
          {s.style.map((st) => (
            <li key={st.nazwa}>
              <span className="czcionka-proba" style={{ fontFamily: `'${st.czcionka}'`, color: st.kolor }}>Aa</span>
              <span className="nazwa-mapowania"><span data-bez-tlumaczenia>{st.nazwa}</span> <span className="ciche">· {st.czcionka} {st.rozmiar} pt</span></span>
              <span className="ciche">{t(st.nowy ? 'markaZastosujOkno.nowyStyl' : 'markaZastosujOkno.zaktualizujeStyl')}</span>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="podpowiedz" id="marka-zastosuj-opis">{t('markaZastosuj.podpowiedzKazdyKolorDostal')}</p>
      <div className="przyciski-dialogu">
        <Przycisk onClick={akcje.zamknij}>{t('formMarkaZastosuj.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="ok" id="marka-zastosuj-ok" disabled={!s.moznaZastosowac}>{t('markaZastosujOk.zastosuj')}</Przycisk>
      </div>
    </form>
  );
}
