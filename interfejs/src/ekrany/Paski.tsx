// Górne paski ekranów poza edytorem i to, co przy nich: pas ekranu logowania (logo, Ustawienia), lewa strona
// logowania z opisem, stopka logowania, pasek „Twoje projekty” z menu konta, pasek Ustawień i zachęta do instalacji.
// Zasada Andrzeja: logo i przyciski w jednej linii na górze ekranu. Stan w js/pasek.js (uzupełniają go stare
// moduły), czynności przez data-akcja (rejestr akcji). Klasy i identyfikatory jak w dawnym HTML – style i testy.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { przelaczMenu, zamknijMenu } from '../../../js/ui.js';
import { sluchajPaska, stanPaska } from '../../../js/pasek.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { ADRES_KAWY } from '../komponenty/PostawKawe';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Konto { nazwa: string; email: string }
interface StanPaska {
  pelnyEkran: { widoczny: boolean; wlaczony: boolean };
  zainstaluj: boolean;
  zacheta: boolean;
  konto: Konto | null;
  zaproszenia: number;
}

function usePasek(): StanPaska {
  useJezyk();
  return useSyncExternalStore(sluchajPaska, stanPaska) as StanPaska;
}

function Marka() {
  return <div className="marka"><span className="znak-logo">M</span> Makietka</div>;
}

/** Przycisk pełnego ekranu (ikona); chowa się, gdy przeglądarka go nie da (iPhone, zainstalowana aplikacja). */
export function PrzyciskPelnegoEkranu({ klucz }: { klucz: string }) {
  const { pelnyEkran: p } = usePasek();
  const opis = p.wlaczony ? t('aplikacja.zamknijPelnyEkranEsc') : t(`${klucz}.pelnyEkran`);
  return (
    <button type="button" className="przycisk-ikona pelny-ekran" data-akcja="pelny-ekran" title={opis} aria-label={opis}
      aria-pressed={p.wlaczony} hidden={!p.widoczny}>
      <Ikona nazwa={p.wlaczony ? 'zwin-ekran' : 'pelny-ekran'} />
    </button>
  );
}

// ---------- Logowanie ----------

export function PasekLogowania() {
  useJezyk();
  return (
    <>
      <Marka />
      <PrzyciskPelnegoEkranu klucz="ekranLogowania" />
      <button type="button" className="przycisk-ikona" data-akcja="ustawienia" title={t('ekranLogowania.ustawieniaMotywIJezyk')}
        aria-label={t('ekranLogowania.ustawienia')}><Ikona nazwa="suwaki" /></button>
    </>
  );
}

/** Lewa strona ekranu logowania: hasło i trzy kartki (ozdoba, niewidoczna dla czytników ekranu). */
export function BokLogowania() {
  useJezyk();
  return (
    <>
      <h1>{t('dawne.makietyPublikacji')}<br />{t('dawne.gotoweDoDruku')}</h1>
      <p>{t('ekranLogowania.edytorKsiazekKalendarzyPlanerow')}</p>
      <div className="podglad-stron">
        <div className="kartka k1"><span /><span /><span className="krotka" /><span /></div>
        <div className="kartka k2"><span /><span className="krotka" /><span /><span /></div>
        <div className="kartka k3"><span /><span /><span /><span className="krotka" /></div>
      </div>
    </>
  );
}

export function StopkaLogowania() {
  useJezyk();
  return (
    <>
      {t('ekranLogowania.stopka')} · <button type="button" className="link-przycisk" data-akcja="kontakt">{t('ekranLogowania.kontakt')}</button>
    </>
  );
}

// ---------- Projekty ----------

