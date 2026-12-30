// Okno „Usuń tło” (#dlg-usun-tlo, plan przejścia na React – etap okien edytora): narzędzia, pola i przyciski
// w React, <dialog> zostaje w index.html. Płótno rysuje i obsługuje js/app/usun-tlo.js (różdżka, pędzel,
// wygładzanie, zapis) – React tylko je wstawia i nigdy nie podmienia.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export type TrybTla = 'rozdzka' | 'usun' | 'przywroc';
export type PoleLiczby = 'tolerancja' | 'pedzel' | 'wygladzenie';
export interface StanUsuwaniaTla {
  tryb: TrybTla; tolerancja: string; pedzel: string; wygladzenie: string; ciagle: boolean;
  stan: string; moznaCofnac: boolean; zapisuje: boolean;
}
export interface AkcjeUsuwaniaTla {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanUsuwaniaTla;
  ustawTryb: (t: TrybTla) => void;
  ustawLiczbe: (pole: PoleLiczby, w: string) => void;
  ustawCiagle: (w: boolean) => void;
  cofnij: () => void;
  odNowa: () => void;
  zapisz: () => void;
  zamknij: () => void;
}

const TRYBY: { tryb: TrybTla; ikona: string; napis: string; tytul: string }[] = [
  { tryb: 'rozdzka', ikona: 'gumka', napis: 'usunTloTryb.rozdzka', tytul: 'usunTloTryb.kliknijWTloZniknie' },
  { tryb: 'usun', ikona: 'rysuj', napis: 'usunTloTryb.usun', tytul: 'usunTloTryb.pedzelUsuwaTamGdzie' },
  { tryb: 'przywroc', ikona: 'cofnij', napis: 'usunTloTryb.przywroc', tytul: 'usunTloTryb.pedzelPrzywracaToCo' },
];

function Liczba({ id, pole, min, max, step, jednostka, napis, akcje, s }: {
  id: string; pole: PoleLiczby; min: number; max: number; step: number; jednostka: string; napis: string;
  akcje: AkcjeUsuwaniaTla; s: StanUsuwaniaTla;
}) {
  return (
    <label className="suwak-tla"><span>{napis}</span><span className="jednostka">
      <input type="number" id={id} min={min} max={max} step={step} inputMode="numeric" value={s[pole]} onChange={(e) => akcje.ustawLiczbe(pole, e.target.value)} />
      <span>{jednostka}</span>
    </span></label>
  );
}

export function OknoUsuwaniaTla({ akcje }: { akcje: AkcjeUsuwaniaTla }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const rozdzka = s.tryb === 'rozdzka';
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="usun-tlo-tytul">{t('usunTloTytul.usunTlo')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('dlgUsunTlo.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className="usun-tlo-narzedzia" role="group" aria-label={t('dlgUsunTlo.narzedzie')}>
        <div className="segmenty" id="usun-tlo-tryb">
          {TRYBY.map((x) => (
            <button key={x.tryb} type="button" data-tryb={x.tryb} aria-pressed={s.tryb === x.tryb} title={t(x.tytul)} onClick={() => akcje.ustawTryb(x.tryb)}>
              <Ikona nazwa={x.ikona} />{t(x.napis)}
            </button>
          ))}
        </div>
        {rozdzka && <Liczba id="usun-tlo-tolerancja" pole="tolerancja" min={0} max={100} step={5} jednostka="%" napis={t('dlgUsunTlo.tolerancja')} akcje={akcje} s={s} />}
        {!rozdzka && <Liczba id="usun-tlo-pedzel" pole="pedzel" min={2} max={200} step={5} jednostka={t('usunTloPedzelPole.px')} napis={t('usunTloPedzelPole.pedzel')} akcje={akcje} s={s} />}
        {rozdzka && (
          <label className="przelacznik"><input type="checkbox" id="usun-tlo-ciagle" checked={s.ciagle} onChange={(e) => akcje.ustawCiagle(e.target.checked)} /><span>{t('dlgUsunTlo.tylkoPolaczoneZKliknietym')}</span></label>
        )}
        <Liczba id="usun-tlo-wygladzenie" pole="wygladzenie" min={0} max={8} step={1} jednostka={t('dlgUsunTlo.px')} napis={t('dlgUsunTlo.wygladzenieKrawedzi')} akcje={akcje} s={s} />
      </div>
      <div className="usun-tlo-pole" id="usun-tlo-pole">
        <canvas id="usun-tlo-plotno" aria-label={t('usunTloPlotno.obrazKliknijWTlo')} style={{ cursor: rozdzka ? 'crosshair' : 'cell' }} />
      </div>
      <p className="ciche" id="usun-tlo-stan" role="status">{s.stan}</p>
      <div className="przyciski-dialogu">
        <Przycisk id="usun-tlo-cofnij" ikona="cofnij" disabled={!s.moznaCofnac} onClick={akcje.cofnij}>{t('usunTloCofnij.cofnij')}</Przycisk>
        <Przycisk id="usun-tlo-odnowa" onClick={akcje.odNowa}>{t('usunTloOdnowa.odNowa')}</Przycisk>
        <span className="odstep" />
        <Przycisk onClick={akcje.zamknij}>{t('dlgUsunTlo.anuluj')}</Przycisk>
        <Przycisk rodzaj="glowny" id="usun-tlo-zapisz" disabled={s.zapisuje} onClick={akcje.zapisz}>{t('usunTloZapisz.zapiszJakoNowyObraz')}</Przycisk>
      </div>
    </div>
  );
}
