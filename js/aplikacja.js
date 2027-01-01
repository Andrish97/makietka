// Plik startowy aplikacji – lekka część: logowanie, lista projektów, ustawienia konta i podgląd z linku.
// Edytor (biblioteka płótna, panele, eksport…) to osobna część, js/app/edytor-start.js: wczytuje się w tle
// po pokazaniu listy projektów, a najpóźniej przy otwarciu projektu (js/app/doczytaj.js). Dzięki temu ekran
// logowania i lista projektów nie czekają na kod, którego jeszcze nie potrzebują.
//
// Ten plik podpina przyciski wspólne dla wszystkich ekranów (data-akcja); przyciski edytora obsługuje
// tablica `akcje` z części edytora.

import './urzadzenie.js'; // najpierw: atrybuty urządzenia na <html> (zasłonki, cele dotyku)
import { wlaczLadowanieObrazow } from './obrazy-ladowanie.js';
import * as chmura from './chmura.js';
import { wstawIkony } from './ikony.js';
import { $, powiadom, zamknijMenu } from './ui.js';
import { wlaczWlasneKontrolki } from './kontrolki.js';
import { wlaczDymki } from './dymki.js';
import { wlaczStraznikaOkna } from './straznik-okna.js';
import { wlaczPrzerwe } from './przerwa.js';
import { wlaczZaslonki } from './zaslonki.js';
import { wlaczPodpowiedzi } from './podpowiedzi.js';
import { wlaczPalete, otworzPalete } from './paleta-polecen.js';
// Okna pytań (potwierdzenie, nazwa) od startu: ui.js sięga po nie przez import(), a w aplikacji okno ma się
// otworzyć od razu, a nie dopiero po pobraniu modułu.
import './okna-pytan.js';
import { wlaczMenuKontekstowe } from './menu-kontekstowe.js';
import { zarejestrujAkcjeWiele } from './akcje.js';
import { wlaczInstalacje, zainstaluj, odlozInstalacje, iOS, zainstalowana } from './instalacja.js';
import { zaladujCzcionki } from './czcionki.js';
import { stan, trasa, ustawPanel, pokazEkran, edytor } from './app/kontekst.js';
import {
  otworzNowyProjekt, doProjektow, wczytajPlikProjektu, plikiDoOtwarcia, otworzOczekujacePliki, pokazProjekty,
} from './app/projekty.js';
import { przejdzDoTrasy } from './app/trasy.js';
import { wyloguj, konto, odswiezNaglowek, poZalogowaniu, wejdzBezKonta, pamietaBezKonta } from './app/logowanie.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { ustawPasek } from './pasek.js';
import { wylaczNaZywo } from './app/na-zywo.js';
import { instrukcja } from './app/instrukcja-leniwa.js';
import { pokazUdostepniony, podgladZLinku, otworzMakieteLinku } from './app/udostepnione.js';
import { doczytajEdytor, czekajNaEdytor, edytorGotowy } from './app/doczytaj.js';
import {
  otworzWspolprace, zamknijWspolprace, kopiujLinkZaproszenia, opuscProjekt, otworzZaproszenia,
} from './app/wspolpraca.js';
import { t } from './jezyk.js';
import { TYP_MIME as TYP_MIME_PROJEKTU } from './marka.js';
import { wlaczMenuProgramu } from './menu-programu.js';
import { OKNO, wOsobnymOknie, zamknijOkno, pilnujZamknieciaOkna } from './okno-osobne.js';
import './dopisek-ekranu.js'; // podpowiedź „wygodniej na większym ekranie” w cięższych oknach na telefonie

window.addEventListener('popstate', () => przejdzDoTrasy());

// Motyw wybrany na koncie obowiązuje na każdym urządzeniu; zmiana motywu
// zapisuje się na koncie.
document.addEventListener('motyw', async (e) => {
  const u = stan.uzytkownik;
  if (!u || u.user_metadata?.motyw === e.detail.wybor) return;
  u.user_metadata = { ...u.user_metadata, motyw: e.detail.wybor };
  try { await chmura.zapiszMotyw(e.detail.wybor); } catch { /* zostaje na urządzeniu */ }
});

