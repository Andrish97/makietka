# Mapa ekranów, adresów i przejść

Jedno miejsce, w którym widać, jakie ekrany ma Makietka, pod jakim adresem każdy się otwiera i dokąd prowadzą
przejścia oraz przekierowania. Adresy to część po znaku `#` (aplikacja jest statyczna, jedna strona `index.html`).

Źródłem jest kod: tabela w `js/app/mapa-ekranow.js` (`EKRANY`, `ADRESY`, `PRZEJSCIA`). Z niej aplikacja czyta
adres (`trasa.odczytaj` w `js/app/kontekst.js`) i na niej przechodzi na adres (`trasa.idz('<wpis>', { … })`), a obsługę
każdego rodzaju adresu ma `js/app/trasy.js` (`przejdzDoTrasy`). Tabele ekranów i adresów oraz diagram przejść niżej
są z niej wygenerowane: po zmianie tabeli `node scripts/mapa-ekranow-buduj.cjs`. Nowy adres dopisuje się do tabeli,
nie do `trasa.odczytaj`.

Test `tests/mapa-ekranow.test.cjs` pilnuje zgodności: dokument jest aktualny, każdy ekran z `index.html` jest w tabeli,
każdy adres składany w kodzie (`#/…`) pasuje do wpisu, każda sekcja ustawień konta i zakładka panelu jest w spisie.

<!-- mapa-ekranow:start -->

<!-- WYGENEROWANE z js/app/mapa-ekranow.js przez scripts/mapa-ekranow-buduj.cjs – nie edytuj ręcznie. -->

## Ekrany

Ekran to element `#ekran-…` w `index.html`; naraz widać jeden (`body[data-ekran]`).

| Ekran | Element | `data-ekran` | Co pokazuje |
|---|---|---|---|
| Start | `#ekran-start` | `start` | Ekran ładowania, zanim pierwszy ekran jest gotowy |
| Logowanie | `#ekran-logowania` | `logowanie` | Logowanie, zakładanie konta, reset hasła, nowe hasło |
| Projekty | `#ekran-projektow` | `projekty` | Lista projektów (własne i udostępnione), nowy projekt, import |
| Edytor | `#ekran-edytora` | `edytor` | Strona albo wzorzec projektu, lista stron, właściwości i warstwy |
| Podgląd | `#ekran-podgladu` | `podglad` | Cały projekt bez edycji, prezentacja; też podgląd z linku |
| Ustawienia | `#ekran-konta` | `konto` | Lista sekcji ustawień i jedna sekcja; bez konta sam „Wygląd i język” (bez zmiany adresu) |
| Panel administratora | `#ekran-admin` | `admin` | Tylko dla kont administratora (plan: osobny adres z logowaniem przez Cloudflare Access) |

## Adresy

Kolumna „Wpis” to nazwa w tabeli `ADRESY` – kod przechodzi na adres przez `trasa.idz('<wpis>', { … })`.

| Adres | Wpis | Ekran | Okno nad ekranem | Bez logowania | Opis |
|---|---|---|---|---|---|
| `#/projekty` | `projekty` | Projekty |  | → Logowanie, po zalogowaniu wraca | Lista projektów; pusty i nieznany adres też tu prowadzi |
| `#/p/<id>` | `projekt` | Edytor |  | → Logowanie, po zalogowaniu wraca | Projekt: pierwsza strona albo ostatnio otwarta |
| `#/p/<id>/s/<strona>` | `projektStrona` | Edytor |  | → Logowanie, po zalogowaniu wraca | Ta strona projektu |
| `#/p/<id>/w/<wzorzec>` | `projektWzorzec` | Edytor |  | → Logowanie, po zalogowaniu wraca | Edycja wzorca |
| `#/p/<id>/podglad` | `projektPodglad` | Podgląd |  | → Logowanie, po zalogowaniu wraca | Podgląd bez edycji; rola „może oglądać” zawsze trafia tutaj |
| `#/p/<id>/obrazy` | `projektObrazy` | Edytor | Obrazy projektu; adres wraca do `#/p/<id>` | → Logowanie, po zalogowaniu wraca | Link od AI do wgrania zdjęć albo ZIP |
| `#/p/<id>/asystent` | `projektAsystent` | Edytor | Asystent AI („kopiuj i wklej”); adres wraca do `#/p/<id>` | → Logowanie, po zalogowaniu wraca | Asystent AI bez klucza: rozmowa przez schowek |
| `#/p/<id>/k/<komentarz>` | `projektKomentarz` | Edytor | Komentarze na wątku; adres wraca do `#/p/<id>` | → Logowanie, po zalogowaniu wraca | Link z powiadomienia o komentarzu |
| `#/p/<id>/eksport/<eksport>` | `projektEksport` | Edytor |  | → Logowanie, po zalogowaniu wraca | Eksport PDF/PNG zlecony przez AI, gdy aplikacja była zamknięta (plik robi się w tle) |
| `#/konto` | `konto` | Ustawienia |  | → Logowanie, po zalogowaniu wraca | Ustawienia konta – lista sekcji |
| `#/konto/<sekcja>` | `kontoSekcja` | Ustawienia |  | → Logowanie, po zalogowaniu wraca | Ustawienia konta – jedna sekcja |
| `#/admin` | `admin` | Panel administratora |  | → Logowanie; konto bez uprawnień → Projekty | Panel administratora, zakładka „skrzynka” |
| `#/admin/<zakladka>` | `adminZakladka` | Panel administratora |  | → Logowanie; konto bez uprawnień → Projekty | Panel administratora, wybrana zakładka |
| `#/instrukcja` albo `#/docs` | `instrukcja` | bieżący | Instrukcja | Tak | Instrukcja nad bieżącym ekranem (bez konta nad logowaniem) |
| `#/instrukcja/<cel>` albo `#/docs/<cel>` | `instrukcjaRozdzial` | bieżący | Instrukcja | Tak | Instrukcja otwarta od razu na rozdziale |
| `#/kontakt` albo `#/contact` | `kontakt` | bieżący | Kontakt | Tak | Formularz kontaktowy nad bieżącym ekranem |
| `#/zaproszenie/<kod>` | `zaproszenie` | Projekty | Przyjąć zaproszenie? | → Logowanie, po zalogowaniu wraca | Zaproszenie do wspólnego projektu |
| `#/polacz-ai/<id>` | `polaczAi` | Projekty | Zgoda na łącznik AI | → Logowanie, po zalogowaniu wraca | Aplikacja AI prosi o dostęp (logowanie łącznika) |
| `#/u/<konto>/<projekt>/<kod>` | `udostepnione` | Podgląd |  | Tak | Podgląd udostępniony linkiem, bez edytora |
| `/<6 znaków>` (bez `#`) | – | Podgląd |  | Tak | Krótki link podglądu; serwer oddaje `index.html` |

