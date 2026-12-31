// Okno „To samo zmieniono na dwóch urządzeniach” (#dlg-konflikt, plan przejścia na React – etap okien edytora).
// Pytanie zadaje js/app/zapis.js i czyta odpowiedzi z zaznaczonych pól – pola wyboru nie są sterowane przez React
// (domyślnie „z konta”, #135), a nowe pytanie (inny numer) rysuje listę od nowa. Okno zamyka tylko „Zastosuj”.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface PytanieKonfliktu { klucz: string; nazwa: string; moje: string; konto: string }
export interface StanKonfliktu { numer: number; opis: string; pytania: PytanieKonfliktu[] }
export interface AkcjeKonfliktu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKonfliktu;
  wszedzieKonto: () => void;
}

export function OknoKonfliktu({ akcje }: { akcje: AkcjeKonfliktu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz">
      <h2 id="konflikt-tytul">{t('dlgKonflikt.toSamoZmienionoNa')}</h2>
      <p className="ciche" id="konflikt-opis">{s.opis}</p>
      <ul className="lista-konfliktow" id="konflikt-lista" key={s.numer}>
        {s.pytania.map((k, i) => (
          <li key={k.klucz} data-klucz={k.klucz}>
            {/* Nazwa części pochodzi z projektu użytkownika – bez tłumaczenia. */}
            <strong data-bez-tlumaczenia>{k.nazwa}</strong>
            <label><input type="radio" name={`konflikt-${i}`} value="moje" /><span>{t('zapis.zTegoUrzadzenia', { moje: k.moje })}</span></label>
            <label><input type="radio" name={`konflikt-${i}`} value="konto" defaultChecked /><span>{t('zapis.zKonta', { konto: k.konto })}</span></label>
          </li>
        ))}
      </ul>
      <div className="przyciski-dialogu">
        <Przycisk id="konflikt-wszystko-konto" onClick={akcje.wszedzieKonto}>{t('konfliktWszystkoKonto.wszedzieWersjaZKonta')}</Przycisk>
        <span className="odstep" />
        <Przycisk type="submit" rodzaj="glowny" value="ok" id="konflikt-zastosuj">{t('konfliktZastosuj.zastosuj')}</Przycisk>
      </div>
    </form>
  );
}
