// Ustawienia → „Powiadomienia”: przełącznik tego urządzenia, rodzaje powiadomień i e-maile o zaproszeniach.
// Stan i czynności są w js/powiadomienia.js (akcjePowiadomien, ładowane leniwie przez js/konto.js);
// identyfikatory pól jak w dawnym HTML (testy). Napisy z modułu idą przez t() – tłumaczy je też po polsku zapisane.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface StanPowiadomien {
  wlaczone: boolean; dostepne: boolean; opis: string | null; uwaga: string; instalacja: boolean;
  rodzaje: string[]; pokazRodzaje: boolean;
  maile: { wlaczone: boolean; dostepne: boolean; opis: string | null };
}
interface AkcjePowiadomien {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanPowiadomien;
  przelacz: (wlaczyc: boolean) => Promise<void>;
  maile: (wlaczone: boolean) => Promise<void>;
  rodzaje: (rodzaje: string[]) => Promise<void>;
}
interface AkcjeUstawien {
  sluchaj: (f: () => void) => () => void;
  stan: () => { wybrana: string | null };
  doListy: () => void;
  powiadomienia?: AkcjePowiadomien;
}

const RODZAJE: [string, string][] = [
  ['zaproszenia', 'powiadomieniaRodzaje.ktosMnieZaprosiAlbo'],
  ['odpowiedzi', 'powiadomieniaRodzaje.ktosPrzyjmieAlboOdrzuci'],
  ['dostep', 'powiadomieniaRodzaje.zmieniSieMojaRola'],
  ['komentarze', 'powiadomieniaRodzaje.ktosSkomentujeMojProjekt'],
];

const NIC: StanPowiadomien = { wlaczone: false, dostepne: false, opis: null, uwaga: '', instalacja: false, rodzaje: [], pokazRodzaje: false,
  maile: { wlaczone: true, dostepne: false, opis: null } };
const brakSluchania = () => () => {};

export function SekcjaPowiadomien({ akcje }: { akcje: AkcjeUstawien }) {
  useJezyk();
  const ust = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const p = akcje.powiadomienia;
  const s = useSyncExternalStore(p?.sluchaj ?? brakSluchania, p?.stan ?? (() => NIC));
  const przelaczRodzaj = (rodzaj: string, wl: boolean) => {
    const nowe = RODZAJE.map(([r]) => r).filter((r) => (r === rodzaj ? wl : s.rodzaje.includes(r)));
    p?.rodzaje(nowe);
  };
  return (
    <section className={`grupa-ustawien${ust.wybrana === 'powiadomienia' ? ' wybrana' : ''}`} id="ust-powiadomienia">
      <button type="button" className="przycisk przezroczysty maly do-listy-ustawien" data-ikona="wstecz" onClick={() => akcje.doListy()}>
        <Ikona nazwa="wstecz" /><span>{t('ustPowiadomienia.ustawienia')}</span>
      </button>
      <h2>{t('ustPowiadomienia.powiadomienia')}</h2>
      <p className="ciche">{t('ustPowiadomienia.powiadomieniaPrzychodzaNaTo')}</p>
      <div className="wiersze-ustawien">
        <div className="wiersz-ustawien">
          <div className="wiersz-glowny z-przelacznikiem">
            <div className="wiersz-opis">
              <strong>{t('ustPowiadomienia.naTymUrzadzeniu')}</strong>
              <span id="powiadomienia-stan">{s.opis === null ? t('powiadomieniaStan.sprawdzam') : t(s.opis)}</span>
            </div>
            <div className="wiersz-akcje">
              <label className="przelacznik">
                <input type="checkbox" id="powiadomienia-wlacz" aria-label={t('powiadomieniaWlacz.powiadomieniaNaTymUrzadzeniu')}
                  checked={s.wlaczone} disabled={!p || !s.dostepne} onChange={(e) => p?.przelacz(e.target.checked)} />
                <span />
              </label>
            </div>
          </div>
          <div className="powiadomienia-uwaga" id="powiadomienia-uwaga" hidden={!s.uwaga}>
            <p className="ciche" id="powiadomienia-uwaga-tekst">{s.uwaga ? t(s.uwaga) : ''}</p>
            <button type="button" className="przycisk" data-akcja="zainstaluj" data-ikona="pobierz" id="powiadomienia-instaluj" hidden={!s.instalacja}>
              <Ikona nazwa="pobierz" />{t('powiadomieniaInstaluj.zainstalujAplikacje')}
            </button>
          </div>
        </div>
        <fieldset className="wiersz-ustawien powiadomienia-rodzaje" id="powiadomienia-rodzaje" hidden={!s.pokazRodzaje}>
          <legend>{t('powiadomieniaRodzaje.powiadamiajGdy')}</legend>
          {RODZAJE.map(([r, klucz]) => (
            <label className="przelacznik" key={r}>
              <input type="checkbox" name="rodzaj" value={r} checked={s.rodzaje.includes(r)} onChange={(e) => przelaczRodzaj(r, e.target.checked)} />
              <span>{t(klucz)}</span>
            </label>
          ))}
        </fieldset>
        <div className="wiersz-ustawien" id="maile-wiersz">
          <div className="wiersz-glowny z-przelacznikiem">
            <div className="wiersz-opis">
              <strong>{t('maileWiersz.eMailem')}</strong>
              <span id="maile-stan">{s.maile.opis ?? t('maileStan.eMailGdyKtos')}</span>
            </div>
            <div className="wiersz-akcje">
              <label className="przelacznik">
                <input type="checkbox" id="maile-zaproszenia" aria-label={t('maileZaproszenia.eMaileOZaproszeniach')}
                  checked={s.maile.wlaczone} disabled={!p || !s.maile.dostepne} onChange={(e) => p?.maile(e.target.checked)} />
                <span />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
