// Okno „Drukuj w domu” (#dlg-druk, plan przejścia na React – etap okien edytora): treść w React, okno <dialog>
// zostaje w index.html. Opcje, plan kartek, składanie PDF i drukowanie są w js/okno-druku.js (stan i akcje).
// Lista sekcji (js/zakres-eksportu.js) i plan kartek (pokazPlanArkuszy z js/okno-pdf.js) rysuje stary kod – React
// zostawia te dwa pojemniki puste i nie dotyka ich zawartości (wspólne z oknem eksportu PDF).
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista, type OpcjaListy } from '../komponenty/Lista';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

// Napis ze słownika z pogrubioną nazwą ustawienia (też ze słownika) – stałe teksty, bez danych użytkownika.
const html = (klucz: string, wartosc: string) => ({ __html: t(klucz, { x: t(wartosc) }) });

export interface OpcjeDruku { uklad: string; papier: string; dopasowanie: string; zakres: string; szarosc: boolean; znaki: boolean; strony: string }
export interface StanDruku { opcje: OpcjeDruku; opis: string; skala: string; komunikat: string; pomoc: string; trwa: boolean }
export interface AkcjeDruku {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanDruku;
  ustaw: (z: Partial<OpcjeDruku>) => void;
  drukuj: () => void;
  pobierz: () => void;
  probna: () => void;
  zamknij: () => void;
}

export function OknoDruku({ akcje }: { akcje: AkcjeDruku }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const o = s.opcje;
  const lista = (id: string, napis: string, klucz: 'uklad' | 'papier' | 'dopasowanie' | 'zakres', opcje: OpcjaListy<string>[]) => (
    <div className="pole" id={id}><span>{napis}</span><Lista opcje={opcje} wartosc={o[klucz]} onZmiana={(w) => akcje.ustaw({ [klucz]: w })} etykieta={napis} /></div>
  );
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.drukuj(); };
  return (
    <form className="formularz" id="form-druk" onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="druk-tytul">{t('drukTytul.drukujWDomu')}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-ikona="zamknij" aria-label={t('formDruk.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">{t('formDruk.naZwyklejDrukarceStrony')}</p>
      {lista('druk-pole-uklad', t('formDruk.coWydrukowac'), 'uklad', [
        { wartosc: 'jedna', tekst: t('formDruk.zwyklyWydrukStronaNa') },
        { wartosc: 'broszura', tekst: t('formDruk.broszuraDoZlozeniaZszywana') },
        { wartosc: 'dwie', tekst: t('formDruk.2StronyNaKartce') },
        { wartosc: 'cztery', tekst: t('formDruk.4StronyNaKartce') },
      ])}
      <div className="rzad">
        {lista('druk-pole-papier', t('formDruk.papier'), 'papier', [{ wartosc: 'A4', tekst: 'A4' }, { wartosc: 'A3', tekst: 'A3' }, { wartosc: 'Letter', tekst: 'Letter' }])}
        {lista('druk-pole-dopasowanie', t('formDruk.rozmiarStron'), 'dopasowanie', [
          { wartosc: 'rzeczywisty', tekst: t('formDruk.rzeczywistyRozmiar') },
          { wartosc: 'dopasuj', tekst: t('formDruk.dopasujDoKartki') },
        ])}
      </div>
      {lista('druk-pole-zakres', t('formDruk.strony'), 'zakres', [
        { wartosc: 'wszystko', tekst: t('formDruk.wszystkie') },
        { wartosc: 'sekcje', tekst: 'Wybrane sekcje' },
        { wartosc: 'strony', tekst: t('formDruk.wybraneStrony') },
        { wartosc: 'biezaca', tekst: t('formDruk.tylkoBiezacaStrona') },
      ])}
      <fieldset className="lista-sekcji-eksportu" id="druk-pole-sekcje" hidden={o.zakres !== 'sekcje'}><legend>{t('oknaEksportu.sekcje')}</legend><div id="druk-lista-sekcji" /></fieldset>
      {o.zakres === 'strony' && (
        <label className="pole" id="druk-pole-strony"><span>{t('oknaEksportu.numeryStron')}</span>
          <input name="strony" type="text" inputMode="text" autoComplete="off" placeholder={t('drukPoleStrony.np158')} value={o.strony} onChange={(e) => akcje.ustaw({ strony: e.target.value })} />
          <small className="ciche">{t('oknaEksportu.numeryPodpowiedz')}</small>
        </label>
      )}
      <label className="przelacznik"><input name="szarosc" type="checkbox" checked={o.szarosc} onChange={(e) => akcje.ustaw({ szarosc: e.target.checked })} /><span>{t('formDruk.wOdcieniachSzarosci')}</span></label>
      {o.uklad === 'broszura' && (
        <label className="przelacznik" id="druk-pole-znaki"><input name="znaki" type="checkbox" checked={o.znaki} onChange={(e) => akcje.ustaw({ znaki: e.target.checked })} /><span>{t('drukPoleZnaki.znakiCieciaIZlamu')}</span></label>
      )}
      {/* Podsumowanie: miniatury kartek razem z opisem – bez podpisu wyglądały jak samotne pole z liczbą. */}
      <div className="druk-podsumowanie">
        <span className="druk-podsumowanie-tytul">{t('drukPlan.ukladKartek')}</span>
        <ol className="plan-arkuszy" id="druk-plan" aria-label={t('drukPlan.ukladKartek')} />
        <p className="podpowiedz" id="druk-opis">{s.opis}</p>
        {s.skala && <p className="podpowiedz" id="druk-skala">{s.skala}</p>}
      </div>
      <p className="podpowiedz druk-najpewniej"><span dangerouslySetInnerHTML={html('drukOkno.najpewniej', 'drukUstawienia.pobierzPdfDoDruku')} /> <button type="button" className="przycisk-tekst" id="druk-probna" onClick={akcje.probna}>{t('drukProbna.stroneProbna')}</button> {t('drukOkno.przylozLinijke')}</p>
      {/* Stałe napisy ze słownika z pogrubieniem – bez danych użytkownika. */}
      <details className="druk-pomoc druk-ustawienia" id="druk-ustawienia">
        <summary>{t('drukUstawienia.wOknieDrukarki')}</summary>
        <p>{t('drukOkno.ustawieniaZapisaneOpis')}</p>
        <ul>
          <li dangerouslySetInnerHTML={html('drukOkno.skala', 'drukUstawienia.100RzeczywistyRozmiar')} />
          <li dangerouslySetInnerHTML={html('drukOkno.marginesy', 'drukUstawienia.domyslne')} />
          <li dangerouslySetInnerHTML={html('drukOkno.naglowki', 'drukUstawienia.wylaczone')} />
        </ul>
      </details>
      <details className="druk-pomoc" id="druk-pomoc">
        <summary>{t('drukPomoc.jakWydrukowac')}</summary>
        {/* Pomoc z rysunkami składa js/okno-druku.js ze stałych tekstów (bez danych użytkownika). */}
        <div id="druk-pomoc-tresc" dangerouslySetInnerHTML={{ __html: s.pomoc }} />
      </details>
      <p className="komunikat" role="status" id="druk-komunikat">{s.komunikat}</p>
      <div className="przyciski-dialogu">
        <Przycisk id="druk-pobierz" ikona="pobierz" disabled={s.trwa} onClick={akcje.pobierz}>{t('drukPobierz.pobierzPdfDoDruku')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" id="druk-drukuj" ikona="drukarka" disabled={s.trwa}>{t('drukDrukuj.drukuj')}</Przycisk>
      </div>
    </form>
  );
}
