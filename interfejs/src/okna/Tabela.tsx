// Okno „Wstaw tabelę” (#dlg-tabela; „Seria dla innego programu” jest od 1.01.2027 w oknie „Eksport”) – plan przejścia na React,
// etap okien edytora. To zwykły formularz <form method="dialog">: pola nie są sterowane przez React, bo stary
// kod (js/app/edytor-start.js) i testy czytają je przez form.elements po zamknięciu okna (returnValue przycisku).
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export function OknoTabeli() {
  useJezyk();
  return (
    <form method="dialog" className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="tabela-tytul">{t('dlgTabela.wstawTabele')}</h2>
        <button type="submit" value="nie" formNoValidate className="przycisk-ikona x-okna" aria-label={t('kontrolaZamknij.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('dlgTabela.tabelePrzesuwaszIPowiekszasz')}</p>
      <div className="rzad">
        <label className="pole"><span>{t('dlgTabela.wiersze')}</span><input name="wiersze" type="number" min={1} max={60} step={1} defaultValue={4} required inputMode="numeric" /></label>
        <label className="pole"><span>{t('dlgTabela.kolumny')}</span><input name="kolumny" type="number" min={1} max={12} step={1} defaultValue={3} required inputMode="numeric" /></label>
        <label className="pole"><span>{t('dlgTabela.najmniejszaWysokoscWierszaMm')}</span><input name="wysokosc" type="number" min={3} max={100} step="any" defaultValue={9} required inputMode="decimal" /></label>
      </div>
      <label className="przelacznik"><input name="naglowek" type="checkbox" defaultChecked /><span>{t('dlgTabela.pierwszyWierszToNaglowek')}</span></label>
      <div className="przyciski-dialogu">
        <Przycisk type="submit" value="nie" formNoValidate>{t('dlgTabela.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="tak">{t('dlgTabela.wstaw')}</Przycisk>
      </div>
    </form>
  );
}