// ---------- Pełny ekran ----------
// Cała aplikacja bez pasków przeglądarki. Przycisk pokazuje się tylko tam, gdzie przeglądarka
// na to pozwala: nie na iPhonie i iPadzie (tam pełny ekran daje zainstalowanie aplikacji – #99) i nie
// w aplikacji zainstalowanej (ona już nie ma pasków). Także na ekranie logowania – inaczej po wylogowaniu
// w trybie pełnoekranowym na Androidzie nie było jak z niego wyjść.
function przelaczPelnyEkran() {
  zamknijMenu();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => powiadom(t('aplikacja.przegladarkaNiePozwolilaWlaczyc'), true));
}
function odswiezPelnyEkran() {
  const wlaczony = Boolean(document.fullscreenElement);
  const ukryty = !document.fullscreenEnabled || iOS() || (zainstalowana() && !document.fullscreenElement);
  ustawPasek({ pelnyEkran: { widoczny: !ukryty, wlaczony } }); // paski w React (js/pasek.js)
  document.querySelectorAll('[data-akcja="pelny-ekran"]').forEach((b) => {
    if (b.closest('[data-bez-tlumaczenia]')) return; // rysuje React
    b.hidden = ukryty;
    b.setAttribute('aria-pressed', String(wlaczony));
    b.title = wlaczony ? t('aplikacja.zamknijPelnyEkranEsc') : t('aplikacja.pelnyEkran');
    if (b.getAttribute('role') === 'menuitem') b.lastChild.textContent = wlaczony ? t('aplikacja.zamknijPelnyEkran') : t('aplikacja.pelnyEkran');
    else b.setAttribute('aria-label', b.title);
    b.querySelector(':scope > svg.ikona')?.remove();
    b.dataset.ikona = wlaczony ? 'zwin-ekran' : 'pelny-ekran';
  });
  wstawIkony();
}
document.addEventListener('fullscreenchange', odswiezPelnyEkran);

// ---------- Przyciski (data-akcja) ----------

// Okno kluczy AI (js/app/dostep-ai.js) – działa w edytorze i w ustawieniach konta, bez wczytywania edytora.
const dostepAi = () => import('./app/dostep-ai.js');
const akcje = {
  'dostep-ai-utworz': async () => (await dostepAi()).utworzKluczAi(),
  'ai-zapisz-klucz-dostawcy': async () => (await dostepAi()).zapiszKluczDostawcy(),
  'ai-zaloguj-openrouter': async () => (await import('./app/czat-ai-logowanie.js')).zalogujPrzezOpenRouter(), // N6
  'dostep-ai-kopiuj': async () => (await dostepAi()).kopiujKluczAi(),
  'dostep-ai-kopiuj-adres': async () => (await dostepAi()).kopiujAdresAi(),
  'dostep-ai-kopiuj-polecenie': async () => (await dostepAi()).kopiujPolecenieAi(),
  'dostep-ai-kopiuj-zwykly': async () => (await dostepAi()).kopiujPolecenieZwykle(),
  'dostep-ai-zamknij': async () => (await dostepAi()).zamknijDostepAi(),
  'dodaj-klucz-ai-zamknij': async () => (await dostepAi()).zamknijDodawanie(),
  'ai-kopiuj-otworz': async () => (await dostepAi()).otworzZAsystentemKopiuj(),
  'nowy-projekt': () => otworzNowyProjekt(),
  'nowy-z-szablonu': () => otworzNowyProjekt({ szablon: true }),
  // Aplikacja na komputer: Instrukcja, Ustawienia konta i Kontakt w osobnych oknach (js/okno-osobne.js).
  instrukcja: () => { zamknijMenu(); if (!wOsobnymOknie('instrukcja')) instrukcja.otworz(); },
  // Zestaw marki (#131D) – z ustawień konta i z edytora (Biblioteka); okno bez edytora.
  'marka-edytuj': async () => { zamknijMenu(); (await import('./marka-okno.js')).otworzMarke(); },
  'zamknij-instrukcje': () => instrukcja.zamknij(),
  wyloguj: () => wyloguj(false),
  'bez-konta': () => wejdzBezKonta(),
  'ustawienia-konta': () => otworzUstawienia(),
  // Ustawienia (motyw i język także bez konta) – z paska i z menu ⋯; „Wróć” prowadzi tam, skąd się przyszło.
  ustawienia: () => otworzUstawienia(),
  'ustawienia-wroc': () => wrocZUstawien(),
  // Formularz kontaktowy (decyzja #95); panel administratora jest osobną stroną (admin.makietka.app).
  kontakt: () => { zamknijMenu(); if (!wOsobnymOknie('kontakt')) import('./app/kontakt.js').then((m) => m.otworzKontakt()); },
  'kontakt-zamknij': () => $('#dlg-kontakt').close(),
  'importuj-projekt': () => { zamknijMenu(); $('#plik-projekt').click(); },
  'do-projektow': doProjektow,
  'pelny-ekran': () => przelaczPelnyEkran(),
  zainstaluj: () => { zamknijMenu(); zainstaluj(); },
  'zainstaluj-pozniej': () => odlozInstalacje(),
  // Współpraca między kontami (js/app/wspolpraca.js).
  wspolpraca: () => { zamknijMenu(); otworzWspolprace(stan.projekt); },
  'wspolpraca-zamknij': () => zamknijWspolprace(),
  'wspolpraca-kopiuj': () => kopiujLinkZaproszenia(),
  'wspolpraca-opusc': () => opuscProjekt(),
  zaproszenia: () => otworzZaproszenia(),
  'zaproszenia-zamknij': () => $('#dlg-zaproszenia').close(),
  'zaproszenie-pozniej': () => $('#dlg-zaproszenie').close(),
};

