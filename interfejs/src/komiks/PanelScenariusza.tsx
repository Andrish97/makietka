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
export interface KadrScenariusza { ref: string; nr: number; ujecie: string; opis: string; postacie: string[]; kwestie: Kwestia[]; obraz: boolean; naStronie: boolean }
export interface StronaScenariusza { nr: number; miejsce: string; kadry: KadrScenariusza[] }
export interface StanWidoku { jest: boolean; strony: StronaScenariusza[]; wybrany: string | null; zakladka: string }
export interface AkcjeWidoku {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanWidoku;
  wybierz: (ref: string) => void;
  otworzTabele: () => void;
  napiszZAi: () => void;
  studio: (sekcja: string) => void;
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
