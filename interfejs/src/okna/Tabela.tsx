// Okna „Wstaw tabelę” (#dlg-tabela) i „Seria dla innego programu” (#dlg-seria-programy) – plan przejścia na React,
// etap okien edytora. Oba to zwykłe formularze <form method="dialog">: pola nie są sterowane przez React, bo stary
// kod (js/app/edytor-start.js) i testy czytają je przez form.elements po zamknięciu okna (returnValue przycisku).
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export function OknoTabeli() {
  useJezyk();
  return (
    <form method="dialog" className="formularz">
      <h2 id="tabela-tytul">{t('dlgTabela.wstawTabele')}</h2>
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

const PROGRAMY: { wartosc: string; nazwa: string; opis: string }[] = [
  { wartosc: 'indesign', nazwa: 'InDesign / Affinity Publisher', opis: 'Szablon IDML z polami <<pole>>, dane.csv, obrazy z danych (kolumny @).' },
  { wartosc: 'scribus', nazwa: 'Scribus (ScribusGenerator)', opis: 'Szablon SLA ze zmiennymi %VAR_pole%, dane.csv.' },
  { wartosc: 'word', nazwa: 'Word / Publisher', opis: 'DOCX z układem stron i polami scalania, dane.xlsx i dane.csv.' },
];

export function OknoSeriiProgramow({ akcje }: { akcje: { pobierz: () => void } }) {
  useJezyk();
  return (
    <form method="dialog" className="formularz">
      <h2 id="seria-programy-tytul">{t('seriaProgramyTytul.seriaDlaInnegoProgramu')}</h2>
      <p className="ciche">Strony projektu raz, z polami w miejscu danych, i dane obok – do korespondencji seryjnej w innym programie. Gotowe, powielone strony zapiszesz zwykłym zapisem dla Scribusa albo InDesigna.</p>
      <div className="lista-wyboru" id="seria-programy-lista">
        {PROGRAMY.map((p, i) => (
          <label key={p.wartosc} className="karta-typu">
            <input type="radio" name="program" value={p.wartosc} defaultChecked={i === 0} />
            <span><strong>{p.nazwa}</strong><small>{p.opis}</small></span>
          </label>
        ))}
      </div>
      <div className="przyciski-dialogu">
        <Przycisk type="submit" value="anuluj">{t('dlgSeriaProgramy.anuluj')}</Przycisk>
        <Przycisk rodzaj="glowny" id="seria-programy-ok" onClick={akcje.pobierz}>{t('seriaProgramyOk.pobierzZip')}</Przycisk>
      </div>
    </form>
  );
}
