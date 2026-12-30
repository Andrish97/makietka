// Okno „Kolory projektu” (#dlg-kolory-druku, plan przejścia na React – etap okien edytora): treść w React, okno
// <dialog> zostaje w index.html. Zakres (projekt albo sekcja), tryb druku, kolory dodatkowe i zmiany projektu są
// w js/app/kolory-druku-okno.js (stan i akcje), reguły kolorów w js/kolory-druku.js.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista, type OpcjaListy } from '../komponenty/Lista';
import { PoleKoloru } from '../komponenty/PoleKoloru';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface UzytyKolor { kolor: string; nazwa: string; ile: string }
export interface SpotWidok { id: string; nazwa: string; cmyk: number[]; probka: string }
export interface Wykonczenie { etykieta: string; opis: string }
export interface StanKolorow {
  zakresy: OpcjaListy<string>[]; zakres: string; pokazZakres: boolean;
  uzyteTytul: string; uzyteOpis: string; uzyte: UzytyKolor[];
  wSekcji: boolean; tryb: string; trybOpis: string;
  pokazSpotTrybu: boolean; spotyTrybu: OpcjaListy<string>[]; spotTrybu: string; spotTrybuWylaczony: boolean;
  zle: string;
  spoty: SpotWidok[]; wykonczenia: Wykonczenie[];
}
export interface AkcjeKolorow {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKolorow;
  ustawZakres: (z: string) => void;
  zamienKolor: (stary: string, nowy: string) => void;
  ustawTryb: (tryb: string) => void;
  ustawSpotTrybu: (id: string) => void;
  zamienNaDozwolone: () => void;
  nazwijSpot: (id: string, nazwa: string) => void;
  zmienCmyk: (id: string, j: number, wartosc: string) => void;
  usunSpot: (id: string) => void;
  dodajSpot: () => void;
}

const TRYBY: [string, string][] = [['pelny', 'koloryTryb.pelnyKolor'], ['szarosc', 'koloryTryb.skalaSzarosci'], ['czb1', 'koloryTryb.czB1Kolor']];

