// Ustawienia → „Miejsce”: pliki konta wobec limitu, rozbicie plików, użycie projektów i „Posprzątaj…”.
// Stan i czynności są w js/miejsce-ustawienia.js (akcjeMiejsca, ładowane leniwie przez js/konto.js);
// identyfikatory jak w dawnym HTML (testy). Sortowanie projektów: własna lista (bez systemowej).
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const liczba = (x: unknown) => Number(x) || 0;

type Miejsce = Record<string, unknown> & { projekty?: Record<string, { bajty?: number; podglady?: number }> };
interface Projekt {
  id: string; nazwa?: string; obrazy: number; strony: number; bajty: number; zmieniono?: string;
  klucze_ai?: number; link?: boolean; link_chroniony?: boolean; wlasciciel?: string; rola?: string;
}
type Sortowanie = 'rozmiar' | 'zmiana' | 'nazwa';
interface StanMiejsca {
  m: Miejsce | null; blad: string; uzycie: { wlasne?: Projekt[]; u_innych?: Projekt[] } | null; bladUzycia: string;
  sortowanie: Sortowanie; komunikat: string; zajety: boolean;
}
interface AkcjeMiejsca {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanMiejsca;
  sortuj: (s: Sortowanie) => void;
  sprzataj: () => Promise<void>;
  rozmiar: (b: unknown) => string;
  udzialKonta: (m: Miejsce) => number;
  ostrzezenie: (m: Miejsce) => string | null;
  opisKonta: (m: Miejsce) => string;
  data: (d?: string) => string;
}
interface AkcjeUstawien {
  sluchaj: (f: () => void) => () => void;
  stan: () => { wybrana: string | null };
  doListy: () => void;
  miejsce?: AkcjeMiejsca;
}

const NIC: StanMiejsca = { m: null, blad: '', uzycie: null, bladUzycia: '', sortowanie: 'rozmiar', komunikat: '', zajety: false };
const brakSluchania = () => () => {};

const SORTOWANIE: Record<Sortowanie, (a: Projekt, b: Projekt) => number> = {
  rozmiar: (a, b) => b.bajty - a.bajty || String(a.nazwa).localeCompare(String(b.nazwa), 'pl'),
  nazwa: (a, b) => String(a.nazwa).localeCompare(String(b.nazwa), 'pl', { numeric: true }),
  zmiana: (a, b) => String(b.zmieniono).localeCompare(String(a.zmieniono)),
};

function Pasek({ etykieta, wartosc, limit, opis }: { etykieta: string; wartosc: number; limit: number; opis: string }) {
  const udzial = limit ? wartosc / limit : 0;
  return (
    <div className={`miejsce-aplikacji${udzial >= 0.8 ? ' wysoko' : ''}`}>
      <div className="miejsce-naglowek"><strong>{etykieta}</strong><span>{opis}</span></div>
      <div className="miejsce-pasek" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-label={etykieta} aria-valuenow={Math.round(udzial * 100)}>
        <span className="moje" style={{ width: `${Math.min(100, Math.round(udzial * 100))}%` }} />
      </div>
    </div>
  );
}

function WierszProjektu({ p, najwiekszy, cudzy = false, a }: { p: Projekt; najwiekszy: number; cudzy?: boolean; a: AkcjeMiejsca }) {
  const meta = [
    cudzy ? t('kod.uzycie.wlasciciel', { kto: p.wlasciciel || '—', rola: t(p.rola === 'odczyt' ? 'kod.uzycie.ogladasz' : 'kod.uzycie.edytujesz') }) : a.rozmiar(p.bajty),
    t('uzycieKonta.tekst', { obrazy: p.obrazy }),
    t('uzycieKonta.tekst2', { strony: p.strony }),
    `${t('zmieniono')} ${a.data(p.zmieniono)}`,
  ];
  if (!cudzy && p.klucze_ai) meta.push(t('uzycieKonta.tekst3', { klucze_ai: p.klucze_ai }));
  if (!cudzy && (p.link || p.link_chroniony)) meta.push(t(p.link_chroniony ? 'link z hasłem' : 'link do podglądu'));
  return (
    <li className="uzycie-projekt" data-id={p.id}>
      <div className="uzycie-opis"><strong>{p.nazwa || t('Projekt')}</strong><span className="ciche uzycie-meta">{meta.join(' · ')}</span></div>
      {!cudzy && (
        <div className="uzycie-slupek" aria-hidden="true">
          <span style={{ width: najwiekszy ? `${Math.max(2, (p.bajty / najwiekszy) * 100)}%` : '0' }} />
        </div>
      )}
      <div className="uzycie-akcje">
        <button type="button" className="przycisk maly" data-rola="otworz" onClick={() => { location.hash = `#/p/${p.id}`; }}>{t('uzycieKonta.otworz')}</button>
        <button type="button" className="przycisk maly" data-rola="obrazy" onClick={() => { location.hash = `#/p/${p.id}/obrazy`; }}>{t('Pokaż obrazy')}</button>
      </div>
    </li>
  );
}

