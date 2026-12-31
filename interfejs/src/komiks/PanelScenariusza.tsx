// Scenariusz w lewym panelu edytora w sekcji komiksu (jeden widok komiksu – Andrzej 31.12): strony → kadry → kwestie,
// wspólne zaznaczenie z płótnem. Dane i czynności w js/app/komiks-widok.js; tu tylko rysowanie.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const RODZAJE = ['mysl', 'krzyk', 'szept', 'narracja', 'dzwiek'];
export const rodzaj = (r: string) => (RODZAJE.includes(r) ? t(`komiksWidok.rodzaj_${r}`) : r);

export interface Kwestia { postac: string; tekst: string; rodzaj: string }
export interface KartaSwiata { rodzaj: 'postacie' | 'miejsca' | 'stroje' | 'rekwizyty'; wiersz: number | null; nazwa: string; adres: string | null; postac?: string }
export interface KadrScenariusza { ref: string; nr: number; ujecie: string; opis: string; postacie: string[]; kwestie: Kwestia[]; obraz: boolean; naStronie: boolean; karty: KartaSwiata[] }
interface Swiat { postacie: KartaSwiata[]; miejsca: KartaSwiata[]; stroje: KartaSwiata[]; rekwizyty: KartaSwiata[]; bezObrazu: number }
export interface StronaScenariusza { nr: number; miejsce: string; kadry: KadrScenariusza[] }
export interface StanWidoku { jest: boolean; strony: StronaScenariusza[]; wybrany: string | null; zakladka: string; swiat: Swiat | null; brakujace: { n: number; koszt: string }; rysuje: boolean }
export interface AkcjeWidoku {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanWidoku;
  wybierz: (ref: string) => void;
  otworzTabele: () => void;
  napiszZAi: () => void;
  studio: (sekcja: string) => void;
  karta: (k: KartaSwiata) => void;
  narysujBrakujace: () => void;
}

function KadrNaLiscie({ k, wybrany, onWybierz }: { k: KadrScenariusza; wybrany: boolean; onWybierz: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (wybrany) ref.current?.scrollIntoView({ block: 'nearest' }); }, [wybrany]);
  return (
    <li>
      <button ref={ref} type="button" className={`kadr-scenariusza${wybrany ? ' wybrany' : ''}`} aria-current={wybrany || undefined} data-ref={k.ref} onClick={onWybierz}>
        <span className="tytul-kadru-scenariusza">
          <span className={`kropka-obrazu${k.obraz ? ' jest' : ''}`} title={t(k.obraz ? 'komiksWidok.maObraz' : 'komiksWidok.bezObrazu')} aria-label={t(k.obraz ? 'komiksWidok.maObraz' : 'komiksWidok.bezObrazu')} />
          <strong>{t('komiksWidok.kadr', { nr: k.nr })}</strong>{k.ujecie && <span className="ciche"> · {k.ujecie}</span>}
        </span>
        {k.opis && <span className="opis-kadru-scenariusza ciche">{k.opis}</span>}
        {k.kwestie.map((q, i) => (
          <span key={i} className={`kwestia-scenariusza ${q.rodzaj}`}>
            {q.postac ? <b>{q.postac}{q.rodzaj && q.rodzaj !== 'mowa' ? ` (${rodzaj(q.rodzaj)})` : ''}:</b> : <b>{t('komiksWidok.narracja')}:</b>} {q.tekst}
          </span>
        ))}
        {!k.kwestie.length && <span className="ciche kwestia-scenariusza">{t('komiksWidok.bezTekstu')}</span>}
      </button>
    </li>
  );
}

const RODZAJE_SWIATA = ['postacie', 'miejsca', 'stroje', 'rekwizyty'] as const;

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

function SwiatKomiksu({ s, akcje }: { s: StanWidoku; akcje: AkcjeWidoku }) {
  const sw = s.swiat;
  if (!sw) return null;
  return (
    <section className="swiat-komiksu" aria-label={t('komiksWidok.swiat')}>
      <h3>{t('komiksWidok.swiat')}</h3>
      {RODZAJE_SWIATA.map((r) => sw[r].length > 0 && (
        <div key={r} className="rzad-swiata">
          <span className="ciche rodzaj-swiata">{t(`komiksWidok.rodzajSwiata_${r}`)}</span>
          <div className="znaczki-swiata">{sw[r].map((k) => <ZnaczekKarty key={`${r}-${k.wiersz}`} k={k} akcje={akcje} />)}</div>
        </div>
      ))}
      {sw.bezObrazu > 0 && <p className="uwaga-swiata">{t('komiksWidok.kartyBezObrazu', { n: sw.bezObrazu })}</p>}
      {s.brakujace.n > 0 && (
        <Przycisk rodzaj="glowny" ikona="iskry" maly disabled={s.rysuje} data-akcja-widoku="brakujace" onClick={akcje.narysujBrakujace}>
          {s.rysuje ? t('komiksSceny.trwa') : t('komiksWidok.narysujBrakujace', { n: s.brakujace.n, koszt: s.brakujace.koszt })}
        </Przycisk>
      )}
    </section>
  );
}

export function PanelScenariusza({ akcje }: { akcje: AkcjeWidoku }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  if (!s.jest) {
    return (
      <div className="panel-scenariusza pusty">
        <p className="ciche">{t('komiksWidok.brakScenariusza')}</p>
        <Przycisk ikona="iskry" onClick={akcje.napiszZAi}>{t('komiksWidok.napiszZAi')}</Przycisk>
        <Przycisk ikona="tabela" onClick={akcje.otworzTabele}>{t('komiksWidok.tabela')}</Przycisk>
      </div>
    );
  }
  return (
    <div className="panel-scenariusza">
      <div className="lista-scenariusza">
        <SwiatKomiksu s={s} akcje={akcje} />
        {s.strony.map((st) => (
          <section key={st.nr} className="strona-scenariusza">
            <h3>{st.miejsce ? t('komiksWidok.stronaMiejsce', { nr: st.nr, miejsce: st.miejsce }) : t('komiksWidok.strona', { nr: st.nr })}</h3>
            <ol>{st.kadry.map((k) => <KadrNaLiscie key={k.ref} k={k} wybrany={s.wybrany === k.ref} onWybierz={() => akcje.wybierz(k.ref)} />)}</ol>
          </section>
        ))}
      </div>
      <div className="stopka-panelu stopka-scenariusza">
        <Przycisk ikona="tabela" onClick={akcje.otworzTabele}>{t('komiksWidok.tabela')}</Przycisk>
        <Przycisk ikona="uzytkownik" onClick={() => akcje.studio('postacie')}>{t('komiksWidok.postacie')}</Przycisk>
      </div>
    </div>
  );
}