// Ustawienia: z konta – pełne (#/konto), bez konta – sam „Wygląd i język” nad bieżącym ekranem (logowanie,
// podgląd z linku), bez zmiany adresu, żeby podgląd z linku nie przeładowywał się po powrocie.
let powrotUstawien = null; // { ekran, adres } – skąd przyszło otwarcie ustawień
function otworzUstawienia(sekcja = null) {
  zamknijMenu();
  // Program na komputer: ustawienia konta w osobnym oknie (js/okno-osobne.js); bez konta – jak dotąd, w oknie.
  if (stan.uzytkownik && wOsobnymOknie('konto', sekcja ? `#/konto/${sekcja}` : undefined)) return;
  const ekran = document.body.dataset.ekran;
  if (ekran !== 'konto') powrotUstawien = { ekran, adres: location.hash || '#/' };
  if (!stan.uzytkownik) {
    pokazEkran('konto');
    konto.pokazJakoGosc();
    return;
  }
  trasa.idz(sekcja ? 'kontoSekcja' : 'konto', { sekcja });
  przejdzDoTrasy();
}
function wrocZUstawien() {
  // Wąski ekran: z działu najpierw do listy działów – to jedyny przycisk powrotu w Ustawieniach (bez drugiego w treści).
  if (stan.uzytkownik && matchMedia('(max-width: 760px)').matches && document.getElementById('ekran-konta')?.dataset.sekcja) {
    konto.doListy();
    return;
  }
  const p = powrotUstawien;
  powrotUstawien = null;
  if (!stan.uzytkownik) { pokazEkran(p?.ekran && p.ekran !== 'konto' ? p.ekran : 'logowanie'); return; }
  const adres = p?.adres && !/^#\/(konto|instrukcja|docs|kontakt|contact)\b/.test(p.adres) ? p.adres : '#/projekty';
  history.pushState(null, '', adres);
  przejdzDoTrasy();
}

