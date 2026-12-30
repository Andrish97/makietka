// Ustawienia: sekcje konta – „Profil” (nazwa użytkownika), „Logowanie” (e-mail, hasło, wylogowanie wszędzie)
// i „Usuwanie konta”. Wygląd jak w dawnym HTML (identyfikatory formularzy bez zmian – testy, menedżery haseł).
// Zapisy idą przez js/konto.js (akcje.konto), tu sprawdzanie pól, komunikaty i rozwijanie formularzy.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { brakiHasla, ZASADY_HASLA } from '../../../js/konto.js';
import { poprawnaNazwa, ZASADY_NAZWY } from '../../../js/nazwa-uzytkownika.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { PodpowiedzNazwy, PoleHasla } from './Logowanie';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const ZASADY = ZASADY_HASLA as unknown as [string, string, (h: string) => boolean][];
const braki = brakiHasla as (h: string) => string[];
const poprawnyEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e);
const ODSTEP = 60;

interface Uzytkownik { email: string; new_email?: string; created_at?: string }
interface StanKonta { uzytkownik: Uzytkownik | null; nazwa: string; kontoOd: string; projekty: string; wersja: number; wybrana: string | null }
export interface AkcjeKonta {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKonta;
  doListy: () => void;
  konto: {
    zapiszNazwe: (nazwa: string) => Promise<void>;
    zmienEmail: (email: string) => Promise<void>;
    emailPonownie: () => Promise<void>;
    /** false – złe hasło. */
    sprawdzHaslo: (haslo: string) => Promise<boolean>;
    ustawHaslo: (nowe: string) => Promise<void>;
    resetHasla: () => Promise<void>;
    wylogujWszedzie: () => void;
    /** Pytanie o potwierdzenie i usunięcie; false – rezygnacja. */
    usunKonto: () => Promise<boolean>;
    komunikatBledu: (e: unknown) => string;
    powiadom: (tekst: string) => void;
  };
}

function useKonto(akcje: AkcjeKonta): StanKonta {
  useJezyk();
  return useSyncExternalStore(akcje.sluchaj, akcje.stan);
}

// Komunikat formularza i blokada przycisku na czas wysyłki.
function useWysylka(akcje: AkcjeKonta) {
  const [komunikat, ustawKomunikat] = useState<{ tekst: string; sukces?: boolean }>({ tekst: '' });
  const [zajety, ustawZajety] = useState(false);
  const wyslij = async (fn: (blad: (t: string) => void) => Promise<string | null | void>) => {
    ustawKomunikat({ tekst: '' });
    ustawZajety(true);
    try {
      const ok = await fn((tekst) => ustawKomunikat({ tekst }));
      if (ok) ustawKomunikat({ tekst: ok, sukces: true });
    } catch (e) {
      ustawKomunikat({ tekst: akcje.konto.komunikatBledu(e) });
    } finally {
      ustawZajety(false);
    }
  };
  return { komunikat, ustawKomunikat, zajety, wyslij };
}

