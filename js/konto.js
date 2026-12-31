// Konto użytkownika: logowanie, rejestracja z potwierdzeniem e-maila,
// odzyskiwanie hasła i ekran ustawień konta.

import * as chmura from './chmura.js';
import { $, $$, powiadom, potwierdz } from './ui.js';
import { ikona } from './ikony.js';
import { NAZWA } from './marka.js';
import { wybranyMotyw } from './motyw.js';
import { nazwaWolna, poprawnaNazwa, ustawNazwe, ZASADY_NAZWY } from './nazwa-uzytkownika.js';
import { t as tt, jezykDat, JEZYKI, biezacyJezyk } from './jezyk.js';
import { adresEkranu } from './app/mapa-ekranow.js';

// Te same wymagania co w ustawieniach Supabase
// (password_requirements = lower_upper_letters_digits_symbols, min. 8 znaków).
export const ZASADY_HASLA = [
  ['dlugosc', 'min. 8 znaków', (h) => h.length >= 8],
  ['mala', 'mała litera', (h) => /[a-z]/.test(h)],
  ['wielka', 'wielka litera', (h) => /[A-Z]/.test(h)],
  ['cyfra', 'cyfra', (h) => /\d/.test(h)],
  ['znak', 'znak specjalny', (h) => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(h)],
];
export const brakiHasla = (h) => ZASADY_HASLA.filter(([, , test]) => !test(h)).map(([, opis]) => tt(opis));

const poprawnyEmail = (e) => /^\S+@\S+\.\S+$/.test(e);
const ODSTEP_WYSYLKI = 60; // sekund między kolejnymi wiadomościami
// Ustawienia konta na wąskim ekranie: lista albo jedna sekcja (jak w telefonie), próg jak w css/style/ekrany/konto.css.
const WASKIE_USTAWIENIA = matchMedia('(max-width: 760px)');

// „Oczko” przy haśle: jedno nasłuchiwanie na całym dokumencie, podpięte zaraz przy wczytaniu modułu – działa także
// wtedy, gdy dalsza część uruchamiania aplikacji się nie powiodła (zgłoszenie 6.12).
document.addEventListener('click', (e) => {
  const przycisk = e.target.closest?.('.pokaz-haslo');
  const input = przycisk?.parentElement?.querySelector('input');
  if (!input) return;
  const widac = input.type === 'text';
  input.type = widac ? 'password' : 'text';
  przycisk.innerHTML = ikona(widac ? 'oko' : 'okoOff');
  przycisk.setAttribute('aria-label', widac ? tt('konto.pokazHaslo') : tt('konto.ukryjHaslo'));
});

// Stan ekranu logowania (wygląd: React, interfejs/src/ekrany/Logowanie.tsx). Jedna niezmienna wartość na raz –
// każda zmiana tworzy nową, a ekran odświeża się przez sluchajLogowania (useSyncExternalStore).
//   tryb        – logowanie | rejestracja | reset | nowe-haslo;  formularz – numer: zmiana czyści pola haseł;
//   komunikat, sukces – komunikat pod formularzem;  fokus – pole do zaznaczenia po błędzie;  zajety – trwa wysyłka;
//   wyslano     – { rodzaj, email } po wysłaniu linku;  komunikatWyslano, sukcesWyslano;  ponownieOd – kiedy można ponowić;
//   brakKonfiguracji – brak adresu bazy (js/konfiguracja.js).
let stanLogowaniaTeraz = {
  tryb: 'logowanie', formularz: 0, komunikat: '', sukces: false, fokus: null, zajety: false,
  wyslano: null, komunikatWyslano: '', sukcesWyslano: false, ponownieOd: 0, brakKonfiguracji: false,
};
const sluchaczeLogowania = new Set();
function zmienLogowanie(zmiany) {
  stanLogowaniaTeraz = { ...stanLogowaniaTeraz, ...zmiany };
  for (const f of sluchaczeLogowania) f();
}
export const stanLogowania = () => stanLogowaniaTeraz;
export function sluchajLogowania(f) {
  sluchaczeLogowania.add(f);
  return () => sluchaczeLogowania.delete(f);
}


// Stan Ustawień dla części w React (interfejs/src/ekrany/Ustawienia.tsx): wybrana sekcja i podsumowania w wierszach listy.
let stanUstawien = { wybrana: null, podsumowania: {}, uzytkownik: null, nazwa: '', kontoOd: '', projekty: '', wersja: 0 };
const sluchaczeUstawien = new Set();
function ustawUstawienia(zmiany) {
  stanUstawien = { ...stanUstawien, ...zmiany };
  for (const f of sluchaczeUstawien) f();
}

