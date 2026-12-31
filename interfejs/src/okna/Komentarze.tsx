// Panel „Komentarze” (#dlg-komentarze): filtry, formularz nowego komentarza, wątki z odpowiedziami, poprawianiem,
// rozwiązywaniem i @wzmiankami. Okno <dialog> zostaje w index.html (na komputerze panel obok strony, na telefonie
// zasłonka). Dane, pinezki na stronach i czynności są w js/app/komentarze.js (akcjeKomentarzy), tu tylko wygląd.
// Klasy i identyfikatory jak w dawnym HTML – korzystają z nich style i testy.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

type Filtr = 'otwarte' | 'wszystkie' | 'moje';
interface Odpowiedz { id: string; autor: string; ai: boolean; kiedy: string; tresc: string; zmieniony: boolean; moj: boolean; mozeUsunac: boolean }
interface Watek extends Odpowiedz { nr: number; rozwiazany: boolean; otwarty: boolean; gdzie: string; stronaJest: boolean; odpowiedzi: Odpowiedz[] }
interface StanKomentarzy {
  filtr: Filtr; osoby: string[]; edytowany: string | null; pusto: string; watki: Watek[];
  nowy: { opis: string; fokus: number } | null;
}
export interface AkcjeKomentarzy {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKomentarzy;
  filtruj: (f: Filtr) => void;
  otworz: (id: string) => void;
  pokaz: (id: string) => void;
  rozwiaz: (id: string) => Promise<boolean>;
  usun: (id: string) => Promise<boolean>;
  zmien: (watek: string, id: string) => void;
  anulujZmiane: () => void;
  zapiszZmiane: (id: string, tresc: string) => Promise<boolean>;
  usunOdpowiedz: (id: string) => Promise<boolean>;
  odpowiedz: (watek: string, tresc: string) => Promise<boolean>;
  dodaj: (tresc: string) => Promise<boolean>;
  anulujNowy: () => void;
  nowy: () => void;
  zamknij: () => void;
}

const FILTRY: [Filtr, string][] = [['otwarte', 'dlgKomentarze.nierozwiazane'], ['wszystkie', 'dlgKomentarze.wszystkie'], ['moje', 'dlgKomentarze.moje']];
const WZMIANKA = /(^|\s)@([A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż_.-]{2,40})/g;

/** Treść komentarza: @wzmianki wyróżnione, nowe linie zachowane. */
function Tresc({ tekst }: { tekst: string }) {
  const czesci: ReactNode[] = [];
  tekst.split('\n').forEach((linia, i) => {
    if (i) czesci.push(<br key={`br${i}`} />);
    let ostatni = 0;
    for (const m of linia.matchAll(WZMIANKA)) {
      const start = (m.index ?? 0) + m[1].length;
      czesci.push(linia.slice(ostatni, start), <span key={`${i}-${start}`} className="wzmianka">@{m[2]}</span>);
      ostatni = start + m[2].length + 1;
    }
    czesci.push(linia.slice(ostatni));
  });
  return <>{czesci}</>;
}

