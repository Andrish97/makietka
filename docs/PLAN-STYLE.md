# Silnik stylów jak w Familiadzie (plan 18.11.2026, praca od 19.11.2026)

Powód: przyciski w oknie „Sztuczna inteligencja” pokazały się bez stylów (wygląd przeglądarki). Żeby to się nie
powtarzało, Makietka dostanie warstwowy silnik stylów na wzór Familiady (`web/shared/style/`).

1. ✅ (#291: css/style/ – tokens, base, components, layout, ekrany/*, urzadzenia; css/aplikacja.css usunięty) Warstwy plików: `tokens.css` (kolory, odstępy, promienie, cienie – jasny i ciemny), `base.css` (każdy przycisk,
   pole, wybór, przełącznik, dialog ma styl bazowy), `components.css` (katalog komponentów), `layout.css`,
   `utilities.css`. Pliki ekranów – tylko układ.
2. ✅ (#294: kolory – wszystkie z tokenów; #295: !important tylko w widoczności i kursorze, bez stylów w HTML) Zasady: bez `!important`, bez kolorów i stylów wpisanych w HTML/JS; nowe elementy tylko z katalogu komponentów.
3. ✅ (#292: katalog-komponentow.html – przyciski, pola, przełączniki, zakładki, komunikaty, okno, próbki tokenów,
   oba motywy; test: strażnik na katalogu) Katalog komponentów (strona podglądu) – wszystkie przyciski, pola, zakładki, listy, okna w jednym miejscu.
4. ✅ (#289: tests/straznik-stylow.test.cjs – ekrany, konto, okno AI z dodawaniem kluczy, edytor z zaznaczonym
   tekstem i kształtem, wszystkie okna z index.html, komputer i telefon; zapadka na !important i kolory) Test-strażnik: przechodzi po oknach i panelach aplikacji i zgłasza każdy przycisk albo pole z wyglądem
   domyślnym przeglądarki (brak klasy/stylu bazowego) oraz `!important` i kolory spoza tokenów.
5. ✅ (#290: scripts/zrzuty-porownaj.py – zrzuty przed/po z obrazami różnic; scripts/porownaj-style.cjs – wyliczone
   style każdego elementu względem wersji z gita, bez szumu zrzutów; scripts/zrzuty-przeglad.cjs naprawiony: język
   polski, „Rysuj” w menu ⋯ na telefonie) Zrzuty ekranów okien (jak `scripts/screens/` w Familiadzie) do porównania przed i po.
6. ✅ (#291: podział po sekcjach, komponenty z plików ekranów do components.css – .przycisk.maly/.duzy/.niebezpieczny,
   zakładki przełącznika segmentowego, wybór daty, dymek, język, menu motywu; porównanie stylów: bez widocznych różnic)
   Przeniesienie obecnego `css/aplikacja.css` na warstwy krok po kroku, bez zmiany wyglądu.

Źródło wzoru: publiczne repo Familiady. Opis użycia silnika (`silnik-stylow-uzycie.md`, `wzorce-ui.md`) jest
w prywatnym repo `familijna-server` – do podpięcia, gdy użytkownik pozwoli (patrz rozmowa).

## Stan (19.11.2026) – wszystkie kroki ✅

Zasady pilnuje tests/straznik-stylow.test.cjs (elementy w wyglądzie przeglądarki, !important tylko przy display
i cursor, kolory tylko z tokenów, bez stylów w HTML i kolorów-literałów w JS). Każdą zmianę wyglądu bez zamiaru
zmiany sprawdza `node scripts/porownaj-style.cjs HEAD` – wynik ma być pusty. Nowe elementy interfejsu – z katalogu
komponentów (katalog-komponentow.html).

## Menu pod prawym przyciskiem, podpowiedzi i rejestr akcji (27.12.2026)

- Rejestr akcji (`js/akcje.js`): jedna czynność = jedno id (to samo co `data-akcja` przycisku i `id` w tabeli
  skrótów `js/skroty.js`). Z niego biorą nazwę, ikonę i skrót: menu pod prawym przyciskiem, paleta poleceń
  i podpowiedzi przycisków. Nową czynność edytora dopisuje się w tabeli skrótów (z `id`) albo `zarejestrujAkcje`.
- Menu pod prawym przyciskiem (`js/menu-kontekstowe.js`) w całej aplikacji zamiast menu przeglądarki: prawy
  przycisk, klawisz Menu, Shift+F10, przytrzymanie palca; na telefonie zasłonka od dołu. Shift + prawy przycisk
  daje menu przeglądarki. Treść według miejsca: strona w edytorze (`js/app/menu-plotna.js`), pole tekstowe,
  link, element listy z przyciskiem ⋯ (to samo menu w miejscu wskaźnika), reszta okna.
- Podpowiedzi (`js/dymki.js`) w trzech odmianach w jednym wyglądzie: sama nazwa, nazwa ze skrótem, nazwa
  z opisem (albo z powodem, dla którego czynność teraz nie działa). Przykłady w katalogu komponentów.
- Długie okna w działach (zasada Andrzeja z 1.01.2027, `interfejs/src/komponenty/Dzialy.tsx`, style `.dzialy`, `.dz-*`):
  na komputerze lista działów po lewej i treść jednego działu po prawej, okno ma stałą wysokość; na telefonie
  działy to rząd zakładek pod tytułem, główne przyciski zostają w stopce. W części okna (szczegóły „Lista
  i szczegóły”, np. Zestaw marki) zakładki w rzędzie także na komputerze (`poziomo`). Elementy działu mają
  `data-dzial`, DOM zostaje (stary kod sięga do pól), pole z błędem pokazuje swój dział (`pokaz-pole` z
  `js/kontrolki.js`). Dziś: Ustawienia sekcji, Czcionki, Wzorce stron, Zestaw marki. Test: `tests/dzialy-okien.test.cjs`.
- Mapa ekranów, adresów i przekierowań: `docs/MAPA-EKRANOW.md` (pilnuje jej `tests/mapa-ekranow.test.cjs`).
