// Ekran logowania (karta po prawej stronie #ekran-logowania): logowanie, nowe konto, reset i nowe hasło,
// widok „Sprawdź skrzynkę”. Stan i wysyłka są w js/konto.js (stanLogowania, konto.wyslij…), tu tylko wygląd.
// Identyfikatory i nazwy pól zostają jak w dawnym HTML – korzystają z nich testy i menedżery haseł.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { sluchajLogowania, stanLogowania, ZASADY_HASLA } from '../../../js/konto.js';
import { nazwaWolna, poprawnaNazwa, ZASADY_NAZWY } from '../../../js/nazwa-uzytkownika.js';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const ZASADY = ZASADY_HASLA as unknown as [string, string, (h: string) => boolean][];

type Tryb = 'logowanie' | 'rejestracja' | 'reset' | 'nowe-haslo';
interface StanLogowania {
  tryb: Tryb; formularz: number; komunikat: string; sukces: boolean; fokus: string | null; zajety: boolean;
  wyslano: { rodzaj: 'rejestracja' | 'reset'; email: string } | null; komunikatWyslano: string; sukcesWyslano: boolean;
  ponownieOd: number; brakKonfiguracji: boolean;
}
interface Konto {
  wyslij: (dane: { email: string; haslo: string; haslo2: string; nazwa: string }) => Promise<void>;
  wyslijPonownie: () => Promise<void>;
  ustawTryb: (tryb: Tryb) => void;
}

const OPISY: Record<Tryb, { tytul?: string; opis: string; przycisk: string }> = {
  logowanie: { opis: 'konto.zalogujSieAbyWrocic', przycisk: 'konto.zalogujSie' },
  rejestracja: { opis: 'konto.zalozKontoProjektyBeda', przycisk: 'konto.zalozKonto' },
  reset: { tytul: 'konto.niePamietaszHasla', opis: 'konto.podajAdresEMail2', przycisk: 'konto.wyslijLink' },
  'nowe-haslo': { tytul: 'konto.ustawNoweHaslo', opis: 'konto.wpiszNoweHasloDo', przycisk: 'konto.zapiszHaslo' },
};

