// Scenariusz w lewym panelu edytora w sekcji komiksu (jeden widok komiksu – Andrzej 31.12): strony → kadry → kwestie,
// wspólne zaznaczenie z płótnem. Dane i czynności w js/app/komiks-widok.js; tu tylko rysowanie.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { NowaCzesc, type OpcjeCzesci } from './NowaCzesc';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const RODZAJE = ['mysl', 'krzyk', 'szept', 'narracja', 'dzwiek'];
export const rodzaj = (r: string) => (RODZAJE.includes(r) ? t(`komiksWidok.rodzaj_${r}`) : r);

export interface Kwestia { postac: string; tekst: string; rodzaj: string; klucz?: string | null; dymek?: number | null }
export interface KartaSwiata { rodzaj: 'postacie' | 'miejsca' | 'stroje' | 'rekwizyty'; wiersz: number | null; nazwa: string; adres: string | null; postac?: string }
export interface GraPostaci { imie: string; emocja: string; robi: string; stroj?: string; stroje?: { nazwa: string; wiek: string }[] }
export interface KadrScenariusza { ref: string; nr: number; ujecie: string; idUjecia: string; gra: GraPostaci[]; opis: string; postacie: string[]; kwestie: Kwestia[]; obraz: boolean; adres?: string | null; starszy?: boolean; naStronie: boolean; nrStrony?: number | null; karty: KartaSwiata[] }
interface Swiat { postacie: KartaSwiata[]; miejsca: KartaSwiata[]; stroje: KartaSwiata[]; rekwizyty: KartaSwiata[]; bezObrazu: number }
export interface StronaScenariusza { nr: number; miejsce: string; kadry: KadrScenariusza[] }
export interface StanWidoku { jest: boolean; strony: StronaScenariusza[]; wybrany: string | null; pusteMiejsce?: { id: string; nr: number; ksztalt: string | null } | null; zakladka: string; swiat: Swiat | null; brakujace: { n: number; koszt: string }; rysuje: boolean; kosztKadru?: string; dopasowanie?: { przyciete: number; wszystkie: number } | null; edycja?: boolean; wersjaEdytora?: number; tryb?: string;
  wTle?: { mozna: boolean; koszt: string; czeka: number; od: string };
  slownik?: { ujecia: { id: string; nazwa: string }[]; emocje: string[] };
  prawy: 'postacie' | 'miejsca' | 'rekwizyty' | 'styl' | 'komiks' | null; kartaStart: { rodzaj: 'postacie' | 'miejsca' | 'rekwizyty' | 'stroje'; wiersz: number | null; nazwa?: string; postac?: string } | string | null; nrPanelu: number }
export interface AkcjeWidoku {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanWidoku;
  wybierz: (ref: string) => void;
  otworzTabele: () => void;
  edytuj: (tak: boolean) => void;
  edytor: (el: HTMLElement) => Promise<(() => void) | undefined>;
  napiszZAi: () => void;
  studio: (sekcja: string) => void;
  karta: (k: KartaSwiata) => void;
  wrocDoKadru: () => void;
  narysujBrakujace: () => void;
  narysujWTle?: () => void;
  ukladKadru: (ref: string, co: 'polacz' | 'spad' | 'podziel') => void;
  nazwyCzesci: () => { sekcja: string; projekt: string };
  utworzCzesc: (o: OpcjeCzesci) => Promise<void>;
  odbierzWTle?: () => void;
  narysujUjecie: (ref: string) => void;
  przypiszUjecie: (ref: string) => void;
  pokazDymek: (klucz: string) => void;
  wstawDymki: () => void;
  dopasuj: (wszystkie?: boolean) => number;
  wgrajDoMiejsca: (plik: File) => void;
  panel: import('./PanelKomiksu').AkcjePaneluKomiksu;
  pokazKadr: () => void;
  zmienKadr: (ref: string, zmiany: { ujecie?: string; gra?: GraPostaci[]; opis?: string }) => void;
}