function Uzycie({ s, a }: { s: StanMiejsca; a: AkcjeMiejsca }) {
  const m = s.m;
  const plikiProjektow = m?.projekty || {};
  const wlasne = (s.uzycie?.wlasne || []).map((p) => ({
    ...p, obrazy: liczba(p.obrazy), strony: liczba(p.strony), bajty: liczba(plikiProjektow[p.id]?.bajty) + liczba(plikiProjektow[p.id]?.podglady),
  })).sort(SORTOWANIE[s.sortowanie] || SORTOWANIE.rozmiar);
  const uInnych = (s.uzycie?.u_innych || []).map((p) => ({ ...p, obrazy: liczba(p.obrazy), strony: liczba(p.strony), bajty: 0 }));
  const najwiekszy = Math.max(0, ...wlasne.map((p) => p.bajty));
  const najwiecej = wlasne.reduce<Projekt | null>((w, p) => (p.obrazy > (w?.obrazy ?? -1) ? p : w), null);
  const limitProjektow = liczba(m?.limit_projektow);
  const limitObrazow = liczba(m?.obrazy_w_projekcie);
  const klucze = wlasne.reduce((x, p) => x + liczba(p.klucze_ai), 0);
  const linki = wlasne.filter((p) => p.link || p.link_chroniony).length;
  const gotowe = Boolean(s.uzycie && m);
  return (
    <div className="uzycie-projektow" id="uzycie-projektow">
      <div className="miejsce-naglowek">
        <strong>{t('uzycieProjektow.twojeProjekty')}</strong>
        <span className="uzycie-sortowanie" id="uzycie-sortuj">
          <Lista<Sortowanie> etykieta={t('uzycieSortuj.sortowanieProjektow')} wartosc={s.sortowanie} onZmiana={(w) => a.sortuj(w)} opcje={[
            { wartosc: 'rozmiar', tekst: t('uzycieSortuj.poRozmiarze') },
            { wartosc: 'zmiana', tekst: t('uzycieSortuj.poOstatniejZmianie') },
            { wartosc: 'nazwa', tekst: t('uzycieSortuj.poNazwie') },
          ]} />
        </span>
      </div>
      <div className="uzycie-paski" id="uzycie-paski">
        {gotowe && <>
          <Pasek etykieta={t('Projekty')} wartosc={wlasne.length} limit={limitProjektow} opis={t('miejsceUstawienia.ileZIlu', { ile: wlasne.length, limit: limitProjektow })} />
          <Pasek etykieta={t('Obrazy w największym projekcie')} wartosc={liczba(najwiecej?.obrazy)} limit={limitObrazow}
            opis={`${t('miejsceUstawienia.ileZIlu', { ile: najwiecej?.obrazy ?? 0, limit: limitObrazow })}${najwiecej ? ` („${najwiecej.nazwa}”)` : ''}`} />
        </>}
      </div>
      <ul className="uzycie-lista" id="uzycie-lista">
        {wlasne.map((p) => <WierszProjektu key={p.id} p={p} najwiekszy={najwiekszy} a={a} />)}
      </ul>
      <p className="ciche" id="uzycie-pusto" hidden={!gotowe || wlasne.length > 0}>{t('uzyciePusto.nieMaszJeszczeProjektow')}</p>
      <p className="ciche" id="uzycie-dodatki">
        {s.bladUzycia ? t(s.bladUzycia) : gotowe ? t('uzycieKonta.aktywneKluczeAiLinki', { klucze, linki }) : ''}
      </p>
      <details className="uzycie-u-innych" id="uzycie-u-innych" hidden={!uInnych.length}>
        <summary>{t('U innych – nie liczy się do Twojego limitu')} (<span id="uzycie-u-innych-licznik">{uInnych.length}</span>)</summary>
        <ul className="uzycie-lista" id="uzycie-lista-innych">
          {uInnych.map((p) => <WierszProjektu key={p.id} p={p} najwiekszy={0} cudzy a={a} />)}
        </ul>
      </details>
    </div>
  );
}

