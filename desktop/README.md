# Makietka na komputer

Aplikacja Makietki na Windows, macOS i Linux (Electron). W środku ta sama aplikacja co na stronie, z plików w paczce
programu (`app://makietka/`): działa bez sieci, startuje bez pobierania kodu, nie używa service workera.
Plan: [Makietka · aplikacja desktopowa i wydawanie](https://claude.ai/artifact/HFq8SodGKcVxjnGDj8BwhK).

## Polecenia (w katalogu `desktop/`)

| Polecenie | Co robi |
|---|---|
| `npm install` | Electron i electron-builder. Smoke potrzebuje też `npm install` w katalogu głównym (Playwright, atrapa bazy) |
| `npm run przygotuj [-- stabilny]` | Kopiuje pliki strony (lista z `scripts/buduj-strone.sh`) do `web/` i zapisuje kanał w `kanal.json` |
| `npm start` | Przygotowuje paczkę i uruchamia program z kodu (kanał test) |
| `npm test` | Testy jednostkowe: protokół, kanały, instalatory, pliki projektu, okno błędu startu |
| `npm run smoke` | Smoke Electrona (Playwright) na atrapie bazy z `tests/pomoc.cjs`. Na Linuksie bez ekranu: `xvfb-run -a npm run smoke` |
| `npm run paczka -- --dir` | Spakowany program bez instalatora w `release/`. `node scripts/sciezka-paczki.cjs` podaje ścieżkę, a `MAKIETKA_SCIEZKA_PACZKI=<ścieżka> npm run smoke` sprawdza go tym samym smoke |
| `npm run paczka` | Instalatory bieżącego systemu: NSIS (Windows x64, arm64), DMG i ZIP (macOS x64, arm64), AppImage i deb (Linux x64) |

CI: workflow „Aplikacja na komputer” (`.github/workflows/desktop.yml`) na Ubuntu, Windows i macOS przy zmianach
w `desktop/` i plikach, z których korzysta most. Niczego nie publikuje.

Instalatory testowe: workflow „Aplikacja na komputer · instalatory testowe” (`.github/workflows/desktop-instalatory.yml`)
buduje kanał Test na trzech systemach i zostawia je jako artefakty na 14 dni (z sumami SHA-256). Uruchomienie ręczne
po scaleniu z main albo commit na gałęzi roboczej z „[instalatory]” w opisie. W publicznym repo artefakty może pobrać
każdy zalogowany w GitHubie, więc nie ma w nich sekretów; serwer testowy chroni Access.

## Kanały

| | Test | Stabilny |
|---|---|---|
| Nazwa | Makietka Test | Makietka |
| Identyfikator | `app.makietka.desktop.test` | `app.makietka.desktop` |
| Serwer | `test.makietka.app`, `api-test.makietka.app` | `makietka.app`, `api.makietka.app` |

Kanał wybiera `MAKIETKA_KANAL` przy `przygotuj` i `paczka` (domyślnie `test`). Program podaje go aplikacji w moście
(`window.makietkaDesktop.kanal`), a `js/marka.js` wybiera po nim adres API i adres strony dla linków
(`adresStrony()`, `zrodloStrony()`: zaproszenia, podgląd, powrót z e-maila prowadzą do strony kanału, nie do `app://`).
Kanały instalują się obok siebie i mają osobne katalogi danych.

## Bezpieczeństwo okna

`contextIsolation`, `sandbox`, bez `nodeIntegration` i `<webview>`. Nawigacja tylko w `app://makietka/`; adresy
`https:` i `mailto:` otwiera przeglądarka systemowa. Nowe okna tylko dla adresów aplikacji (np. plik do druku z `blob:`).
Uprawnienia: schowek, pełny ekran i powiadomienia, tylko dla aplikacji. Protokół odrzuca wyjście poza katalog
aplikacji, ukośnik wsteczny i znak NUL.

Most (`src/preload.cjs`, `window.makietkaDesktop`, zamrożony): `kanal`, `wersja`, `platforma`, `ustawMotywOkna(ciemny)`, `onOtworzPlik(słuchacz)`.

## Pasek okna

Pasek aplikacji (`.pasek-aplikacji`) jest paskiem tytułu okna; natywne są tylko przyciski okna. Głowa `index.html`
ustawia `data-desktop` (platforma) na `<html>`, a `css/style/urzadzenia.css` robi z paska obszar przeciągania okna
(przyciski i pola – bez przeciągania). macOS: przyciski w lewym rogu (`trafficLightPosition`); Windows i Linux:
nakładka systemowa z prawej (`titleBarOverlay`, odstęp z `env(titlebar-area-*)`). `js/motyw.js` zgłasza motyw przez
`ustawMotywOkna(ciemny)`, a proces główny zmienia barwy tła okna i nakładki.

Miejsce na przyciski okna mówią dwie zmienne CSS wspólne dla wszystkich pasków (logowanie, projekty, Ustawienia,
edytor, podgląd, Instrukcja, osobne okna): `--okno-lewo` (macOS, 84 px) i `--okno-prawo` (Windows i Linux, z
`env(titlebar-area-*)`). Powłoka ustawia kółka macOS pionowo na środku paska (`--pasek`, 56 px – środek 28 px), żeby
logo, tytuł i przyciski stały z nimi w jednej linii. W osobnym oknie (`data-okno`) Instrukcja i Kontakt nie mają
własnego „Wróć”/✕ – zamyka się je natywnie. Test: `tests/desktop-pasek-okna.test.cjs` (macOS i Windows udawane
atrybutem `data-desktop` i zmienną `--okno-prawo`).

## Pliki projektu z systemu

Skojarzenie `.makietka` w instalatorach. Plik otwarty podwójnym kliknięciem, z argumentów (Windows, Linux, drugie
uruchomienie) albo `open-file` (macOS) proces główny czyta i przekazuje oknu, gdy to zgłosi gotowość. Aplikacja
dokłada go do `plikiDoOtwarcia` (jak `launchQueue` w zainstalowanej stronie) i wczytuje po zalogowaniu.

## Logowanie do dostawcy AI

Czat AI z własnym kluczem łączy się z dostawcą prosto z aplikacji, jak w przeglądarce. Logowanie przez OpenRouter
(`js/app/czat-ai-logowanie.js`) wraca na stronę kanału (`adresStrony()`). Program otwiera stronę dostawcy w osobnym
oknie bez mostu, w osobnej sesji w pamięci (`src/logowanie-ai.cjs`), przechwytuje powrót z `?code=…`, zamyka okno
i wczytuje w głównym oknie `app://makietka/index.html?code=…` – dalej jak w przeglądarce.

## Testy w izolacji

Tylko poza kanałem stabilnym spakowanego programu: `MAKIETKA_DANE` (katalog danych) i `MAKIETKA_TEST_PODMIANY`
(katalog plików, które zastępują pliki aplikacji, np. `js/konfiguracja.js` z atrapą bazy).

## Osobne okna

Ustawienia konta, Instrukcja, Kontakt i Polityka prywatności otwierają się w osobnych oknach systemu z natywnym
zamykaniem (`src/okna.cjs`, po jednym oknie na okienko). Okno ładuje tę samą aplikację z `?okno=<nazwa>`; strona
(`js/okno-osobne.js`) pokazuje wtedy tylko to okienko, bez własnych przycisków „Zamknij” i „Projekty”, a gdy okienko
się kończy (zamknięta instrukcja, wysłany formularz, wylogowanie, adres spoza okienka), zamyka okno. Zamknięcie okna
głównego zamyka też okienka. W przeglądarce nic się nie zmienia.

## Menu macOS

Pełne menu systemu (`src/menu.cjs`: Plik, Edycja, Wstaw, Obiekt, Tekst, Widok, Okno, Pomoc) z rejestru akcji
aplikacji (`js/akcje.js`). Aplikacja (`js/menu-programu.js`) wysyła stan pozycji: nazwę w bieżącym języku, skrót z
tabeli skrótów, dostępność i znaczek przełącznika; kliknięcie wykonuje tę samą czynność co przycisk. Skróty z rejestru
menu tylko pokazuje, obsługuje je aplikacja. Menu bez czynności (np. Wstaw poza edytorem) znika. Nowa czynność
w rejestrze trafia do menu po dopisaniu jej id do układu w `src/menu.cjs`.

## Projekty lokalne

Decyzja z 2026-12-27: projekty lokalne działają bez logowania i bez limitu; po włączeniu synchronizacji przechodzą
na konto razem z obrazami i liczą się do limitu; projekt z konta można zostawić tylko na komputerze.

- Ekran logowania ma „Pracuj bez konta na tym komputerze” (`js/app/logowanie.js`, `wejdzBezKonta`); wybór jest
  zapamiętany do zalogowania albo „Przejdź do logowania”.
- Projekty lokalne leżą w danych programu pod właścicielem `lokalny` ze znacznikiem `tylkoLokalnie`
  (`js/app/kontekst.js`: `zKontem`, `wlascicielProjektu`); zapis (`js/app/zapis.js`) nie wysyła ich na konto.
- Po zalogowaniu lista pokazuje je obok projektów konta z ikoną komputera. Menu karty: „Synchronizuj z kontem”
  (sprawdza limit, wysyła obrazy i projekt) albo przy projekcie konta „Tylko na tym komputerze” (najpierw sprawdza,
  że każdy plik jest na dysku, potem usuwa projekt z konta).
- W projekcie lokalnym nie ma linków podglądu, współpracy ani komentarzy (wymagają konta).

## Dalsze kroki

Plan: https://claude.ai/artifact/HFq8SodGKcVxjnGDj8BwhK (zatwierdzony 2026-12-27). Kolejność:

1. **Instalatory testowe na Maca** – workflow `desktop-instalatory.yml` (macOS bez płatnego podpisu: przy pierwszym
   uruchomieniu prawy przycisk → Otwórz).
2. **Aktualizacje i wydanie** – manifest podpisany Ed25519 (`UPDATE_SIGNING_KEY_TEST` w repo serwera,
   `UPDATE_SIGNING_KEY` w środowisku z zatwierdzeniem), manifesty na R2 `pobierz.makietka.app`, instalatory w szkicu
   GitHub Release, minimalna wersja programu w `version.json`. Pierwsze publiczne wydanie – po zapowiedzi Andrzejowi.
3. **Projekty lokalne jako pliki** – folder na dysku zamiast danych programu, „Pokaż w Finderze/Eksploratorze”,
   zapis wprost do pliku `.makietka`.
4. **Dodatki programu** – czcionki systemu, folder obrazów, powiadomienia systemowe, okna plików przy imporcie
   i eksporcie, zadania AI w tle (najmniej pilne; zwykły czat AI już działa).
5. **Płatne podpisy** Apple i Windows – później, jeśli Andrzej zdecyduje.
6. Menu macOS uzupełniać przy każdej nowej czynności w rejestrze akcji (id do układu w `src/menu.cjs`).

## Jeszcze nie ma

Aktualizacje (manifest podpisany Ed25519, klucze `UPDATE_SIGNING_KEY_TEST` i `UPDATE_SIGNING_KEY`), workflow wydania,
minimalna wersja z `version.json`, projekty lokalne jako pliki w wybranym folderze na dysku (dziś w danych programu).
