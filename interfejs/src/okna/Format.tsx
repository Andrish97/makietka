// Okno „Zmień format” (#dlg-format, plan przejścia na React – etap okien edytora): treść w React, okno <dialog>
// zostaje w index.html. Zakres, podgląd przed/po i sama zmiana są w js/app/zmiana-formatu.js (stan i akcje), logika
// formatu w js/format-projektu.js. Listy rozwijane własne (Lista), nie systemowe.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista, type OpcjaListy } from '../komponenty/Lista';
import { Pole } from '../komponenty/Pole';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export type Sposob = 'skaluj' | 'przesun' | 'format';
export type Dopasowanie = 'zmiesc' | 'szerokosc' | 'wysokosc';
export interface ElementSchematu { kl: string; x: number; y: number; w: number; h: number; kat: number }
export interface Schemat { W: number; H: number; m: { x: number; y: number; w: number; h: number }; el: ElementSchematu[] }
export interface StanFormatu {
  tytul: string; zakres: string; format: string; formaty: OpcjaListy<string>[];
  szerokosc: string; wysokosc: string; sposob: Sposob; dopasowanie: Dopasowanie;
  przed: Schemat | null; po: Schemat | null; uwagi: string;
}
export interface AkcjeFormatu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanFormatu;
  ustawFormat: (f: string) => void;
  ustawWymiar: (k: 'szerokosc' | 'wysokosc', v: string) => void;
  obroc: () => void;
  ustaw: (z: Partial<Pick<StanFormatu, 'sposob' | 'dopasowanie'>>) => void;
  zamknij: () => void;
}

function Kartka({ s }: { s: Schemat | null }) {
  if (!s) return null;
  return (
    <svg viewBox={`0 0 ${s.W} ${s.H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${s.W} × ${s.H} mm`}>
      <rect className="fk-kartka" x="0" y="0" width={s.W} height={s.H} />
      <rect className="margines" x={s.m.x} y={s.m.y} width={s.m.w} height={s.m.h} />
      <g>{s.el.map((e, i) => <rect key={i} className={e.kl} x={e.x} y={e.y} width={e.w} height={e.h} transform={`rotate(${e.kat} ${e.x} ${e.y})`} />)}</g>
    </svg>
  );
}

const SPOSOBY: [Sposob, string, string][] = [
  ['skaluj', 'formFormat.skalujWszystko', 'formFormat.elementyPismoLinieMarginesy'],
  ['przesun', 'formFormat.zostawRozmiaryPrzesunWzgledem', 'formFormat.elementyTrzymajaSieNajblizszej'],
  ['format', 'formFormat.tylkoZmienFormat', 'formFormat.elementyZostajaTamGdzie'],
];

export function OknoFormatu({ akcje }: { akcje: AkcjeFormatu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const dopasowania: OpcjaListy<Dopasowanie>[] = [
    { wartosc: 'zmiesc', tekst: t('formatDopasowaniePole.zmiescCalaStroneWysrodkuj') },
    { wartosc: 'szerokosc', tekst: t('formatDopasowaniePole.dopasujDoSzerokosci') },
    { wartosc: 'wysokosc', tekst: t('formatDopasowaniePole.dopasujDoWysokosci') },
  ];
  const radio = (sp: Sposob, napis: string, opis: string) => (
    <label key={sp} className="przelacznik-opcja">
      <input type="radio" name="sposob" value={sp} checked={s.sposob === sp} onChange={() => akcje.ustaw({ sposob: sp })} />
      <span><strong>{t(napis)}</strong><small>{t(opis)}</small></span>
    </label>
  );
  return (
    <form method="dialog" className="formularz" id="form-format">
      <div className="naglowek-dialogu">
        <h2 id="format-tytul">{s.tytul}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-ikona="zamknij" aria-label={t('formFormat.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche" id="format-zakres">{s.zakres}</p>
      <div className="pole" id="format-lista"><span>{t('formFormat.nowyFormat')}</span><Lista opcje={s.formaty} wartosc={s.format} onZmiana={akcje.ustawFormat} etykieta={t('formFormat.nowyFormat')} /></div>
      <div className="rzad">
        <Pole etykieta={t('formFormat.szerokoscMm')}><input name="szerokosc_mm" type="number" min="20" max="3000" step="any" required inputMode="decimal" value={s.szerokosc} onChange={(e) => akcje.ustawWymiar('szerokosc', e.target.value)} /></Pole>
        <Pole etykieta={t('formFormat.wysokoscMm')}><input name="wysokosc_mm" type="number" min="20" max="3000" step="any" required inputMode="decimal" value={s.wysokosc} onChange={(e) => akcje.ustawWymiar('wysokosc', e.target.value)} /></Pole>
        <button type="button" className="przycisk-ikona wyrownaj-dol" title={t('formFormat.zamienOrientacje')} aria-label={t('formFormat.zamienOrientacje')} data-ikona="obroc" onClick={akcje.obroc}><Ikona nazwa="obroc" /></button>
      </div>
      <fieldset className="grupa-pol">
        <legend>{t('formFormat.coZElementami')}</legend>
        {radio(...SPOSOBY[0])}
        {s.sposob === 'skaluj' && (
          <div className="pole" id="format-dopasowanie-pole"><span>{t('formatDopasowaniePole.skala')}</span><Lista opcje={dopasowania} wartosc={s.dopasowanie} onZmiana={(d) => akcje.ustaw({ dopasowanie: d })} etykieta={t('formatDopasowaniePole.skala')} /></div>
        )}
        {radio(...SPOSOBY[1])}
        {radio(...SPOSOBY[2])}
      </fieldset>
      <div className="format-podglad" aria-label={t('formFormat.podgladPrzedIPo')}>
        <figure><div className="format-kartka" id="format-przed"><Kartka s={s.przed} /></div><figcaption>{t('formFormat.teraz')}</figcaption></figure>
        <span className="format-strzalka" aria-hidden="true">→</span>
        <figure><div className="format-kartka" id="format-po"><Kartka s={s.po} /></div><figcaption>{t('formFormat.poZmianie')}</figcaption></figure>
      </div>
      <p className="podpowiedz" id="format-uwagi">{s.uwagi}</p>
      <div className="przyciski-dialogu">
        <Przycisk onClick={akcje.zamknij}>{t('formFormat.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="ok" id="format-zastosuj">{t('formatZastosuj.zmienFormat')}</Przycisk>
      </div>
    </form>
  );
}