export function OknoKolorowDruku({ akcje }: { akcje: AkcjeKolorow }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const tryb = (wartosc: string, napis: string, id?: string) => (
    <label key={wartosc} id={id}><input type="radio" name="tryb-kolorow" value={wartosc} checked={s.tryb === wartosc} onChange={() => akcje.ustawTryb(wartosc)} /><span>{t(napis)}</span></label>
  );
  const zatwierdz = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } };
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="kolory-druku-tytul">{t('koloryDrukuTytul.koloryProjektu')}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-akcja="kolory-druku-zamknij" data-ikona="zamknij" aria-label={t('dlgKoloryDruku.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('dlgKoloryDruku.koloryUzyteWProjekcie')}</p>
      {s.pokazZakres && (
        <div className="pole" id="kolory-zakres-pole"><span>{t('koloryZakresPole.dotyczy')}</span><Lista opcje={s.zakresy} wartosc={s.zakres} onZmiana={akcje.ustawZakres} etykieta={t('koloryZakresPole.dotyczy')} /></div>
      )}
      <fieldset className="grupa-pol">
        <legend id="kolory-uzyte-tytul">{s.uzyteTytul}</legend>
        <p className="podpowiedz" id="kolory-uzyte-opis">{s.uzyteOpis}</p>
        <ul className="lista-uzytych-kolorow" id="kolory-uzyte">
          {s.uzyte.map((u) => (
            <li key={u.kolor}>
              <label className="uzyty-kolor">
                <PoleKoloru wartosc={u.kolor} onZmiana={(nowy) => akcje.zamienKolor(u.kolor, nowy)} etykieta={t('koloryDrukuOkno.zamienKolor', { nazwa: u.nazwa })} />
                <span className="uzyty-opis"><b data-bez-tlumaczenia="">{u.nazwa}</b><small>{u.ile}</small></span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('dlgKoloryDruku.drukKolorow')}</legend>
        <div className="przelacznik-segmentowy" id="kolory-tryb" role="radiogroup" aria-label={t('koloryTryb.trybKolorowWDruku')}>
          {s.wSekcji && tryb('dziedzicz', 'koloryTrybDziedzicz.jakWProjekcie', 'kolory-tryb-dziedzicz')}
          {TRYBY.map(([w, n]) => tryb(w, n))}
        </div>
        {s.pokazSpotTrybu && (
          <div className="pole" id="kolory-tryb-spot-pole"><span>{t('koloryTrybSpotPole.kolorDodatkowyTrybu')}</span><Lista opcje={s.spotyTrybu} wartosc={s.spotTrybu} onZmiana={akcje.ustawSpotTrybu} wylaczona={s.spotTrybuWylaczony} etykieta={t('koloryTrybSpotPole.kolorDodatkowyTrybu')} /></div>
        )}
        <p className="podpowiedz" id="kolory-tryb-opis">{s.trybOpis}</p>
        {s.zle && (
          <div className="rzad-przyciskow" id="kolory-tryb-zle">
            <span className="ciche" id="kolory-tryb-zle-opis">{s.zle}</span>
            <Przycisk id="kolory-tryb-zamien" onClick={akcje.zamienNaDozwolone}>{t('koloryTrybZamien.zamienNaNajblizszeDozwolone')}</Przycisk>
          </div>
        )}
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('dlgKoloryDruku.koloryDodatkoweNpPantone')}</legend>
        <p className="podpowiedz">{t('dlgKoloryDruku.farbaMieszanaOsobnoNp')}</p>
        <ul className="lista-spotow" id="kolory-lista">
          {s.spoty.map((sp) => (
            <li key={sp.id} className="spot">
              <span className="probka-spotu" aria-hidden="true" style={{ background: sp.probka }} />
              <label className="pole nazwa-spotu"><span>{t('koloryDrukuOkno.nazwa')}</span>
                <input key={sp.nazwa} type="text" maxLength={60} spellCheck={false} defaultValue={sp.nazwa} onBlur={(e) => { if (e.target.value !== sp.nazwa) akcje.nazwijSpot(sp.id, e.target.value); }} onKeyDown={zatwierdz} />
              </label>
              {['C', 'M', 'Y', 'K'].map((k, j) => (
                <label key={k} className="pole cmyk"><span>{k}</span>
                  <input key={sp.cmyk[j]} type="number" min="0" max="100" step="1" inputMode="decimal" data-j={j} defaultValue={String(sp.cmyk[j])} onBlur={(e) => { if (e.target.value !== String(sp.cmyk[j])) akcje.zmienCmyk(sp.id, j, e.target.value); }} onKeyDown={zatwierdz} />
                </label>
              ))}
              <button type="button" className="przycisk-ikona niebezpieczny-ikona" title={t('koloryDrukuOkno.usunKolorDodatkowy')} aria-label={`${t('koloryDrukuOkno.usunKolorDodatkowy')}: ${sp.nazwa}`} onClick={() => akcje.usunSpot(sp.id)}><Ikona nazwa="kosz" rozmiar={18} /></button>
            </li>
          ))}
        </ul>
        <div className="rzad-przyciskow"><Przycisk id="kolory-dodaj" ikona="plus" onClick={akcje.dodajSpot}>{t('koloryDodaj.dodajKolorDodatkowy')}</Przycisk></div>
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('dlgKoloryDruku.wykonczeniaDruku')}</legend>
        <p className="podpowiedz">{t('dlgKoloryDruku.lakierZlocenieTloczenieI')}</p>
        <ul className="lista-wykonczen" id="kolory-wykonczenia">
          {s.wykonczenia.length
            ? s.wykonczenia.map((w) => <li key={w.etykieta}><b>{w.etykieta}</b> <span className="ciche">{w.opis}</span></li>)
            : <li className="ciche">{t('koloryDrukuOkno.naRazieBezWykonczen')}</li>}
        </ul>
      </fieldset>
      <details className="opis-zwiniety">
        <summary>{t('dlgKoloryDruku.rozszerzonyCmykIInne')}</summary>
        <p className="podpowiedz">{t('dlgKoloryDruku.rozszerzonyCmykNpCmyk')}</p>
      </details>
      <div className="przyciski-dialogu"><Przycisk rodzaj="glowny" data-akcja="kolory-druku-zamknij">{t('dlgKoloryDruku.gotowe')}</Przycisk></div>
    </div>
  );
}