/** Podsumowanie zestawu marki dla sekcji „Zestaw marki” (wypełnia js/marka-okno.js). */
export function ustawMarke(marka) {
  ustawUstawienia({ marka });
}
/** Krótka wartość w wierszu listy ustawień (np. zestaw marki z js/marka-okno.js). */
export function ustawPodsumowanie(klucz, tekst) {
  if (stanUstawien.podsumowania[klucz] === tekst) return;
  ustawUstawienia({ podsumowania: { ...stanUstawien.podsumowania, [klucz]: tekst } });
}

export class Konto {
  // opcje: stan, poZalogowaniu(u), poWylogowaniu(), doProjektow(),
  //        liczbaProjektow(), usunDaneLokalne(idUzytkownika)
  constructor(opcje) {
    this.o = opcje;
  }

  // ====================================================================
  // Ekran logowania – wygląd w React (interfejs/src/ekrany/Logowanie.tsx), stan i działanie tutaj.
  // Ekran czyta stan przez stanLogowania()/sluchajLogowania() i woła wyslij(dane), wyslijPonownie(), ustawTryb().
  // ====================================================================

  inicjuj() {
    if (!chmura.chmuraSkonfigurowana()) zmienLogowanie({ brakKonfiguracji: true });
    this.ustawTryb('logowanie');
    this.inicjujUstawienia();
  }

