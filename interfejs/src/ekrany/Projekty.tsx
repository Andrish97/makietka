// Ekran „Twoje projekty”: nagłówek z liczbą projektów, pusty stan, filtry i siatka kart. Dwie wyspy, bo między nimi
// stoi zachęta do instalacji (js/instalacja.js): ProjektyGora (nagłówek, pusty stan) i ProjektyLista (filtry, karty).
// Dane i czynności zostają w js/app/projekty.js (stanListyProjektow/sluchajListy, akcje), tu tylko wygląd.
// Klasy i identyfikatory jak w dawnym HTML – korzystają z nich style, testy i zachęta do instalacji.
import { useRef, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { przelaczMenu } from '../../../js/ui.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface WpisProjektu {
  id: string; nazwa?: string; miniatura?: string; udostepniony?: boolean; tylkoLokalnie?: boolean;
  wspolpraca?: { nazwa: string; rola: string } | null;
}
type Filtr = 'wszystkie' | 'moje' | 'udostepnione';
interface StanListy { ladowanie: boolean; wczytano: boolean; wszystkie: WpisProjektu[]; filtr: Filtr }
type Op = 'podglad' | 'nazwa' | 'duplikuj' | 'eksport' | 'udostepnij' | 'wspolpraca' | 'synchronizuj' | 'lokalnie' | 'opusc' | 'usun';
export interface AkcjeProjektow {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanListy;
  filtruj: (f: Filtr) => void;
  otworz: (w: WpisProjektu) => void;
  udostepnianie: (w: WpisProjektu) => void;
  wspolpraca: (w: WpisProjektu) => void;
  czynnosc: (w: WpisProjektu, op: Op) => void;
  /** Pozycje menu karty (zależą od roli, projektów lokalnych i konta). */
  menu: (w: WpisProjektu) => Op[];
  /** Stan wysyłki przy nazwie albo null (bez konta). */
  stanWysylki: (w: WpisProjektu) => { ikona: string; opis: string } | null;
  /** Mały opis pod nazwą: rola i kiedy zmieniono. */
  opis: (w: WpisProjektu) => string;
}

const PASUJE: Record<Filtr, (w: WpisProjektu) => boolean> = {
  wszystkie: () => true, moje: (w) => !w.wspolpraca, udostepnione: (w) => Boolean(w.wspolpraca),
};

function useLista(akcje: AkcjeProjektow): StanListy {
  useJezyk();
  return useSyncExternalStore(akcje.sluchaj, akcje.stan);
}

export function ProjektyGora({ akcje }: { akcje: AkcjeProjektow }) {
  const stan = useLista(akcje);
  const n = stan.wszystkie.length;
  const udostepnione = stan.wszystkie.filter((w) => w.wspolpraca).length;
  const wlasne = n - udostepnione;
  // Liczby z odmianą w języku interfejsu (#409).
  const podsumowanie = stan.ladowanie || !n ? '' : !udostepnione ? t('projekty.ileWlasnych', { n: wlasne })
    : !wlasne ? t('projekty.ileUdostepnionych', { n: udostepnione })
      : t('projekty.ileWlasnychIUdostepnionych', { n: wlasne, u: udostepnione });
  return (
    <>
      <div className="projekty-naglowek">
        <div>
          <h1>{t('ekranProjektow.twojeProjekty')}</h1>
          <p className="ciche" id="podsumowanie-projektow">{podsumowanie}</p>
        </div>
        {/* Przyciski nagłówka dopiero po wczytaniu listy – przy pustej liście „Nowy projekt” stoi w pustym stanie. */}
        <div className="przyciski-naglowka" hidden={stan.ladowanie || !n}>
          <button type="button" className="przycisk-ikona" data-akcja="importuj-projekt" data-ikona="wyslij"
            title={t('Importuj projekt z pliku: .makietka, InDesign (.idml), Scribus (.sla), Publisher (.pub)')}
            aria-label={t('ekranProjektow.importujProjektZPliku')}><Ikona nazwa="wyslij" /></button>
          <button type="button" className="przycisk glowny" data-akcja="nowy-projekt" data-ikona="plus"><Ikona nazwa="plus" />{t('ekranProjektow.nowyProjekt')}</button>
        </div>
      </div>
      <section className="pusto-projekty" id="pusto-projekty" hidden={stan.ladowanie || !stan.wczytano || n > 0}>
        <h2>{t('pustoProjekty.nieMaszJeszczeProjektow')}</h2>
        <p className="ciche">{t('pustoProjekty.projektToJednaPublikacja')}</p>
        <div className="przyciski-naglowka">
          <button type="button" className="przycisk glowny" data-akcja="nowy-projekt" data-ikona="plus"><Ikona nazwa="plus" />{t('pustoProjekty.utworzProjekt')}</button>
          <button type="button" className="przycisk" data-akcja="nowy-z-szablonu" data-ikona="strony"><Ikona nazwa="strony" />{t('pustoProjekty.zGotowegoSzablonu')}</button>
          <button type="button" className="przycisk" data-akcja="importuj-projekt" data-ikona="wyslij"><Ikona nazwa="wyslij" />{t('pustoProjekty.importujZPliku')}</button>
          <button type="button" className="przycisk przezroczysty" data-akcja="instrukcja" data-ikona="ksiazka"><Ikona nazwa="ksiazka" />{t('pustoProjekty.instrukcja')}</button>
        </div>
      </section>
    </>
  );
}

