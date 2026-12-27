// Mapa ekranów i adresów: jedna tabela, z której aplikacja czyta adres (trasa.odczytaj w js/app/kontekst.js)
// i składa adres (adresEkranu). Z tej samej tabeli powstaje część dokumentu docs/MAPA-EKRANOW.md
// (node scripts/mapa-ekranow-buduj.cjs), a test tests/mapa-ekranow.test.cjs pilnuje zgodności kodu,
// tabeli i dokumentu. Nowy adres dopisuje się tutaj, nie w trasa.odczytaj.
//
// Moduł nie importuje niczego – czyta go też Node (skrypt i testy).
//
// EKRANY – ekrany aplikacji (element #ekran-… w index.html, body[data-ekran]).
//
// ADRESY – adresy po znaku #. Pola wpisu:
//   wzor        części adresu: słowo dosłownie albo :nazwa – parametr, który trafia do wyniku pod tą nazwą
//   aliasy      inne pierwsze słowo, które znaczy to samo (np. angielskie #/docs)
//   ekran       pole „ekran” wyniku trasa.odczytaj (rodzaj obsługi w js/app/trasy.js)
//   pokazuje    id ekranu z EKRANY, który widać po wejściu
//   okno        okno otwierane nad ekranem (opis)
//   flagi       stałe pola wyniku dla tego adresu
//   dostep      „publiczny” – bez logowania; „konto” – bez sesji Logowanie, adres zostaje i otwiera się po zalogowaniu;
//               „administrator” – jak konto, a konto bez uprawnień trafia na listę projektów
//   wraca       po otwarciu okna adres wraca do tego wpisu bez nowego wpisu historii (odświeżenie nie otwiera okna znowu)
//   opis        co robi adres (do dokumentu)
//
// Dopasowanie: wygrywa pierwszy wpis z najdłuższym wzorem, którego wszystkie części pasują (parametry niepuste);
// nadmiarowe części adresu są pomijane. Adres, który nie pasuje do niczego, to lista projektów.

export const EKRANY = {
  start: { element: 'ekran-start', nazwa: 'Start', opis: 'Ekran ładowania, zanim pierwszy ekran jest gotowy' },
  logowanie: { element: 'ekran-logowania', nazwa: 'Logowanie', opis: 'Logowanie, zakładanie konta, reset hasła, nowe hasło' },
  projekty: { element: 'ekran-projektow', nazwa: 'Projekty', opis: 'Lista projektów (własne i udostępnione), nowy projekt, import' },
  edytor: { element: 'ekran-edytora', nazwa: 'Edytor', opis: 'Strona albo wzorzec projektu, lista stron, właściwości i warstwy' },
  podglad: { element: 'ekran-podgladu', nazwa: 'Podgląd', opis: 'Cały projekt bez edycji, prezentacja; też podgląd z linku' },
  konto: { element: 'ekran-konta', nazwa: 'Ustawienia', opis: 'Lista sekcji ustawień i jedna sekcja; bez konta sam „Wygląd i język” (bez zmiany adresu)' },
  admin: { element: 'ekran-admin', nazwa: 'Panel administratora', opis: 'Tylko dla kont administratora (plan: osobny adres z logowaniem przez Cloudflare Access)' },
};

const PROJEKT = { strona: null, wzorzec: null, podglad: false, obrazy: false, asystent: false, komentarz: null, eksport: null };

