// Pasek podglądu bez edycji (#ekran-podgladu): powrót, nazwa projektu i liczba stron, Druk / Slajdy komiksu,
// osoby w projekcie, Komentarze, Prezentacja, Separacje, Makieta 3D, Udostępnij, pełny ekran i powiększenie.
// Uproszczenie paska (plan przejścia na React): na wąskim ekranie Separacje i Makieta 3D są w menu „Więcej”,
// żeby przyciski mieściły się w jednym rzędzie obok powrotu (nazwa projektu – w drugim, pod nimi).
// Stan w js/pasek-podgladu.js, czynności przez data-akcja (rejestr akcji). Klasy jak w dawnym HTML – style i testy.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { przelaczMenu } from '../../../js/ui.js';
import { sluchajPaskaPodgladu, stanPaskaPodgladu } from '../../../js/pasek-podgladu.js';
import { sluchajPaska, stanPaska } from '../../../js/pasek.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { PrzyciskPelnegoEkranu } from './Paski';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface StanPaskaPodgladu {
  tytul: string;
  opis: string;
  zoom: string;
  wersja: { widoczna: boolean; slajdy: boolean; zajeta: boolean };
}

// Przycisk z ikoną i napisem (na wąskim ekranie sam napis znika – zostaje ikona z dymkiem).
function PrzyciskPaska({ akcja, ikona, napis, opis, klasa = '' }: { akcja: string; ikona: string; napis: string; opis: string; klasa?: string }) {
  return (
    <button type="button" className={`przycisk ${klasa}`.trim()} data-akcja={akcja} title={opis} aria-label={napis}>
      <Ikona nazwa={ikona} /><span className="etyk">{napis}</span>
    </button>
  );
}