// Podgląd otwarty z linku ma własny, lekki podgląd (bez edytora).
const akcjePodgladuZLinku = {
  'podglad-plus': (p) => p.powieksz(1.25),
  'podglad-minus': (p) => p.powieksz(0.8),
  'podglad-dopasuj': (p) => p.dopasuj(),
  'podglad-prezentacja': (p) => p.prezentuj(),
  // Makieta 3D z linku (#188) – jeden wariant, bez ustawień.
  'podglad-makieta': () => otworzMakieteLinku(),
  'makieta-zamknij': () => $('#dlg-makieta').close(),
  'makieta-pelny-ekran': async () => (await import('./app/makieta-okno.js')).przelaczPelnyEkranMakiety(),
  'makieta-plus': async () => (await import('./app/makieta-okno.js')).powiekszMakiete(1.25),
  'makieta-minus': async () => (await import('./app/makieta-okno.js')).powiekszMakiete(0.8),
  'makieta-przod': async () => (await import('./app/makieta-okno.js')).widokZPrzodu(),
  'makieta-pobierz': async () => (await import('./app/makieta-okno.js')).pobierzObrazMakiety(),
};

// Powrót z logowania OpenRouter (N6): kod z adresu przejęty od razu, klucz zapisany po zalogowaniu do Makietki.
const kodOpenRouter = (() => {
  if (!new URLSearchParams(location.search).has('code')) return null;
  try { if (!sessionStorage.getItem('makietka-openrouter')) return null; } catch { return null; }
  let dane = null;
  const kod = new URLSearchParams(location.search).get('code');
  try { dane = { kod, weryfikator: JSON.parse(sessionStorage.getItem('makietka-openrouter')).weryfikator }; sessionStorage.removeItem('makietka-openrouter'); } catch { return null; }
  history.replaceState(null, '', `${location.pathname}#/konto/ai`);
  return dane;
})();

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-akcja]');
  if (b) {
    const nazwa = b.dataset.akcja;
    // Przyciski paska przeniesione na wąskim ekranie do menu ⋯ (wzorce, dane, instrukcja) zamykają menu.
    if (b.classList.contains('tylko-waski-telefon')) zamknijMenu();
    const zLinku = podgladZLinku();
    if (zLinku && akcjePodgladuZLinku[nazwa]) { e.preventDefault(); akcjePodgladuZLinku[nazwa](zLinku); return; }
    if (akcje[nazwa]) { e.preventDefault(); akcje[nazwa](); return; }
    const modul = edytorGotowy();
    if (modul?.akcje[nazwa]) { e.preventDefault(); modul.akcje[nazwa](); return; }
    // Przycisk edytora kliknięty, zanim edytor zdążył się wczytać – akcja zaczeka na niego.
    if (!modul && !zLinku) czekajNaEdytor().then((m) => m.akcje[nazwa]?.()).catch(() => {});
    return;
  }
  const z = e.target.closest('.zakladki-mobilne [data-panel]');
  if (z) ustawPanel(z.dataset.panel);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') zamknijMenu(); });

$('#plik-projekt').addEventListener('change', async (e) => {
  const plik = e.target.files[0];
  if (plik) await wczytajPlikProjektu(plik);
  e.target.value = '';
});

// Dokument nie ma się przewijać (ekrany przewijają się w środku). Przeglądarka
// na telefonie potrafi go jednak przesunąć sama, np. gdy fokus dostaje pole
// tekstowe – a użytkownik nie ma jak go cofnąć. Wracamy wtedy na miejsce.
function dokumentNaMiejsce() {
  const pole = document.activeElement;
  if (pole && /^(INPUT|TEXTAREA|SELECT)$/.test(pole.tagName)) return; // klawiatura ekranowa w użyciu
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  if (document.body.scrollTop || document.body.scrollLeft) { document.body.scrollTop = 0; document.body.scrollLeft = 0; }
}
window.addEventListener('scroll', dokumentNaMiejsce, { passive: true });
document.body.addEventListener('scroll', dokumentNaMiejsce, { passive: true });
document.addEventListener('focusout', () => setTimeout(dokumentNaMiejsce, 150));

// ======================================================================
// Start
// ======================================================================

