// Okno „Układ” komiksu (Andrzej 1.01.2027): propozycje układów dla formatu sekcji – strona albo rozkładówka.
// Stan i czynności: js/app/komiks-uklad-okno.js; React tylko rysuje.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Miniatura { id: string; nazwa: string; svg: string }
export interface StanUkladu {
  rodzaj: string; format: string; strony: Miniatura[]; rozkladowki: Miniatura[]; wRozkladowkach: boolean; naRozkladowce: boolean;
  wybor: { id: string; rozkladowka: boolean }; wyglad: 'ramki' | 'bez-ramek'; rynna: number;
}
export interface AkcjeUkladu {
  sluchaj: (f: () => void) => () => void; stan: () => StanUkladu;
  wybierz: (id: string, rozkladowka: boolean) => void; ustaw: (zm: Partial<StanUkladu>) => void;
  dodaj: () => void; wlaczRozkladowki: () => void; naTejStronie: () => void; podziel: () => void; zamknij: () => void;
}

function Siatka({ lista, rozkladowka, s, akcje }: { lista: Miniatura[]; rozkladowka: boolean; s: StanUkladu; akcje: AkcjeUkladu }) {
  return (
    <div className={rozkladowka ? "uklady-stron rozkladowki" : "uklady-stron"} role="radiogroup" aria-label={rozkladowka ? t('komiksUklad.rozkladowka') : t('komiksUklad.strona')}>
      {lista.map((u) => {
        const wybrany = s.wybor.id === u.id && s.wybor.rozkladowka === rozkladowka;
        return (
          <button key={u.id} type="button" role="radio" aria-checked={wybrany} className={`uklad-strony${wybrany ? ' wybrany' : ''}`}
            data-uklad={u.id} data-rozkladowka={rozkladowka ? '1' : undefined} onClick={() => akcje.wybierz(u.id, rozkladowka)}
            onDoubleClick={() => { akcje.wybierz(u.id, rozkladowka); akcje.dodaj(); }}>
            <span className="podglad-ukladu" dangerouslySetInnerHTML={{ __html: u.svg }} />
            <span className="nazwa-ukladu">{u.nazwa}</span>
          </button>
        );
      })}
    </div>
  );
}

export function OknoUkladu({ akcje }: { akcje: AkcjeUkladu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  if (!s) return null;
  const rozk = s.wybor.rozkladowka;
  const slajdy = s.rodzaj === 'slajd';
  // „Na tej stronie” dla rozkładówki – tylko gdy widać rozkładówkę (dwie strony na płótnie).
  const naTejMozna = !rozk || s.naRozkladowce;
  return (
    <form method="dialog" className="formularz" onSubmit={(e) => { e.preventDefault(); akcje.dodaj(); }}>
      <div className="naglowek-dialogu">
        <h2 id="komiks-uklad-tytul">{t('komiksUklad.tytul')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('komiks.anuluj')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t(slajdy ? 'komiksUklad.opisSlajdy' : 'komiksUklad.opis', { format: s.format })}</p>
      <h3 className="naglowek-ukladow">{t('komiksUklad.strona')}</h3>
      <Siatka lista={s.strony} rozkladowka={false} s={s} akcje={akcje} />
      {s.rozkladowki.length > 0 && (
        <>
          <h3 className="naglowek-ukladow">{t('komiksUklad.rozkladowka')}</h3>
          {s.wRozkladowkach ? <Siatka lista={s.rozkladowki} rozkladowka s={s} akcje={akcje} />
            : <p className="ciche" data-rola="bez-rozkladowek">{t('komiksUklad.bezRozkladowek')} <Przycisk maly onClick={akcje.wlaczRozkladowki}>{t('komiksUklad.wlaczRozkladowki')}</Przycisk></p>}
          {s.wRozkladowkach && <p className="ciche podpowiedz-grzbietu">{t('komiksUklad.grzbiet')}</p>}
        </>
      )}
      {!slajdy && (
        <div className="rzad ustawienia-ukladu">
          <fieldset className="pole">
            <legend>{t('komiks.wygladKadrow')}</legend>
            <div className="przelacznik-segmentowy" role="radiogroup">
              {(['ramki', 'bez-ramek'] as const).map((w) => (
                <label key={w}><input type="radio" name="wyglad-ukladu" value={w} checked={s.wyglad === w} onChange={() => akcje.ustaw({ wyglad: w })} /><span>{t(`komiks.wyglad_${w}`)}</span></label>
              ))}
            </div>
          </fieldset>
          <label className="pole waskie">
            <span>{t('komiks.rynna')}</span>
            <input type="number" name="rynna-ukladu" min={0} max={20} step={0.5} inputMode="decimal" value={s.rynna}
              onChange={(e) => akcje.ustaw({ rynna: Math.max(0, Math.min(20, Number(e.target.value.replace(',', '.')) || 0)) })} />
          </label>
        </div>
      )}
      <div className="przyciski-dialogu">
        <Przycisk ikona="linia" title={t('pasekNarzedzi.komiksPodzielOpis')} onClick={akcje.podziel}>{t('pasekNarzedzi.komiksPodziel')}</Przycisk>
        <span className="odstep" />
        <Przycisk data-rola="na-tej-stronie" disabled={!naTejMozna} title={t('komiksUklad.naTejStronieOpis')} onClick={akcje.naTejStronie}>{t(rozk ? 'komiksUklad.naTejRozkladowce' : 'komiksUklad.naTejStronie')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" data-rola="dodaj">{t(rozk ? 'komiksUklad.dodajRozkladowke' : 'komiksUklad.dodajStrone')}</Przycisk>
      </div>
    </form>
  );
}
