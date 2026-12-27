# Mapa ekranów, adresów i przejść

Jedno miejsce, w którym widać, jakie ekrany ma Makietka, pod jakim adresem każdy się otwiera i dokąd prowadzą
przejścia oraz przekierowania. Adresy to część po znaku `#` (aplikacja jest statyczna, jedna strona `index.html`).

Źródła w kodzie: `js/app/kontekst.js` (`trasa.odczytaj`, `trasa.ustaw`), `js/app/trasy.js` (`przejdzDoTrasy`),
`js/aplikacja.js` (start, logowanie, powroty z e-maili), `pokazEkran()` (atrybut `data-ekran` na `<body>`).
Test `tests/mapa-ekranow.test.cjs` pilnuje, żeby ten spis nie rozjechał się z kodem: każdy ekran z `index.html`,
każdy rodzaj adresu z `trasa.odczytaj`, każda sekcja ustawień konta i każda zakładka panelu administratora
musi tu być.

## Ekrany

Ekran to element `#ekran-…` w `index.html`; naraz widać jeden (`body[data-ekran]`).

| Ekran | Element | `data-ekran` | Co pokazuje |
|---|---|---|---|
| Start | `#ekran-start` | `start` | Ekran ładowania, zanim pierwszy ekran jest gotowy |
| Logowanie | `#ekran-logowania` | `logowanie` | Logowanie, zakładanie konta, reset hasła, nowe hasło |
| Projekty | `#ekran-projektow` | `projekty` | Lista projektów (własne i udostępnione), nowy projekt, import |
| Edytor | `#ekran-edytora` | `edytor` | Strona albo wzorzec projektu, lista stron, właściwości i warstwy |
| Podgląd | `#ekran-podgladu` | `podglad` | Cały projekt bez edycji, prezentacja; też podgląd z linku |
| Ustawienia konta | `#ekran-konta` | `konto` | Lista sekcji ustawień i jedna sekcja |
| Panel administratora | `#ekran-admin` | `admin` | Tylko dla kont administratora (plan: osobny adres z logowaniem przez Cloudflare Access) |

## Adresy

| Adres | Ekran | Bez logowania | Uwagi |
|---|---|---|---|
| `#/` albo `#/projekty` | Projekty | → Logowanie | Każdy nieznany adres też prowadzi tutaj |
| `#/p/<projekt>` | Edytor | → Logowanie, po zalogowaniu wraca | Pierwsza strona albo ostatnio otwarta |
| `#/p/<projekt>/s/<strona>` | Edytor | jw. | Ta strona projektu |
| `#/p/<projekt>/w/<wzorzec>` | Edytor | jw. | Edycja wzorca |
| `#/p/<projekt>/podglad` | Podgląd | jw. | Rola „może oglądać” zawsze trafia tutaj |
| `#/p/<projekt>/obrazy` | Edytor + okno „Obrazy projektu” | jw. | Link od AI do wgrania zdjęć; adres wraca do `#/p/<projekt>` |
| `#/p/<projekt>/asystent` | Edytor + Asystent AI („kopiuj i wklej”) | jw. | Adres wraca do `#/p/<projekt>` |
| `#/p/<projekt>/k/<wątek>` | Edytor + panel komentarzy na wątku | jw. | Link z powiadomienia; adres wraca do `#/p/<projekt>` |
| `#/p/<projekt>/eksport/<zlecenie>` | Edytor, eksport w tle | jw. | Eksport zlecony przez AI, gdy aplikacja była zamknięta |
| `#/konto` | Ustawienia konta – lista sekcji | → Logowanie | |
| `#/konto/<sekcja>` | Ustawienia konta – sekcja | → Logowanie | Sekcje niżej |
| `#/admin` albo `#/admin/<zakładka>` | Panel administratora | → Logowanie | Konto bez uprawnień → `#/projekty`; domyślnie `skrzynka` |
| `#/instrukcja` albo `#/docs` | Instrukcja nad bieżącym ekranem | Tak (nad logowaniem) | `#/instrukcja/<rozdział>` – od razu ten rozdział |
| `#/kontakt` albo `#/contact` | Formularz kontaktowy nad bieżącym ekranem | Tak (nad logowaniem) | |
| `#/zaproszenie/<kod>` | Projekty + pytanie o przyjęcie zaproszenia | → Logowanie z komunikatem; adres zostaje | |
| `#/polacz-ai/<id>` | Projekty + strona zgody na łącznik AI | → Logowanie | Logowanie łącznika (OAuth) |
| `#/u/<konto>/<projekt>/<kod>` | Podgląd z linku | Tak | Podgląd udostępniony linkiem, bez edytora |
| `/<6 znaków>` (bez `#`) | Podgląd z linku | Tak | Krótki link podglądu; serwer oddaje `index.html` |

### Sekcje ustawień konta (`#/konto/<sekcja>`)

`profil`, `logowanie` (też z celem `haslo`), `wyglad`, `powiadomienia`, `ai`, `marka`, `miejsce`, `usun`.

### Zakładki panelu administratora (`#/admin/<zakładka>`)

`skrzynka`, `poczta`, `statystyki`, `zapisy`.

## Przejścia

```
Start ──(brak sesji)──────────────► Logowanie ──(zalogowano)──► adres z paska albo Projekty
Start ──(sesja)───────────────────► adres z paska albo Projekty

Projekty ──(karta projektu)──────► Edytor  #/p/<projekt>
Projekty ──(menu konta)──────────► Ustawienia konta  #/konto
Projekty ──(menu konta, admin)───► Panel administratora  #/admin
Edytor ──(Podgląd, Shift+W)──────► Podgląd  #/p/<projekt>/podglad ──(Esc, Wróć)──► Edytor
Edytor ──(Projekty)──────────────► Projekty (zapis przed wyjściem)
Ustawienia konta / Panel ──(Wstecz)──► Projekty albo poprzedni adres
Każdy ekran ──(Wyloguj, koniec sesji)──► Logowanie
```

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