async function start() {
  wstawIkony();
  // Język interfejsu (#219): polski bez słownika, inny – słownik i tłumaczenie tego, co widać.
  import('./jezyk.js').then((m) => m.ustawJezyk(m.wybranyJezyk(), { zapamietaj: false })).catch(() => {});
  // Górne paski ekranów poza edytorem i zachęta do instalacji w React (stan w js/pasek.js).
  flushSync(() => {
    for (const w of ['pasek-logowania', 'bok-logowania', 'stopka-logowania', 'pasek-projektow', 'pasek-ustawien', 'pasek-podgladu', 'pasek-edytora']) zamontuj(w, $(`#${w}`), {});
    zamontuj('zacheta-instalacji', $('#wyspa-zachety'), {});
  });
  odswiezPelnyEkran();
  konto.inicjuj();
  zamontuj('logowanie', $('#karta-logowania'), { konto }); // karta logowania w React (stan w js/konto.js)
  // Ustawienia: lista sekcji, „Wygląd i język” i sekcje konta w React (stan w js/konto.js).
  flushSync(() => {
    zamontuj('ustawienia-lista', $('#ustawienia-lista'), { akcje: konto.akcjeUstawien });
    zamontuj('ustawienia-wyglad', $('#ustawienia-wyglad'), { akcje: konto.akcjeUstawien });
    for (const w of ['profil', 'logowanie', 'usun', 'powiadomienia', 'miejsce', 'marka']) zamontuj(`ustawienia-${w}`, $(`#ustawienia-${w}`), { akcje: konto.akcjeUstawien });
  });
  pilnujZamknieciaOkna();

  // Link do udostępnionego podglądu działa bez logowania i bez edytora.
  if (trasa.odczytaj().ekran === 'udostepnione') {
    await pokazUdostepniony(trasa.odczytaj());
    return;
  }
  // Powrót z logowania OpenRouter (#217) – klucz dla czatu AI, adres bez kodu.
  if (/[?&]code=/.test(location.search)) import('./app/czat-ai-logowanie.js').then((m) => m.dokonczLogowanieOpenRouter()).catch(() => {});
  stan.czcionki = zaladujCzcionki();

  if (!chmura.chmuraSkonfigurowana()) {
    pokazEkran('logowanie');
    return;
  }
  // Adres prowadzi prosto do projektu (odświeżona strona edytora): edytor zaczyna się wczytywać od razu,
  // równolegle z logowaniem.
  if (trasa.odczytaj().ekran === 'projekt') doczytajEdytor().catch(() => {});
  // Powrót z linku w e-mailu (potwierdzenie konta, reset hasła, zmiana adresu)
  // odczytujemy, zanim biblioteka Supabase wyczyści adres.
  const powrot = konto.odczytajPowrot();
  try {
    if (powrot.tokenHash) {
      try { await chmura.potwierdzLink(powrot.tokenHash, powrot.typ); } catch (e) {
        powrot.blad = /expired|invalid|otp/i.test(`${e.kod || ''} ${e.message || ''}`)
          ? 'Ten link już wygasł albo został użyty. Poproś o nowy.'
          : chmura.komunikatBledu(e);
      }
    }
    await chmura.naZmianeSesji((uzytkownik, zdarzenie) => {
      if (zdarzenie === 'SIGNED_OUT') {
        if (OKNO === 'konto') { zamknijOkno(); return; } // wylogowanie z ustawień w osobnym oknie
        wylaczNaZywo();
        if (!['logowanie', 'start'].includes(document.body.dataset.ekran)) {
          stan.uzytkownik = null;
          stan.projekt = null;
          konto.ustawTryb('logowanie');
          pokazEkran('logowanie');
        }
      } else if (uzytkownik && stan.uzytkownik && uzytkownik.id === stan.uzytkownik.id) {
        // Odświeżony token albo zmienione dane konta (np. potwierdzony nowy e-mail).
        stan.uzytkownik = uzytkownik;
        odswiezNaglowek();
        if (document.body.dataset.ekran === 'konto') konto.wypelnijUstawienia();
      }
    });
    const uzytkownik = await chmura.biezacyUzytkownik();
    if (kodOpenRouter && uzytkownik) setTimeout(() => import('./app/czat-ai-logowanie.js').then((m) => m.dokonczLogowanieOpenRouter(kodOpenRouter)), 0);
    if (powrot.blad) {
      pokazEkran('logowanie');
      konto.komunikat(powrot.blad);
    } else if ((powrot.typ === 'recovery' || powrot.typ === 'invite') && uzytkownik) {
      stan.uzytkownik = uzytkownik;
      konto.ustawTryb('nowe-haslo');
      pokazEkran('logowanie');
    } else if (uzytkownik) {
      await poZalogowaniu(uzytkownik); // otwiera adres z paska (np. odświeżony projekt)
      if (powrot.typ === 'signup') powiadom(t('aplikacja.kontoPotwierdzoneWitajW'));
      if (powrot.typ === 'email_change') powiadom(t('aplikacja.adresEMailZostal'));
    } else if (pamietaBezKonta() && trasa.odczytaj().ekran !== 'zaproszenie') {
      await wejdzBezKonta(); // program na komputerze: ostatnio praca bez konta
    } else {
      pokazEkran('logowanie');
      // Link z zaproszeniem do projektu: po zalogowaniu albo założeniu konta adres zostaje i pytanie wraca.
      if (trasa.odczytaj().ekran === 'zaproszenie') konto.komunikat(t('aplikacja.maszZaproszenieDoProjektu'), true);
      // #/instrukcja bez konta: podręcznik nad ekranem logowania (#114).
      if (trasa.odczytaj().ekran === 'instrukcja') instrukcja.otworzZAdresu('#/', trasa.odczytaj().cel);
      // #/kontakt bez konta: formularz kontaktowy nad ekranem logowania (#406).
      if (trasa.odczytaj().ekran === 'kontakt') import('./app/kontakt.js').then((m) => m.otworzKontakt({ adresPrzed: '#/' }));
    }
  } catch (e) {
    pokazEkran('logowanie');
    konto.komunikat(t('aplikacja.nieMoznaPolaczycSie', { komunikatBledu: chmura.komunikatBledu(e) }));
  }
}