/** Pole tekstowe z podpowiedziami osób po wpisaniu „@”. Ctrl+Enter – onWyslij. */
function PoleWzmianek({ wartosc, zmien, osoby, onWyslij, onKlawisz, fokus, id, placeholder, opis, wiersze = 2, pole }: {
  wartosc: string; zmien: (v: string) => void; osoby: string[]; onWyslij: () => void; onKlawisz?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  fokus?: number | boolean; id?: string; placeholder?: string; opis: string; wiersze?: number; pole?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [kursor, ustawKursor] = useState(0);
  const [aktywne, ustawAktywne] = useState(false);
  const przesun = useRef<number | null>(null);
  useEffect(() => {
    if (!fokus) return;
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [fokus]);
  useEffect(() => {
    if (przesun.current === null) return;
    ref.current?.setSelectionRange(przesun.current, przesun.current);
    przesun.current = null;
  });
  const przed = wartosc.slice(0, kursor);
  const m = aktywne ? /(^|\s)@([^\s@]*)$/.exec(przed) : null;
  const pasujace = m ? osoby.filter((n) => n.toLowerCase().startsWith(m[2].toLowerCase())).slice(0, 6) : [];
  const czytaj = () => ustawKursor(ref.current?.selectionStart ?? 0);
  return (
    <>
      <textarea ref={ref} id={id} rows={wiersze} maxLength={4000} placeholder={placeholder} aria-label={opis} data-pole={pole} value={wartosc}
        onChange={(e) => { zmien(e.target.value); ustawKursor(e.target.selectionStart); ustawAktywne(true); }}
        onSelect={czytaj} onFocus={() => { ustawAktywne(true); czytaj(); }} onBlur={() => ustawAktywne(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onWyslij(); return; }
          onKlawisz?.(e);
        }} />
      <div className="podpowiedzi-wzmianek" hidden={!pasujace.length}>
        {pasujace.map((n) => (
          <button key={n} type="button" className="chip-biblioteki" onMouseDown={(e) => e.preventDefault()} onClick={() => {
            const poczatek = przed.length - (m?.[2].length ?? 0) - 1;
            zmien(`${wartosc.slice(0, poczatek)}@${n} ${wartosc.slice(kursor)}`);
            przesun.current = poczatek + n.length + 2;
            ustawKursor(przesun.current);
            ustawAktywne(false);
            ref.current?.focus();
          }}>@{n}</button>
        ))}
      </div>
    </>
  );
}

function Autor({ k }: { k: Odpowiedz }) {
  return <strong>{k.autor}{k.ai && <> <small className="plakietka-ai">AI</small></>}</strong>;
}

/** Treść komentarza albo – przy poprawianiu własnego – pole z „Anuluj” i „Zapisz”. */
function TrescKomentarza({ k, korzen, s, akcje }: { k: Odpowiedz; korzen?: boolean; s: StanKomentarzy; akcje: AkcjeKomentarzy }) {
  if (s.edytowany === k.id) return <PoprawaKomentarza k={k} s={s} akcje={akcje} />;
  return <p className={korzen ? 'tresc-komentarza' : undefined}><Tresc tekst={k.tresc} />{k.zmieniony && <> <small className="zmieniony">{t('komentarze.poprawiony')}</small></>}</p>;
}

function PoprawaKomentarza({ k, s, akcje }: { k: Odpowiedz; s: StanKomentarzy; akcje: AkcjeKomentarzy }) {
  const [tekst, ustawTekst] = useState(k.tresc);
  const [zajety, ustawZajety] = useState(false);
  const zapisz = async () => {
    if (!tekst.trim() || zajety) return;
    ustawZajety(true);
    await akcje.zapiszZmiane(k.id, tekst.trim());
    ustawZajety(false);
  };
  return (
    <div className="poprawa-komentarza" data-id={k.id}>
      <PoleWzmianek wartosc={tekst} zmien={ustawTekst} osoby={s.osoby} onWyslij={zapisz} fokus opis={t('komentarze.poprawKomentarz')} pole={`z-${k.id}`}
        onKlawisz={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); akcje.anulujZmiane(); } }} />
      <div className="akcje-watku">
        <span className="odstep" />
        <button type="button" className="przycisk maly" data-op="anuluj-zmiane" onClick={akcje.anulujZmiane}>{t('komentarze.anuluj')}</button>
        <button type="button" className="przycisk maly glowny" data-op="zapisz-zmiane" disabled={zajety} onClick={zapisz}>{t('komentarze.zapisz')}</button>
      </div>
    </div>
  );
}

function WatekKomentarza({ k, s, akcje }: { k: Watek; s: StanKomentarzy; akcje: AkcjeKomentarzy }) {
  // Szkic odpowiedzi żyje w komponencie wątku – nie znika, gdy lista rysuje się od nowa po zmianie na żywo (#172).
  const [odp, ustawOdp] = useState('');
  const [zajety, ustawZajety] = useState('');
  const czynnosc = async (nazwa: string, f: () => Promise<boolean>) => {
    ustawZajety(nazwa);
    const ok = await f();
    ustawZajety('');
    return ok;
  };
  const odpowiedz = async () => {
    if (!odp.trim() || zajety) return;
    if (await czynnosc('odpowiedz', () => akcje.odpowiedz(k.id, odp.trim()))) ustawOdp('');
  };
  return (
    <li className={`watek-komentarza${k.rozwiazany ? ' rozwiazany' : ''}${k.otwarty ? ' otwarty' : ''}`} data-id={k.id}>
      <button type="button" className="naglowek-watku" data-op="otworz" onClick={() => akcje.otworz(k.id)}>
        <span className="numer-pinezki">{k.nr}</span>
        <span className="opis-watku"><Autor k={k} /><small>{k.gdzie} · {k.kiedy}</small></span>
        {k.rozwiazany && <span className="stan-watku">{t('komentarze.rozwiazany')}</span>}
        {k.odpowiedzi.length > 0 && <span className="licznik">{k.odpowiedzi.length}</span>}
      </button>
      <TrescKomentarza k={k} korzen s={s} akcje={akcje} />
      <div className="szczegoly-watku">
        <ol className="odpowiedzi">
          {k.odpowiedzi.map((o) => (
            <li key={o.id} data-id={o.id}>
              <Autor k={o} /> <small>{o.kiedy}</small>
              {o.moj && s.edytowany !== o.id && (
                <button type="button" className="przycisk-ikona maly" data-op="zmien" aria-label={t('komentarze.poprawOdpowiedz')} title={t('komentarze.poprawOdpowiedz')}
                  onClick={() => akcje.zmien(k.id, o.id)}><Ikona nazwa="olowek" rozmiar={14} /></button>
              )}
              {o.mozeUsunac && (
                <button type="button" className="przycisk-ikona maly" data-op="usun-odp" aria-label={t('komentarze.usunOdpowiedz')} title={t('komentarze.usunOdpowiedz')}
                  onClick={() => akcje.usunOdpowiedz(o.id)}><Ikona nazwa="kosz" rozmiar={14} /></button>
              )}
              <TrescKomentarza k={o} s={s} akcje={akcje} />
            </li>
          ))}
        </ol>
        <div className="odpowiedz-komentarz">
          <PoleWzmianek wartosc={odp} zmien={ustawOdp} osoby={s.osoby} onWyslij={odpowiedz} placeholder={t('komentarze.odpowiedzPole')} opis={t('komentarze.odpowiedz')} pole={`o-${k.id}`} />
        </div>
        <div className="akcje-watku">
          <button type="button" className="przycisk maly" data-op="pokaz" disabled={!k.stronaJest} title={k.stronaJest ? undefined : t('komentarze.stronyNieMa')}
            onClick={() => akcje.pokaz(k.id)}><Ikona nazwa="oko" />{t('komentarze.pokazNaStronie')}</button>
          <button type="button" className="przycisk maly" data-op="rozwiaz" disabled={zajety === 'rozwiaz'} onClick={() => czynnosc('rozwiaz', () => akcje.rozwiaz(k.id))}>
            <Ikona nazwa={k.rozwiazany ? 'cofnij' : 'ok'} />{k.rozwiazany ? t('dawne.otworzPonownie') : t('dawne.rozwiaz')}
          </button>
          {k.moj && s.edytowany !== k.id && (
            <button type="button" className="przycisk-ikona maly" data-op="zmien" aria-label={t('komentarze.poprawKomentarz')} title={t('komentarze.poprawKomentarz')}
              onClick={() => akcje.zmien(k.id, k.id)}><Ikona nazwa="olowek" /></button>
          )}
          {k.mozeUsunac && (
            <button type="button" className="przycisk-ikona maly niebezpieczny-ikona" data-op="usun" aria-label={t('komentarze.usunWatek')} title={t('komentarze.usunWatek')}
              onClick={() => czynnosc('usun', () => akcje.usun(k.id))}><Ikona nazwa="kosz" /></button>
          )}
          <span className="odstep" />
          <button type="button" className="przycisk maly glowny" data-op="odpowiedz" disabled={zajety === 'odpowiedz'} onClick={odpowiedz}>{t('komentarze.odpowiedz2')}</button>
        </div>
      </div>
    </li>
  );
}