function KadrNaLiscie({ k, wybrany, onWybierz }: { k: KadrScenariusza; wybrany: boolean; onWybierz: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (wybrany) ref.current?.scrollIntoView({ block: 'nearest' }); }, [wybrany]);
  return (
    <li>
      <button ref={ref} type="button" className={`kadr-historii${wybrany ? ' wybrany' : ''}`} aria-current={wybrany || undefined} data-ref={k.ref} onClick={onWybierz}>
        <span className="tytul-kadru-historii">
          <span className={`kropka-obrazu${k.obraz ? ' jest' : ''}`} title={t(k.obraz ? 'komiksWidok.maObraz' : 'komiksWidok.bezObrazu')} aria-label={t(k.obraz ? 'komiksWidok.maObraz' : 'komiksWidok.bezObrazu')} />
          <strong>{t('komiksWidok.kadr', { nr: k.nr })}</strong>{k.ujecie && <span className="ciche"> · {k.ujecie}</span>}
          {k.starszy && <span className="znaczek-starszy" title={t('komiksWidok.starszyWygladOpis')}>{t('komiksWidok.starszyWyglad')}</span>}
          <span className={`znaczek-miejsca${k.nrStrony ? ' jest' : ''}`}>{k.nrStrony ? t('komiksMiejsce.naStronie', { nr: k.nrStrony }) : t('komiksMiejsce.bezMiejsca')}</span>
        </span>
        {k.opis && <span className="opis-kadru-historii ciche">{k.opis}</span>}
        {k.kwestie.map((q, i) => (
          <span key={i} className={`kwestia-historii ${q.rodzaj}`}>
            {q.postac ? <b>{q.postac}{q.rodzaj && q.rodzaj !== 'mowa' ? ` (${rodzaj(q.rodzaj)})` : ''}:</b> : <b>{t('komiksWidok.narracja')}:</b>} {q.tekst}
          </span>
        ))}
        {!k.kwestie.length && <span className="ciche kwestia-historii">{t('komiksWidok.bezTekstu')}</span>}
      </button>
    </li>
  );
}

// Karta świata jako mały znaczek z miniaturą: ta sama karta (jeden obraz wzorcowy) idzie do każdego kadru.
// Bez karty (nazwa tylko w scenariuszu) – obrys przerywany: kliknięcie zakłada kartę.
export function ZnaczekKarty({ k, akcje }: { k: KartaSwiata; akcje: AkcjeWidoku }) {
  const tytul = k.wiersz == null ? t('komiksWidok.kartaBrak', { nazwa: k.nazwa }) : k.adres ? t('komiksWidok.kartaZObrazem', { nazwa: k.nazwa }) : t('komiksWidok.kartaBezObrazu', { nazwa: k.nazwa });
  return (
    <button type="button" className={`znaczek-karty${k.wiersz == null ? ' bez-karty' : ''}${k.adres ? '' : ' bez-obrazu'}`} data-rodzaj={k.rodzaj} title={tytul} aria-label={tytul} onClick={() => akcje.karta(k)}>
      {k.adres ? <img src={k.adres} alt="" /> : <span className="inicjal" aria-hidden="true">{k.nazwa.slice(0, 1).toUpperCase()}</span>}
      <span className="nazwa-karty">{k.nazwa}</span>
    </button>
  );
}

// Historia: na górze „Narysuj brakujące kadry” (z kosztem) i ostrzeżenie o kartach świata bez obrazu wzorcowego.
// Rada „najpierw karty” tylko w podpowiedzi przycisku (Andrzej 31.12: bez długich objaśnień na ekranie).
function GoraHistorii({ s, akcje }: { s: StanWidoku; akcje: AkcjeWidoku }) {
  const bez = s.swiat?.bezObrazu || 0;
  const czeka = s.wTle?.czeka || 0;
  if (!s.brakujace.n && !bez && !czeka) return null;
  return (
    <div className="gora-historii">
      {bez > 0 && <p className="uwaga-swiata">{t('komiksWidok.kartyBezObrazu', { n: bez })}</p>}
      {s.brakujace.n > 0 && (
        <Przycisk rodzaj="glowny" ikona="iskry" maly disabled={s.rysuje} data-akcja-widoku="brakujace" title={`${t('komiksWidok.podpBrakujace')}\n${t('komiksWidok.najpierwKarty')}`} onClick={akcje.narysujBrakujace}>
          {s.rysuje ? t('komiksSceny.trwa') : t('komiksWidok.narysujBrakujace', { n: s.brakujace.n, koszt: s.brakujace.koszt })}
        </Przycisk>
      )}
      {s.brakujace.n > 0 && s.wTle?.mozna && s.wTle.koszt && (
        <Przycisk ikona="iskry" maly disabled={s.rysuje} data-akcja-widoku="w-tle" title={t('komiksWTle.opis')} onClick={akcje.narysujWTle}>
          {t('komiksWTle.przycisk', { koszt: s.wTle.koszt })}
        </Przycisk>
      )}
      {czeka > 0 && (
        <p className="ciche stan-w-tle" role="status">
          {t('komiksWTle.czeka', { n: czeka, od: s.wTle?.od || '' })} <button type="button" className="link" onClick={akcje.odbierzWTle}>{t('komiksWTle.sprawdz')}</button>
        </p>
      )}
    </div>
  );
}