// Przycisk z odliczaniem po wysłaniu wiadomości („Wyślij ponownie (59 s)”).
function useOdliczanie(): [number, () => void] {
  const [koniec, ustawKoniec] = useState(0);
  const [teraz, ustawTeraz] = useState(() => Date.now());
  const zostalo = Math.max(0, Math.ceil((koniec - teraz) / 1000));
  useEffect(() => {
    if (zostalo <= 0) return undefined;
    const czas = setInterval(() => ustawTeraz(Date.now()), 1000);
    return () => clearInterval(czas);
  }, [zostalo > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  return [zostalo, () => { ustawTeraz(Date.now()); ustawKoniec(Date.now() + ODSTEP * 1000); }];
}

function Komunikat({ k }: { k: { tekst: string; sukces?: boolean } }) {
  return <p className={`komunikat${k.sukces ? ' sukces' : ''}`} role="status">{k.tekst}</p>;
}

function Sekcja({ id, stan, akcje, tytul, opis, klasa = '', children }: {
  id: string; stan: StanKonta; akcje: AkcjeKonta; tytul: string; opis: string; klasa?: string; children: ReactNode;
}) {
  return (
    <section className={`grupa-ustawien${klasa ? ` ${klasa}` : ''}${stan.wybrana === id ? ' wybrana' : ''}`} id={`ust-${id}`}>
      <button type="button" className="przycisk przezroczysty maly do-listy-ustawien" data-ikona="wstecz" onClick={() => akcje.doListy()}>
        <Ikona nazwa="wstecz" /><span>{t('ustProfil.ustawienia')}</span>
      </button>
      <h2>{tytul}</h2>
      <p className="ciche">{opis}</p>
      <div className="wiersze-ustawien">{children}</div>
    </section>
  );
}

export function SekcjaProfilu({ akcje }: { akcje: AkcjeKonta }) {
  const stan = useKonto(akcje);
  return <Profil key={`${stan.wersja}|${stan.nazwa}`} akcje={akcje} stan={stan} />;
}

function Profil({ akcje, stan }: { akcje: AkcjeKonta; stan: StanKonta }) {
  const [nazwa, ustawNazwe] = useState(stan.nazwa);
  const pole = useRef<HTMLInputElement>(null);
  const { komunikat, zajety, wyslij } = useWysylka(akcje);
  const zapisz = (e: FormEvent) => {
    e.preventDefault();
    wyslij(async (blad) => {
      const n = nazwa.trim();
      if (!poprawnaNazwa(n)) { blad(t('konto.nazwaZasady', { zasady: t(ZASADY_NAZWY) })); return null; }
      await akcje.konto.zapiszNazwe(n);
      return null;
    });
  };
  return (
    <Sekcja id="profil" stan={stan} akcje={akcje} tytul={t('ustProfil.profil')} opis={t('ustProfil.jakAplikacjaSieDo')}>
      <div className="wiersz-ustawien">
        <form id="form-nazwa" noValidate onSubmit={zapisz}>
          <div className="wiersz-glowny">
            <label className="wiersz-opis" htmlFor="konto-nazwa"><strong>{t('formNazwa.nazwaUzytkownika')}</strong><span>{t('formNazwa.poNiejInniMoga')}</span></label>
            <div className="wiersz-akcje">
              <input ref={pole} id="konto-nazwa" name="nazwa" type="text" maxLength={30} autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} />
              <button type="submit" className="przycisk" disabled={zajety}>{t('formNazwa.zapisz')}</button>
            </div>
          </div>
          <PodpowiedzNazwy id="konto-nazwa-podpowiedz" nazwa={nazwa === stan.nazwa ? '' : nazwa} onWez={(n) => { ustawNazwe(n); pole.current?.focus(); }} />
          <Komunikat k={komunikat} />
        </form>
      </div>
      <div className="wiersz-ustawien">
        <dl className="liczby-konta">
          <div><dt>{t('ustProfil.kontoOd')}</dt><dd id="konto-od">{stan.kontoOd || '—'}</dd></div>
          <div><dt>{t('ustProfil.projekty')}</dt><dd id="konto-projekty">{stan.projekty || '—'}</dd></div>
        </dl>
      </div>
    </Sekcja>
  );
}

export function SekcjaLogowania({ akcje }: { akcje: AkcjeKonta }) {
  const stan = useKonto(akcje);
  return <Logowanie key={stan.wersja} akcje={akcje} stan={stan} />;
}

function FormularzEmaila({ akcje, stan, zwin }: { akcje: AkcjeKonta; stan: StanKonta; zwin: () => void }) {
  const [email, ustawEmail] = useState('');
  const [email2, ustawEmail2] = useState('');
  const pole = useRef<HTMLInputElement>(null);
  const { komunikat, zajety, wyslij } = useWysylka(akcje);
  useEffect(() => { pole.current?.focus(); }, []);
  const zapisz = (e: FormEvent) => {
    e.preventDefault();
    wyslij(async (blad) => {
      const a = email.trim();
      if (!poprawnyEmail(a)) { blad(t('Podaj poprawny adres e-mail.')); return null; }
      if (a !== email2.trim()) { blad(t('Adresy e-mail nie są takie same.')); return null; }
      if (a === stan.uzytkownik?.email) { blad(t('To jest Twój obecny adres.')); return null; }
      await akcje.konto.zmienEmail(a);
      zwin();
      return null;
    });
  };
  return (
    <form id="form-email" className="formularz" noValidate onSubmit={zapisz}>
      <label className="pole"><span>{t('formEmail.nowyEMail')}</span><input ref={pole} name="email" type="email" autoComplete="off" inputMode="email" value={email} onChange={(e) => ustawEmail(e.target.value)} /></label>
      <label className="pole"><span>{t('formEmail.powtorzNowyEMail')}</span><input name="email2" type="email" autoComplete="off" inputMode="email" value={email2} onChange={(e) => ustawEmail2(e.target.value)} /></label>
      <p className="podpowiedz">{t('formEmail.naNowyAdresWyslemy')}</p>
      <Komunikat k={komunikat} />
      <div className="stopka-formularza">
        <button type="submit" className="przycisk glowny" disabled={zajety}>{t('formEmail.wyslijLink')}</button>
        <button type="button" className="przycisk" data-zwin="form-email" onClick={zwin}>{t('formEmail.anuluj')}</button>
      </div>
    </form>
  );
}

function FormularzHasla({ akcje, zwin }: { akcje: AkcjeKonta; zwin: () => void }) {
  const [obecne, ustawObecne] = useState('');
  const [nowe, ustawNowe] = useState('');
  const [nowe2, ustawNowe2] = useState('');
  const pola = { obecne: useRef<HTMLInputElement>(null), nowe: useRef<HTMLInputElement>(null), nowe2: useRef<HTMLInputElement>(null) };
  const { komunikat, ustawKomunikat, zajety, wyslij } = useWysylka(akcje);
  const [zostalo, odliczaj] = useOdliczanie();
  useEffect(() => { pola.obecne.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zapisz = (e: FormEvent) => {
    e.preventDefault();
    wyslij(async (blad) => {
      const b = braki(nowe);
      if (!obecne) { blad(t('Wpisz obecne hasło.')); return null; }
      if (b.length) { blad(t('konto.wNowymHasleBrakuje', { braki: b.join(', ') })); return null; }
      if (nowe !== nowe2) { blad(t('Nowe hasła nie są takie same.')); return null; }
      if (nowe === obecne) { blad(t('Nowe hasło musi różnić się od obecnego.')); return null; }
      if (!await akcje.konto.sprawdzHaslo(obecne)) { blad(t('Obecne hasło jest nieprawidłowe.')); return null; }
      await akcje.konto.ustawHaslo(nowe);
      zwin();
      return null;
    });
  };
  const reset = async () => {
    try {
      await akcje.konto.resetHasla();
      ustawKomunikat({ tekst: t('konto.linkDoUstawieniaHasla', { email: akcje.stan().uzytkownik?.email }), sukces: true });
      odliczaj();
    } catch (err) { ustawKomunikat({ tekst: akcje.konto.komunikatBledu(err) }); }
  };
  const etykietaResetu = t('kontoResetHasla.niePamietaszHasla');
  return (
    <form id="form-haslo" className="formularz" noValidate onSubmit={zapisz}>
      <label className="pole"><span>{t('formHaslo.obecneHaslo')}</span>
        <PoleHasla nazwa={'obecne' as 'haslo'} wartosc={obecne} onZmiana={ustawObecne} autocomplete="current-password" wylaczone={false} poleRef={pola.obecne} />
      </label>
      <label className="pole"><span>{t('formHaslo.noweHaslo')}</span>
        <PoleHasla nazwa={'nowe' as 'haslo'} wartosc={nowe} onZmiana={ustawNowe} autocomplete="new-password" wylaczone={false} poleRef={pola.nowe} />
      </label>
      <label className="pole"><span>{t('formHaslo.powtorzNoweHaslo')}</span>
        <PoleHasla nazwa={'nowe2' as 'haslo'} wartosc={nowe2} onZmiana={ustawNowe2} autocomplete="new-password" wylaczone={false} poleRef={pola.nowe2} />
      </label>
      <ul className="zasady-hasla" id="zasady-hasla-konto" aria-label={t('zasadyHaslaKonto.wymaganiaHasla')}>
        {ZASADY.map(([klucz, tekst, test]) => (
          <li key={klucz} className={test(nowe) ? 'spelniona' : undefined}><Ikona nazwa="ok" rozmiar={14} /><span>{t(tekst)}</span></li>
        ))}
      </ul>
      <Komunikat k={komunikat} />
      <div className="stopka-formularza">
        <button type="submit" className="przycisk glowny" disabled={zajety}>{t('formHaslo.zmienHaslo')}</button>
        <button type="button" className="przycisk" data-zwin="form-haslo" onClick={zwin}>{t('formHaslo.anuluj')}</button>
        <button type="button" className="link" id="konto-reset-hasla" disabled={zostalo > 0} onClick={reset}>{zostalo > 0 ? `${etykietaResetu} (${zostalo} s)` : etykietaResetu}</button>
      </div>
    </form>
  );
}

function Logowanie({ akcje, stan }: { akcje: AkcjeKonta; stan: StanKonta }) {
  const [otwarty, ustawOtwarty] = useState<'' | 'email' | 'haslo'>('');
  const [zostalo, odliczaj] = useOdliczanie();
  const u = stan.uzytkownik;
  const ponownie = async () => {
    try { await akcje.konto.emailPonownie(); odliczaj(); } catch (err) { akcje.konto.powiadom(akcje.konto.komunikatBledu(err)); }
  };
  const etykietaPonownie = t('emailPonownie.wyslijPonownie');
  return (
    <Sekcja id="logowanie" stan={stan} akcje={akcje} tytul={t('ustLogowanie.logowanie')} opis={t('ustLogowanie.adresEMailI')}>
      <div className="wiersz-ustawien">
        <div className="wiersz-glowny">
          <div className="wiersz-opis"><strong>{t('ustLogowanie.eMail')}</strong><span className="wartosc" id="konto-email-obecny">{u?.email}</span></div>
          <div className="wiersz-akcje"><button type="button" className="przycisk" data-rozwin="form-email" hidden={otwarty === 'email'} onClick={() => ustawOtwarty('email')}>{t('ustLogowanie.zmienAdres')}</button></div>
        </div>
        {/* Oczekującej zmiany adresu nie da się anulować bez uprawnień administratora; nowy adres zastępuje oczekujący. */}
        <div className="oczekuje" id="email-oczekuje" hidden={!u?.new_email}>
          <Ikona nazwa="koperta" rozmiar={18} />
          <div>{t('Nowy adres czeka na potwierdzenie:')} <strong id="email-oczekuje-adres">{u?.new_email}</strong><br /><small>{t('emailOczekuje.kliknijLinkWWiadomosci')}</small>
            <br /><small id="email-oczekuje-anuluj">{t('emailOczekujeAnuluj.pomylkaZmianyNieDa')}</small></div>
          <div className="wiersz-akcje">
            <button type="button" className="przycisk maly" id="email-ponownie" disabled={zostalo > 0} onClick={ponownie}>{zostalo > 0 ? `${etykietaPonownie} (${zostalo} s)` : etykietaPonownie}</button>
            <button type="button" className="przycisk maly" id="email-inny" onClick={() => ustawOtwarty('email')}>{t('emailInny.wpiszInnyAdres')}</button>
          </div>
        </div>
        {otwarty === 'email' && <FormularzEmaila akcje={akcje} stan={stan} zwin={() => ustawOtwarty('')} />}
      </div>
      <div className="wiersz-ustawien">
        <div className="wiersz-glowny">
          <div className="wiersz-opis"><strong>{t('ustLogowanie.haslo')}</strong><span>{t('ustLogowanie.poZmianieZostajeszZalogowany')}</span></div>
          <div className="wiersz-akcje"><button type="button" className="przycisk" data-rozwin="form-haslo" hidden={otwarty === 'haslo'} onClick={() => ustawOtwarty('haslo')}>{t('ustLogowanie.zmienHaslo')}</button></div>
        </div>
        {otwarty === 'haslo' && <FormularzHasla akcje={akcje} zwin={() => ustawOtwarty('')} />}
      </div>
      <div className="wiersz-ustawien" id="wiersz-wyloguj-wszedzie">
        <div className="wiersz-glowny">
          <div className="wiersz-opis"><strong>{t('wierszWylogujWszedzie.wszystkieUrzadzenia')}</strong><span>{t('wierszWylogujWszedzie.jestesZalogowanyDopokiSam')}</span></div>
          <div className="wiersz-akcje"><button type="button" className="przycisk" id="wyloguj-wszedzie" data-ikona="wyloguj" onClick={() => akcje.konto.wylogujWszedzie()}><Ikona nazwa="wyloguj" />{t('wylogujWszedzie.wylogujWszedzie')}</button></div>
        </div>
      </div>
    </Sekcja>
  );
}

export function SekcjaUsuwania({ akcje }: { akcje: AkcjeKonta }) {
  const stan = useKonto(akcje);
  return <Usuwanie key={stan.wersja} akcje={akcje} stan={stan} />;
}

function Usuwanie({ akcje, stan }: { akcje: AkcjeKonta; stan: StanKonta }) {
  const [otwarty, ustawOtwarty] = useState(false);
  const [haslo, ustawHaslo] = useState('');
  const pole = useRef<HTMLInputElement>(null);
  const { komunikat, zajety, wyslij } = useWysylka(akcje);
  useEffect(() => { if (otwarty) pole.current?.focus(); }, [otwarty]);
  const zwin = () => { ustawOtwarty(false); ustawHaslo(''); };
  const usun = (e: FormEvent) => {
    e.preventDefault();
    wyslij(async (blad) => {
      if (!haslo) { blad(t('Wpisz hasło, aby potwierdzić.')); return null; }
      if (!await akcje.konto.sprawdzHaslo(haslo)) { blad(t('Nieprawidłowe hasło.')); return null; }
      if (await akcje.konto.usunKonto()) ustawHaslo('');
      return null;
    });
  };
  return (
    <Sekcja id="usun" stan={stan} akcje={akcje} klasa="niebezpieczna" tytul={t('ustUsun.usuwanieKonta')} opis={t('ustUsun.usuwaKontoRazemZe')}>
      <div className="wiersz-ustawien">
        <div className="wiersz-glowny">
          <div className="wiersz-opis"><strong>{t('ustUsun.usunKontoIDane')}</strong><span>{t('ustUsun.poprosimyOHasloI')}</span></div>
          <div className="wiersz-akcje"><button type="button" className="przycisk niebezpieczny" data-rozwin="form-usun" hidden={otwarty} onClick={() => ustawOtwarty(true)}>{t('ustUsun.usunKonto')}</button></div>
        </div>
        {otwarty && (
          <form id="form-usun" className="formularz" noValidate onSubmit={usun}>
            <label className="pole"><span>{t('formUsun.haslo')}</span>
              <PoleHasla nazwa="haslo" wartosc={haslo} onZmiana={ustawHaslo} autocomplete="current-password" wylaczone={false} poleRef={pole} />
            </label>
            <Komunikat k={komunikat} />
            <div className="stopka-formularza">
              <button type="submit" className="przycisk niebezpieczny" data-ikona="kosz" disabled={zajety}><Ikona nazwa="kosz" />{t('formUsun.usunKontoIDane')}</button>
              <button type="button" className="przycisk" data-zwin="form-usun" onClick={zwin}>{t('formUsun.anuluj')}</button>
            </div>
          </form>
        )}
      </div>
    </Sekcja>
  );
}