function NowyKomentarz({ nowy, s, akcje }: { nowy: { opis: string; fokus: number }; s: StanKomentarzy; akcje: AkcjeKomentarzy }) {
  const [tekst, ustawTekst] = useState('');
  const [zajety, ustawZajety] = useState(false);
  const dodaj = async () => {
    if (!tekst.trim() || zajety) return;
    ustawZajety(true);
    await akcje.dodaj(tekst.trim());
    ustawZajety(false);
  };
  return (
    <form className="nowy-komentarz" id="nowy-komentarz" onSubmit={(e) => { e.preventDefault(); dodaj(); }}>
      <p className="ciche" id="nowy-komentarz-gdzie">{t('komentarze.nowyKomentarz2', { opis: nowy.opis })}</p>
      <PoleWzmianek wartosc={tekst} zmien={ustawTekst} osoby={s.osoby} onWyslij={dodaj} fokus={nowy.fokus} id="nowy-komentarz-tresc" wiersze={3}
        placeholder={t('nowyKomentarzTresc.napiszKomentarzNazwaWspomina')} opis={t('nowyKomentarzTresc.trescKomentarza')} />
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk" id="nowy-komentarz-anuluj" onClick={akcje.anulujNowy}>{t('nowyKomentarzAnuluj.anuluj')}</button>
        <button type="submit" className="przycisk glowny" id="nowy-komentarz-dodaj" disabled={zajety}>{t('nowyKomentarzDodaj.dodajKomentarz')}</button>
      </div>
    </form>
  );
}

export function OknoKomentarzy({ akcje }: { akcje: AkcjeKomentarzy }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <div className="znajdz komentarze">
      <div className="naglowek-dialogu">
        <h2 id="komentarze-tytul">{t('komentarzeTytul.komentarze')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="komentarze-zamknij" aria-label={t('komentarzeZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className="filtry-komentarzy" role="group" aria-label={t('dlgKomentarze.pokaz')}>
        {FILTRY.map(([f, klucz]) => (
          <button key={f} type="button" className="chip-biblioteki" data-filtr={f} aria-pressed={s.filtr === f} onClick={() => akcje.filtruj(f)}>{t(klucz)}</button>
        ))}
      </div>
      {/* Nowy szkic (fokus rośnie) – świeże pole. */}
      {s.nowy && <NowyKomentarz key={s.nowy.fokus} nowy={s.nowy} s={s} akcje={akcje} />}
      <p className="ciche komentarze-pusto" id="komentarze-pusto" hidden={!s.pusto}>{s.pusto}</p>
      <ol className="znajdz-lista lista-komentarzy" id="lista-komentarzy" aria-label={t('listaKomentarzy.watki')}>
        {s.watki.map((k) => <WatekKomentarza key={k.id} k={k} s={s} akcje={akcje} />)}
      </ol>
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk glowny" id="komentarze-nowy" onClick={akcje.nowy}><Ikona nazwa="plus" />{t('komentarzeNowy.nowyKomentarz')}</button>
      </div>
    </div>
  );
}