const POZYCJE: Record<Op, { ikona: string; tekst: (w: WpisProjektu) => string; niebezpieczny?: boolean }> = {
  podglad: { ikona: 'oko', tekst: () => t('projekty.podglad') },
  nazwa: { ikona: 'tekst', tekst: () => t('projekty.zmienNazwe') },
  duplikuj: { ikona: 'kopiuj', tekst: (w) => (w.wspolpraca ? t('projekty.zrobKopie') : t('projekty.duplikuj')) },
  eksport: { ikona: 'pobierz', tekst: () => t('projekty.eksportujDoPliku') },
  udostepnij: { ikona: 'link', tekst: (w) => (w.udostepniony ? t('projekty.linkDoPodgladu') : t('projekty.udostepnijLinkiem')) },
  wspolpraca: { ikona: 'uzytkownik', tekst: () => t('projekty.wspolpraca') },
  synchronizuj: { ikona: 'chmura', tekst: () => t('projekty.synchronizujZKontem') },
  lokalnie: { ikona: 'komputer', tekst: () => t('projekty.tylkoNaTymKomputerze') },
  opusc: { ikona: 'wyloguj', tekst: () => t('projekty.opusc'), niebezpieczny: true },
  usun: { ikona: 'kosz', tekst: () => t('projekty.usun'), niebezpieczny: true },
};

function KartaProjektu({ w, akcje }: { w: WpisProjektu; akcje: AkcjeProjektow }) {
  const menu = useRef<HTMLDivElement>(null);
  const wysylka = akcje.stanWysylki(w);
  const ops = akcje.menu(w);
  const zwykle = ops.filter((op) => !POZYCJE[op].niebezpieczny);
  const grozne = ops.filter((op) => POZYCJE[op].niebezpieczny);
  const pozycja = (op: Op) => (
    <button key={op} type="button" role="menuitem" data-op={op} className={POZYCJE[op].niebezpieczny ? 'niebezpieczny' : undefined}
      onClick={() => akcje.czynnosc(w, op)}><Ikona nazwa={POZYCJE[op].ikona} />{POZYCJE[op].tekst(w)}</button>
  );
  return (
    <li className={`karta-projektu${w.wspolpraca ? ' wspoldzielony' : ''}`} data-projekt={w.id}>
      <button type="button" className="otworz-projekt" onClick={() => akcje.otworz(w)}>
        <div className="okladka">{w.miniatura ? <img alt="" src={w.miniatura} /> : <div className="pusta-okladka" />}</div>
        <div className="opis">
          <strong>
            {wysylka && (
              <span className={`stan-wysylki ${wysylka.ikona}`} data-projekt={w.id} title={wysylka.opis} aria-label={wysylka.opis} role="img">
                <Ikona nazwa={wysylka.ikona} rozmiar={15} />
              </span>
            )}
            {w.nazwa || t('projekty.bezNazwy')}
          </strong>
          <small>{akcje.opis(w)}</small>
        </div>
      </button>
      {(w.udostepniony || w.wspolpraca) && (
        <div className="plakietki-karty">
          {w.udostepniony && (
            <button type="button" className="plakietka-linku" title={t('projekty.projektMaLinkDo')} onClick={() => akcje.udostepnianie(w)}>
              <Ikona nazwa="link" rozmiar={14} /><span>{t('projekty.udostepniony')}</span>
            </button>
          )}
          {w.wspolpraca && (
            <button type="button" className="plakietka-linku plakietka-wspolpracy" title={t('projekty.projektUdostepnionyCiPrzez')} onClick={() => akcje.wspolpraca(w)}>
              <Ikona nazwa="uzytkownik" rozmiar={14} /><span>{w.wspolpraca.nazwa}</span>
            </button>
          )}
        </div>
      )}
      <button type="button" className="przycisk-ikona menu-karty" aria-label={t('projekty.opcjeProjektu')} aria-haspopup="menu" aria-expanded="false"
        onClick={(e) => menu.current && przelaczMenu(e.currentTarget, menu.current)}><Ikona nazwa="wiecej" /></button>
      {/* Menu otwiera i zamyka wspólny kod menu (js/ui.js: przelaczMenu/zamknijMenu) – React nie rusza „hidden” po pierwszym rysowaniu. */}
      <div className="menu" role="menu" hidden ref={menu}>
        {zwykle.map(pozycja)}
        <hr />
        {grozne.map(pozycja)}
      </div>
    </li>
  );
}

export function ProjektyLista({ akcje }: { akcje: AkcjeProjektow }) {
  const stan = useLista(akcje);
  const udostepnione = stan.wszystkie.some((w) => w.wspolpraca);
  const filtr: Filtr = udostepnione ? stan.filtr : 'wszystkie';
  const wpisy = stan.wszystkie.filter(PASUJE[filtr] || PASUJE.wszystkie);
  return (
    <>
      <div className="filtry-projektow" id="filtry-projektow" role="group" aria-label={t('filtryProjektow.pokazProjekty')} hidden={stan.ladowanie || !udostepnione}>
        {(['wszystkie', 'moje', 'udostepnione'] as const).map((f) => (
          <button key={f} type="button" className="filtr" data-filtr={f} aria-pressed={filtr === f} onClick={() => akcje.filtruj(f)}>
            {t(f === 'wszystkie' ? 'filtryProjektow.wszystkie' : f === 'moje' ? 'filtryProjektow.moje' : 'filtryProjektow.udostepnioneMi')}
          </button>
        ))}
      </div>
      <ul className="siatka-projektow" id="siatka-projektow">
        {stan.ladowanie
          ? [0, 1, 2].map((i) => (
            <li key={`s${i}`} className="karta-projektu szkielet"><div className="okladka" /><div className="opis"><strong>&nbsp;</strong><small>&nbsp;</small></div></li>
          ))
          : wpisy.map((w) => <KartaProjektu key={w.id} w={w} akcje={akcje} />)}
      </ul>
    </>
  );
}
