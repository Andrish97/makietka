// Okno „Ustawienia sekcji” (#dlg-sekcja, plan przejścia na React – etap okien edytora).
// Duży formularz, którym steruje js/app/sekcje.js: wartości pól, ukrywanie grup (hidden), karty typów, schematy,
// opisy i listy (formaty, papiery, materiały) ustawia stary kod przez form.elements i identyfikatory – React tylko
// rysuje szkielet z napisami w języku interfejsu. Dlatego pola są niesterowane (defaultValue), listy i kolory
// powstają poza Reactem (komponenty/PoleNiesterowane.tsx), a elementy z napisem ustawianym przez kod (tytuł,
// „Zapisz”, etykiety marginesów, legenda sekcji specjalnej) React zostawia puste.
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { WyborNiesterowany, KolorNiesterowany } from '../komponenty/PoleNiesterowane';
import { useJezyk } from '../komponenty/jezyk';
import { Dzialy } from '../komponenty/Dzialy';
import { useEffect, useRef, useState } from 'react';
import { FORMATY, FORMATY_KOMIKSU, FORMATY_EKRANU } from '../../../js/projekt.js';
import { etykietaFormatu } from '../../../js/app/formaty-opcje.js';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

// Format jako karty z kształtem strony i przełącznik orientacji (Andrzej 1.01.2027: „wybieranie zrób ładne w
// ustawieniach sekcji”). Wartości trzyma dalej stary kod (lista „format”, szerokość i wysokość – js/app/sekcje.js):
// karta ustawia listę i wysyła zmianę, orientacja klika „Zamień orientację”. Stan kart czyta z formularza po każdej
// zmianie pól i po wypełnieniu okna (zdarzenie „sekcja-wypelniona”).
const KARTY_FORMATU: [string, number[] | null][] = [...Object.entries(FORMATY), ...Object.entries(FORMATY_KOMIKSU), ...Object.entries(FORMATY_EKRANU), ['wlasny', null]] as [string, number[] | null][];
function KartyFormatu() {
  const miejsce = useRef<HTMLDivElement>(null);
  const [st, ustaw] = useState({ format: 'A5', w: 148, h: 210 });
  useEffect(() => {
    const form = miejsce.current?.closest('form');
    if (!form) return undefined;
    const czytaj = () => {
      const el = form.elements as unknown as Record<string, HTMLInputElement>;
      ustaw({ format: el.format?.value || 'wlasny', w: Number(el.szerokosc_mm?.value) || 0, h: Number(el.wysokosc_mm?.value) || 0 });
    };
    czytaj();
    for (const z of ['input', 'change', 'sekcja-wypelniona']) form.addEventListener(z, czytaj);
    return () => { for (const z of ['input', 'change', 'sekcja-wypelniona']) form.removeEventListener(z, czytaj); };
  }, []);
  const form = () => miejsce.current?.closest('form') as HTMLFormElement | null;
  const wybierz = (id: string) => {
    const f = form();
    const sel = f?.elements.namedItem('format') as HTMLSelectElement | null;
    if (!f || !sel) return;
    sel.value = id;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    if (id === 'wlasny') (f.elements.namedItem('szerokosc_mm') as HTMLInputElement | null)?.focus();
  };
  const poziom = st.w > st.h;
  const kwadrat = st.w === st.h;
  const orientacja = (naPoziom: boolean) => { if (!kwadrat && naPoziom !== poziom) form()?.querySelector<HTMLButtonElement>('[data-akcja="obroc-format"]')?.click(); };
  const skala = 56 / 297;
  return (
    <div className="pole" ref={miejsce}>
      <div className="karty-formatu karty-formatu-sekcji" role="radiogroup" aria-label={t('sekcjaFormat.format')}>
        {KARTY_FORMATU.map(([id, wym]) => {
          const [a, b] = wym || [st.w || 120, st.h || 120];
          const [w, h] = poziom || id.startsWith('ekran-') ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
          const k = wym ? skala : 56 / Math.max(a, b, 1);
          return (
            <label className="karta-formatu" key={id} data-format={id}>
              <input type="radio" name="karta_formatu" value={id} checked={st.format === id} onChange={() => wybierz(id)} />
              <span>
                <em className="ramka-formatu"><i style={{ width: Math.round(w * k), height: Math.round(h * k), ...(wym ? {} : { borderStyle: 'dashed' }) }} /></em>
                <b>{id === 'wlasny' ? t('formatKomiksu.wlasny') : etykietaFormatu(id)}</b>{wym ? `${w}×${h}` : ''}
              </span>
            </label>
          );
        })}
      </div>
      <div className="przelacznik-segmentowy orientacja-sekcji" role="radiogroup" aria-label={t('formNowy.orientacja')}>
        <label><input type="radio" name="orientacja_sekcji" checked={!poziom && !kwadrat} disabled={kwadrat} onChange={() => orientacja(false)} /><span>{t('formNowy.pionowo')}</span></label>
        <label><input type="radio" name="orientacja_sekcji" checked={poziom} disabled={kwadrat} onChange={() => orientacja(true)} /><span>{t('formNowy.poziomo')}</span></label>
      </div>
    </div>
  );
}

