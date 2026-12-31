// Górny pasek edytora: powrót do projektów, nazwa projektu i stan zapisu, osoby w projekcie, cofnij/ponów, Wzorce,
// Dane, Podgląd, Druk / Slajdy komiksu, format sekcji, pełny ekran, Komentarze, Znajdź, Instrukcja i menu „⋯”.
// Uproszczenie menu „⋯” (uwaga Andrzeja: menu i paski prostsze i zrozumialsze): pozycje w czterech nazwanych
// grupach – Projekt, Druk i pliki, Praca razem, Makietka – zamiast jednej długiej listy przedzielonej kreskami.
// Na wąskim ekranie część przycisków paska przechodzi do menu (klasy poza-waskim-paskiem / tylko-waski-*).
// Stan w js/pasek-edytora.js, czynności przez data-akcja (rejestr akcji), menu otwiera js/app/edytor-start.js.
// Pole nazwy projektu, licznik komentarzy i osoby w projekcie wpisują stare moduły – React rysuje tylko miejsce.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { sluchajPaskaEdytora, stanPaskaEdytora } from '../../../js/pasek-edytora.js';
import { sluchajPaska, stanPaska } from '../../../js/pasek.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { PrzyciskPelnegoEkranu } from './Paski';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface StanPaskaEdytora {
  zapis: { rodzaj: string; ikona: string; tekst: string };
  wzorce: number;
  format: { opis: string; wylaczony: boolean };
  wersja: { widoczna: boolean; slajdy: boolean };
}

function Pozycja({ akcja, ikona, napis, klasa, skrot, children }: { akcja: string; ikona: string; napis: string; klasa?: string; skrot?: string; children?: React.ReactNode }) {
  return (
    <button type="button" role="menuitem" className={klasa} data-akcja={akcja}>
      <Ikona nazwa={ikona} />{napis}{skrot && <kbd>{skrot}</kbd>}{children}
    </button>
  );
}

function Grupa({ napis, children }: { napis: string; children: React.ReactNode }) {
  return <div className="menu-grupa" role="group" aria-label={napis}><div className="menu-grupa-tytul" aria-hidden="true">{napis}</div>{children}</div>;
}