// ---------- Aplikacja instalowana (PWA) ----------

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // updateViaCache: 'none' – sprawdzanie nowej wersji zawsze pyta serwer (bez pamięci podręcznej HTTP).
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(pilnujNowejWersji).catch((e) => console.warn('Service worker:', e));
}

// Pliki aplikacji przychodzą z pamięci urządzenia (sw.js) – szybki start bez czekania na sieć. Nowa wersja
// po wdrożeniu włącza się sama, bez ręcznego odświeżania (#197, jak w Familiadzie: zawsze aktualna):
// * sprawdzamy ją przy uruchomieniu, przy każdym powrocie do karty/okna, po odzyskaniu sieci i co 10 minut;
// * zawsze od razu, gdy jest internet (zgłoszenie 21.11: „muszę zawsze dostawać świeżą wersję, niezależnie od
//   tego, co mam wczytane”) – także w otwartym projekcie: zmiany zapisują się najpierw, a po przeładowaniu projekt
//   i strona otwierają się z adresu, historia cofania wraca z pamięci. Tylko w trakcie pisania tekstu czeka, aż
//   pisanie się skończy (najwyżej 20 s). Bez internetu zostaje wersja z pamięci urządzenia.
function pilnujNowejWersji(rejestracja) {
  // Pierwsze uruchomienie: service worker dopiero przejmuje stronę (to jeszcze nie nowa wersja) – bez
  // przeładowania; kolejne wersje w tej samej sesji już tak.
  let przejmuje = !navigator.serviceWorker.controller;
  let przeladowano = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (przejmuje) { przejmuje = false; return; }
    if (przeladowano) return;
    przeladowano = true;
    location.reload();
  });
  let czeka = null;
  let wlaczana = false;
  const wlacz = async () => {
    if (!czeka || wlaczana) return;
    wlaczana = true;
    try { await edytorGotowy()?.zapiszTeraz(); } catch { /* zapis i tak trafił do pamięci urządzenia */ }
    czeka.postMessage('wlacz-nowa-wersje');
  };
  const zaproponuj = (sw) => {
    if (!navigator.serviceWorker.controller) return; // pierwsza instalacja – włączy się sama
    czeka = sw;
    if (!stan.projekt) { wlacz(); return; }
    powiadom(t('aplikacja.wczytujeNowaWersjeAplikacji'), false);
    const start = Date.now();
    const kiedyMozna = () => {
      const pisze = window.seriodruk?.edytor?.canvas?.getActiveObject?.()?.isEditing;
      if (!pisze || Date.now() - start > 20000) wlacz(); else setTimeout(kiedyMozna, 1000);
    };
    kiedyMozna();
  };
  if (rejestracja.waiting) zaproponuj(rejestracja.waiting);
  pokazWersje();
  rejestracja.addEventListener('updatefound', () => {
    const nowy = rejestracja.installing;
    nowy?.addEventListener('statechange', () => { if (nowy.state === 'installed') zaproponuj(nowy); });
  });
  let ostatnio = 0;
  const sprawdz = () => {
    if (Date.now() - ostatnio < 30000) return;
    ostatnio = Date.now();
    rejestracja.update().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sprawdz();
    else if (czeka) wlacz(); // karta w tle – dobra chwila na nową wersję
  });
  window.addEventListener('focus', sprawdz);
  window.addEventListener('online', sprawdz);
  setInterval(() => { ostatnio = 0; sprawdz(); }, 2 * 60 * 1000); // otwarta karta – nowa wersja najpóźniej po ok. 2 min (#353)
  // Powrót do listy projektów (projekt zamknięty) – czekająca wersja włącza się od razu.
  setInterval(() => { if (czeka && !stan.projekt) wlacz(); }, 2000);
}