  // Odczytuje powrót z linku w e-mailu (#access_token=…&type=… albo #error=…),
  // zanim zrobi to biblioteka Supabase.
  odczytajPowrot() {
    // Link z poczty aplikacji (Funkcja Edge poczta, hak Auth „Send Email”): ?token_hash=…&type=… –
    // aplikacja potwierdza go sama (chmura.potwierdzLink). Adres wraca do zwykłej postaci od razu.
    const q = new URLSearchParams(location.search);
    if (q.get('token_hash')) {
      const wynik = { tokenHash: q.get('token_hash'), typ: q.get('type') || 'email' };
      history.replaceState(null, '', location.pathname + location.hash);
      return wynik;
    }
    const h = location.hash.replace(/^#/, '');
    if (!/(^|&)(access_token|error|error_description)=/.test(h)) return {};
    const p = new URLSearchParams(h);
    const wynik = { typ: p.get('type') || '' };
    if (p.get('error') || p.get('error_description')) {
      wynik.blad = chmura.komunikatBledu({ kod: p.get('error_code'), message: (p.get('error_description') || '').replace(/\+/g, ' ') });
      history.replaceState(null, '', location.pathname + location.search);
    }
    return wynik;
  }

  get tryb() { return stanLogowaniaTeraz.tryb; }

  komunikat(tekst, sukces = false) {
    zmienLogowanie({ komunikat: tekst, sukces });
  }

  // Zmiana trybu czyści hasła (nowy numer formularza) i komunikat.
  ustawTryb(tryb) {
    zmienLogowanie({ tryb, wyslano: null, komunikat: '', sukces: false, formularz: stanLogowaniaTeraz.formularz + 1, fokus: null });
  }

  pokazWyslano(rodzaj, email) {
    zmienLogowanie({ wyslano: { rodzaj, email }, komunikatWyslano: '', sukcesWyslano: false, ponownieOd: Date.now() + ODSTEP_WYSYLKI * 1000 });
  }

  async wyslijPonownie() {
    const { wyslano } = stanLogowaniaTeraz;
    if (!wyslano) return;
    zmienLogowanie({ komunikatWyslano: '', sukcesWyslano: false });
    try {
      if (wyslano.rodzaj === 'rejestracja') await chmura.wyslijPotwierdzeniePonownie(wyslano.email);
      else await chmura.wyslijResetHasla(wyslano.email);
      zmienLogowanie({ komunikatWyslano: tt('konto.wyslanoPonownieZajrzyjTez'), sukcesWyslano: true, ponownieOd: Date.now() + ODSTEP_WYSYLKI * 1000 });
    } catch (e) {
      zmienLogowanie({ komunikatWyslano: chmura.komunikatBledu(e) });
    }
  }

  // dane: { email, haslo, haslo2, nazwa } z formularza. Błąd → komunikat (i pole do zaznaczenia w `fokus`).
  async wyslij({ email: e = '', haslo = '', haslo2 = '', nazwa: n = '' } = {}) {
    const email = e.trim();
    const nazwa = n.trim();
    const { tryb } = this;
    const blad = (tekst, fokus = null) => { zmienLogowanie({ komunikat: tekst, sukces: false, fokus }); };
    // Logowanie: adres e-mail albo nazwa użytkownika (#192).
    if (tryb === 'logowanie' && !email) { blad(tt('konto.podajAdresEMail'), 'email'); return; }
    if (tryb === 'logowanie' && !email.includes('@') && !poprawnaNazwa(email)) { blad(tt('konto.podajPoprawnyAdresE2'), 'email'); return; }
    if (tryb !== 'nowe-haslo' && tryb !== 'logowanie' && !poprawnyEmail(email)) { blad(tt('konto.podajPoprawnyAdresE'), 'email'); return; }
    if (tryb === 'logowanie' && email.includes('@') && !poprawnyEmail(email)) { blad(tt('konto.podajPoprawnyAdresE'), 'email'); return; }
    if (tryb === 'logowanie' && !haslo) { blad(tt('konto.podajHaslo'), 'haslo'); return; }
    if (tryb === 'rejestracja' && !poprawnaNazwa(nazwa)) { blad(tt('konto.nazwaUzytkownika', { ZASADY_NAZWY }), 'nazwa'); return; }
    if (tryb === 'rejestracja' || tryb === 'nowe-haslo') {
      const braki = brakiHasla(haslo);
      if (braki.length) { blad(tt('konto.wHasleBrakuje', { join: braki.join(', ') }), 'haslo'); return; }
      if (haslo !== haslo2) { blad(tt('konto.haslaNieSaTakie'), 'haslo2'); return; }
    }
    // Wolna nazwa – sprawdzana na końcu (zapytanie do bazy), żeby błędy formularza były od razu.
    if (tryb === 'rejestracja') {
      let wolna = true;
      try { wolna = Boolean((await nazwaWolna(nazwa))?.wolna); } catch { /* bez sieci albo bez migracji – sprawdzi baza przy zakładaniu */ }
      if (!wolna) { blad(tt('konto.taNazwaUzytkownikaJest'), 'nazwa'); return; }
    }
    zmienLogowanie({ zajety: true, komunikat: '', sukces: false, fokus: null });
    try {
      if (tryb === 'logowanie') {
        const u = await chmura.zalogujHaslem(email, haslo);
        zmienLogowanie({ formularz: stanLogowaniaTeraz.formularz + 1 }); // hasło znika z pola
        await this.o.poZalogowaniu(u);
      } else if (tryb === 'rejestracja') {
        const wynik = await chmura.zarejestruj(email, haslo, nazwa);
        if (wynik === 'zalogowano') await this.o.poZalogowaniu(await chmura.biezacyUzytkownik());
        else this.pokazWyslano('rejestracja', email);
      } else if (tryb === 'reset') {
        await chmura.wyslijResetHasla(email);
        this.pokazWyslano('reset', email);
      } else if (tryb === 'nowe-haslo') {
        const u = await chmura.ustawNoweHaslo(haslo);
        powiadom(tt('konto.hasloZostaloZmienione'));
        this.ustawTryb('logowanie');
        await this.o.poZalogowaniu(u);
      }
    } catch (err) {
      if (err.kod === 'email_not_confirmed') {
        // Konto istnieje, ale adres nie jest potwierdzony – ekran z ponowną wysyłką, dostępną od razu.
        this.pokazWyslano('rejestracja', email);
        zmienLogowanie({ komunikatWyslano: chmura.komunikatBledu(err), ponownieOd: 0 });
      } else {
        blad(chmura.komunikatBledu(err));
      }
    } finally {
      zmienLogowanie({ zajety: false });
    }
  }

  // ====================================================================
  // Ustawienia konta
  // ====================================================================

  inicjujUstawienia() {
    // Lista jak w ustawieniach telefonu (#109): wiersz otwiera swoją sekcję; na wąskim ekranie sekcja
    // zastępuje listę i ma przycisk powrotu, na szerokim lista zostaje po lewej.
    // Lista sekcji i „Wygląd i język” rysuje React (akcjeUstawien, montowane w js/aplikacja.js).
    this.akcjeUstawien = {
      sluchaj: (f) => { sluchaczeUstawien.add(f); return () => sluchaczeUstawien.delete(f); },
      stan: () => stanUstawien,
      pokazSekcje: (sekcja, cel) => this.pokazSekcje(sekcja, { cel, historia: true }),
      doListy: () => this.doListy(),
      // Sekcje konta (Profil, Logowanie, Usuwanie – interfejs/src/ekrany/UstawieniaKonta.tsx): zapisy i sprawdzenia.
      konto: {
        zapiszNazwe: async (nazwa) => { this.zaktualizuj(await ustawNazwe(nazwa)); powiadom(tt('konto.nazwaUzytkownikaZapisana')); },
        zmienEmail: async (email) => { this.zaktualizuj(await chmura.zmienEmail(email)); powiadom(tt('konto.linkPotwierdzajacyWyslanyNa', { email })); },
        emailPonownie: async () => { this.zaktualizuj(await chmura.zmienEmail(this.o.stan.uzytkownik.new_email)); },
        sprawdzHaslo: async (haslo) => {
          try { await chmura.zalogujHaslem(this.o.stan.uzytkownik.email, haslo); return true; } catch (e) {
            if (e.kod === 'invalid_credentials') return false;
            throw e;
          }
        },
        ustawHaslo: async (nowe) => { await chmura.ustawNoweHaslo(nowe); powiadom(tt('konto.hasloZostaloZmienione')); },
        resetHasla: () => chmura.wyslijResetHasla(this.o.stan.uzytkownik.email),
        wylogujWszedzie: async () => {
          if (!await potwierdz(tt('konto.wylogowacZeWszystkichUrzadzen'), tt('konto.naKazdymUrzadzeniuTakze'), tt('konto.wylogujWszedzie'))) return;
          await this.o.wyloguj(true);
        },
        usunKonto: async () => {
          const { stan } = this.o;
          const n = await this.o.liczbaProjektow();
          const ok = await potwierdz(
            tt('konto.usunacKontoNaZawsze'),
            tt('konto.kontoIZostanaTrwale', { email: stan.uzytkownik.email, x: n === 0 ? tt('konto.wszystkieDane') : tt('konto.wszystkieProjekty', { n }) }),
            tt('konto.usunKontoIDane'),
            true,
          );
          if (!ok) return false;
          const id = stan.uzytkownik.id;
          await chmura.usunKonto();
          await this.o.usunDaneLokalne(id);
          await this.o.poUsunieciuKonta();
          return true;
        },
        komunikatBledu: (e) => chmura.komunikatBledu(e),
        powiadom: (tekst) => powiadom(tekst, true),
      },
    };
    $$('#ekran-konta .konto-sekcje > .grupa-ustawien .do-listy-ustawien').forEach((b) => b.addEventListener('click', () => this.doListy()));
    WASKIE_USTAWIENIA.addEventListener('change', () => { if (document.body.dataset.ekran === 'konto') this.pokazSekcje(this.sekcja); });
    // Podsumowania w wierszach listy: wartości wypełniane z opóźnieniem (klucze AI, miejsce) śledzone na bieżąco.
    const sledz = (zrodlo, cel) => new MutationObserver(() => this.podsumuj(cel)).observe($(zrodlo), { childList: true, characterData: true, subtree: true });
    sledz('#ust-ai-opis', 'ai');
    // Powiadomienia push (#113): przełącznik urządzenia i rodzaje; podsumowanie „Włączone / Wyłączone” w wierszu listy.
    document.addEventListener('powiadomienia-stan', () => this.podsumuj('powiadomienia'));
    import('./powiadomienia.js').then((m) => { this.powiadomienia = m; this.akcjeUstawien.powiadomienia = m.akcjePowiadomien; ustawUstawienia({}); }).catch(() => {});
    document.addEventListener('motyw', () => this.podsumuj('motyw'));
    document.addEventListener('jezyk', () => { for (const k of ['motyw', 'ai', 'powiadomienia']) this.podsumuj(k); });
  }

  // Po zmianie danych konta: nowy obiekt użytkownika do stanu i na ekran.
  zaktualizuj(uzytkownik) {
    if (uzytkownik) this.o.stan.uzytkownik = uzytkownik;
    this.o.odswiezNaglowek();
    this.wypelnijUstawienia();
  }

  wypelnijUstawienia() {
    const u = this.o.stan.uzytkownik;
    if (!u) return;
    ustawUstawienia({
      uzytkownik: u,
      nazwa: chmura.nazwaUzytkownika(u),
      kontoOd: u.created_at ? new Date(u.created_at).toLocaleDateString(jezykDat(), { day: 'numeric', month: 'long', year: 'numeric' }) : '',
    });
    this.o.liczbaProjektow().then((n) => ustawUstawienia({ projekty: String(n) })).catch(() => {});
    for (const k of ['nazwa', 'email', 'motyw', 'ai', 'miejsce']) this.podsumuj(k);
  }

  // Krótka wartość w wierszu listy ustawień („E-mail · adres ›”).
  podsumuj(klucz) {
    const u = this.o.stan.uzytkownik;
    const tekst = {
      nazwa: () => (u ? chmura.nazwaUzytkownika(u) : ''),
      email: () => u?.email || '',
      motyw: () => `${({ system: tt('konto.motywSystem'), jasny: tt('konto.motywJasny'), ciemny: tt('konto.motywCiemny') })[wybranyMotyw()] || ''} · ${JEZYKI[biezacyJezyk()]?.nazwa || ''}`,
      ai: () => {
        const t = $('#ust-ai-opis').textContent.trim();
        // Opis sekcji AI (js/app/dostep-ai.js): „Aktywne klucze: N – …” albo „Nie masz jeszcze żadnego…” w bieżącym języku.
        if (!t) return '';
        if (t === tt('dostepAi.nieMaszJeszczeZadnego')) return tt('konto.brakKluczy');
        const ile = t.match(/(\d+)/);
        return ile ? tt('konto.kluczeIle', { n: Number(ile[1]) }) : '';
      },
      miejsce: () => stanUstawien.podsumowania.miejsce || '',
      powiadomienia: () => this.powiadomienia?.podsumowaniePowiadomien() || '',
    }[klucz]();
    ustawPodsumowanie(klucz, tekst);
  }

  doListy() {
    if (history.state?.sekcjaKonta) history.back(); else this.pokazSekcje(null, { historia: true });
  }

  // Pokazuje jedną sekcję ustawień. Bez sekcji: na wąskim ekranie sama lista, na szerokim – Profil.
  pokazSekcje(sekcja, { cel, historia = false } = {}) {
    const znana = sekcja && document.getElementById(`ust-${sekcja}`) ? sekcja : null;
    this.sekcja = znana;
    const gosc = 'gosc' in $('#ekran-konta').dataset;
    const wybrana = znana || (gosc ? 'wyglad' : (WASKIE_USTAWIENIA.matches ? null : 'profil'));
    $('#ekran-konta').dataset.sekcja = wybrana || '';
    $$('#ekran-konta .grupa-ustawien').forEach((g) => { g.classList.toggle('wybrana', g.id === `ust-${wybrana}`); });
    // Sekcja „Sztuczna inteligencja” (#247): panel kluczy wprost w ustawieniach, wczytany przy wejściu.
    if (wybrana === 'ai' && this.o.stan.uzytkownik) import('./app/dostep-ai.js').then((m) => m.otworzDostepAi()).catch(() => {});
    ustawUstawienia({ wybrana });
    // Bez konta adres się nie zmienia – podgląd z linku musi przetrwać odświeżenie strony.
    if (historia && !gosc) {
      const adres = `#/${znana ? adresEkranu('kontoSekcja', { sekcja: znana }) : adresEkranu('konto')}`;
      if (location.hash !== adres) history.pushState({ sekcjaKonta: Boolean(znana) }, '', adres);
    }
    $('.konto-tresc').scrollTop = 0;
    if (cel === 'haslo') $('#ust-logowanie [data-rozwin="form-haslo"]')?.closest('.wiersz-ustawien').scrollIntoView({ block: 'nearest' });
  }

  // Bez konta (ekran logowania, podgląd z linku): sam „Wygląd i język”.
  pokazJakoGosc() {
    $('#ekran-konta').dataset.gosc = '';
    this.podsumuj('motyw');
    this.pokazSekcje('wyglad');
    document.title = tt('konto.ustawieniaKonta', { NAZWA });
  }

  pokazUstawienia(sekcja = null) {
    delete $('#ekran-konta').dataset.gosc;
    ustawUstawienia({ wersja: stanUstawien.wersja + 1 }); // formularze zwinięte, bez dawnych komunikatów
    $('.konto-tresc').scrollTop = 0;
    this.wypelnijUstawienia();
    import('./miejsce-ustawienia.js').then((m) => { if (!this.akcjeUstawien.miejsce) { this.akcjeUstawien.miejsce = m.akcjeMiejsca; ustawUstawienia({}); } return m.pokazMiejsce(); }).catch(() => {}); // sekcja „Miejsce” (#90)
    import('./app/dostep-ai.js').then((m) => m.podsumowanieKluczy()).catch(() => {}); // podsumowanie na liście ustawień (#94)
    import('./powiadomienia.js').then((m) => m.pokazPowiadomienia()).catch(() => {}); // sekcja „Powiadomienia” (#113)
    import('./marka-okno.js').then((m) => m.odswiezMarkeWUstawieniach()).catch(() => {}); // sekcja „Zestaw marki” (#131D)
    this.pokazSekcje(sekcja);
    document.title = tt('konto.ustawieniaKonta', { NAZWA });
  }
}
