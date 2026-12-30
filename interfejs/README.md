# Nowy interfejs Makietki (React)

Plan przejścia na nowy silnik: najpierw cała Makietka w React (etapami, ekran po ekranie, razem z porządkowaniem
wyglądu), potem aplikacja na komputer. Ten katalog to etap 1: krok budowania i pierwsza „wyspa”.

## Jak to działa

- Źródła: `interfejs/src` (TypeScript + JSX). Budowanie: `bash scripts/buduj-interfejs.sh` → `js/react/wyspy.js`
  (Vite). `js/react/` nie jest w repozytorium; buduje go wdrożenie (`scripts/buduj-strone.sh`) i testy.
- React przejmuje stronę kawałkami: `zamontuj(nazwa, element, właściwości)` z `js/react/wyspy.js` renderuje komponent
  z listy `WYSPY` (`src/wyspy.tsx`) w elemencie istniejącej strony. Reszta strony działa po staremu.
- Moduły starej części (`js/*.js` – rejestr akcji, dymki, język…) nie są wklejane do paczki: import
  `'../../../js/akcje.js'` zostaje importem `'../akcje.js'`. Stara i nowa część mają więc jeden wspólny stan.
- Wygląd daje ten sam silnik stylów (`css/style/`, `docs/PLAN-STYLE.md`): komponent składa klasy z katalogu
  komponentów, bez własnych kolorów i stylów. Każdy nowy komponent ma próbkę w `katalog-komponentow.html`
  (sekcja „Nowy interfejs (React)”), a test porównuje jego wygląd ze starym odpowiednikiem.
- Typy: `npm run typy` (w `interfejs/`). Stare moduły na razie bez typów (`src/stare-moduly.d.ts`).

## Testy

`tests/react-wyspy.test.cjs` (budowanie, wspólne moduły, wygląd i działanie wyspy) i `tests/katalog-komponentow.test.cjs`.
Zmiana w `interfejs/` uruchamia w PR właśnie te testy (`scripts/testy-wybor.cjs`).
