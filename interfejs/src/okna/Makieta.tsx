// Okno „Makieta 3D” (#dlg-makieta, plan przejścia na React – etap okien edytora).
// Scenę, listy (modele, światła, tła, materiały), suwaki, ujęcia, zapisane ujęcia i komunikaty prowadzi
// js/app/makieta-okno.js przez identyfikatory – React rysuje szkielet z napisami w języku interfejsu. Pola są
// niesterowane, listy i kolory powstają poza Reactem (komponenty/PoleNiesterowane.tsx); stan pełnego ekranu
// (ikona i napis przycisku) przychodzi z magazynu modułu.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { WyborNiesterowany, KolorNiesterowany } from '../komponenty/PoleNiesterowane';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface StanMakiety { pelny: boolean }
export function OknoMakiety({ akcje }: { akcje: { sluchaj: (f: () => void) => () => void; stan: () => StanMakiety } }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const napisPelnego = s.pelny ? t('makietaOkno.zamknijPelnyEkranEsc') : t('dlgMakieta.pelnyEkran');
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="makieta-tytul">{t('makietaTytul.makieta3d')}</h2>
        <button type="button" className="przycisk-ikona" data-akcja="makieta-pelny-ekran" aria-pressed={s.pelny} title={napisPelnego} aria-label={napisPelnego}><Ikona nazwa={s.pelny ? 'zwin-ekran' : 'pelny-ekran'} /></button>
        <button type="button" className="przycisk-ikona x-okna" data-akcja="makieta-zamknij" aria-label={t('dlgMakieta.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className="makieta-ujecia" id="makieta-ujecia" role="group" aria-label={t('makietaUjecia.gotoweUjecia')}></div>
      <div className="makieta-scena">
        <canvas id="makieta-plotno" aria-label={t('makietaPlotno.makietaProjektuPrzeciagnijZeby')}></canvas>
        <div id="makieta-brak-3d" className="komunikat blad" role="alert" hidden>{t('makietaBrak3d.taPrzegladarkaNiePokazuje')}</div>
      </div>
      <div className="makieta-sterowanie">
        <label className="pole makieta-model">
          <span>{t('dlgMakieta.rodzaj')}</span>
          <WyborNiesterowany id="makieta-model" />
        </label>
        <label className="pole makieta-ulozenie" id="makieta-ulozenie-pole">
          <span>{t('makietaUlozeniePole.ulozenie')}</span>
          <WyborNiesterowany id="makieta-ulozenie" opcje={[{ wartosc: "lezy", tekst: t('makietaUlozenie.lezy') }, { wartosc: "stoi", tekst: t('makietaUlozenie.stoi') }]} />
        </label>
        <div className="makieta-kartki" role="group" aria-label={t('dlgMakieta.kartkowanie')}>
          <button type="button" className="przycisk-ikona" id="makieta-wstecz" title={t('makietaWstecz.poprzedniaKartka')} aria-label={t('makietaWstecz.poprzedniaKartka2')}><Ikona nazwa="wstecz" /></button>
          <span id="makieta-polozenie" className="ciche" aria-live="polite"></span>
          <button type="button" className="przycisk-ikona" id="makieta-dalej" title={t('makietaDalej.nastepnaKartka')} aria-label={t('makietaDalej.nastepnaKartka2')}><Ikona nazwa="dalej" /></button>
        </div>
        <div className="powiekszenie" role="group" aria-label={t('dlgMakieta.powiekszenieMakiety')}>
          <button type="button" className="powiekszenie-krok" data-akcja="makieta-minus" title={t('dlgMakieta.oddal')} aria-label={t('dlgMakieta.oddal')}><Ikona nazwa="minus" /></button>
          <button type="button" className="wartosc-zoom" data-akcja="makieta-przod" title={t('dlgMakieta.widokZPrzodu')}>{t('dlgMakieta.widok')}</button>
          <button type="button" className="powiekszenie-krok" data-akcja="makieta-plus" title={t('dlgMakieta.przybliz')} aria-label={t('dlgMakieta.przybliz')}><Ikona nazwa="plus" /></button>
        </div>
        <label className="przelacznik" id="makieta-obwoluta-pole" hidden>
          <input type="checkbox" id="makieta-obwoluta" />
          <span>{t('makietaObwolutaPole.pokazObwolute')}</span>
        </label>
      </div>
      {/* Ujęcie i światło (#181): wszystkie ustawienia sceny w jednym miejscu, zwinięte – na telefonie i komputerze tak samo. */}
      <details className="zaawansowane makieta-czesc" id="makieta-ustawienia">
        <summary>
          {t('makietaOkno.ujecieISwiatlo')}{' '}
          <span className="ciche">{t('makietaUstawienia.kameraKsiazkaSwiatloTlo')}</span>
        </summary>
        <div className="makieta-grupy">
          <fieldset className="grupa-pol">
            <legend>{t('makietaUstawienia.kamera')}</legend>
            <label className="makieta-suwak">
              <span>{t('makietaUstawienia.obrot')}</span>
              <input type="range" id="makieta-obrot" min="-180" max="180" step="1" />
              <output htmlFor="makieta-obrot"></output>
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaUstawienia.pochylenie')}</span>
              <input type="range" id="makieta-pochylenie" min="-40" max="88" step="1" />
              <output htmlFor="makieta-pochylenie"></output>
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaUstawienia.odleglosc')}</span>
              <input type="range" id="makieta-odleglosc" min="40" max="400" step="5" />
              <output htmlFor="makieta-odleglosc"></output>
            </label>
            <label className="makieta-suwak" title={t('makietaUstawienia.malyKatTeleobiektywPlasko')}>
              <span>{t('makietaUstawienia.obiektyw')}</span>
              <input type="range" id="makieta-obiektyw" min="12" max="60" step="1" />
              <output htmlFor="makieta-obiektyw"></output>
            </label>
          </fieldset>
          <fieldset className="grupa-pol">
            <legend>{t('makietaUstawienia.swiatlo')}</legend>
            <label className="pole">
              <span>{t('makietaUstawienia.kierunek')}</span>
              <WyborNiesterowany id="makieta-swiatlo" />
            </label>
            <label className="pole">
              <span>{t('makietaUstawienia.barwa')}</span>
              <WyborNiesterowany id="makieta-barwa" />
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaUstawienia.miekkoscCienia')}</span>
              <input type="range" id="makieta-miekkosc" min="0" max="100" step="5" />
              <output htmlFor="makieta-miekkosc"></output>
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaUstawienia.silaCienia')}</span>
              <input type="range" id="makieta-sila" min="0" max="160" step="5" />
              <output htmlFor="makieta-sila"></output>
            </label>
          </fieldset>
          <fieldset className="grupa-pol" id="makieta-grupa-ksiazka">
            <legend>{t('makietaGrupaKsiazka.ksiazka')}</legend>
            <label className="makieta-suwak">
              <span>{t('makietaGrupaKsiazka.katOtwarcia')}</span>
              <input type="range" id="makieta-otwarcie" min="80" max="180" step="2" />
              <output htmlFor="makieta-otwarcie"></output>
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaGrupaKsiazka.uchylonaOkladka')}</span>
              <input type="range" id="makieta-uchylenie" min="0" max="90" step="5" />
              <output htmlFor="makieta-uchylenie"></output>
            </label>
            <label className="makieta-suwak">
              <span>{t('makietaGrupaKsiazka.wachlarzKartek')}</span>
              <input type="range" id="makieta-wachlarz" min="0" max="10" step="1" />
              <output htmlFor="makieta-wachlarz"></output>
            </label>
            <label className="pole">
              <span>{t('makietaGrupaKsiazka.rozkladowka')}</span>
              <WyborNiesterowany id="makieta-rozkladowka" />
            </label>
          </fieldset>
          <fieldset className="grupa-pol" id="makieta-grupa-popup" hidden>
            <legend>{t('makietaGrupaPopup.popUp')}</legend>
            <label className="makieta-suwak">
              <span>
                {t('makietaOkno.otwarcieKartkiPopup')}
              </span>
              <input type="range" id="makieta-popup" min="0" max="180" step="5" />
              <output htmlFor="makieta-popup"></output>
            </label>
          </fieldset>
          <fieldset className="grupa-pol">
            <legend>{t('makietaUstawienia.podlozeITlo')}</legend>
            <label className="pole">
              <span>{t('makietaUstawienia.tlo')}</span>
              <WyborNiesterowany id="makieta-tlo" />
            </label>
            <label className="pole waskie" id="makieta-kolor-tla-pole">
              <span>{t('makietaKolorTlaPole.kolorTla')}</span>
              <KolorNiesterowany id="makieta-kolor-tla" />
            </label>
          </fieldset>
          <fieldset className="grupa-pol">
            <legend>{t('makietaUstawienia.egzemplarze')}</legend>
            <label className="pole">
              <span>{t('makietaUstawienia.ilosc')}</span>
              <WyborNiesterowany id="makieta-ilosc" />
            </label>
          </fieldset>
          <fieldset className="grupa-pol">
            <legend>{t('makietaUstawienia.materialy')}</legend>
            <label className="pole">
              <span>{t('makietaUstawienia.okladka')}</span>
              <WyborNiesterowany id="makieta-wykonczenie" />
            </label>
            <label className="pole">
              <span>{t('makietaUstawienia.papier')}</span>
              <WyborNiesterowany id="makieta-papier" />
            </label>
            <label className="przelacznik" id="makieta-uszl-pole">
              <input type="checkbox" id="makieta-uszl" />
              <span>{t('makietaUszlPole.zloceniaILakierZ')}</span>
            </label>
            <label className="pole waskie" id="makieta-spirala-pole">
              <span>{t('makietaSpiralaPole.spirala')}</span>
              <KolorNiesterowany id="makieta-spirala" />
            </label>
            <label className="pole waskie" id="makieta-stojak-pole">
              <span>{t('makietaStojakPole.stojak')}</span>
              <KolorNiesterowany id="makieta-stojak" />
            </label>
          </fieldset>
        </div>
        <div className="makieta-domyslne">
          <button type="button" className="przycisk" data-akcja="makieta-domyslne">{t('makietaUstawienia.przywrocDomyslne')}</button>
        </div>
      </details>
      <details className="zaawansowane makieta-czesc" id="makieta-eksport">
        <summary>
          {t('makietaOkno.eksport')}{' '}
          <span className="ciche">{t('makietaEksport.rozmiarObrazuPrzezroczysteTlo')}</span>
        </summary>
        <div className="makieta-grupy">
          <fieldset className="grupa-pol">
            <legend>{t('makietaEksport.obraz')}</legend>
            <label className="pole">
              <span>{t('makietaEksport.rozmiar')}</span>
              <WyborNiesterowany id="makieta-rozmiar" opcje={[{ wartosc: "1600", tekst: t('makietaRozmiar.internet1600Px') }, { wartosc: "4000", tekst: t('makietaRozmiar.druk4000Px') }, { wartosc: "ig", tekst: t('makietaRozmiar.instagram10801080Px') }, { wartosc: "wlasny", tekst: t('makietaRozmiar.wlasny') }]} />
            </label>
            <label className="pole waskie" id="makieta-wlasny-pole" hidden>
              <span>{t('makietaWlasnyPole.dluzszyBokPx')}</span>
              <input type="number" id="makieta-wlasny" min="200" max="8000" step="10" defaultValue="2400" inputMode="numeric" />
            </label>
            <label className="przelacznik">
              <input type="checkbox" id="makieta-przezroczyste" />
              <span>{t('makietaEksport.przezroczysteTloZostajeCien')}</span>
            </label>
          </fieldset>
          <fieldset className="grupa-pol">
            <legend>{t('makietaEksport.animacja')}</legend>
            <label className="pole">
              <span>{t('makietaEksport.ruch')}</span>
              <WyborNiesterowany id="makieta-anim-ruch" opcje={[{ wartosc: "obrot", tekst: t('makietaAnimRuch.obrotDookola') }, { wartosc: "kartkowanie", tekst: t('makietaAnimRuch.kartkowanie') }]} />
            </label>
            <label className="pole">
              <span>{t('makietaEksport.plik')}</span>
              <WyborNiesterowany id="makieta-anim-plik" opcje={[{ wartosc: "wideo", tekst: t('makietaAnimPlik.wideoWebmMp4') }, { wartosc: "gif", tekst: t('makietaAnimPlik.gif') }]} />
            </label>
            <button type="button" className="przycisk" data-akcja="makieta-animacja"><Ikona nazwa="prezentacja" />{t('makietaEksport.nagrajAnimacje')}</button>
          </fieldset>
        </div>
      </details>
      <details className="zaawansowane makieta-czesc tylko-wlasciciel" id="makieta-zapisane">
        <summary>
          {t('makietaOkno.zapisaneUjecia')}{' '}
          <span className="ciche" id="makieta-zapisane-ile"></span>
        </summary>
        <div className="makieta-grupy makieta-zapisz">
          <fieldset className="grupa-pol">
            <legend>
              {t('makietaOkno.noweUjecie')}
            </legend>
            <label className="pole">
              <span>{t('makietaZapisane.nazwaUjecia')}</span>
              <input type="text" id="makieta-nazwa-ujecia" maxLength={80} placeholder={t('makietaNazwaUjecia.npOkladkaNaDrewnie')} />
            </label>
            <button type="button" className="przycisk glowny" data-akcja="makieta-zapisz-ujecie"><Ikona nazwa="plus" />{t('makietaZapisane.zapiszUjecie')}</button>
          </fieldset>
        </div>
        <ul className="makieta-lista-ujec" id="makieta-lista-ujec"></ul>
        <p className="ciche" id="makieta-brak-ujec">{t('makietaBrakUjec.zapisaneUjecieRodzajKamera')}</p>
      </details>
      <p className="komunikat makieta-uwaga" id="makieta-uwaga" hidden></p>
      <p className="ciche makieta-podpowiedz">{t('dlgMakieta.przeciagnijZebyObrocicKolkiem')}</p>
      {/* Główna czynność okna w stopce pod linią, jak w każdym oknie (zasada z 27.12). */}
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button type="button" className="przycisk glowny" data-akcja="makieta-pobierz" title={t('dlgMakieta.obrazPngWRozmiarze')}><Ikona nazwa="pobierz" />{t('dlgMakieta.pobierzObrazMakiety')}</button>
      </div>
    </div>

  );
}
