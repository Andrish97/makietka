// Konto użytkownika: logowanie, rejestracja z potwierdzeniem e-maila,
// odzyskiwanie hasła i ekran ustawień konta.

import * as chmura from './chmura.js';
import { $, $$, powiadom, potwierdz } from './ui.js';
import { ikona } from './ikony.js';
import { NAZWA } from './marka.js';
import { wybranyMotyw } from './motyw.js';
import { nazwaWolna, podpowiedzNazwy, poprawnaNazwa, ustawNazwe, ZASADY_NAZWY } from './nazwa-uzytkownika.js';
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

// Lista zasad hasła zaznaczana na bieżąco podczas pisania.
function listaZasad(kontener, input) {
  kontener.replaceChildren();
  const pozycje = ZASADY_HASLA.map(([, opis, test]) => {
    const li = document.createElement('li');
    li.innerHTML = `${ikona('ok', { rozmiar: 14 })}<span></span>`;
    li.querySelector('span').textContent = opis;
    kontener.append(li);
    return [li, test];
  });
  const odswiez = () => pozycje.forEach(([li, test]) => li.classList.toggle('spelniona', test(input.value)));
  input.addEventListener('input', odswiez);
  odswiez();
  return odswiez;
}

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

// Odlicza czas do kolejnej wysyłki na przycisku.
function odliczaj(przycisk, etykieta, sekundy = ODSTEP_WYSYLKI) {
  clearInterval(przycisk._odliczanie);
  let zostalo = sekundy;
  const tik = () => {
    if (zostalo <= 0) {
      clearInterval(przycisk._odliczanie);
      przycisk.disabled = false;
      przycisk.textContent = etykieta;
      return;
    }
    przycisk.disabled = true;
    przycisk.textContent = `${etykieta} (${zostalo} s)`;
    zostalo -= 1;
  };
  tik();
  przycisk._odliczanie = setInterval(tik, 1000);
}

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
let stanUstawien = { wybrana: null, podsumowania: {} };
const sluchaczeUstawien = new Set();
function ustawUstawienia(zmiany) {
  stanUstawien = { ...stanUstawien, ...zmiany };
  for (const f of sluchaczeUstawien) f();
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

  // Formularze ustawień są zwinięte; rozwijają się w swoim wierszu.
  rozwin(id) {
    const f = document.getElementById(id);
    f.hidden = false;
    $(`#ekran-konta [data-rozwin="${id}"]`).hidden = true;
    f.querySelector('input')?.focus();
  }

  zwin(id) {
    const f = document.getElementById(id);
    f.hidden = true;
    f.reset();
    f.querySelector('.komunikat').textContent = '';
    $(`#ekran-konta [data-rozwin="${id}"]`).hidden = false;
    if (id === 'form-haslo') this.odswiezZasadyKonta?.();
  }

  inicjujUstawienia() {
    $$('#ekran-konta [data-rozwin]').forEach((b) => b.addEventListener('click', () => this.rozwin(b.dataset.rozwin)));
    $$('#ekran-konta [data-zwin]').forEach((b) => b.addEventListener('click', () => this.zwin(b.dataset.zwin)));
    // Lista jak w ustawieniach telefonu (#109): wiersz otwiera swoją sekcję; na wąskim ekranie sekcja
    // zastępuje listę i ma przycisk powrotu, na szerokim lista zostaje po lewej.
    // Lista sekcji i „Wygląd i język” rysuje React (akcjeUstawien, montowane w js/aplikacja.js).
    this.akcjeUstawien = {
      sluchaj: (f) => { sluchaczeUstawien.add(f); return () => sluchaczeUstawien.delete(f); },
      stan: () => stanUstawien,
      pokazSekcje: (sekcja, cel) => this.pokazSekcje(sekcja, { cel, historia: true }),
      doListy: () => this.doListy(),
    };
    $$('#ekran-konta .konto-sekcje > .grupa-ustawien .do-listy-ustawien').forEach((b) => b.addEventListener('click', () => this.doListy()));
    WASKIE_USTAWIENIA.addEventListener('change', () => { if (document.body.dataset.ekran === 'konto') this.pokazSekcje(this.sekcja); });
    // Podsumowania w wierszach listy: wartości wypełniane z opóźnieniem (klucze AI, miejsce) śledzone na bieżąco.
    const sledz = (zrodlo, cel) => new MutationObserver(() => this.podsumuj(cel)).observe($(zrodlo), { childList: true, characterData: true, subtree: true });
    sledz('#ust-ai-opis', 'ai');
    sledz('#miejsce-konto', 'miejsce');
    // Powiadomienia push (#113): przełącznik urządzenia i rodzaje; podsumowanie „Włączone / Wyłączone” w wierszu listy.
    document.addEventListener('powiadomienia-stan', () => this.podsumuj('powiadomienia'));
    import('./powiadomienia.js').then((m) => { this.powiadomienia = m; m.inicjujPowiadomienia(); }).catch(() => {});
    document.addEventListener('motyw', () => this.podsumuj('motyw'));
    document.addEventListener('jezyk', () => this.podsumuj('motyw'));

    const formularz = (id, fn) => $(id).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const k = f.querySelector('.komunikat');
      const przycisk = f.querySelector('button[type="submit"]');
      k.textContent = '';
      k.classList.remove('sukces');
      przycisk.disabled = true;
      try {
        const ok = await fn(f, (t) => { k.textContent = t; });
        if (ok) { k.textContent = ok; k.classList.add('sukces'); }
      } catch (err) {
        k.textContent = chmura.komunikatBledu(err);
      } finally {
        przycisk.disabled = false;
      }
    });

    podpowiedzNazwy($('#konto-nazwa'), $('#konto-nazwa-podpowiedz'));
    formularz('#form-nazwa', async (f, blad) => {
      const nazwa = f.elements.nazwa.value.trim();
      if (!poprawnaNazwa(nazwa)) { blad(tt('konto.nazwaZasady', { zasady: tt(ZASADY_NAZWY) })); return null; }
      this.zaktualizuj(await ustawNazwe(nazwa));
      powiadom(tt('konto.nazwaUzytkownikaZapisana'));
      return null;
    });

    formularz('#form-email', async (f, blad) => {
      const email = f.elements.email.value.trim();
      if (!poprawnyEmail(email)) { blad('Podaj poprawny adres e-mail.'); return null; }
      if (email !== f.elements.email2.value.trim()) { blad('Adresy e-mail nie są takie same.'); return null; }
      if (email === this.o.stan.uzytkownik.email) { blad('To jest Twój obecny adres.'); return null; }
      this.zaktualizuj(await chmura.zmienEmail(email));
      this.zwin('form-email');
      powiadom(tt('konto.linkPotwierdzajacyWyslanyNa', { email }));
      return null;
    });

    this.odswiezZasadyKonta = listaZasad($('#zasady-hasla-konto'), $('#form-haslo').elements.nowe);
    formularz('#form-haslo', async (f, blad) => {
      const nowe = f.elements.nowe.value;
      const braki = brakiHasla(nowe);
      if (!f.elements.obecne.value) { blad(tt('Wpisz obecne hasło.')); return null; }
      if (braki.length) { blad(tt('konto.wNowymHasleBrakuje', { braki: braki.join(', ') })); return null; }
      if (nowe !== f.elements.nowe2.value) { blad(tt('Nowe hasła nie są takie same.')); return null; }
      if (nowe === f.elements.obecne.value) { blad(tt('Nowe hasło musi różnić się od obecnego.')); return null; }
      try {
        await chmura.zalogujHaslem(this.o.stan.uzytkownik.email, f.elements.obecne.value);
      } catch (e) {
        if (e.kod === 'invalid_credentials') { blad('Obecne hasło jest nieprawidłowe.'); return null; }
        throw e;
      }
      await chmura.ustawNoweHaslo(nowe);
      this.zwin('form-haslo');
      powiadom(tt('konto.hasloZostaloZmienione'));
      return null;
    });

    $('#konto-reset-hasla').addEventListener('click', async (e) => {
      const k = $('#form-haslo .komunikat');
      k.classList.remove('sukces');
      try {
        await chmura.wyslijResetHasla(this.o.stan.uzytkownik.email);
        k.textContent = tt('konto.linkDoUstawieniaHasla', { email: this.o.stan.uzytkownik.email });
        k.classList.add('sukces');
        odliczaj(e.currentTarget, 'Nie pamiętasz hasła?');
      } catch (err) {
        k.textContent = chmura.komunikatBledu(err);
      }
    });

    // Oczekującej zmiany adresu nie da się anulować bez uprawnień administratora (Supabase Auth
    // pomija zmianę na obecny adres, a innej drogi dla zwykłego konta nie ma). Nowy adres zastępuje
    // oczekujący; bez kliknięcia linku zmiana nigdy nie nastąpi.
    $('#email-inny').addEventListener('click', () => {
      this.rozwin('form-email');
      $('#form-email input[name=email]').focus();
    });

    $('#email-ponownie').addEventListener('click', async (e) => {
      const nowy = this.o.stan.uzytkownik.new_email;
      try {
        this.zaktualizuj(await chmura.zmienEmail(nowy));
        odliczaj(e.currentTarget, 'Wyślij ponownie');
      } catch (err) {
        powiadom(chmura.komunikatBledu(err), true);
      }
    });

    $('#wyloguj-wszedzie').addEventListener('click', async () => {
      if (!await potwierdz(tt('konto.wylogowacZeWszystkichUrzadzen'), tt('konto.naKazdymUrzadzeniuTakze'), tt('konto.wylogujWszedzie'))) return;
      await this.o.wyloguj(true);
    });

    formularz('#form-usun', async (f, blad) => {
      const { stan } = this.o;
      if (!f.elements.haslo.value) { blad('Wpisz hasło, aby potwierdzić.'); return null; }
      try {
        await chmura.zalogujHaslem(stan.uzytkownik.email, f.elements.haslo.value);
      } catch (e) {
        if (e.kod === 'invalid_credentials') { blad('Nieprawidłowe hasło.'); return null; }
        throw e;
      }
      const n = await this.o.liczbaProjektow();
      const ok = await potwierdz(
        tt('konto.usunacKontoNaZawsze'),
        tt('konto.kontoIZostanaTrwale', { email: stan.uzytkownik.email, x: n === 0 ? tt('konto.wszystkieDane') : tt('konto.wszystkieProjekty', { n }) }),
        tt('konto.usunKontoIDane'),
        true,
      );
      if (!ok) return null;
      const id = stan.uzytkownik.id;
      await chmura.usunKonto();
      await this.o.usunDaneLokalne(id);
      f.reset();
      await this.o.poUsunieciuKonta();
      return null;
    });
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
    $('#form-nazwa').elements.nazwa.value = chmura.nazwaUzytkownika(u);
    $('#konto-email-obecny').textContent = u.email;
    const oczekuje = Boolean(u.new_email);
    $('#email-oczekuje').hidden = !oczekuje;
    if (oczekuje) $('#email-oczekuje-adres').textContent = u.new_email;
    $('#konto-od').textContent = u.created_at
      ? new Date(u.created_at).toLocaleDateString(jezykDat(), { day: 'numeric', month: 'long', year: 'numeric' })
      : '—';
    this.o.liczbaProjektow().then((n) => { $('#konto-projekty').textContent = String(n); }).catch(() => {});
    for (const k of ['nazwa', 'email', 'motyw', 'ai', 'miejsce']) this.podsumuj(k);
  }

  // Krótka wartość w wierszu listy ustawień („E-mail · adres ›”).
  podsumuj(klucz) {
    const u = this.o.stan.uzytkownik;
    const tekst = {
      nazwa: () => (u ? chmura.nazwaUzytkownika(u) : ''),
      email: () => u?.email || '',
      motyw: () => `${({ system: 'Jak w systemie', jasny: 'Jasny', ciemny: 'Ciemny' })[wybranyMotyw()] || ''} · ${JEZYKI[biezacyJezyk()]?.nazwa || ''}`,
      ai: () => {
        const t = $('#ust-ai-opis').textContent.trim();
        const ile = t.match(/Aktywne klucze: (\d+)/);
        if (ile) { const n = Number(ile[1]); return `${n} ${n === 1 ? 'klucz' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'klucze' : 'kluczy')}`; }
        return /Nie masz/.test(t) ? 'Brak kluczy' : '';
      },
      miejsce: () => { const t = $('#miejsce-konto').textContent.trim(); return /Sprawdzam/.test(t) ? '' : t; },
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
    if (cel === 'haslo') $('#form-haslo').closest('.wiersz-ustawien').scrollIntoView({ block: 'nearest' });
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
    for (const id of ['form-email', 'form-haslo', 'form-usun']) this.zwin(id);
    $('#form-nazwa .komunikat').textContent = '';
    $('.konto-tresc').scrollTop = 0;
    this.wypelnijUstawienia();
    import('./miejsce-ustawienia.js').then((m) => m.pokazMiejsce()).catch(() => {}); // sekcja „Miejsce” (#90)
    import('./app/dostep-ai.js').then((m) => m.podsumowanieKluczy()).catch(() => {}); // podsumowanie na liście ustawień (#94)
    import('./powiadomienia.js').then((m) => m.pokazPowiadomienia()).catch(() => {}); // sekcja „Powiadomienia” (#113)
    import('./marka-okno.js').then((m) => m.odswiezMarkeWUstawieniach()).catch(() => {}); // sekcja „Zestaw marki” (#131D)
    this.pokazSekcje(sekcja);
    document.title = tt('konto.ustawieniaKonta', { NAZWA });
  }
}