export const ADRESY = {
  projekty: { wzor: ['projekty'], ekran: 'projekty', pokazuje: 'projekty', dostep: 'konto', opis: 'Lista projektów; pusty i nieznany adres też tu prowadzi' },
  projekt: { wzor: ['p', ':id'], ekran: 'projekt', flagi: PROJEKT, pokazuje: 'edytor', dostep: 'konto', opis: 'Projekt: pierwsza strona albo ostatnio otwarta' },
  projektStrona: { wzor: ['p', ':id', 's', ':strona'], ekran: 'projekt', flagi: PROJEKT, pokazuje: 'edytor', dostep: 'konto', opis: 'Ta strona projektu' },
  projektWzorzec: { wzor: ['p', ':id', 'w', ':wzorzec'], ekran: 'projekt', flagi: PROJEKT, pokazuje: 'edytor', dostep: 'konto', opis: 'Edycja wzorca' },
  projektPodglad: { wzor: ['p', ':id', 'podglad'], ekran: 'projekt', flagi: { ...PROJEKT, podglad: true }, pokazuje: 'podglad', dostep: 'konto', opis: 'Podgląd bez edycji; rola „może oglądać” zawsze trafia tutaj' },
  projektObrazy: { wzor: ['p', ':id', 'obrazy'], ekran: 'projekt', flagi: { ...PROJEKT, obrazy: true }, pokazuje: 'edytor', okno: 'Obrazy projektu', wraca: 'projekt', dostep: 'konto', opis: 'Link od AI do wgrania zdjęć albo ZIP' },
  projektAsystent: { wzor: ['p', ':id', 'asystent'], ekran: 'projekt', flagi: { ...PROJEKT, asystent: true }, pokazuje: 'edytor', okno: 'Asystent AI („kopiuj i wklej”)', wraca: 'projekt', dostep: 'konto', opis: 'Asystent AI bez klucza: rozmowa przez schowek' },
  projektKomentarz: { wzor: ['p', ':id', 'k', ':komentarz'], ekran: 'projekt', flagi: PROJEKT, pokazuje: 'edytor', okno: 'Komentarze na wątku', wraca: 'projekt', dostep: 'konto', opis: 'Link z powiadomienia o komentarzu' },
  projektEksport: { wzor: ['p', ':id', 'eksport', ':eksport'], ekran: 'projekt', flagi: PROJEKT, pokazuje: 'edytor', dostep: 'konto', opis: 'Eksport PDF/PNG zlecony przez AI, gdy aplikacja była zamknięta (plik robi się w tle)' },
  konto: { wzor: ['konto'], ekran: 'konto', flagi: { sekcja: null }, pokazuje: 'konto', dostep: 'konto', opis: 'Ustawienia konta – lista sekcji' },
  kontoSekcja: { wzor: ['konto', ':sekcja'], ekran: 'konto', pokazuje: 'konto', dostep: 'konto', opis: 'Ustawienia konta – jedna sekcja' },
  admin: { wzor: ['admin'], ekran: 'admin', flagi: { zakladka: 'skrzynka' }, pokazuje: 'admin', dostep: 'administrator', opis: 'Panel administratora, zakładka „skrzynka”' },
  adminZakladka: { wzor: ['admin', ':zakladka'], ekran: 'admin', pokazuje: 'admin', dostep: 'administrator', opis: 'Panel administratora, wybrana zakładka' },
  instrukcja: { wzor: ['instrukcja'], aliasy: ['docs'], ekran: 'instrukcja', flagi: { cel: null }, okno: 'Instrukcja', dostep: 'publiczny', opis: 'Instrukcja nad bieżącym ekranem (bez konta nad logowaniem)' },
  instrukcjaRozdzial: { wzor: ['instrukcja', ':cel'], aliasy: ['docs'], ekran: 'instrukcja', okno: 'Instrukcja', dostep: 'publiczny', opis: 'Instrukcja otwarta od razu na rozdziale' },
  kontakt: { wzor: ['kontakt'], aliasy: ['contact'], ekran: 'kontakt', okno: 'Kontakt', dostep: 'publiczny', opis: 'Formularz kontaktowy nad bieżącym ekranem' },
  zaproszenie: { wzor: ['zaproszenie', ':kod'], ekran: 'zaproszenie', pokazuje: 'projekty', okno: 'Przyjąć zaproszenie?', dostep: 'konto', opis: 'Zaproszenie do wspólnego projektu' },
  polaczAi: { wzor: ['polacz-ai', ':id'], ekran: 'polacz-ai', pokazuje: 'projekty', okno: 'Zgoda na łącznik AI', dostep: 'konto', opis: 'Aplikacja AI prosi o dostęp (logowanie łącznika)' },
  udostepnione: { wzor: ['u', ':konto', ':projekt', ':kod'], ekran: 'udostepnione', pokazuje: 'podglad', dostep: 'publiczny', opis: 'Podgląd udostępniony linkiem, bez edytora' },
};

// Krótki link podglądu: makietka.app/<6 znaków>, bez # (serwer oddaje index.html przez 404.html).
export const KROTKI_LINK = { wzor: /^[a-hj-km-np-z2-9]{6}$/, ekran: 'udostepnione', pokazuje: 'podglad', dostep: 'publiczny', opis: 'Krótki link podglądu' };