export function SekcjaMiejsca({ akcje }: { akcje: AkcjeUstawien }) {
  useJezyk();
  const ust = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const a = akcje.miejsce;
  const s = useSyncExternalStore(a?.sluchaj ?? brakSluchania, a?.stan ?? (() => NIC));
  const m = s.m;
  const udzial = m && a ? a.udzialKonta(m) : 0;
  const ostrz = m && a ? a.ostrzezenie(m) : null;
  const rozmiar = (x: unknown) => (a ? a.rozmiar(liczba(x)) : '—');
  return (
    <section className={`grupa-ustawien${ust.wybrana === 'miejsce' ? ' wybrana' : ''}`} id="ust-miejsce">
      <button type="button" className="przycisk przezroczysty maly do-listy-ustawien" data-ikona="wstecz" onClick={() => akcje.doListy()}>
        <Ikona nazwa="wstecz" /><span>{t('ustMiejsce.ustawienia')}</span>
      </button>
      <h2>{t('ustMiejsce.miejsce')}</h2>
      <p className="ciche">{t('ustMiejsce.obrazyCzcionkiIPodglady')}</p>
      <div className="wiersze-ustawien">
        <div className="wiersz-ustawien">
          <div className={`miejsce-aplikacji${ostrz ? ' wysoko' : ''}`} id="miejsce-konta" aria-live="polite">
            <div className="miejsce-naglowek">
              <strong>{t('miejsceKonta.twojeKonto')}</strong>
              <span id="miejsce-konto">{s.blad ? t(s.blad) : m && a ? a.opisKonta(m) : t('miejsceKonto.sprawdzam')}</span>
            </div>
            <div className="miejsce-pasek" role="progressbar" aria-label={t('miejsceKonta.zajeteMiejsceNaPliki')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(udzial * 100)}>
              <span id="miejsce-pasek-konta" className="moje" style={{ width: `${Math.min(100, udzial * 100)}%` }} />
            </div>
            <p className="ciche" id="miejsce-limity">
              {m && a ? t('miejsceUstawienia.projektyZJedenPlik', { liczba: liczba(m.projekty), liczba2: liczba(m.limit_projektow), rozmiar: a.rozmiar(m.limit_pliku), liczba3: liczba(m.obrazy_w_projekcie), liczba4: liczba(m.osoby_w_projekcie) }) : ''}
            </p>
            <p className="miejsce-ostrzezenie" id="miejsce-ostrzezenie" role="alert" hidden={!ostrz}>{ostrz ? t(ostrz) : ''}</p>
          </div>
        </div>
        <div className="wiersz-ustawien">
          <dl className="liczby-konta" id="miejsce-szczegoly">
            <div><dt>{t('miejsceSzczegoly.obrazy')}</dt><dd id="miejsce-obrazy">{m ? rozmiar(m.obrazy) : '—'}</dd></div>
            <div><dt>{t('miejsceSzczegoly.czcionki')}</dt><dd id="miejsce-czcionki">{m ? rozmiar(m.czcionki) : '—'}</dd></div>
            <div><dt>{t('miejsceSzczegoly.podgladyLinkow')}</dt><dd id="miejsce-podglady">{m ? rozmiar(m.podglady) : '—'}</dd></div>
            <div><dt>{t('miejsceSzczegoly.obrazyOdAiW')}</dt><dd id="miejsce-od-ai">{m ? rozmiar(m.od_ai) : '—'}</dd></div>
          </dl>
        </div>
        <div className="wiersz-ustawien">
          {a ? <Uzycie s={s} a={a} /> : <div className="uzycie-projektow" id="uzycie-projektow" />}
        </div>
        <div className="wiersz-ustawien">
          <div className="wiersz-glowny">
            <div className="wiersz-opis"><strong>{t('ustMiejsce.sprzatanie')}</strong><span id="miejsce-sprzatanie-opis">{t('miejsceSprzatanieOpis.usuwaPlikiKtorychZaden')}</span></div>
            <div className="wiersz-akcje">
              <button type="button" className="przycisk" id="miejsce-posprzataj" disabled={!a || s.zajety} onClick={() => a?.sprzataj()}>{t('miejscePosprzataj.posprzataj')}</button>
            </div>
          </div>
          <p className="komunikat" id="miejsce-komunikat" role="status">{s.komunikat}</p>
        </div>
      </div>
    </section>
  );
}