Adres, który nie pasuje do żadnego wpisu (także pusty `#/`), otwiera listę projektów.

## Przejścia

```mermaid
flowchart LR
  start["Start"]
  logowanie["Logowanie"]
  projekty["Projekty"]
  edytor["Edytor"]
  podglad["Podgląd"]
  konto["Ustawienia"]
  admin["Panel administratora"]
  wszedzie(("Każdy ekran"))
  start -->|"brak sesji"| logowanie
  start -->|"sesja (albo adres z paska)"| projekty
  logowanie -->|"zalogowano (albo adres z paska)"| projekty
  projekty -->|"karta projektu · #/p/id"| edytor
  projekty -->|"menu konta → Ustawienia · #/konto"| konto
  projekty -->|"menu konta → Panel administratora · #/admin"| admin
  edytor -->|"Podgląd (Shift+W) · #/p/id/podglad"| podglad
  podglad -->|"Esc, Wróć · #/p/id"| edytor
  edytor -->|"Projekty (zapis przed wyjściem) · #/projekty"| projekty
  edytor -->|"menu konta → Ustawienia · #/konto"| konto
  logowanie -->|"Ustawienia (bez konta: Wygląd i język, adres bez zmian)"| konto
  podglad -->|"Ustawienia w podglądzie z linku (bez konta, adres bez zmian)"| konto
  konto -->|"Wróć (otwarte z listy projektów)"| projekty
  konto -->|"Wróć (otwarte z projektu)"| edytor
  konto -->|"Wróć (bez konta, z logowania)"| logowanie
  konto -->|"Wróć (bez konta, z podglądu z linku)"| podglad
  admin -->|"Wstecz"| projekty
  wszedzie -->|"Wyloguj, koniec sesji"| logowanie
```

<!-- mapa-ekranow:koniec -->

### Sekcje ustawień konta (`#/konto/<sekcja>`)

`profil`, `logowanie` (też z celem `haslo`), `wyglad`, `powiadomienia`, `ai`, `marka`, `miejsce`, `usun`.

### Zakładki panelu administratora (`#/admin/<zakładka>`)

`skrzynka`, `poczta`, `statystyki`, `zapisy`.

## Historia przeglądarki

Przejście zmieniające ekran dodaje wpis do historii przeglądarki (działa „Wstecz”); zmiana strony w projekcie
tylko podmienia adres.

## Przekierowania

| Skąd | Dokąd | Kiedy |
|---|---|---|
| Dowolny adres wymagający konta | Logowanie (adres zostaje w pasku) | Brak sesji; po zalogowaniu adres otwiera się sam |
| `#/p/<projekt>` | `#/projekty` + komunikat | Projektu nie ma albo nie da się go wczytać |
| `#/p/<projekt>` (rola „może oglądać”) | Podgląd | Współpraca tylko do odczytu |
| `#/p/<projekt>/obrazy`, `/asystent`, `/k/<wątek>` | `#/p/<projekt>` (bez nowego wpisu historii) | Po otwarciu okna – odświeżenie nie otwiera go drugi raz |
| `#/admin…` | `#/projekty` | Konto bez uprawnień administratora |
| `#/docs`, `#/contact` | jak `#/instrukcja`, `#/kontakt` | Angielskie nazwy adresów |
| Powrót z logowania OpenRouter (`?code=…`) | `#/konto/ai` | Klucz AI zapisany po zalogowaniu |
| Link z e-maila: reset hasła, zaproszenie do konta | Logowanie – formularz nowego hasła | |
| Link z e-maila: potwierdzenie konta, zmiana adresu | Adres z paska + komunikat | |
| Link z e-maila z błędem (wygasły) | Logowanie + komunikat | |

## Okna nad ekranami

Okna (`<dialog>`) nie zmieniają adresu, chyba że wyżej napisano inaczej (instrukcja, kontakt, obrazy, asystent,
komentarze). Otwierają się z przycisków, z palety poleceń (Ctrl+K) i z menu pod prawym przyciskiem.
