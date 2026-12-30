// Okna zaproszeń poza edytorem: „Zaproszenia do projektów” (skrzynka na liście projektów) i „Zaproszenie do
// projektu” (link #/zaproszenie/<kod>). Dane i czynności w js/app/wspolpraca.js; identyfikatory jak dawniej (testy).
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Zaproszenie { kod: string; projekt?: string; od: string; rola: string; utworzono: string }
interface AkcjeZaproszen {
  sluchaj: (f: () => void) => () => void;
  lista: () => Zaproszenie[];
  opis: (z: Zaproszenie) => string;
  inicjal: (tekst: string) => string;
  odrzuc: (z: Zaproszenie) => Promise<void>;
  przyjmij: (z: Zaproszenie) => Promise<void>;
  zamknij: () => void;
}

export function OknoZaproszen({ akcje }: { akcje: AkcjeZaproszen }) {
  useJezyk();
  const lista = useSyncExternalStore(akcje.sluchaj, akcje.lista);
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2>{t('dlgZaproszenia.zaproszeniaDoProjektow')}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-ikona="zamknij" aria-label={t('dlgZaproszenia.zamknij')} onClick={() => akcje.zamknij()}>
          <Ikona nazwa="zamknij" />
        </button>
      </div>
      <p className="ciche">{t('dlgZaproszenia.ktosZaprosilCieDo')}</p>
      <ul className="lista-dostepow lista-osob" id="zaproszenia-lista">
        {lista.map((z) => (
          <li className="osoba" key={z.kod}>
            <span className="awatar-maly">{akcje.inicjal(z.od)}</span>
            <div><strong>{z.projekt || t('wspolpraca.projekt')}</strong><span className="ciche">{akcje.opis(z)}</span></div>
            <div className="osoba-akcje">
              <button type="button" className="przycisk" onClick={() => akcje.odrzuc(z)}>{t('wspolpraca.odrzuc')}</button>
              <button type="button" className="przycisk glowny" onClick={() => akcje.przyjmij(z)}>{t('wspolpraca.przyjmij')}</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="podpowiedz" id="zaproszenia-pusto" hidden={lista.length > 0}>{t('zaproszeniaPusto.nieMaszCzekajacychZaproszen')}</p>
    </div>
  );
}

export function OknoZaproszenia({ projekt, opis, przyjmij, odrzuc, pozniej }: {
  projekt: string; opis: string; przyjmij: () => void; odrzuc: () => void; pozniej: () => void;
}) {
  useJezyk();
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2>{t('Zaproszenie do projektu')} <span id="zaproszenie-tytul">„{projekt}”</span></h2>
        <button type="button" className="przycisk-ikona x-okna" data-ikona="zamknij" aria-label={t('dlgZaproszenie.zamknij')} onClick={pozniej}>
          <Ikona nazwa="zamknij" />
        </button>
      </div>
      <p id="zaproszenie-opis">{opis}</p>
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk" id="zaproszenie-odrzuc" onClick={odrzuc}>{t('zaproszenieOdrzuc.odrzuc')}</button>
        <span className="odstep" />
        <button type="button" className="przycisk" onClick={pozniej}>{t('dlgZaproszenie.pozniej')}</button>
        <button type="button" className="przycisk glowny" id="zaproszenie-przyjmij" data-ikona="ok" autoFocus onClick={przyjmij}>
          <Ikona nazwa="ok" />{t('zaproszeniePrzyjmij.przyjmij')}
        </button>
      </div>
    </div>
  );
}
