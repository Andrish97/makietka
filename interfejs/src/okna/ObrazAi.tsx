// Okno „Generuj obraz (AI)” (#dlg-ai-obraz, #372): opis → obraz z Gemini do zaznaczonej ramki albo na środek
// strony. Przy ramce z obrazem – „Narysuj od nowa” albo „Popraw obecny obraz” (opis to sama zmiana). Przed
// generowaniem koszt i wydatki z miesiąca. Generowanie, koszty i wstawianie – js/app/generuj-obraz.js.
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { Segmenty } from '../komponenty/Segmenty';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface StanObrazuAi {
  ramka: boolean; poprzedni: boolean; zObrazem: boolean; tryb: 'nowy' | 'popraw';
  opis: string; jakosc: string; proporcja: string; proporcje: string[]; trwa: boolean; blad: string; nr: number;
}
export interface AkcjeObrazuAi {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanObrazuAi;
  ustaw: (z: Partial<StanObrazuAi>) => void;
  ustawTryb: (tryb: 'nowy' | 'popraw') => void;
  generuj: () => void;
  zamknij: () => void;
  koszt: (s: StanObrazuAi) => { zl: number; miesiac: number; limit: number | null };
  opisKosztu: (zl: number) => string;
}

// Proporcje słowami (D2): „Pionowy (3:4)” zamiast samych liczb.
const nazwaProporcji = (p: string) => {
  const [a, b] = p.split(':').map(Number);
  const rodzaj = a === b ? 'kwadrat' : a < b ? (a / b < 0.6 ? 'wysoki' : 'pionowy') : (a / b > 1.7 ? 'szeroki' : 'poziomy');
  return `${t(`aiObraz.ksztalt_${rodzaj}`)} (${p})`;
};

export function OknoObrazuAi({ akcje }: { akcje: AkcjeObrazuAi }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const k = akcje.koszt(s);
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.generuj(); };
  return (
    <form key={s.nr} className="formularz" onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="ai-obraz-tytul">{t('aiObraz.tytul')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('komiks.anuluj')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t(s.ramka ? 'aiObraz.opisRamka' : 'aiObraz.opisStrona')}{s.poprzedni ? ` ${t('aiObraz.poprzedni')}` : ''}</p>
      {s.zObrazem && (
        <Segmenty etykieta={t('aiObraz.tryb')} nazwa="tryb" wartosc={s.tryb} onZmiana={akcje.ustawTryb} opcje={[
          { wartosc: 'nowy', tekst: t('aiObraz.trybNowy') }, { wartosc: 'popraw', tekst: t('aiObraz.trybPopraw') },
        ]} />
      )}
      <label className="pole"><span>{t('aiObraz.coNaObrazie')}</span>
        <textarea name="opis" rows={4} required value={s.opis} placeholder={t(s.tryb === 'popraw' ? 'aiObraz.przykladPoprawki' : 'aiObraz.przyklad')} onChange={(e) => akcje.ustaw({ opis: e.target.value })} />
      </label>
      <div className="rzad">
        <div className="pole" id="ai-obraz-pole-jakosc"><span>{t('aiObraz.jakosc')}</span>
          <Lista etykieta={t('aiObraz.jakosc')} wartosc={s.jakosc} onZmiana={(jakosc) => akcje.ustaw({ jakosc })} opcje={[
            { wartosc: 'szkic', tekst: t('aiObraz.jakoscSzkic') }, { wartosc: 'dokladny', tekst: t('aiObraz.jakoscDokladny') }, { wartosc: 'pro', tekst: t('aiObraz.jakoscPro') },
          ]} />
        </div>
        <div className="pole" id="ai-obraz-pole-proporcja"><span>{t('aiObraz.proporcje')}</span>
          <Lista etykieta={t('aiObraz.proporcje')} wartosc={s.proporcja} onZmiana={(proporcja) => akcje.ustaw({ proporcja })}
            opcje={s.proporcje.map((p) => ({ wartosc: p, tekst: nazwaProporcji(p) }))} />
        </div>
      </div>
      <p className="koszt-ai" aria-live="polite">
        {t('aiObraz.koszt', { zl: akcje.opisKosztu(k.zl), miesiac: akcje.opisKosztu(k.miesiac) })}
        {k.limit ? ` ${t('aiObraz.limit', { limit: akcje.opisKosztu(k.limit) })}` : ''}
      </p>
      <p className="blad-ai blad-pola" role="alert" hidden={!s.blad}>{s.blad}</p>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button className="przycisk" type="button" value="nie" data-rola="anuluj" onClick={akcje.zamknij}>{t('komiks.anuluj')}</button>
        <button className="przycisk glowny" type="submit" value="tak" disabled={s.trwa}>{t(s.trwa ? 'aiObraz.trwa' : 'aiObraz.generuj')}</button>
      </div>
    </form>
  );
}
