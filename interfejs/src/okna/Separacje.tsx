// Okno „Podgląd separacji” (#dlg-separacje, plan przejścia na React – etap okien edytora): treść w React, okno
// <dialog> zostaje w index.html. Rozbicie strony na płyty i rysowanie na płótnie są w js/app/separacje-okno.js
// (stan i akcje), rdzeń obliczeń w js/separacje.js. Płótno rysuje stary moduł – React tylko je wstawia.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista, type OpcjaListy } from '../komponenty/Lista';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface PlytaWidok { id: string; napis: string; kolor: number[]; wlaczona: boolean }
export interface StanSeparacji { numer: string; wynik: string; plyty: PlytaWidok[]; jedna: boolean; nadruk: boolean; tac: boolean; limit: string; profil: string }
export interface AkcjeSeparacji {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanSeparacji;
  krok: (d: number) => void;
  przelaczPlyte: (id: string, wlaczona: boolean) => void;
  ustaw: (z: Partial<Pick<StanSeparacji, 'jedna' | 'nadruk' | 'tac' | 'limit'>>) => void;
  ustawProfil: (p: string) => void;
}

export function OknoSeparacji({ akcje }: { akcje: AkcjeSeparacji }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const profile: OpcjaListy<string>[] = [
    { wartosc: '', tekst: t('separacjeProfil.prosteJakCmykBez') },
    { wartosc: 'fogra39', tekst: t('separacjeProfil.papierPowlekanyFogra39') },
    { wartosc: 'fogra47', tekst: t('separacjeProfil.papierNiepowlekanyFogra47') },
  ];
  const przelacznik = (id: string, k: 'jedna' | 'nadruk' | 'tac', napis: string) => (
    <label className="przelacznik"><input type="checkbox" id={id} checked={s[k]} onChange={(e) => akcje.ustaw({ [k]: e.target.checked })} /><span>{t(napis)}</span></label>
  );
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="separacje-tytul">{t('separacjeTytul.podgladSeparacji')}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-akcja="separacje-zamknij" data-ikona="zamknij" aria-label={t('dlgSeparacje.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('dlgSeparacje.plytyKtorymiDrukarniaWydrukuje')}</p>
      <div className="separacje-uklad">
        <div className="separacje-obraz">
          <div className="separacje-strony">
            <button type="button" className="przycisk-ikona" id="separacje-poprzednia" data-ikona="wstecz" aria-label={t('separacjePoprzednia.poprzedniaStrona')} onClick={() => akcje.krok(-1)}><Ikona nazwa="wstecz" /></button>
            <span id="separacje-numer" className="ciche">{s.numer}</span>
            <button type="button" className="przycisk-ikona" id="separacje-nastepna" data-ikona="dalej" aria-label={t('separacjeNastepna.nastepnaStrona')} onClick={() => akcje.krok(1)}><Ikona nazwa="dalej" /></button>
          </div>
          <canvas id="separacje-plotno" aria-label={t('separacjePlotno.stronaRozbitaNaPlyty')} />
        </div>
        <div className="separacje-ustawienia">
          <fieldset className="grupa-pol"><legend>{t('dlgSeparacje.plyty')}</legend>
            <div id="separacje-plyty" className="lista-plyt">
              {s.plyty.map((p) => (
                <label key={p.id} className="przelacznik plyta">
                  <input type="checkbox" value={p.id} checked={p.wlaczona} onChange={(e) => akcje.przelaczPlyte(p.id, e.target.checked)} />
                  <span className="probka-plyty" style={{ background: `rgb(${p.kolor.join(',')})` }} />
                  <span>{p.napis}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {przelacznik('separacje-jedna', 'jedna', 'dlgSeparacje.jednaPlytaWSzarosci')}
          {przelacznik('separacje-nadruk', 'nadruk', 'dlgSeparacje.pokazNadrukUszlachetnien')}
          {przelacznik('separacje-tac', 'tac', 'dlgSeparacje.zaznaczPokrycieFarbaPonad')}
          <label className="pole waskie"><span>{t('dlgSeparacje.limitPokrycia')}</span><input id="separacje-limit" type="number" min="200" max="400" step="10" inputMode="numeric" value={s.limit} onChange={(e) => akcje.ustaw({ limit: e.target.value })} /></label>
          <div className="pole" id="separacje-profil"><span>{t('dlgSeparacje.przeliczanieNaCmyk')}</span><Lista opcje={profile} wartosc={s.profil} onZmiana={akcje.ustawProfil} etykieta={t('dlgSeparacje.przeliczanieNaCmyk')} /></div>
          <p className="podpowiedz" id="separacje-wynik" role="status">{s.wynik}</p>
        </div>
      </div>
    </div>
  );
}