export function PasekEdytora() {
  useJezyk();
  const s = useSyncExternalStore(sluchajPaskaEdytora, stanPaskaEdytora) as StanPaskaEdytora;
  const pelny = (useSyncExternalStore(sluchajPaska, stanPaska) as { pelnyEkran: { widoczny: boolean; wlaczony: boolean } }).pelnyEkran;
  const z = s.zapis;
  return (
    <>
      <button type="button" className="przycisk przezroczysty" data-akcja="do-projektow" title={t('ekranEdytora.wrocDoListyProjektow')}>
        <Ikona nazwa="wstecz" /><span className="etyk">{t('ekranEdytora.projekty')}</span>
      </button>
      <div className="separator" />
      <input id="nazwa-projektu" className="nazwa-projektu" aria-label={t('nazwaProjektu.nazwaProjektu')} spellCheck={false} data-bez-tlumaczenia="" />
      <span className={`stan-zapisu${z.rodzaj === 'zapis' ? ' zapisuje' : ''}${z.rodzaj === 'blad' ? ' blad' : ''}`} id="stan-zapisu" role="status" aria-live="polite" title={z.tekst}>
        {z.ikona && <Ikona nazwa={z.ikona} rozmiar={16} />}{z.tekst && <span className="tekst">{z.tekst}</span>}
      </span>
      <div className="odstep" />
      {/* Osoby w projekcie wpisuje js/app/obecnosc.js – React rysuje tylko pojemnik. */}
      <div className="obecnosc" id="obecnosc" role="group" aria-label={t('obecnosc.ktoJeszczeJestW')} hidden />
      <div className="grupa-przyciskow" id="grupa-historia">
        <button type="button" className="przycisk-ikona" data-akcja="cofnij" title={t('grupaHistoria.cofnijCtrlZ')} aria-label={t('grupaHistoria.cofnij')}><Ikona nazwa="cofnij" /></button>
        <button type="button" className="przycisk-ikona" data-akcja="ponow" title={t('grupaHistoria.ponowCtrlShiftZ')} aria-label={t('grupaHistoria.ponow')}><Ikona nazwa="ponow" /></button>
      </div>
      <button type="button" className="przycisk przezroczysty poza-waskim-paskiem" data-akcja="wzorce" title={t('ekranEdytora.wzorceWspolneElementyStron')} aria-label={t('ekranEdytora.wzorce')}>
        <Ikona nazwa="wzorzec" /><span className="etyk etyk-paska">{t('ekranEdytora.wzorce')}</span><span className="licznik" id="liczba-wzorcow" hidden={!s.wzorce}>{s.wzorce}</span>
      </button>
      <button type="button" className="przycisk przezroczysty poza-waskim-paskiem" data-akcja="dane" title={t('ekranEdytora.tabeleZDanymiDo')} aria-label={t('ekranEdytora.dane')}>
        <Ikona nazwa="dane" /><span className="etyk etyk-paska">{t('ekranEdytora.dane')}</span>
      </button>
      <button type="button" className="przycisk przezroczysty" data-akcja="podglad" title={t('ekranEdytora.podgladCalegoProjektuBez')} aria-label={t('ekranEdytora.podglad')}>
        <Ikona nazwa="oko" /><span className="etyk etyk-paska">{t('ekranEdytora.podglad')}</span>
      </button>
      <div className="przelacznik-wersji" id="edytor-wersja" role="group" aria-label={t('ekranPodgladu.wersjaKomiksu')} title={t('ekranPodgladu.wersjaKomiksuOpis')} hidden={!s.wersja.widoczna}>
        <button type="button" className="przycisk" data-akcja="edytor-druk" aria-pressed={!s.wersja.slajdy}><span>{t('ekranPodgladu.wersjaDruk')}</span></button>
        <button type="button" className="przycisk" data-akcja="edytor-slajdy" aria-pressed={s.wersja.slajdy}><span>{t('ekranPodgladu.wersjaSlajdy')}</span></button>
      </div>
      <button type="button" className="przycisk przezroczysty" id="przycisk-format" data-akcja="wydruk" title={t('przyciskFormat.ustawieniaSekcjiFormatSpad')} disabled={s.format.wylaczony}>
        <Ikona nazwa="format" /><span className="etyk" id="opis-formatu" data-bez-tlumaczenia="">{s.format.opis}</span>
      </button>
      <PrzyciskPelnegoEkranu klucz="ekranEdytora" />
      <button type="button" className="przycisk-ikona poza-waskim-paskiem przycisk-komentarzy" data-akcja="komentarze" title={t('ekranEdytora.komentarzeProjektu')} aria-label={t('ekranEdytora.komentarze')}>
        <Ikona nazwa="komentarz" />{/* Liczbę ustawia js/app/komentarze.js (wszystkie .licznik-komentarzy). */}<span className="licznik licznik-komentarzy" hidden />
      </button>
      <button type="button" className="przycisk-ikona poza-waskim-paskiem" data-akcja="znajdz" title={t('ekranEdytora.znajdzIZamienW')} aria-label={t('ekranEdytora.znajdzIZamien')}><Ikona nazwa="znajdz" /></button>
      <button type="button" className="przycisk-ikona poza-waskim-paskiem" data-akcja="instrukcja" title={t('ekranEdytora.instrukcja')} aria-label={t('ekranEdytora.instrukcja')}><Ikona nazwa="ksiazka" /></button>
      <div className="menu-wiecej">
        <button type="button" className="przycisk-ikona" id="przycisk-wiecej" aria-label={t('przyciskWiecej.wiecej')} title={t('przyciskWiecej.wiecej')} aria-haspopup="menu" aria-expanded="false"><Ikona nazwa="wiecej" /></button>
        {/* hidden ustawia tylko pierwsze rysowanie – dalej otwiera i zamyka je przelaczMenu/zamknijMenu (js/ui.js). */}
        <div className="menu menu-pogrupowane" id="menu-wiecej" role="menu" hidden>
          <Grupa napis={t('menuWiecej.grupaProjekt')}>
            <Pozycja klasa="tylko-waski-telefon" akcja="znajdz" ikona="znajdz" napis={t('dawne.znajdzIZamien')} skrot={t('menuWiecej.ctrlF')} />
            <Pozycja klasa="tylko-waski-telefon" akcja="wzorce" ikona="wzorzec" napis={t('menuWiecej.wzorceStron')} />
            <Pozycja klasa="tylko-waski-telefon" akcja="dane" ikona="dane" napis={t('menuWiecej.dane')} />
            <Pozycja akcja="obrazy" ikona="obraz" napis={t('menuWiecej.obrazyProjektu')} />
            <Pozycja akcja="czcionki" ikona="tekst" napis={t('menuWiecej.czcionkiProjektu')} />
            <Pozycja akcja="kolory-druku" ikona="kolor-druku" napis={t('menuWiecej.koloryProjektu')} />
            <Pozycja akcja="format-projektu" ikona="skaluj" napis={t('menuWiecej.zmienFormatProjektu')} />
            <Pozycja akcja="marka-zastosuj" ikona="marka" napis={t('menuWiecej.zastosujMarkeDoProjektu')} />
          </Grupa>
          <Grupa napis={t('menuWiecej.grupaDrukIPliki')}>
            <Pozycja akcja="kontrola" ikona="uwaga" napis={t('menuWiecej.sprawdzPrzedDrukiem')} />
            <Pozycja akcja="pdf" ikona="pdf" napis={t('menuWiecej.eksportujDoPdf')} />
            <Pozycja akcja="drukuj" ikona="drukarka" napis={t('dawne.drukujWDomu')} skrot={t('menuWiecej.ctrlP')} />
            {/* Silnik eksportów: obrazy, InDesign, Scribus, Word, EPUB… w jednym oknie „Eksport” (zamiast podmenu). */}
            <Pozycja akcja="eksport" ikona="pobierz" napis={t('eksport.menu')} />
            <Pozycja akcja="wstaw-tekst-z-pliku" ikona="tekst" napis={t('menuWiecej.wstawTekstZPliku')} />
          </Grupa>
          <Grupa napis={t('menuWiecej.grupaRazem')}>
            <Pozycja akcja="wspolpraca" ikona="uzytkownik" napis={t('menuWiecej.wspolpraca')} />
            <Pozycja klasa="tylko-waski-telefon" akcja="komentarze" ikona="komentarz" napis={t('ekranEdytora.komentarze')}><span className="licznik licznik-komentarzy" hidden /></Pozycja>
          </Grupa>
          <Grupa napis={t('menuWiecej.grupaMakietka')}>
            <Pozycja klasa="tylko-waski-telefon" akcja="instrukcja" ikona="ksiazka" napis={t('menuWiecej.instrukcja')} />
            <Pozycja akcja="ustawienia" ikona="suwaki" napis={t('menuWiecej.ustawienia')} />
            {/* Pełny ekran: na szerokim ekranie przycisk w pasku, na wąskim pozycja tutaj. */}
            <button type="button" role="menuitem" className="tylko-waski-pasek" data-akcja="pelny-ekran" hidden={!pelny.widoczny}>
              <Ikona nazwa={pelny.wlaczony ? 'zwin-ekran' : 'pelny-ekran'} />{pelny.wlaczony ? t('aplikacja.zamknijPelnyEkran') : t('aplikacja.pelnyEkran')}
            </button>
          </Grupa>
        </div>
      </div>
    </>
  );
}