export function PoleHasla({ nazwa, wartosc, onZmiana, autocomplete, wylaczone, poleRef }: {
  nazwa: 'haslo' | 'haslo2'; wartosc: string; onZmiana: (v: string) => void; autocomplete: string; wylaczone: boolean;
  poleRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [widac, ustawWidac] = useState(false);
  return (
    <span className="z-przyciskiem">
      <input ref={poleRef} name={nazwa} type={widac ? 'text' : 'password'} autoComplete={autocomplete} required={nazwa === 'haslo'}
        value={wartosc} onChange={(e) => onZmiana(e.target.value)} disabled={wylaczone} />
      {/* stopPropagation: dawne nasłuchiwanie .pokaz-haslo w js/konto.js (ustawienia konta) nie przełącza drugi raz. */}
      <button type="button" className="przycisk-ikona pokaz-haslo" aria-label={widac ? t('konto.ukryjHaslo') : t('konto.pokazHaslo')}
        disabled={wylaczone} onClick={(e) => { e.stopPropagation(); ustawWidac(!widac); }}>
        <Ikona nazwa={widac ? 'okoOff' : 'oko'} />
      </button>
    </span>
  );
}

// Podpowiedź pod nazwą przy rejestracji: zasady, „wolna” albo „zajęta – weź X”, sprawdzana chwilę po pisaniu.
export function PodpowiedzNazwy({ nazwa, onWez, id = 'rejestracja-nazwa-podpowiedz' }: { nazwa: string; onWez: (n: string) => void; id?: string }) {
  const [wynik, ustawWynik] = useState<{ dla: string; wolna?: boolean; propozycja?: string } | null>(null);
  const n = nazwa.trim();
  useEffect(() => {
    if (!n || !poprawnaNazwa(n)) return undefined;
    let aktualne = true;
    const czas = setTimeout(async () => {
      try {
        const w = await nazwaWolna(n);
        if (aktualne) ustawWynik({ dla: n, wolna: Boolean(w?.wolna), propozycja: w?.propozycja });
      } catch { if (aktualne) ustawWynik(null); }
    }, 350);
    return () => { aktualne = false; clearTimeout(czas); };
  }, [n]);
  let tresc: React.ReactNode = t(ZASADY_NAZWY);
  let klasa = '';
  if (n && !poprawnaNazwa(n)) { tresc = t('nazwaUzytkownika.nazwa', { ZASADY_NAZWY: t(ZASADY_NAZWY) }); klasa = 'blad'; }
  else if (n && wynik?.dla === n && wynik.wolna) { tresc = t('kod.nazwa.wolna', { n }); klasa = 'ok'; }
  else if (n && wynik?.dla === n) {
    klasa = 'blad';
    tresc = (
      <>
        {t('kod.nazwa.zajeta', { n })}
        {wynik.propozycja && <button type="button" className="link" onClick={() => onWez(wynik.propozycja!)}>{t('nazwaUzytkownika.wez', { propozycja: wynik.propozycja })}</button>}
      </>
    );
  }
  return <small className={`podpowiedz-nazwy ${klasa}`.trim()} id={id} aria-live="polite">{tresc}</small>;
}

function WidokWyslano({ stan, konto }: { stan: StanLogowania; konto: Konto }) {
  const [teraz, ustawTeraz] = useState(() => Date.now());
  const zostalo = Math.max(0, Math.ceil((stan.ponownieOd - teraz) / 1000));
  useEffect(() => {
    if (zostalo <= 0) return undefined;
    const czas = setInterval(() => ustawTeraz(Date.now()), 1000);
    return () => clearInterval(czas);
  }, [zostalo > 0, stan.ponownieOd]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = stan.wyslano!;
  const rej = w.rodzaj === 'rejestracja';
  const etykieta = t('konto.wyslijPonownie');
  return (
    <div id="widok-wyslano" className="widok-wyslano">
      <div className="ikona-stanu"><Ikona nazwa="koperta" rozmiar={26} /></div>
      <h1 id="wyslano-tytul">{t('konto.sprawdzSkrzynke')}</h1>
      <p id="wyslano-opis">
        {t(rej ? 'konto.wyslanoLinkPrzed' : 'konto.resetPrzed')}<strong>{w.email}</strong>{t(rej ? 'konto.wyslanoLinkPo' : 'konto.resetPo')}
      </p>
      <p className={`komunikat${stan.sukcesWyslano ? ' sukces' : ''}`} id="komunikat-wyslano" role="status">{stan.komunikatWyslano}</p>
      <button type="button" className="przycisk pelny" id="wyslij-ponownie" disabled={zostalo > 0} onClick={() => konto.wyslijPonownie()}>
        {zostalo > 0 ? `${etykieta} (${zostalo} s)` : etykieta}
      </button>
      <button type="button" className="link" data-tryb="logowanie" onClick={() => konto.ustawTryb('logowanie')}>{t('widokWyslano.wrocDoLogowania')}</button>
    </div>
  );
}

export function EkranLogowania({ konto }: { konto: Konto }) {
  useJezyk();
  const stan = useSyncExternalStore(sluchajLogowania, stanLogowania) as StanLogowania;
  const [email, ustawEmail] = useState('');
  const [nazwa, ustawNazwe] = useState('');
  // Hasła należą do jednego formularza (numer ze stanu): nowy numer (zmiana trybu, po zalogowaniu) – puste pola od razu.
  const [hasla, ustawHasla] = useState({ nr: stan.formularz, haslo: '', haslo2: '' });
  if (hasla.nr !== stan.formularz) ustawHasla({ nr: stan.formularz, haslo: '', haslo2: '' });
  const { haslo, haslo2 } = hasla.nr === stan.formularz ? hasla : { haslo: '', haslo2: '' };
  const ustawHaslo = (v: string) => ustawHasla((h) => ({ ...h, haslo: v }));
  const ustawHaslo2 = (v: string) => ustawHasla((h) => ({ ...h, haslo2: v }));
  const pola = { email: useRef<HTMLInputElement>(null), nazwa: useRef<HTMLInputElement>(null), haslo: useRef<HTMLInputElement>(null), haslo2: useRef<HTMLInputElement>(null) };

  // Błąd przy polu – kursor do tego pola.
  useEffect(() => { if (stan.fokus) pola[stan.fokus as keyof typeof pola]?.current?.focus(); }, [stan.fokus, stan.komunikat]); // eslint-disable-line react-hooks/exhaustive-deps

  const { tryb } = stan;
  const opis = OPISY[tryb] ?? OPISY.logowanie;
  const rej = tryb === 'rejestracja';
  const nowe = tryb === 'nowe-haslo';
  const login = tryb === 'logowanie';
  const wyl = stan.brakKonfiguracji;
  const bezKonta = Boolean((window as unknown as { makietkaDesktop?: unknown }).makietkaDesktop);

  const wyslij = (e: FormEvent) => { e.preventDefault(); konto.wyslij({ email, haslo, haslo2, nazwa }); };

  return (
    <>
      {stan.wyslano ? <WidokWyslano stan={stan} konto={konto} /> : (
        <div id="widok-formularz" className={wyl ? 'wylaczony' : undefined}>
          {(login || rej) && (
            <div className="przelacznik-segmentowy zakladki-logowania" id="tryb-logowania" role="radiogroup" aria-label={t('trybLogowania.logowanieAlboRejestracja')}>
              {(['logowanie', 'rejestracja'] as const).map((w) => (
                <label key={w}>
                  <input type="radio" name="tryb-logowania" value={w} checked={tryb === w} disabled={wyl} onChange={() => konto.ustawTryb(w)} />
                  <span>{t(w === 'logowanie' ? 'trybLogowania.logowanie' : 'trybLogowania.noweKonto')}</span>
                </label>
              ))}
            </div>
          )}
          {opis.tytul && <h1 id="tytul-logowania">{t(opis.tytul)}</h1>}
          <p className="ciche" id="opis-logowania">{t(opis.opis)}</p>

          <form id="form-logowania" className="formularz" noValidate onSubmit={wyslij}>
            {rej && (
              <label className="pole" id="pole-nazwa">
                <span>{t('poleNazwa.nazwaUzytkownika')}</span>
                <input ref={pola.nazwa} name="nazwa" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30}
                  placeholder={t('poleNazwa.npOlaKowalska')} value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} disabled={wyl} />
                <PodpowiedzNazwy nazwa={nazwa} onWez={(n) => { ustawNazwe(n); pola.nazwa.current?.focus(); }} />
              </label>
            )}
            {!nowe && (
              <label className="pole" id="pole-email">
                {/* Logowanie przyjmuje też nazwę użytkownika (#192): pole tekstowe z podpowiedzią menedżera haseł „username”. */}
                <span>{login ? t('konto.eMailAlboNazwa') : t('konto.eMail')}</span>
                <input ref={pola.email} name="email" type={login ? 'text' : 'email'} autoComplete={login ? 'username' : 'email'}
                  inputMode={login ? 'text' : 'email'} autoCapitalize="none" spellCheck={false} required
                  value={email} onChange={(e) => ustawEmail(e.target.value)} disabled={wyl} />
              </label>
            )}
            {tryb !== 'reset' && (
              <label className="pole" id="pole-haslo">
                <span>{nowe ? t('konto.noweHaslo') : t('konto.haslo')}</span>
                <PoleHasla nazwa="haslo" wartosc={haslo} onZmiana={ustawHaslo} autocomplete={rej || nowe ? 'new-password' : 'current-password'} wylaczone={wyl} poleRef={pola.haslo} />
              </label>
            )}
            {(rej || nowe) && (
              <>
                <label className="pole" id="pole-haslo2">
                  <span>{t('poleHaslo2.powtorzHaslo')}</span>
                  <PoleHasla nazwa="haslo2" wartosc={haslo2} onZmiana={ustawHaslo2} autocomplete="new-password" wylaczone={wyl} poleRef={pola.haslo2} />
                </label>
                <ul className="zasady-hasla" id="zasady-hasla" aria-label={t('zasadyHasla.wymaganiaHasla')}>
                  {ZASADY.map(([klucz, tekst, test]) => (
                    <li key={klucz} className={test(haslo) ? 'spelniona' : undefined}><Ikona nazwa="ok" rozmiar={14} /><span>{t(tekst)}</span></li>
                  ))}
                </ul>
              </>
            )}
            <p className={`komunikat${stan.sukces ? ' sukces' : ''}`} id="komunikat-logowania" role="alert">{stan.komunikat}</p>
            <button type="submit" className="przycisk glowny pelny duzy" id="przycisk-logowania" disabled={wyl || stan.zajety}>{t(opis.przycisk)}</button>
          </form>

          <div className="linki-logowania">
            {login && <button type="button" className="link" id="link-reset" data-tryb="reset" disabled={wyl} onClick={() => konto.ustawTryb('reset')}>{t('linkReset.niePamietaszHasla')}</button>}
            {tryb === 'reset' && <button type="button" className="link" id="link-logowanie" data-tryb="logowanie" onClick={() => konto.ustawTryb('logowanie')}>{t('linkLogowanie.wrocDoLogowania')}</button>}
          </div>
          <button type="button" className="zobacz-jak" data-akcja="instrukcja" data-ikona="ksiazka"><Ikona nazwa="ksiazka" />{t('widokFormularz.zobaczJakToDziala')}</button>
          {/* Program na komputer: projekty lokalne bez konta (js/app/logowanie.js, wejdzBezKonta). */}
          {bezKonta && (
            <button type="button" className="przycisk pelny bez-konta" id="pracuj-bez-konta" data-akcja="bez-konta">
              <Ikona nazwa="komputer" /><span>{t('widokFormularz.pracujBezKonta')}</span>
            </button>
          )}
          <p className="linki-dokumentow">
            <a className="link-prywatnosci" href="/prywatnosc" target="_blank" rel="noopener">{t('widokFormularz.politykaPrywatnosci')}</a>
            <a className="link-prywatnosci" href="/regulamin" target="_blank" rel="noopener">{t('widokFormularz.regulamin')}</a>
          </p>
        </div>
      )}
      {wyl && (
        <div className="brak-konfiguracji" id="brak-konfiguracji">
          <strong>{t('brakKonfiguracji.brakPolaczeniaZBaza')}</strong>
          <p>{t('W pliku')} <code>js/konfiguracja.js</code> {t('brakuje adresu projektu Supabase. Aplikacja działa tylko z kontem, więc bez tej konfiguracji nie da się z niej korzystać.')}</p>
        </div>
      )}
    </>
  );
}
