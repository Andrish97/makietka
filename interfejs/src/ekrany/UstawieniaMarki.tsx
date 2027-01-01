// Ustawienia → „Zestaw marki”: próbki kolorów, czcionki, liczba stylów i logo oraz „Edytuj zestaw marki…”.
// Dane wpisuje js/marka-okno.js (konto.ustawMarke); okno edycji (dlg-marka) zostaje tam – przycisk ma data-akcja.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Marka {
  pusta: boolean; wUzyciu: string | null; zestawy: string[]; kolory: { kolor: string; nazwa: string }[];
  naglowek: string; tekst: string; style: number; loga: number;
}
interface AkcjeUstawien {
  sluchaj: (f: () => void) => () => void;
  stan: () => { wybrana: string | null; marka?: Marka };
  doListy: () => void;
}

export function SekcjaMarki({ akcje }: { akcje: AkcjeUstawien }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const m = s.marka;
  const opis = m ? [
    m.naglowek && `${t('Nagłówki')}: ${m.naglowek}`,
    m.tekst && `${t('Tekst')}: ${m.tekst}`,
    m.style && `${t('Style tekstu')}: ${m.style}`,
    m.loga && `${t('Logo')}: ${m.loga}`,
  ].filter(Boolean).join(' · ') : '';
  return (
    <section className={`grupa-ustawien${s.wybrana === 'marka' ? ' wybrana' : ''}`} id="ust-marka">
      <button type="button" className="przycisk przezroczysty maly do-listy-ustawien" data-ikona="wstecz" onClick={() => akcje.doListy()}>
        <Ikona nazwa="wstecz" /><span>{t('ustMarka.ustawienia')}</span>
      </button>
      <h2>{t('ustMarka.zestawMarki')}</h2>
      <p className="ciche">{t('ustMarka.koloryCzcionkiILogo')}</p>
      <div className="wiersze-ustawien">
        <div className="wiersz-ustawien">
          <div className="wiersz-glowny">
            <div className="wiersz-opis podsumowanie-marki" id="podsumowanie-marki">
              {m?.wUzyciu !== null && m?.wUzyciu !== undefined && (
                <span>{t('W użyciu')}: <b>{m.wUzyciu}</b>. {t('Zestawy')}: {m.zestawy.join(', ')}.</span>
              )}
              {m?.pusta && <span>{t('kod.marka.pusty')}</span>}
              {m && !m.pusta && <>
                <div className="probki-marki">
                  {m.kolory.map((k, i) => <span key={i} className="probka" style={{ background: k.kolor }} title={k.nazwa} />)}
                </div>
                <span>{opis}</span>
              </>}
            </div>
            <div className="wiersz-akcje">
              <button type="button" className="przycisk" data-akcja="marka-edytuj" data-ikona="marka"><Ikona nazwa="marka" />{t('ustMarka.edytujZestawMarki')}</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