export function PasekPodgladu() {
  useJezyk();
  const s = useSyncExternalStore(sluchajPaskaPodgladu, stanPaskaPodgladu) as StanPaskaPodgladu;
  const pelny = (useSyncExternalStore(sluchajPaska, stanPaska) as { pelnyEkran: { widoczny: boolean; wlaczony: boolean } }).pelnyEkran;
  const separacje = { akcja: 'podglad-separacje', ikona: 'separacje', napis: t('ekranPodgladu.separacje'), opis: t('ekranPodgladu.podgladPlytDrukuCmyk') };
  const makieta = { akcja: 'podglad-makieta', ikona: 'makieta', napis: t('ekranPodgladu.makieta3d'), opis: t('ekranPodgladu.projektJakoWydrukowanaRzecz') };
  return (
    <>
      <button type="button" className="przycisk przezroczysty tylko-wlasciciel" data-akcja="podglad-zamknij" title={t('ekranPodgladu.wrocDoEdycji')}>
        <Ikona nazwa="wstecz" /><span>{t('ekranPodgladu.edytor')}</span>
      </button>
      <button type="button" className="przycisk przezroczysty tylko-ogladajacy" data-akcja="do-projektow" title={t('ekranPodgladu.wrocDoListyProjektow')}>
        <Ikona nazwa="wstecz" /><span>{t('ekranPodgladu.projekty')}</span>
      </button>
      <a className="marka tylko-gosc" href="./" title="Makietka"><span className="znak-logo">M</span><span className="etyk">Makietka</span></a>
      <div className="separator" />
      <h1 className="tytul-ekranu" id="podglad-tytul" title={s.tytul}>{s.tytul}</h1>
      <span className="ciche podglad-opis" id="podglad-opis">{s.opis}</span>
      <div className="przelacznik-wersji tylko-wlasciciel" id="podglad-wersja" role="group" aria-label={t('ekranPodgladu.wersjaKomiksu')} title={t('ekranPodgladu.wersjaKomiksuOpis')} hidden={!s.wersja.widoczna}>
        <button type="button" className="przycisk" data-akcja="podglad-druk" aria-pressed={!s.wersja.slajdy} disabled={s.wersja.zajeta}><span>{t('ekranPodgladu.wersjaDruk')}</span></button>
        <button type="button" className="przycisk" data-akcja="podglad-slajdy" aria-pressed={s.wersja.slajdy} disabled={s.wersja.zajeta}><span>{t('ekranPodgladu.wersjaSlajdy')}</span></button>
      </div>
      <div className="odstep" />
      {/* Osoby w projekcie wpisuje js/app/obecnosc.js (do wszystkich .obecnosc) – React rysuje tylko pojemnik. */}
      <div className="obecnosc" role="group" aria-label={t('ekranPodgladu.ktoJeszczeJestW')} hidden />
      <button type="button" className="przycisk komentarze-podgladu" data-akcja="komentarze" title={t('ekranPodgladu.komentarzePrzeczytajOdpowiedzAlbo')} aria-label={t('ekranPodgladu.komentarze')}>
        <Ikona nazwa="komentarz" /><span className="etyk">{t('ekranPodgladu.komentarze')}</span>
        {/* Liczbę ustawia js/app/komentarze.js (wszystkie .licznik-komentarzy). */}
        <span className="licznik licznik-komentarzy" hidden />
      </button>
      <PrzyciskPaska akcja="podglad-prezentacja" ikona="prezentacja" napis={t('ekranPodgladu.prezentacja')} opis={t('ekranPodgladu.jednaStronaAlboRozkladowka')} />
      <PrzyciskPaska {...separacje} klasa="tylko-wlasciciel poza-waskim-paskiem" />
      <PrzyciskPaska {...makieta} klasa="poza-waskim-paskiem" />
      <PrzyciskPaska akcja="udostepnij" ikona="link" napis={t('ekranPodgladu.udostepnij')} opis={t('ekranPodgladu.linkDoPodgladuDla')} klasa="tylko-wlasciciel tylko-wlasciciel-projektu" />
      <div className="menu-wiecej-podgladu tylko-waski-pasek">
        <button type="button" className="przycisk-ikona" id="podglad-wiecej" aria-haspopup="menu" aria-expanded="false" title={t('ekranPodgladu.wiecej')} aria-label={t('ekranPodgladu.wiecej')}
          onClick={(e) => przelaczMenu(e.currentTarget, document.getElementById('menu-podgladu'))}>
          <Ikona nazwa="wiecej" />
        </button>
        {/* hidden ustawia tylko pierwsze rysowanie – dalej otwiera i zamyka je przelaczMenu/zamknijMenu (js/ui.js). */}
        <div className="menu" id="menu-podgladu" role="menu" hidden>
          <button type="button" role="menuitem" className="tylko-wlasciciel" data-akcja={separacje.akcja} title={separacje.opis}><Ikona nazwa={separacje.ikona} />{separacje.napis}</button>
          <button type="button" role="menuitem" data-akcja={makieta.akcja} title={makieta.opis}><Ikona nazwa={makieta.ikona} />{makieta.napis}</button>
          {/* Pełny ekran: w wąskim pasku nie ma na niego miejsca – pozycja w menu (jak w edytorze). */}
          <button type="button" role="menuitem" data-akcja="pelny-ekran" hidden={!pelny.widoczny}><Ikona nazwa={pelny.wlaczony ? 'zwin-ekran' : 'pelny-ekran'} />{pelny.wlaczony ? t('aplikacja.zamknijPelnyEkran') : t('aplikacja.pelnyEkran')}</button>
        </div>
      </div>
      <PrzyciskPelnegoEkranu klucz="ekranPodgladu" />
      <button type="button" className="przycisk-ikona tylko-gosc" data-akcja="ustawienia" title={t('ekranPodgladu.ustawieniaMotywIJezyk')} aria-label={t('ekranPodgladu.ustawienia')}><Ikona nazwa="suwaki" /></button>
      <div className="powiekszenie" role="group" aria-label={t('ekranPodgladu.powiekszenie')}>
        <button type="button" className="powiekszenie-krok" data-akcja="podglad-minus" aria-label={t('ekranPodgladu.pomniejsz')} title={t('ekranPodgladu.pomniejsz')}><Ikona nazwa="minus" /></button>
        <button type="button" className="wartosc-zoom" data-akcja="podglad-dopasuj" id="podglad-zoom" title={t('podgladZoom.dopasujDoOkna')} aria-label={t('podgladZoom.dopasujDoOkna')}>{s.zoom}</button>
        <button type="button" className="powiekszenie-krok" data-akcja="podglad-plus" aria-label={t('ekranPodgladu.powieksz')} title={t('ekranPodgladu.powieksz')}><Ikona nazwa="plus" /></button>
      </div>
    </>
  );
}