export function PanelScenariusza({ akcje }: { akcje: AkcjeWidoku }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const [czesc, ustawCzesc] = useState(0); // 0 – zamknięte; inaczej numer otwarcia (świeży formularz)
  const oknoCzesci = czesc > 0 && s.swiat ? (
    <NowaCzesc key={czesc} otwarte onZamknij={() => ustawCzesc(0)} karty={{ postacie: s.swiat.postacie, miejsca: s.swiat.miejsca, rekwizyty: s.swiat.rekwizyty }}
      nazwy={akcje.nazwyCzesci()} onUtworz={async (o) => { await akcje.utworzCzesc(o); ustawCzesc(0); }} />
  ) : null;
  if (s.edycja) {
    return (
      <div className="panel-scenariusza edycja-scenariusza">
        <header className="naglowek-edycji">
          <h3>{t('komiksWidok.edycjaTytul')}</h3>
          <button type="button" className="link" data-akcja-widoku="tabela" onClick={akcje.otworzTabele}>{t('komiksWidok.tabela')}</button>
          <Przycisk maly rodzaj="glowny" data-akcja-widoku="koniec-edycji" onClick={() => akcje.edytuj(false)}>{t('komiksWidok.edycjaGotowe')}</Przycisk>
        </header>
        <EdytorWPanelu key={`${s.tryb || ''}|${s.wersjaEdytora || 0}`} akcje={akcje} />
      </div>
    );
  }
  if (!s.jest || !s.strony.length) {
    return (
      <div className="panel-scenariusza pusty">
        <p className="ciche">{t('komiksWidok.brakScenariusza')}</p>
        <Przycisk ikona="olowek" data-akcja-widoku="edytuj" title={t('komiksWidok.podpEdytuj')} onClick={() => akcje.edytuj(true)}>{t('komiksWidok.edytuj')}</Przycisk>
        <Przycisk ikona="iskry" data-krok-akcja="scenariusz-ai" title={t('komiksWidok.podpNapiszZAi')} onClick={akcje.napiszZAi}>{t('komiksWidok.napiszZAi')}</Przycisk>
        {s.jest ? <button type="button" className="link nowa-czesc" data-akcja-widoku="nowa-czesc" onClick={() => ustawCzesc((n) => n + 1)}>{t('komiksCzesc.przycisk')}</button> : null}
        {oknoCzesci}
      </div>
    );
  }
  return (
    <div className="panel-scenariusza">
      <div className="lista-historii">
        <GoraHistorii s={s} akcje={akcje} />
        {s.strony.map((st) => (
          <section key={st.nr} className="strona-historii">
            <h3>{st.miejsce ? t('komiksWidok.stronaMiejsce', { nr: st.nr, miejsce: st.miejsce }) : t('komiksWidok.strona', { nr: st.nr })}</h3>
            <ol>{st.kadry.map((k) => <KadrNaLiscie key={k.ref} k={k} wybrany={s.wybrany === k.ref} onWybierz={() => akcje.wybierz(k.ref)} />)}</ol>
          </section>
        ))}
        <button type="button" className="link nowa-czesc" data-akcja-widoku="nowa-czesc" onClick={() => ustawCzesc((n) => n + 1)}>{t('komiksCzesc.przycisk')}</button>
      </div>
      {oknoCzesci}
      <div className="stopka-panelu stopka-scenariusza">
        <Przycisk ikona="olowek" data-akcja-widoku="edytuj" title={t('komiksWidok.podpEdytuj')} onClick={() => akcje.edytuj(true)}>{t('komiksWidok.edytuj')}</Przycisk>
        <Przycisk ikona="iskry" data-krok-akcja="scenariusz-ai" title={t('komiksWidok.podpNapiszZAi')} onClick={akcje.napiszZAi}>{t('komiksWidok.napiszZAi')}</Przycisk>
      </div>
    </div>
  );
}

// Edycja scenariusza w lewym panelu (dawniej sekcja „Historia” studia): strony, kadry, kto w kadrze, kwestie.
function EdytorWPanelu({ akcje }: { akcje: AkcjeWidoku }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let sprzatnij: (() => void) | undefined;
    let zyje = true;
    Promise.resolve(akcje.edytor(el)).then((f) => { if (zyje) sprzatnij = f; else f?.(); });
    return () => { zyje = false; sprzatnij?.(); };
  }, [akcje]);
  return <div ref={ref} className="scenariusz-studio scenariusz-w-panelu" />;
}
