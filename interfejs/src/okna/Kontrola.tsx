// Okno „Sprawdź przed drukiem” (#dlg-kontrola, plan przejścia na React – etap okien edytora): treść w React, okno
// <dialog> zostaje w index.html. Sprawdzanie, raport i naprawy są w js/okno-kontroli.js (stan i akcje).
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface PrzyciskUwagi { napis: string; tytul: string; czynnosc: () => void }
export interface UwagaWidok { opis: string; powazna: boolean; przyciski: PrzyciskUwagi[] }
export interface StanKontroli { uwagi: UwagaWidok[]; stan: string; kopiujGotowe: boolean }
export interface AkcjeKontroli {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKontroli;
  kopiuj: () => void;
  zamknij: () => void;
}

export function OknoKontroli({ akcje }: { akcje: AkcjeKontroli }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="kontrola-tytul">{t('dlgKontrola.sprawdzPrzedDrukiem')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="kontrola-zamknij" data-ikona="zamknij" aria-label={t('kontrolaZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('dlgKontrola.uwagiDoCalegoProjektu')}</p>
      <ul className="lista-uwag" id="kontrola-lista">
        {s.uwagi.map((u, i) => (
          <li key={i} className={u.powazna ? 'powazna' : undefined}>
            <span>{u.opis}</span>
            {u.przyciski.length > 0 && (
              <span className="przyciski-uwagi">
                {u.przyciski.map((p) => <Przycisk key={p.napis} maly title={p.tytul} onClick={p.czynnosc}>{p.napis}</Przycisk>)}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="podpowiedz" id="kontrola-stan" role="status">{s.stan}</p>
      <div className="przyciski-dialogu">
        <Przycisk id="kontrola-kopiuj" ikona="kopiuj" disabled={!s.kopiujGotowe} title={s.kopiujGotowe ? undefined : t('oknoKontroli.raportJeszczeSieLaduje')} onClick={akcje.kopiuj}>{t('dlgKontrola.kopiujRaport')}</Przycisk>
      </div>
    </div>
  );
}
