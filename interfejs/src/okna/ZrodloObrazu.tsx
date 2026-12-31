// Okno „Skąd wziąć obraz” (#dlg-zrodlo-obrazu, plan przejścia na React – etap okien edytora): treść w React,
// <dialog> zostaje w index.html. Wybór źródła i otwieranie okna pliku są w js/app/zrodlo-obrazu.js.
// Przyciski wołają czynność od razu w kliknięciu – przeglądarka otwiera okno pliku tylko w odpowiedzi na działanie.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface StanZrodla { tytul: string }
export interface AkcjeZrodla {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanZrodla;
  zUrzadzenia: () => void;
  zProjektu: () => void;
  zamknij: () => void;
}

export function OknoZrodlaObrazu({ akcje }: { akcje: AkcjeZrodla }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="zrodlo-obrazu-tytul">{s.tytul || t('zrodloObrazuTytul.wstawObraz')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('kontrolaZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className="zrodlo-obrazu">
        <Przycisk id="zrodlo-urzadzenie" ikona="wyslij" onClick={akcje.zUrzadzenia}>{t('zrodloUrzadzenie.wgrajZUrzadzenia')}</Przycisk>
        <Przycisk id="zrodlo-projekt" ikona="obraz" onClick={akcje.zProjektu}>{t('zrodloProjekt.wybierzZObrazowProjektu')}</Przycisk>
      </div>
      <div className="przyciski-dialogu"><Przycisk onClick={akcje.zamknij}>{t('dlgZrodloObrazu.anuluj')}</Przycisk></div>
    </div>
  );
}