// Numer wersji (wdrożenia) w ustawieniach: z nazwy pamięci kodu service workera (seriodruk-kod-<wersja>).
async function pokazWersje() {
  const el = document.getElementById('wersja-aplikacji');
  if (!el || !('caches' in window)) return;
  try {
    const kod = (await caches.keys()).filter((k) => k.startsWith('seriodruk-kod-')).map((k) => k.slice(14));
    const w = kod.find((x) => x !== 'rozwoj') || kod[0];
    if (w) el.textContent = t('aplikacja.wersjaAplikacji', { x: w === 'rozwoj' ? 'robocza' : w.slice(0, 7) });
  } catch { /* bez pamięci – bez numeru */ }
}

// Aplikacja na komputer (desktop/): pliki .makietka otwarte z systemu przychodzą przez most.
window.makietkaDesktop?.onOtworzPlik?.((p) => {
  plikiDoOtwarcia.push(new File([p.dane], p.nazwa, { type: TYP_MIME_PROJEKTU }));
  if (stan.uzytkownik || stan.bezKonta) otworzOczekujacePliki();
});

if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (params) => {
    for (const uchwyt of params.files || []) plikiDoOtwarcia.push(await uchwyt.getFile());
    if (stan.uzytkownik) otworzOczekujacePliki();
  });
}

// Dostęp z konsoli, dla testów i skryptu zrzutów ekranu. Część edytora dopisuje tu swoje funkcje,
// gdy się wczyta; do tego czasu funkcje edytora same go doczytują.
window.seriodruk = {
  stan, instrukcja, poZalogowaniu, pokazProjekty, doczytajEdytor,
  otworzProjekt: async (...a) => (await czekajNaEdytor()).otworzProjekt(...a),
  przejdzDoStrony: async (i) => (await czekajNaEdytor()).przejdzDoStrony(i),
  zapiszTeraz: async () => edytorGotowy()?.zapiszTeraz(),
};
Object.defineProperty(window.seriodruk, 'edytor', { get: () => edytor, configurable: true });