// Przejścia między ekranami (do diagramu w dokumencie). przez – przycisk albo zdarzenie.
export const PRZEJSCIA = [
  { z: 'start', do: 'logowanie', przez: 'brak sesji' },
  { z: 'start', do: 'projekty', przez: 'sesja (albo adres z paska)' },
  { z: 'logowanie', do: 'projekty', przez: 'zalogowano (albo adres z paska)' },
  { z: 'projekty', do: 'edytor', przez: 'karta projektu', adres: 'projekt' },
  { z: 'projekty', do: 'konto', przez: 'menu konta → Ustawienia', adres: 'konto' },
  { z: 'projekty', do: 'admin', przez: 'menu konta → Panel administratora', adres: 'admin' },
  { z: 'edytor', do: 'podglad', przez: 'Podgląd (Shift+W)', adres: 'projektPodglad' },
  { z: 'podglad', do: 'edytor', przez: 'Esc, Wróć', adres: 'projekt' },
  { z: 'edytor', do: 'projekty', przez: 'Projekty (zapis przed wyjściem)', adres: 'projekty' },
  { z: 'edytor', do: 'konto', przez: 'menu konta → Ustawienia', adres: 'konto' },
  { z: 'logowanie', do: 'konto', przez: 'Ustawienia (bez konta: Wygląd i język, adres bez zmian)' },
  { z: 'podglad', do: 'konto', przez: 'Ustawienia w podglądzie z linku (bez konta, adres bez zmian)' },
  { z: 'konto', do: 'projekty', przez: 'Wróć (otwarte z listy projektów)' },
  { z: 'konto', do: 'edytor', przez: 'Wróć (otwarte z projektu)' },
  { z: 'konto', do: 'logowanie', przez: 'Wróć (bez konta, z logowania)' },
  { z: 'konto', do: 'podglad', przez: 'Wróć (bez konta, z podglądu z linku)' },
  { z: 'admin', do: 'projekty', przez: 'Wstecz' },
  { z: '*', do: 'logowanie', przez: 'Wyloguj, koniec sesji' },
];

const DLUGOSC = Object.entries(ADRESY).sort(([, a], [, b]) => b.wzor.length - a.wzor.length);

// Część adresu po # → { ekran, …parametry, …flagi }. Kształt wyniku czyta js/app/trasy.js.
export function odczytajAdres(hash = '', pathname = '/') {
  const reszta = String(hash).replace(/^#\/?/, '');
  const czesci = reszta.split('/').map((c) => { try { return decodeURIComponent(c); } catch { return c; } });
  if (!reszta) {
    const krotki = /\/([^/]*)\/?$/.exec(pathname)?.[1] || '';
    if (KROTKI_LINK.wzor.test(krotki)) return { ekran: KROTKI_LINK.ekran, krotki };
  }
  for (const [, wpis] of DLUGOSC) {
    const params = dopasuj(wpis, czesci);
    if (params) return { ekran: wpis.ekran, ...(wpis.flagi || {}), ...params };
  }
  return { ekran: 'projekty' };
}

function dopasuj(wpis, czesci) {
  if (czesci.length < wpis.wzor.length) return null;
  const params = {};
  for (let i = 0; i < wpis.wzor.length; i += 1) {
    const w = wpis.wzor[i];
    const c = czesci[i];
    if (w.startsWith(':')) { if (!c) return null; params[w.slice(1)] = c; } else if (c !== w && !(i === 0 && wpis.aliasy?.includes(c))) return null;
  }
  return params;
}

// Id wpisu z ADRESY + parametry → ścieżka dla trasa.ustaw (bez „#/”).
export function adresEkranu(id, params = {}) {
  const wpis = ADRESY[id];
  if (!wpis) throw new Error(`Nieznany adres: ${id}`);
  return wpis.wzor.map((w) => {
    if (!w.startsWith(':')) return w;
    const v = params[w.slice(1)];
    if (v == null || v === '') throw new Error(`Adres ${id}: brak „${w.slice(1)}”`);
    return encodeURIComponent(v);
  }).join('/');
}

// Który wpis pasuje do adresu (do testów i dokumentu).
export function wpisAdresu(hash) {
  const czesci = String(hash).replace(/^#\/?/, '').split('/');
  return DLUGOSC.find(([, w]) => dopasuj(w, czesci))?.[0] || null;
}