// Działy okna (komponenty/Dzialy.tsx). „Okładka” i dział sekcji specjalnej są na liście tylko wtedy, gdy stary kod
// pokazuje ich pola (typ sekcji); dział specjalnej bierze nazwę z legendy, którą ustawia js/app/sekcje.js.
const DZIALY = () => [
  { id: 'ogolne', nazwa: t('dlgSekcja.dzialOgolne'), ikona: 'olowek' },
  { id: 'specjalna', nazwa: t('dlgSekcja.dzialSpecjalna'), ikona: 'suwaki', nazwaZ: '#legenda-specjalnej' },
  { id: 'okladka', nazwa: t('sekcjaOkladka.okladka'), ikona: 'ksiazka' },
  { id: 'format', nazwa: t('sekcjaFormat.format'), ikona: 'format' },
  { id: 'marginesy', nazwa: t('dlgSekcja.dzialMarginesy'), ikona: 'ramka' },
  { id: 'strony', nazwa: t('dlgSekcja.strony'), ikona: 'strony' },
  { id: 'siatka', nazwa: t('dlgSekcja.dzialSiatka'), ikona: 'siatka' },
];

export function OknoSekcji() {
  useJezyk();
  return (
    <form method="dialog" className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="tytul-sekcji"></h2>
        <button type="submit" className="przycisk-ikona x-okna" value="anuluj" formNoValidate aria-label={t('dlgSekcja.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <Dzialy etykieta={t('dlgSekcja.dzialy')} dzialy={DZIALY()}>
        <div data-dzial="ogolne" className="rzad">
          <label className="pole">
            <span>{t('dlgSekcja.nazwaSekcji')}</span>
            <input name="nazwa" required maxLength={60} placeholder={t('dlgSekcja.npOkladkaSrodekWkladka')} />
          </label>
          <div className="pole pole-orientacja" id="pole-uklad-sekcji">
            <span>{t('poleUkladSekcji.ukladStron')}</span>
            <div className="przelacznik-segmentowy" role="radiogroup">
              <label>
                <input type="radio" name="uklad" value="pojedyncze" defaultChecked />
                <span>{t('poleUkladSekcji.pojedyncze')}</span>
              </label>
              <label>
                <input type="radio" name="uklad" value="rozkladowki" />
                <span>{t('poleUkladSekcji.rozkladowki')}</span>
              </label>
            </div>
          </div>
        </div>
        {/* Typ sekcji (#177): wybierany przez użytkownika – sam ustala geometrię i zachowanie sekcji (okładka z grzbietem, wyklejka, obwoluta, wkładka, ulotka składana…). Karty buduje js/app/sekcje.js z TYPY_SEKCJI (js/typ-sekcji.js). */}
        <fieldset data-dzial="ogolne" className="typy-sekcji" id="pole-typ-sekcji">
          <legend>{t('poleTypSekcji.typSekcji')}</legend>
          <div className="lista-typow" id="lista-typow-sekcji"></div>
        </fieldset>
        {/* Bez defaultValue: przy ponownym rysowaniu React nadpisałby rodzaj ustawiony przez js/app/sekcje.js (ustawTyp). */}
        <input type="hidden" name="rodzaj" />
        <p data-dzial="ogolne" className="podpowiedz" id="opis-rodzaju-sekcji" hidden></p>
        <div data-dzial="ogolne" className="rzad" id="pole-papier-wkladki" hidden>
          <label className="pole waskie">
            <span>{t('polePapierWkladki.papierWkladkiGM')}</span>
            <input name="rola_gramatura" type="number" min="30" max="400" step="1" inputMode="numeric" />
          </label>
          <label className="pole">
            <span>{t('polePapierWkladki.rodzajPapieruWkladki')}</span>
            <WyborNiesterowany name="rola_papier" opcje={[{ wartosc: "kredowy_mat", tekst: t('polePapierWkladki.kredowyMatowy') }, { wartosc: "kredowy_blysk", tekst: t('polePapierWkladki.kredowyBlyszczacy') }, { wartosc: "offset", tekst: t('polePapierWkladki.offsetowy') }, { wartosc: "ksiazkowy", tekst: t('polePapierWkladki.ksiazkowy') }, { wartosc: "objetosciowy", tekst: t('polePapierWkladki.objetosciowy') }]} />
          </label>
        </div>
        <fieldset data-dzial="specjalna" className="grupa-pol" id="sekcja-specjalna" hidden>
          <legend id="legenda-specjalnej"></legend>
          <div className="schemat-okladki schemat-specjalnej" id="schemat-specjalnej" aria-hidden="true"></div>
          <p className="wynik-okladki" id="wynik-specjalnej" role="status"></p>
          <div className="rzad" data-sp="wyklejka">
            <label className="pole">
              <span>{t('sekcjaSpecjalna.zadruk')}</span>
              <WyborNiesterowany name="sp_zadruk" opcje={[{ wartosc: "czysta", tekst: t('sekcjaSpecjalna.czystaBezDruku') }, { wartosc: "jednostronny", tekst: t('sekcjaSpecjalna.zadrukowanaStronaWidoczna') }, { wartosc: "dwustronny", tekst: t('sekcjaSpecjalna.zadrukowanaZObuStron') }]} />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.papierGM')}</span>
              <input name="sp_gramatura" type="number" min="60" max="400" step="1" inputMode="numeric" />
            </label>
          </div>
          <div className="rzad" data-sp="obwoluta">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.skrzydelkoMm0Samo')}</span>
              <input name="sp_skrzydelko_mm" type="number" min="0" max="300" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.zapasNaZgiecieMm')}</span>
              <input name="sp_zapas_mm" type="number" min="0" max="20" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.naddatekWysokosciMm')}</span>
              <input name="sp_naddatek_wys_mm" type="number" min="0" max="20" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="ulotka">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.panele')}</span>
              <WyborNiesterowany name="sp_panele" opcje={[{ wartosc: "2", tekst: t('sekcjaSpecjalna.2ZlozonaNaPol') }, { wartosc: "3", tekst: "3" }, { wartosc: "4", tekst: "4" }]} />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.zlozenie')}</span>
              <WyborNiesterowany name="sp_zlozenie" opcje={[{ wartosc: "c", tekst: t('sekcjaSpecjalna.zwijaneLamanaCRolowana') }, { wartosc: "z", tekst: t('sekcjaSpecjalna.harmonijkaZ') }]} />
            </label>
          </div>
          <div className="rzad" data-sp="ulotka">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.panelSzerokoscMm')}</span>
              <input name="sp_szerokosc_mm" type="number" min="30" max="500" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.wysokoscMm')}</span>
              <input name="sp_wysokosc_mm" type="number" min="30" max="700" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.skrotPaneluDoSrodka')}</span>
              <input name="sp_skrot_mm" type="number" min="0" max="10" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="kalendarz">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.rok')}</span>
              <input name="sp_rok" type="number" min="1900" max="2200" step="1" inputMode="numeric" />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.stronaNa')}</span>
              <WyborNiesterowany name="sp_jednostka" opcje={[{ wartosc: "miesiac", tekst: t('sekcjaSpecjalna.miesiac12Stron') }, { wartosc: "tydzien", tekst: t('sekcjaSpecjalna.tydzien5253') }, { wartosc: "dzien", tekst: t('sekcjaSpecjalna.dzien365366') }]} />
            </label>
          </div>
          <div className="rzad" data-sp="kalendarz">
            <label className="pole">
              <span>{t('sekcjaSpecjalna.tydzienZaczynaSieW')}</span>
              <WyborNiesterowany name="sp_pierwszy" opcje={[{ wartosc: "pn", tekst: t('sekcjaSpecjalna.poniedzialek') }, { wartosc: "nd", tekst: t('sekcjaSpecjalna.niedziele') }]} />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.swieta')}</span>
              <WyborNiesterowany name="sp_swieta" opcje={[{ wartosc: "pl", tekst: t('sekcjaSpecjalna.polskaStaleIRuchome') }, { wartosc: "brak", tekst: t('sekcjaSpecjalna.bezSwiat') }]} />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.jezykNazw')}</span>
              <WyborNiesterowany name="sp_jezyk" opcje={[{ wartosc: "pl", tekst: t('sekcjaSpecjalna.polski') }, { wartosc: "en", tekst: t('sekcjaSpecjalna.english') }, { wartosc: "uk", tekst: "Українська" }]} />
            </label>
          </div>
          <div className="rzad" data-sp="trojdzielny">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.szerokoscMm')}</span>
              <input name="sp_t_szerokosc_mm" type="number" min="150" max="500" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.glowkaMm')}</span>
              <input name="sp_glowka_mm" type="number" min="50" max="400" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.kalendariumMm')}</span>
              <input name="sp_kalendarium_mm" type="number" min="60" max="300" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.pasekReklamowyMm')}</span>
              <input name="sp_reklama_mm" type="number" min="0" max="200" step="any" inputMode="decimal" />
            </label>
          </div>
          <label className="przelacznik" data-sp="trojdzielny">
            <input type="checkbox" name="sp_okienko" />
            <span>{t('sekcjaSpecjalna.okienkoSuwakNaSrodkowym')}</span>
          </label>
          <div className="rzad" data-sp="wykrojnik">
            <label className="pole">
              <span>{t('sekcjaSpecjalna.ksztalt')}</span>
              <WyborNiesterowany name="sp_ksztalt" opcje={[{ wartosc: "koperta", tekst: t('sekcjaSpecjalna.koperta') }, { wartosc: "teczka", tekst: t('sekcjaSpecjalna.teczkaOfertowaZKieszenia') }, { wartosc: "pudelko", tekst: t('sekcjaSpecjalna.pudelkoSkladane') }]} />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.zadruk')}</span>
              <WyborNiesterowany name="sp_w_zadruk" opcje={[{ wartosc: "jednostronny", tekst: t('sekcjaSpecjalna.zJednejStronyZewnatrz') }, { wartosc: "dwustronny", tekst: t('sekcjaSpecjalna.zObuStronTez') }]} />
            </label>
            <label className="pole waskie" data-sp-ksztalt="koperta">
              <span>{t('sekcjaSpecjalna.formatKoperty')}</span>
              <WyborNiesterowany name="sp_koperta" opcje={[{ wartosc: "C6", tekst: t('sekcjaSpecjalna.c6114162') }, { wartosc: "DL", tekst: t('sekcjaSpecjalna.dl110220') }, { wartosc: "C5", tekst: t('sekcjaSpecjalna.c5162229') }, { wartosc: "kwadrat", tekst: t('sekcjaSpecjalna.kwadrat155155') }]} />
            </label>
          </div>
          <div className="rzad" data-sp="wykrojnik" data-sp-ksztalt="teczka">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.panelSzerokoscMm')}</span>
              <input name="sp_panel_szer_mm" type="number" min="80" max="400" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.panelWysokoscMm')}</span>
              <input name="sp_panel_wys_mm" type="number" min="80" max="500" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.grzbietMm')}</span>
              <input name="sp_grzbiet_mm" type="number" min="0" max="50" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.kieszenMm')}</span>
              <input name="sp_kieszen_mm" type="number" min="30" max="200" step="any" inputMode="decimal" />
            </label>
          </div>
          <label className="przelacznik" data-sp="wykrojnik" data-sp-ksztalt="teczka">
            <input type="checkbox" name="sp_wizytowka" />
            <span>{t('sekcjaSpecjalna.nacieciaNaWizytowkeNa')}</span>
          </label>
          <div className="rzad" data-sp="wykrojnik" data-sp-ksztalt="pudelko">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.dlugoscMm')}</span>
              <input name="sp_dlugosc_mm" type="number" min="20" max="400" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.szerokoscMm')}</span>
              <input name="sp_p_szerokosc_mm" type="number" min="10" max="400" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.wysokoscMm')}</span>
              <input name="sp_p_wysokosc_mm" type="number" min="10" max="500" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="skladanka">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.arkusz')}</span>
              <WyborNiesterowany name="sp_s_arkusz" opcje={[{ wartosc: "A4", tekst: "A4 (210 × 297)" }, { wartosc: "A3", tekst: "A3 (297 × 420)" }, { wartosc: "A5", tekst: "A5 (148 × 210)" }, { wartosc: "Letter", tekst: "Letter (216 × 279)" }, { wartosc: "wlasny", tekst: t('sekcjaSpecjalna.wlasnyDrukarniaPloter') }]} />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.ulozenie')}</span>
              <WyborNiesterowany name="sp_s_orientacja" opcje={[{ wartosc: "pionowa", tekst: t('sekcjaSpecjalna.pionowo') }, { wartosc: "pozioma", tekst: t('sekcjaSpecjalna.poziomo') }]} />
            </label>
            <label className="pole waskie" data-sp-s="wlasny">
              <span>{t('sekcjaSpecjalna.szerokoscMm')}</span>
              <input name="sp_s_szer_mm" type="number" min="50" max="1600" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie" data-sp-s="wlasny">
              <span>{t('sekcjaSpecjalna.wysokoscMm')}</span>
              <input name="sp_s_wys_mm" type="number" min="50" max="1600" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="skladanka">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.material')}</span>
              <WyborNiesterowany name="sp_s_material" opcje={[{ wartosc: "papier", tekst: t('sekcjaSpecjalna.papier') }, { wartosc: "karton", tekst: t('sekcjaSpecjalna.karton') }, { wartosc: "tektura", tekst: t('sekcjaSpecjalna.tektura') }, { wartosc: "wlasny", tekst: t('sekcjaSpecjalna.wlasnaGrubosc') }]} />
            </label>
            <label className="pole waskie" data-sp-s="gramatura">
              <span>{t('sekcjaSpecjalna.gramaturaGM')}</span>
              <input name="sp_s_gramatura" type="number" min="40" max="600" step="1" inputMode="numeric" />
            </label>
            <label className="pole waskie" data-sp-s="grubosc">
              <span>{t('sekcjaSpecjalna.gruboscMm')}</span>
              <input name="sp_s_grubosc_mm" type="number" min="0.05" max="10" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="skladanka">
            <label className="pole">
              <span>{t('sekcjaSpecjalna.drukICiecie')}</span>
              <WyborNiesterowany name="sp_s_druk" opcje={[{ wartosc: "domowy", tekst: t('sekcjaSpecjalna.drukarkaDomowaTneSam') }, { wartosc: "drukarnia", tekst: t('sekcjaSpecjalna.drukarniaZPloteremLinie') }]} />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.drugaStronaArkusza')}</span>
              <WyborNiesterowany name="sp_s_druga" opcje={[{ wartosc: "brak", tekst: t('sekcjaSpecjalna.nieuzywana') }, { wartosc: "druk", tekst: t('sekcjaSpecjalna.tezDrukowana') }, { wartosc: "klej", tekst: t('sekcjaSpecjalna.tylkoMiejscaKlejeniaBez') }]} />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.marginesDrukarkiMm')}</span>
              <input name="sp_s_margines_mm" type="number" min="0" max="30" step="any" inputMode="decimal" />
            </label>
          </div>
          <div className="rzad" data-sp="arkusz">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.uzytekSzerokoscMm')}</span>
              <input name="sp_uzytek_szer_mm" type="number" min="10" max="500" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.uzytekWysokoscMm')}</span>
              <input name="sp_uzytek_wys_mm" type="number" min="10" max="500" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.arkusz')}</span>
              <WyborNiesterowany name="sp_arkusz" opcje={[{ wartosc: "SRA3", tekst: t('sekcjaSpecjalna.sra3320450') }, { wartosc: "A3", tekst: t('sekcjaSpecjalna.a3') }, { wartosc: "A4", tekst: t('sekcjaSpecjalna.a4') }, { wartosc: "B2", tekst: t('sekcjaSpecjalna.b2500700') }]} />
            </label>
          </div>
          <div className="rzad" data-sp="arkusz">
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.odstepMm')}</span>
              <input name="sp_odstep_mm" type="number" min="0" max="50" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.marginesArkuszaMm')}</span>
              <input name="sp_margines_mm" type="number" min="0" max="50" step="any" inputMode="decimal" />
            </label>
            <label className="pole">
              <span>{t('sekcjaSpecjalna.ciecie')}</span>
              <WyborNiesterowany name="sp_u_ksztalt" opcje={[{ wartosc: "prostokat", tekst: t('sekcjaSpecjalna.prostokatGilotyna') }, { wartosc: "naklejka", tekst: t('sekcjaSpecjalna.naklejkaWykrojnikPoObrysie') }, { wartosc: "kolo", tekst: t('sekcjaSpecjalna.naklejkaOkraglaOwalna') }, { wartosc: "zawieszka", tekst: t('sekcjaSpecjalna.zawieszkaZOtworem') }]} />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaSpecjalna.zaokraglenieRogowMm')}</span>
              <input name="sp_zaokraglenie_mm" type="number" min="0" max="50" step="any" inputMode="decimal" />
            </label>
          </div>
          <p className="podpowiedz" id="podpowiedz-specjalnej"></p>
        </fieldset>
        <p data-dzial="ogolne" className="podpowiedz" id="podpowiedz-rozkladowki" hidden>{t('podpowiedzRozkladowki.stronyTworzaParyLewa')}</p>
        <fieldset data-dzial="format" className="grupa-pol" id="sekcja-format">
          <legend>{t('sekcjaFormat.format')}</legend>
          <label className="pole" hidden>
            <span>{t('sekcjaFormat.format')}</span>
            <WyborNiesterowany name="format" />
          </label>
          <KartyFormatu />
          <div className="rzad">
            <label className="pole">
              <span>{t('sekcjaFormat.szerokoscMm')}</span>
              <input name="szerokosc_mm" type="number" min="20" max="1000" step="any" required inputMode="decimal" />
            </label>
            <label className="pole">
              <span>{t('sekcjaFormat.wysokoscMm')}</span>
              <input name="wysokosc_mm" type="number" min="20" max="1000" step="any" required inputMode="decimal" />
            </label>
            <button type="button" className="przycisk-ikona wyrownaj-dol" data-akcja="obroc-format" hidden title={t('sekcjaFormat.zamienOrientacje')} aria-label={t('sekcjaFormat.zamienOrientacje')}><Ikona nazwa="obroc" /></button>
          </div>
          <p className="podpowiedz" id="sekcja-format-skaluj-opis">{t('sekcjaFormatSkalujOpis.zmianaFormatuTutajNie')}</p>
          <button type="button" className="przycisk" data-akcja="format-sekcji"><Ikona nazwa="skaluj" />{t('sekcjaFormat.zmienFormatIDopasuj')}</button>
        </fieldset>
        {/* Okładka liczona sama (#119): format, grzbiet i zawinięcia z formatu i liczby stron środka oraz papieru. */}
        <fieldset data-dzial="okladka" className="grupa-pol" id="sekcja-okladka" hidden>
          <legend>{t('sekcjaOkladka.okladka')}</legend>
          <div className="schemat-okladki" id="schemat-okladki" aria-hidden="true"></div>
          <p className="wynik-okladki" id="wynik-okladki" role="status"></p>
          <label className="pole">
            <span>{t('sekcjaOkladka.oprawa')}</span>
            <WyborNiesterowany name="ok_oprawa" opcje={[{ wartosc: "miekka", tekst: t('sekcjaOkladka.miekkaKlejonaZGrzbietem') }, { wartosc: "zeszytowa", tekst: t('sekcjaOkladka.zeszytowaSzytaZszywkamiBez') }, { wartosc: "twarda", tekst: t('sekcjaOkladka.twardaTekturaZZawinieciem') }]} />
          </label>
          {/* Wymiary (#125): liczone albo wpisane – grzbiet od drukarni albo cały rozmiar okładki. */}
          <div className="pole pole-orientacja">
            <span>{t('sekcjaOkladka.wymiary')}</span>
            <div className="przelacznik-segmentowy" role="radiogroup">
              <label>
                <input type="radio" name="ok_wymiary" value="auto" defaultChecked />
                <span>{t('sekcjaOkladka.policzSame')}</span>
              </label>
              <label>
                <input type="radio" name="ok_wymiary" value="grzbiet" />
                <span>{t('sekcjaOkladka.wpiszGrzbiet')}</span>
              </label>
              <label>
                <input type="radio" name="ok_wymiary" value="rozmiar" />
                <span>{t('sekcjaOkladka.wpiszRozmiar')}</span>
              </label>
            </div>
          </div>
          <div className="rzad" id="pole-ok-wymiary" hidden>
            <label className="pole waskie" id="pole-ok-grzbiet">
              <span>{t('poleOkGrzbiet.grzbietMm')}</span>
              <input name="ok_grzbiet" type="number" min="0" max="200" step="0.1" inputMode="decimal" />
            </label>
            <label className="pole waskie" id="pole-ok-szerokosc">
              <span>{t('poleOkSzerokosc.szerokoscOkladkiMm')}</span>
              <input name="ok_szerokosc" type="number" min="0" max="3000" step="0.1" inputMode="decimal" />
            </label>
            <label className="pole waskie" id="pole-ok-wysokosc">
              <span>{t('poleOkWysokosc.wysokoscOkladkiMm')}</span>
              <input name="ok_wysokosc" type="number" min="0" max="3000" step="0.1" inputMode="decimal" />
            </label>
          </div>
          <p className="podpowiedz" id="ok-liczone" hidden></p>
          <div className="rzad">
            <div className="pole pole-orientacja">
              <span>{t('sekcjaOkladka.stronySrodka')}</span>
              <div className="przelacznik-segmentowy" role="radiogroup">
                <label>
                  <input type="radio" name="ok_strony" value="auto" defaultChecked />
                  <span>{t('sekcjaOkladka.policzSame')}</span>
                </label>
                <label>
                  <input type="radio" name="ok_strony" value="reczne" />
                  <span>{t('sekcjaOkladka.wpisz')}</span>
                </label>
              </div>
            </div>
            <label className="pole waskie" id="pole-ok-liczba">
              <span>{t('poleOkLiczba.liczbaStron')}</span>
              <input name="ok_liczba" type="number" min="0" max="20000" step="2" inputMode="numeric" />
            </label>
          </div>
          <div className="pole" id="pole-ok-srodek" hidden>
            <span>{t('poleOkSrodek.srodekToSekcje')}</span>
            <div className="lista-wyboru" id="ok-srodek"></div>
          </div>
          <div className="rzad">
            <div className="pole pole-orientacja">
              <span>{t('sekcjaOkladka.papierSrodka')}</span>
              <div className="przelacznik-segmentowy" role="radiogroup">
                <label>
                  <input type="radio" name="ok_papier" value="gramatura" defaultChecked />
                  <span>{t('sekcjaOkladka.gramatura')}</span>
                </label>
                <label>
                  <input type="radio" name="ok_papier" value="grubosc" />
                  <span>{t('sekcjaOkladka.gruboscKartki')}</span>
                </label>
              </div>
            </div>
          </div>
          <div className="rzad" id="pole-ok-gramatura">
            <label className="pole waskie">
              <span>{t('poleOkGramatura.gramaturaGM')}</span>
              <input name="ok_gramatura" type="number" min="30" max="400" step="1" inputMode="numeric" />
            </label>
            <label className="pole">
              <span>{t('poleOkGramatura.rodzajPapieru')}</span>
              <WyborNiesterowany name="ok_rodzaj" />
            </label>
          </div>
          <label className="pole waskie" id="pole-ok-grubosc" hidden>
            <span>{t('poleOkGrubosc.gruboscKartkiMm')}</span>
            <input name="ok_grubosc" type="number" min="0.02" max="2" step="any" inputMode="decimal" />
          </label>
          <div className="rzad" id="pole-ok-twarda" hidden>
            <label className="pole waskie">
              <span>{t('poleOkTwarda.zawiniecieMm')}</span>
              <input name="ok_zawiniecie" type="number" min="0" max="50" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('poleOkTwarda.bigMm')}</span>
              <input name="ok_big" type="number" min="0" max="30" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('poleOkTwarda.naddatekTekturyMm')}</span>
              <input name="ok_naddatek" type="number" min="0" max="20" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('poleOkTwarda.gruboscTekturyMm')}</span>
              <input name="ok_tektura" type="number" min="0" max="10" step="any" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('poleOkTwarda.grzbiet')}</span>
              <WyborNiesterowany name="ok_ksztalt_grzbietu" opcje={[{ wartosc: "okragly", tekst: t('poleOkTwarda.grzbietZaokraglony') }, { wartosc: "prosty", tekst: t('poleOkTwarda.grzbietProsty') }]} />
            </label>
          </div>
          {/* Materiał i wykończenie okładki (#214): druk z folią albo okleina w kolorze, zaokrąglone rogi. */}
          <div className="rzad">
            <label className="pole">
              <span>{t('sekcjaOkladka.materialOkladki')}</span>
              <WyborNiesterowany name="ok_material" />
            </label>
            <label className="pole" id="pole-ok-folia">
              <span>{t('poleOkFolia.folia')}</span>
              <WyborNiesterowany name="ok_folia" />
            </label>
            <label className="pole" id="pole-ok-kolor-materialu" hidden>
              <span>{t('poleOkKolorMaterialu.kolorOkleiny')}</span>
              <WyborNiesterowany name="ok_kolor_materialu" />
            </label>
            <label className="pole waskie" id="pole-ok-kolor-wlasny" hidden>
              <span>{t('poleOkKolorWlasny.wlasnyKolor')}</span>
              <KolorNiesterowany name="ok_kolor_wlasny" poczatkowy="#1f2a44" />
            </label>
            <label className="pole waskie">
              <span>{t('sekcjaOkladka.rogi')}</span>
              <WyborNiesterowany name="ok_rogi" />
            </label>
          </div>
          <p className="podpowiedz" id="opis-materialu"></p>
          <div className="rzad" id="pole-ok-tasiemka" hidden>
            <label className="przelacznik">
              <input type="checkbox" name="ok_tasiemka" />
              <span>{t('poleOkTasiemka.zakladkaTasiemkaWGrzbiecie')}</span>
            </label>
            <label className="pole waskie">
              <span>{t('poleOkTasiemka.kolorTasiemki')}</span>
              <KolorNiesterowany name="ok_tasiemka_kolor" poczatkowy="#8b1e2d" />
            </label>
          </div>
          <p className="podpowiedz">{t('sekcjaOkladka.gruboscKartkiAlboGramature')}</p>
        </fieldset>
        <fieldset data-dzial="marginesy" className="grupa-pol">
          <legend>{t('dlgSekcja.marginesyISpadMm')}</legend>
          {/* Schemat strony (#109): pola stoją tam, gdzie margines leży na stronie; przerywana ramka to spad. */}
          <div className="schemat-marginesow" id="schemat-marginesow">
            <label className="pole schemat-gora">
              <span>{t('schematMarginesow.gorny')}</span>
              <input name="margines_gora" type="number" min="0" max="200" step="any" required inputMode="decimal" />
            </label>
            <label className="pole schemat-lewy">
              <span id="etykieta-wewnetrzny"></span>
              <input name="margines_wewnetrzny" type="number" min="0" max="200" step="any" required inputMode="decimal" />
            </label>
            <div className="schemat-strona" aria-hidden="true">
              <div className="schemat-spad"></div>
              <div className="schemat-kartka">
                <div className="schemat-pole-tekstu"></div>
              </div>
            </div>
            <label className="pole schemat-prawy">
              <span id="etykieta-zewnetrzny"></span>
              <input name="margines_zewnetrzny" type="number" min="0" max="200" step="any" required inputMode="decimal" />
            </label>
            <label className="pole schemat-dol">
              <span>{t('schematMarginesow.dolny')}</span>
              <input name="margines_dol" type="number" min="0" max="200" step="any" required inputMode="decimal" />
            </label>
            <label className="pole schemat-spad-pole">
              <span>{t('schematMarginesow.spad')}</span>
              <input name="spad_mm" type="number" min="0" max="20" step="any" required inputMode="decimal" />
            </label>
          </div>
        </fieldset>
        <fieldset data-dzial="strony" className="grupa-pol">
          <legend>{t('dlgSekcja.strony')}</legend>
          <div className="rzad">
            <label className="pole" id="pole-pierwsza" hidden>
              <span>{t('polePierwsza.pierwszaStronaSekcji')}</span>
              <WyborNiesterowany name="pierwsza" opcje={[{ wartosc: "prawa", tekst: t('polePierwsza.prawaJakWKsiazce') }, { wartosc: "lewa", tekst: t('polePierwsza.lewaOdRazuPelna') }]} />
            </label>
            <label className="pole">
              <span>{t('dlgSekcja.numeracjaStron')}</span>
              <WyborNiesterowany name="numeracja" opcje={[{ wartosc: "ciagla", tekst: t('dlgSekcja.dalszyCiagPoprzedniejSekcji') }, { wartosc: "od", tekst: t('dlgSekcja.zacznijOdNumeru') }, { wartosc: "brak", tekst: t('dlgSekcja.bezNumerowNpOkladka') }]} />
            </label>
            <label className="pole waskie" id="pole-numeracja-od" hidden>
              <span>{t('poleNumeracjaOd.pierwszyNumer')}</span>
              <input name="numeracja_od" type="number" min="0" max="9999" step="1" inputMode="numeric" />
            </label>
          </div>
          {/* Składki (#120): środek szyty albo klejony ze składek – liczba stron pilnowana do pełnej składki. */}
          <label className="pole" id="pole-skladka">
            <span>{t('poleSkladka.skladkiPilnujLiczbyStron')}</span>
            <WyborNiesterowany name="skladka" opcje={[{ wartosc: "0", tekst: t('poleSkladka.bezPilnowania') }, { wartosc: "4", tekst: t('poleSkladka.co4StronyZeszyt') }, { wartosc: "8", tekst: t('poleSkladka.co8Stron') }, { wartosc: "16", tekst: t('poleSkladka.co16StronNajczesciej') }, { wartosc: "32", tekst: t('poleSkladka.co32Strony') }]} />
          </label>
          <p className="podpowiedz" id="opis-skladki"></p>
          <div className="pole" id="sekcja-wzorce-pole">
            <span>{t('sekcjaWzorcePole.wzorceNaStronachTej')}</span>
            <div className="lista-wyboru" id="sekcja-wzorce"></div>
          </div>
          {/* Podłoże (#213): papier biały, kolorowy albo przezroczysta folia – widać je w edytorze, nie drukuje się. */}
          <div className="rzad">
            <label className="pole">
              <span>{t('dlgSekcja.podlozeNaCzymDrukujesz')}</span>
              <WyborNiesterowany name="podloze" opcje={[{ wartosc: "bialy", tekst: t('dlgSekcja.bialyPapier') }, { wartosc: "kolor", tekst: t('dlgSekcja.kolorowyPapier') }, { wartosc: "folia", tekst: t('dlgSekcja.przezroczystaFolia') }]} />
            </label>
            <label className="pole waskie" id="pole-podloze-kolor" hidden>
              <span>{t('polePodlozeKolor.kolorPapieru')}</span>
              <KolorNiesterowany name="podloze_kolor" poczatkowy="#f3e4c2" />
            </label>
          </div>
          <p className="podpowiedz" id="opis-podloza" hidden></p>
          <label className="przelacznik">
            <input name="znaki_ciecia" type="checkbox" />
            <span>{t('dlgSekcja.znakiCieciaWPliku')}</span>
          </label>
        </fieldset>
        <fieldset data-dzial="siatka" className="grupa-pol siatka-bazowa-pola">
          <legend>{t('dlgSekcja.siatkaLiniiBazowych')}</legend>
          <label className="przelacznik">
            <input name="siatka_bazowa" type="checkbox" />
            <span>{t('dlgSekcja.siatkaLiniiBazowychW')}</span>
          </label>
          <div className="rzad" id="siatka-bazowa-liczby">
            <label className="pole waskie">
              <span>{t('siatkaBazowaLiczby.odstepMm')}</span>
              <input name="siatka_odstep" type="number" min="1" max="50" step="0.1" inputMode="decimal" />
            </label>
            <label className="pole waskie">
              <span>{t('siatkaBazowaLiczby.pierwszaLiniaMmOd')}</span>
              <input name="siatka_przesuniecie" type="number" min="0" max="200" step="0.5" inputMode="decimal" />
            </label>
          </div>
          <p className="podpowiedz">{t('dlgSekcja.tekstyZWlaczonymWyrownaj')}</p>
        </fieldset>
        <p data-dzial="marginesy" className="podpowiedz">{t('dlgSekcja.ustawieniaDotyczaWszystkichStron')}</p>
      </Dzialy>
      <div className="przyciski-dialogu">
        <button type="submit" className="przycisk" value="anuluj" formNoValidate>{t('dlgSekcja.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="ok" id="zapisz-sekcje"></button>
      </div>
    </form>

  );
}