// Listy rozwijane, wybór koloru i daty, sprawdzanie formularzy (js/kontrolki.js) oraz dymki z podpowiedziami
// (js/dymki.js) rysuje aplikacja, nie system.
wlaczWlasneKontrolki();
wlaczLadowanieObrazow(); // obrazy: migoczące tło w czasie ładowania, bez ikonki „zepsutego obrazu” (#193)
wlaczDymki();
// Okna dialogowe na telefonie i tablecie wyjeżdżają od dołu jako zasłonki z uchwytem (js/zaslonki.js).
wlaczZaslonki();
wlaczPodpowiedzi();
wlaczPalete();
// Rejestr akcji (js/akcje.js): czynności wspólne dla wszystkich ekranów – w menu pod prawym przyciskiem
// (js/menu-kontekstowe.js), w palecie poleceń i w podpowiedziach przycisków z tym samym data-akcja.
zarejestrujAkcjeWiele({
  paleta: { nazwa: () => t('menuKontekstowe.szukajPolecenia'), ikona: 'szukaj', skrot: 'Ctrl+K', wykonaj: () => otworzPalete() },
  instrukcja: { nazwa: () => t('menuKontekstowe.instrukcja'), ikona: 'ksiazka', wykonaj: () => akcje.instrukcja() },
  'pelny-ekran': {
    nazwa: () => (document.fullscreenElement ? t('aplikacja.zamknijPelnyEkran') : t('aplikacja.pelnyEkran')),
    ikona: () => (document.fullscreenElement ? 'zwin-ekran' : 'pelny-ekran'),
    widoczna: () => document.fullscreenEnabled && !iOS() && (!zainstalowana() || Boolean(document.fullscreenElement)),
    wykonaj: () => przelaczPelnyEkran(),
  },
});
wlaczMenuKontekstowe();
wlaczInstalacje();
// Aplikacja na komputer, macOS: pełne menu programu z rejestru akcji (js/menu-programu.js, desktop/src/menu.cjs).
if (!OKNO) wlaczMenuProgramu({ obsluga: akcje, zalogowany: () => Boolean(stan.uzytkownik), bezKonta: () => stan.bezKonta });
// Za małe okno dla edytora: plansza z prośbą o obrót albo większe okno (js/straznik-okna.js).
wlaczStraznikaOkna();
wlaczPrzerwe(); // przerwa techniczna: pasek u góry i konto tylko do odczytu (js/przerwa.js)

// Koniec uruchamiania (#170): ekran startowy znika dopiero, gdy pierwszy ekran jest gotowy (lista projektów
// albo otwarta i narysowana strona) – dwie klatki później, żeby przeglądarka zdążyła go pokazać.
function zakonczStart() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.body.classList.remove('startuje');
    const p = document.querySelector('#ekran-start .ciche');
    if (p) p.textContent = t('aplikacja.wczytywanie');
  }));
}
setTimeout(zakonczStart, 20000); // na wszelki wypadek – nigdy nie zostaje zasłonięta na zawsze

// Błąd startu (np. pliki dwóch wersji w pamięci urządzenia): raz na urządzenie aplikacja sama czyści swoją pamięć kodu
// i wczytuje się od nowa z sieci; jeśli to nie pomoże – komunikat jak dawniej.
const KLUCZ_NAPRAWY = 'seriodruk:naprawa-startu';
async function naprawPamiec() {
  try {
    if (sessionStorage.getItem(KLUCZ_NAPRAWY) || !navigator.onLine || !('caches' in window)) return false;
    sessionStorage.setItem(KLUCZ_NAPRAWY, '1');
    for (const k of await caches.keys()) if (k.startsWith('seriodruk-')) await caches.delete(k);
    for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister();
    location.reload();
    return true;
  } catch { return false; }
}
start().then(() => { try { sessionStorage.removeItem(KLUCZ_NAPRAWY); } catch { /* bez pamięci sesji */ } }).catch(async (e) => {
  console.error(e);
  if (await naprawPamiec()) return;
  pokazEkran('logowanie');
  konto.komunikat(t('aplikacja.bladStartu', { message: e.message }));
}).finally(zakonczStart);
