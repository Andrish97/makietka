// Okno „Dane” (#dlg-dane): lista tabel projektu, pasek tabeli, źródło danych (plik albo link), opisy i uwagi.
// Samą siatkę komórek (#dane-siatka – edycja w komórkach, wklejanie z arkusza, zaznaczanie) rysuje dalej
// js/dane.js: React stawia pustą <table> i nie dotyka jej zawartości. Czynności i stan – akcjeDanych w js/dane.js.
// Identyfikatory i klasy jak w dawnym HTML – korzystają z nich style i testy.
import { useState, useSyncExternalStore, type FormEvent, type PointerEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { PoleKoloru } from '../komponenty/PoleKoloru';
import { zZnacznikami } from '../komponenty/Znaczniki';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface StanDanych {
  tabele: { id: string; nazwa: string; opis: string }[];
  tabela: null | {
    id: string; nazwa: string; opis: string; pomijane: string; maWyglad: boolean; wyglad: boolean;
    zrodlo: null | { opis: string; zmienione: boolean; link: boolean; oryginal: boolean; odswiez: boolean };
  };
  uwagi: { spoza: string; powtorzenia: string };
}
type Czynnosc = () => void;
export interface AkcjeDanych {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanDanych;
  wybierz: (id: string) => void;
  nazwa: (tekst: string) => string;
  wyglad: (wl: boolean) => void;
  pogrubienie: Czynnosc; kursywa: Czynnosc; kolor: (k: string) => void; bezWygladu: Czynnosc;
  wiersz: Czynnosc; pomijany: Czynnosc; kolumna: Czynnosc; csv: Czynnosc; usun: Czynnosc; nowa: Czynnosc; importuj: Czynnosc;
  zrodloWersja: Czynnosc; zrodloOdswiez: Czynnosc; zrodloLink: Czynnosc; zrodloOryginal: Czynnosc; zrodloXlsx: Czynnosc; zrodloOdepnij: Czynnosc;
  zLinku: (url: string) => Promise<boolean>;
  zamknij: Czynnosc;
}

// Przyciski wyglądu nie zabierają kursora z komórki.
const zostawKursor = (e: PointerEvent) => e.preventDefault();

// Nazwa tabeli: zmiana trafia do projektu po wyjściu z pola albo Enterze (jak dawne „change”).
function NazwaTabeli({ nazwa, akcje }: { nazwa: string; akcje: AkcjeDanych }) {
  const [tekst, ustawTekst] = useState(nazwa);
  const zatwierdz = () => ustawTekst(akcje.nazwa(tekst));
  return (
    <input id="dane-nazwa" className="nazwa-tabeli" aria-label={t('daneNazwa.nazwaTabeli')} maxLength={60} value={tekst}
      onChange={(e) => ustawTekst(e.target.value)} onBlur={zatwierdz}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); zatwierdz(); } }} />
  );
}