export function PasekProjektow() {
  const s = usePasek();
  const n = s.zaproszenia;
  const nazwa = s.konto?.nazwa || '';
  const pelnyWMenu = s.pelnyEkran.wlaczony ? t('aplikacja.zamknijPelnyEkran') : t('menuUzytkownika.pelnyEkran');
  return (
    <>
      <Marka />
      <div className="odstep" />
      <button type="button" className="przycisk przezroczysty przycisk-zaproszen" id="przycisk-zaproszenia" data-akcja="zaproszenia" hidden={!n}
        title={n === 1 ? t('wspolpraca.maszZaproszenieDoProjektu') : t('wspolpraca.maszZaproszeniaDoProjektow', { mojeZaproszeniaIle: n })}>
        <Ikona nazwa="koperta" /><span className="etyk">{t('przyciskZaproszenia.zaproszenia')}</span><span className="licznik" id="liczba-zaproszen">{n}</span>
      </button>
      <button type="button" className="przycisk przezroczysty" data-akcja="instrukcja">
        <Ikona nazwa="ksiazka" /><span className="etyk">{t('ekranProjektow.instrukcja')}</span>
      </button>
      <button type="button" className="przycisk przezroczysty" data-akcja="zainstaluj" title={t('ekranProjektow.zainstalujAplikacjeNaTym')} hidden={!s.zainstaluj}>
        <Ikona nazwa="pobierz" /><span className="etyk">{t('ekranProjektow.zainstaluj')}</span>
      </button>
      {/* „Postaw kawę”: stale widoczny, ale spokojny (przezroczysty, bez koloru) – drugorzędny wobec „Nowy projekt”.
          Na telefonie pasek jest ciasny, więc link przechodzi do menu konta (.tylko-waski-pasek niżej). */}
      <a className="przycisk przezroczysty przycisk-kawy" href={ADRES_KAWY} target="_blank" rel="noopener" data-kawa="" title={t('kawa.podpowiedz')}>
        <Ikona nazwa="kawa" /><span className="etyk">{t('kawa.postawKawe')}</span>
      </a>
      <PrzyciskPelnegoEkranu klucz="ekranProjektow" />
      <div className="menu-uzytkownika">
        <button type="button" className="awatar" id="awatar" aria-haspopup="menu" aria-expanded="false"
          title={s.konto ? t('logowanie.konto', { nazwa }) : t('logowanie.nieZalogowano')}
          onClick={(e) => przelaczMenu(e.currentTarget, document.getElementById('menu-uzytkownika'))}>
          {(nazwa || '?')[0].toUpperCase()}
        </button>
        {/* hidden ustawia tylko pierwsze rysowanie – dalej otwiera i zamyka je przelaczMenu/zamknijMenu (js/ui.js). */}
        <div className="menu" id="menu-uzytkownika" role="menu" hidden>
          <div className="menu-naglowek">
            <strong id="nazwa-uzytkownika">{s.konto ? nazwa : t('logowanie.nieZalogowano')}</strong>
            <span id="email-uzytkownika">{s.konto?.email || ''}</span>
          </div>
          {s.konto && (
            <button type="button" role="menuitem" data-akcja="ustawienia-konta" id="pozycja-konto"><Ikona nazwa="suwaki" />{t('pozycjaKonto.ustawienia')}</button>
          )}
          <button type="button" role="menuitem" data-akcja="kontakt"><Ikona nazwa="koperta" />{t('menuUzytkownika.kontakt')}</button>
          <a role="menuitem" className="tylko-waski-pasek" href={ADRES_KAWY} target="_blank" rel="noopener" data-kawa="" title={t('kawa.podpowiedz')}
            onClick={() => zamknijMenu()}>
            <Ikona nazwa="kawa" />{t('kawa.postawKawe')}
          </a>
          {s.zainstaluj && (
            <button type="button" role="menuitem" data-akcja="zainstaluj"><Ikona nazwa="pobierz" />{t('menuUzytkownika.zainstalujAplikacje')}</button>
          )}
          {s.pelnyEkran.widoczny && (
            <button type="button" role="menuitem" className="tylko-waski-pasek" data-akcja="pelny-ekran" aria-pressed={s.pelnyEkran.wlaczony}>
              <Ikona nazwa={s.pelnyEkran.wlaczony ? 'zwin-ekran' : 'pelny-ekran'} />{pelnyWMenu}
            </button>
          )}
          <button type="button" role="menuitem" data-akcja="wyloguj">
            <Ikona nazwa="wyloguj" />{s.konto ? t('logowanie.wyloguj') : t('logowanie.przejdzDoLogowania')}
          </button>
        </div>
      </div>
    </>
  );
}

/** Karta nad listą projektów od drugiej wizyty; „Nie teraz” chowa ją na 30 dni (js/instalacja.js). */
export function ZachetaInstalacji() {
  const s = usePasek();
  return (
    <aside className="zacheta-instalacji" id="zacheta-instalacji" hidden={!s.zacheta}>
      <span className="zacheta-ikona" aria-hidden="true"><span className="znak-logo">M</span></span>
      <div className="zacheta-tresc">
        <strong>{t('zachetaInstalacji.zainstalujMakietke')}</strong>
        <span className="ciche">{t('zachetaInstalacji.otwierajJaZEkranu')}</span>
      </div>
      <div className="zacheta-przyciski">
        <button type="button" className="przycisk" data-akcja="zainstaluj-pozniej">{t('zachetaInstalacji.nieTeraz')}</button>
        <button type="button" className="przycisk glowny" data-akcja="zainstaluj"><Ikona nazwa="pobierz" />{t('zachetaInstalacji.zainstaluj')}</button>
      </div>
    </aside>
  );
}

// ---------- Ustawienia ----------

export function PasekUstawien() {
  useJezyk();
  return (
    <>
      <button type="button" className="przycisk przezroczysty" data-akcja="ustawienia-wroc"><Ikona nazwa="wstecz" /><span>{t('ekranKonta.wroc')}</span></button>
      <div className="separator" />
      <h1 className="tytul-ekranu">{t('ekranKonta.ustawienia')}</h1>
    </>
  );
}