export function OknoDanych({ akcje }: { akcje: AkcjeDanych }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const [link, ustawLink] = useState<string | null>(null); // null – pole linku schowane
  const [kolor, ustawKolor] = useState('#c1121f');
  const tb = s.tabela;
  const z = tb?.zrodlo;
  const wyslijLink = async (e: FormEvent) => {
    e.preventDefault();
    if (await akcje.zLinku(link || '')) ustawLink(null);
  };
  return (
    <div className="dane">
      <aside className="dane-lista">
        <div className="dane-naglowek">
          <h2 id="dane-tytul">{t('daneTytul.dane')}</h2>
          <div className="dane-akcje">
            <button type="button" className="przycisk-ikona" id="dane-importuj" title={t('daneImportuj.importujTabeleZPliku')} aria-label={t('daneImportuj.importujTabeleZPliku2')} onClick={akcje.importuj}><Ikona nazwa="wyslij" /></button>
            <button type="button" className="przycisk-ikona" id="dane-z-linku" title={t('daneZLinku.daneZLinkuArkusz')} aria-label={t('daneZLinku.daneZLinkuArkusz')} aria-expanded={link !== null}
              onClick={() => ustawLink((x) => (x === null ? '' : null))}><Ikona nazwa="link" /></button>
            <button type="button" className="przycisk-ikona" id="dane-nowa" title={t('daneNowa.nowaTabela')} aria-label={t('daneNowa.nowaTabela')} onClick={akcje.nowa}><Ikona nazwa="plus" /></button>
          </div>
        </div>
        <form id="dane-link-form" className="dane-link" hidden={link === null} onSubmit={wyslijLink}>
          <label className="pole"><span>{t('daneLinkForm.linkDoDanychArkusz')}</span>
            {link !== null && <input id="dane-link" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" required autoFocus value={link} onChange={(e) => ustawLink(e.target.value)} />}
          </label>
          <button className="przycisk glowny" type="submit">{t('daneLinkForm.wczytaj')}</button>
        </form>
        <ol id="dane-tabele">
          {s.tabele.map((x) => (
            <li key={x.id}>
              <button type="button" aria-current={x.id === tb?.id} onClick={() => akcje.wybierz(x.id)}><strong>{x.nazwa}</strong><small>{x.opis}</small></button>
            </li>
          ))}
        </ol>
      </aside>
      <section className="dane-tresc">
        <div className="dane-pusto" id="dane-pusto" hidden={Boolean(tb)}>
          <h3>{t('danePusto.tuTrafiajaDaneDo')}</h3>
          <p>{zZnacznikami(t('dane.pustoOpis'))}</p>
          <button type="button" className="przycisk glowny" id="dane-importuj-2" onClick={akcje.importuj}><Ikona nazwa="wyslij" />{t('daneImportuj2.importujCsvAlboExcel')}</button>
        </div>
        <div className="dane-edytor" id="dane-edytor" hidden={!tb}>
          <div className="dane-pasek">
            {tb && <NazwaTabeli key={`${tb.id}|${tb.nazwa}`} nazwa={tb.nazwa} akcje={akcje} />}
            <span className="odstep" />
            <button type="button" className="przycisk" id="dane-wiersz" onClick={akcje.wiersz}><Ikona nazwa="plus" />{t('daneWiersz.wiersz')}</button>
            <button type="button" className="przycisk" id="dane-pomijany" title={t('danePomijany.wstawiaWierszZeZnacznikiem')} onClick={akcje.pomijany}><Ikona nazwa="plus" />{t('danePomijany.wierszPomijany')}</button>
            <button type="button" className="przycisk" id="dane-kolumna" onClick={akcje.kolumna}><Ikona nazwa="plus" />{t('daneKolumna.kolumna')}</button>
            <button type="button" className="przycisk-ikona" id="dane-csv" title={t('daneCsv.pobierzTabeleJakoPlik')} aria-label={t('daneCsv.pobierzTabeleJakoPlik')} onClick={akcje.csv}><Ikona nazwa="pobierz" /></button>
            <button type="button" className="przycisk" id="dane-usun" title={t('daneUsun.usunTabele')} aria-label={t('daneUsun.usunTabele')} onClick={akcje.usun}><Ikona nazwa="kosz" /></button>
          </div>
          <div className="dane-zrodlo" id="dane-zrodlo" hidden={!z}>
            <span id="dane-zrodlo-opis">{z?.opis}</span>
            <span className="znacznik-zmian" id="dane-zrodlo-zmiany" hidden={!z?.zmienione} title={t('dane.tytulZmienione')}>{t('daneZrodloZmiany.zmienioneWMakietce')}</span>
            <span className="odstep" />
            <button type="button" className="przycisk maly" id="dane-zrodlo-odswiez" hidden={!z?.odswiez} title={t('dane.tytulOdswiezZPliku')} onClick={akcje.zrodloOdswiez}><Ikona nazwa="odswiez" />{t('daneZrodloOdswiez.odswiezZPliku')}</button>
            <button type="button" className="przycisk maly" id="dane-zrodlo-link" hidden={!z?.link} title={t('dane.tytulOdswiezZLinku')} onClick={akcje.zrodloLink}><Ikona nazwa="odswiez" />{t('daneZrodloLink.odswiezZLinku')}</button>
            <button type="button" className="przycisk maly" id="dane-zrodlo-wersja" title={t('dane.tytulNowaWersja')} onClick={akcje.zrodloWersja}><Ikona nazwa="wyslij" />{t('daneZrodloWersja.wczytajNowaWersje')}</button>
            <button type="button" className="przycisk-ikona maly" id="dane-zrodlo-oryginal" hidden={!z?.oryginal} title={t('dane.pobierzPlikZrodlowy')} aria-label={t('dane.pobierzPlikZrodlowy')} onClick={akcje.zrodloOryginal}><Ikona nazwa="pobierz" /></button>
            <button type="button" className="przycisk-ikona maly" id="dane-zrodlo-xlsx" title={t('dane.pobierzJakoExcel')} aria-label={t('dane.pobierzJakoExcel')} onClick={akcje.zrodloXlsx}><Ikona nazwa="tabela" /></button>
            <button type="button" className="przycisk-ikona maly" id="dane-zrodlo-odepnij" title={t('dane.odepnijZrodloOpis')} aria-label={t('dane.odepnijZrodloOpis')} onClick={akcje.zrodloOdepnij}><Ikona nazwa="kosz" /></button>
          </div>
          <p className="podpowiedz" id="dane-opis">{tb?.opis}</p>
          <p className="podpowiedz dane-pomijane" id="dane-pomijane" role="status" hidden={!tb?.pomijane}>{tb?.pomijane}</p>
          <div className="dane-wyglad-pasek" role="toolbar" aria-label={t('daneEdytor.wygladZaznaczonychKomorek')}>
            <button type="button" className="przycisk-ikona maly" id="dane-pogrubienie" title={t('danePogrubienie.pogrubienieZaznaczonychKomorekShift')} aria-label={t('danePogrubienie.pogrubienie')} onPointerDown={zostawKursor} onClick={akcje.pogrubienie}><Ikona nazwa="pogrubienie" /></button>
            <button type="button" className="przycisk-ikona maly" id="dane-kursywa" title={t('daneKursywa.kursywaZaznaczonychKomorek')} aria-label={t('daneKursywa.kursywa')} onPointerDown={zostawKursor} onClick={akcje.kursywa}><Ikona nazwa="kursywa" /></button>
            <label className="dane-kolor" title={t('daneEdytor.kolorLiterZaznaczonychKomorek')}>
              <PoleKoloru id="dane-kolor" wartosc={kolor} etykieta={t('daneEdytor.kolorLiter')} onZmiana={(k) => { ustawKolor(k); akcje.kolor(k); }} />
            </label>
            <button type="button" className="przycisk-ikona maly" id="dane-bez-wygladu" title={t('daneBezWygladu.wyczyscWygladUsuwaPogrubienie')} aria-label={t('daneBezWygladu.wyczyscWyglad')} onPointerDown={zostawKursor} onClick={akcje.bezWygladu}><Ikona nazwa="gumka" /></button>
          </div>
          <label className="przelacznik" id="dane-wyglad-pole" hidden={!tb?.maWyglad}>
            <input type="checkbox" id="dane-wyglad" checked={Boolean(tb?.wyglad)} onChange={(e) => akcje.wyglad(e.target.checked)} /><span>{t('daneWygladPole.przenosWygladKomorekNa')}</span>
          </label>
          <p className="podpowiedz dane-powtorzenia" id="dane-powtorzenia" role="status" hidden={!s.uwagi.powtorzenia}>{s.uwagi.powtorzenia}</p>
          <p className="podpowiedz dane-powtorzenia" id="dane-spoza-listy" role="status" hidden={!s.uwagi.spoza}>{s.uwagi.spoza}</p>
          {/* Zawartość tabeli rysuje js/dane.js – React jej nie dotyka. */}
          <div className="dane-siatka-opak"><table className="dane-siatka" id="dane-siatka" /></div>
          <p className="podpowiedz">{zZnacznikami(t('dane.podpowiedzSiatki'))}</p>
        </div>
      </section>
      <button type="button" className="przycisk-ikona x-okna" id="dane-zamknij" aria-label={t('daneZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
    </div>
  );
}
