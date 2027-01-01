# Komiks z AI – przebudowa (plan, 31.12.2026)

Słowa Andrzeja (30.12): „koniecznie przebudować trzeba system komiksów AI i żeby też oszczędzać, ale i mieć powtarzalność
dużą”. Wcześniej (27.12, docs/ZGLOSZENIA.md): „klarownie rozdzielić to, co robimy i wgrywamy sami, od tego, co robi AI,
tak żeby jedno z drugim dobrze współpracowało; wygenerowane ujęcie ma rzeczywiście coś pokazywać, przybliżenia mają
działać poprawnie, a postacie mają zachowywać swój wygląd”. Oraz: „nie muszę szybko widzieć, ma być dobrze i ładnie”.

Odczytanie: **oszczędzać** = mniej płatnych rysunków i niższy koszt AI dla użytkownika; **powtarzalność** = te same
postacie, miejsca i styl w każdym kadrze, a powtórzone zlecenie daje ten sam wynik zamiast nowego losowania.

Historia dotychczasowych prac: docs/PLAN-KOMIKS.md (części A–N, #360–#482).

## 1. Co dziś nie działa i dlaczego

| Objaw | Przyczyna w kodzie |
|---|---|
| Postacie zmieniają wygląd między kadrami | Każdy kadr to osobne losowanie. Do modelu idą po 2 obrazy na postać (twarz + cała postać, `kadryStrony` w js/komiks-ai.js), a modele Gemini trzymają spójnie **najwyżej 4 obrazy postaci** w jednym zapytaniu (dokumentacja, stan 31.12). Przy 3 postaciach to 6 obrazów – część jest słabiej pilnowana. Od #480 przy postaci z obrazem znika też opis tekstowy, więc nie ma drugiej kotwicy. |
| Przybliżenia nie działają poprawnie | Zbliżenie to prośba do modelu: „wyobraź sobie, że kamera się przybliżyła” (`tloZObrazu`, `zBazowego`). Model rysuje wszystko od nowa, więc tło, ubranie i ustawienie się zmieniają. Ujęcie bazowe (#482) jest tylko wzorem, nie źródłem kadru. |
| Ujęcie „nic nie pokazuje” | Opis kadru to długi ciąg stałych zastrzeżeń (tło, zapas, bez tekstu, wzorce), a sam temat kadru – kto, co robi, na co patrzymy – jest jednym z wielu zdań. Polecenie „ważne w środkowych ¾” (#474) dodatkowo spłaszcza kompozycję. |
| Niejasne, co jest moje, a co z AI | Karta postaci ma naraz obraz wgrany, „Narysuj z opisu”, obraz referencyjny z „promptem jednorazowym”, stroje, twarz i arkusz. Nie widać, który obraz naprawdę idzie do rysunków i czy AI może go zmienić. |
| Drogo | Każdy kadr to osobny rysunek 2K modelem 3.1 Flash Image (ok. 0,40 zł). Poprawka = losowanie od nowa. Brak trybu tańszego „w tle”. Powtórzone zlecenie rysuje się jeszcze raz. |

## 2. Co dają dziś modele (dokumentacja Gemini API, sprawdzone 31.12.2026)

Źródła: aistudio.google.com/docs/pricing i aistudio.google.com/docs/image-generation.

| Model | Cena za obraz 1K / 2K / 4K | Batch (w tle) | Co ważne dla komiksu |
|---|---|---|---|
| Nano Banana 3 (`gemini-nano-banana-3`) | 0,034 $ / 0,050 $ / 0,113 $ (8K 0,34 $) | połowa ceny | edycja tylko w obszarze maski, wycinanie obiektów na przezroczystym tle, rozkład na warstwy, powiększanie (upscale), do 4 obrazów postaci + 10 obiektów |
| Nano Banana 2.1 (`gemini-nano-banana-2.1`) | 0,034 $ / 0,050 $ / 0,113 $ | połowa ceny | spójność w kolejnych poprawkach (rozmowa), bez maski |
| 3.1 Flash Image – **obecny „Dokładny”** | 0,067 $ / 0,101 $ / 0,151 $ | brak w cenniku | do 4 postaci + 10 obiektów |
| 3.1 Flash Lite Image – **obecny „Szkic”** | 0,034 $ (tylko 1K) | 0,017 $ | „nieprzystosowany do wielu obrazów wzorcowych” |
| 3 Pro Image – **obecny „Pro”** | 0,134 $ / 0,134 $ / 0,24 $ | brak w cenniku | do 5 postaci + 3 obrazy stylu |

Wnioski: (1) Nano Banana 3 przy 2K kosztuje **połowę** tego, co obecny „Dokładny”, i ma narzędzia, których potrzebujemy
(maska, wycinanie, powiększanie). (2) Tryb Batch daje kolejne −50%, wynik zwykle po kilku minutach (gwarancja do 24 h).
(3) Obecny „Szkic” nie nadaje się do komiksu z postaciami – dokumentacja sama to mówi. (4) Ziarna losowania (seed) nadal
nie ma, więc powtarzalność trzeba zbudować u nas: wzorce, pamięć wyników, kadrowanie zamiast losowania.
Cena powiększania i edycji maską nie jest osobno podana – do sprawdzenia w próbie (punkt 6, etap 1).

## 3. Nowe zasady (propozycja)

1. **Jedno źródło każdej rzeczy, widoczne na karcie.** Postać, strój, miejsce, rekwizyt, styl i obraz kadru mają znaczek:
   „Twoje” (wgrane albo narysowane przez Ciebie) albo „AI”. AI nigdy nie zastępuje rzeczy „Twojej”; może zaproponować
   obok. Do rysunków idzie tylko to, co zatwierdzone.
2. **Wzorzec zatwierdzasz raz, potem jest zamrożony.** Propozycje AI (np. 2–3 warianty postaci w szkicu) czekają na
   wybór; wybrany wzorzec dostaje kłódkę i nie zmienia się sam przy zmianie opisu.
3. **Każde ujęcie ma być dobre; wycinek tylko wtedy, gdy jest tańszy i tak samo dobry** (Andrzej 31.12: „ważne, żeby
   każde ujęcie było dobre”, „jeśli wycinek będzie tańszy i lepiej powtarzalny, to też jest ok – trzeba zachować
   bilans”). Ujęcie rysuje się z dopracowanych kart (postacie i ich stroje, miejsca, rekwizyty, styl). Makietka sama
   wybiera sposób dla każdego kadru i pokazuje powód i koszt; użytkownik może wybrać inaczej. Szczegóły – punkt 4.
4. **Poprawka poprawia, a nie losuje.** „Zmień minę Ali”, „usuń kubek” = edycja tylko w zaznaczonym obszarze (maska);
   reszta obrazu zostaje co do piksela.
5. **To samo zlecenie = ten sam obraz.** Makietka pamięta, z czego powstał każdy obraz (opis, wzorce, model); identyczne
   zlecenie nie kosztuje drugi raz. „Narysuj jeszcze raz” to świadomy wybór nowego wariantu.
6. **Koszt widać przed i po**, w złotówkach, dla całego zlecenia („3 sceny i 2 dodatkowe kadry – ok. 1,20 zł, w tle ok.
   0,60 zł”). Limit miesięczny zostaje jako bezpiecznik.
7. **Cały komiks da się zrobić bez AI** (jak dziś): wgrane obrazy postaci, miejsc i kadrów działają w tych samych miejscach.

## 4. Jak to wygląda w praktyce

### Postacie (powtarzalność wyglądu)
- **Jeden arkusz postaci na strój**: na jednym obrazie duża twarz z przodu i sylwetka z przodu, z boku i z tyłu. Do
  rysunku idzie **jeden obraz na postać**, więc mieszczą się 4 postacie w kadrze w limicie modelu (dziś przy 2 postaciach
  limit jest już pełny).
- Arkusz z AI: najpierw 2–3 warianty w niskiej rozdzielczości do wyboru, wybrany rysowany starannie i zamrażany.
  Arkusz własny: wgrywasz rysunek albo zdjęcie; AI może z niego zrobić arkusz („z Twojego obrazu”) – znaczek pokazuje oba.
- **Stała linijka wyglądu** (imię, wiek, włosy, ubranie, znak rozpoznawczy) zawsze w tej samej kolejności w każdym
  opisie – druga kotwica obok obrazu.

### Sceny i kadry („każde ujęcie dobre”, bilans kosztu)
- **Opis ujęcia krok po kroku** w zakładce „Kadr”: ujęcie (plan ogólny, pełny, średni, zbliżenie, detal albo kąt: z góry,
  z dołu, zza pleców), przy każdej postaci emocja i co robi, potem „co się dzieje”. Z tych pól (i kart) Makietka składa
  polecenie dla AI – temat kadru na początku, zastrzeżenia techniczne krótko na końcu.
- **Sposób kadru** (`sposobUjecia`, js/komiks-wycinki.js), widoczny przy kadrze z powodem i kosztem:
  - **wycinek rysunku sceny** – tylko plan ogólny, pełny albo średni bez emocji, działań i własnego opisu (ta sama chwila
    z innej odległości). Bez kosztu, identyczne tło, stroje i ustawienie;
  - **nowy rysunek z kart** – inny kąt (inny punkt widzenia), zbliżenie i detal (wycinek miałby za mało pikseli do
    druku), emocje albo działanie, własny opis (treść, której na rysunku sceny nie ma).
- **Rysunek sceny powstaje tylko wtedy, gdy się opłaca** – gdy co najmniej 2 kadry sceny będą z niego wycięte (rysunek
  4K ≈ 0,60 zł, dwa osobne kadry ≈ 0,84 zł). Tło i tak trzyma obraz karty miejsca (próba 31.12: tło praktycznie
  identyczne w obu scenach), więc dla rysowanych kadrów scena jako sam wzór nie jest warta dopłaty.
- **Zmiana karty niczego nie rysuje sama.** Ujęcie pamięta obrazy kart, z których powstało; po wymianie obrazu karty
  dostaje znaczek „starszy wygląd” i odświeża się tylko to, co użytkownik wybierze. Nad „Narysuj brakujące” uwaga:
  najpierw dopracuj karty, bo późniejsza zmiana to ponowne, płatne rysowanie.
- „Wyostrz” zostaje jako opcja przy wycinku wybranym ręcznie.

### Karty (Andrzej 31.12)
- Rysunki kart powstają w swoich miejscach (Postacie, Miejsca, Rekwizyty w prawym panelu; łącznik: `generuj_obraz`
  z parametrem `karta`), nigdy na stronie. Obraz karty – klik: duży podgląd.
- Przy obrazie karty **polecenie dla AI** – domyślne z pól karty, do poprawienia; poprawione zostaje przy karcie.
- **Strój rysuje się z obrazu postaci** (ta sama osoba, zmienia się ubranie, fryzura, dodatki).
- **Wersje wiekowe**: strój ma pole „wiek”; wersja wiekowa rysuje się z obrazów pozostałych wersji tej postaci.
  W ujęciu wybiera się strój (a z nim wiek). Bez wieku karta działa jak dotąd.

### Koszt – przykład (ceny zmierzone 31.12: rysunek „Dokładny” 2K ≈ 0,42 zł)
Komiks 10 stron, 50 kadrów w 20 scenach, 3 postacie, 2 dodatkowe stroje, 4 miejsca, 3 rekwizyty. Założenie: ok. 30%
kadrów to spokojne plany z tej samej chwili (wycinki, w 6 scenach).

| | Obecny model | Nano Banana 3 (2K 0,20 zł, 4K 0,45 zł) | Nano Banana 3 w tle (Batch) |
|---|---|---|---|
| Karty (12 obrazów; w kolejnej części historii 0 zł) | ok. 5 zł | ok. 2,40 zł | ok. 1,20 zł |
| Kadry: 35 rysunków + 6 rysunków scen (15 wycinków bez kosztu) | ok. 18 zł | ok. 9,70 zł | ok. 4,90 zł |
| Poprawki: 10 kadrów narysowanych jeszcze raz | ok. 4,20 zł | ok. 2 zł | ok. 1 zł |
| **Razem** | **ok. 27 zł** | **ok. 14 zł** | **ok. 7 zł** |

Dla porównania „kadr po kadrze bez scen” na obecnym modelu: 50 × 0,42 ≈ 21 zł za kadry. Główna oszczędność to nie
wycinki, tylko: tańszy model, tryb w tle, pamięć wyników (to samo zlecenie nie płaci drugi raz), odświeżanie tylko
wybranych ujęć i karty używane w kolejnych częściach. Kurs 4 zł/$ jak w js/ai-koszty.js.

## 5. Okna (od razu w React, interfejs/src/komiks/)

Studio komiksu na cały ekran zostaje, ale porządkujemy je w układzie „lista i szczegóły” (jak w oknie udostępniania)
i w krokach, które idą po kolei:

1. **Styl** – kafelki stylów, własny styl, obraz stylu.
2. **Obsada** – postacie (arkusze i stroje), miejsca, rekwizyty; lista po lewej, karta po prawej; na karcie znaczek
   „Twoje / AI”, kłódka i warianty do wyboru.
3. **Scenariusz** – jak dziś (z pomysłu, z dokumentu, ręcznie), plus kolumna „na co patrzy kamera”.
4. **Sceny i kadry** – lista scen; przy scenie rysunek sceny i jego wycinki-kadry z ramkami do przesuwania; „Wyostrz”,
   „Dopracuj”, „Narysuj ten kadr osobno”.
5. **Strony i dymki** – jak dziś (układy, dymki przy ujęciach).

Na dole każdego okna stopka z głównymi przyciskami i kosztem zlecenia (zasada UI Andrzeja). Wszystko przez t() w pl/en/uk,
bez nazw modeli i rozdzielczości dla użytkownika (D2). Podział plików uzgodniony z wątkiem „Przenieść Makietkę na React”
(31.12): okna komiksu w interfejs/src/komiks/, logika zostaje w js/, wspólne komponenty tylko z interfejs/src/komponenty/.

## 6. Etapy

| # | Co | Wynik |
|---|---|---|
| 1 | **Próba jakości i kosztu** (płatna, ok. 3–5 zł z budżetu testów): ta sama scena 3 drogami – dziś (kadr po kadrze), rysunek sceny + wycinki, rysunek sceny + osobny kadr z innym kątem; arkusz jako 1 obraz kontra twarz + sylwetka; Nano Banana 3 kontra obecny „Dokładny”; cena edycji maską i powiększenia. Wpis w docs/KOSZTY-TESTOW.md | zrzuty porównawcze dla Andrzeja i zmierzone ceny |
| 2 | **Rdzeń**: nowe modele i ceny w js/ai-koszty.js, arkusz postaci jako 1 obraz, stała linijka wyglądu, krótsze polecenia z tematem kadru na początku, znaczki „Twoje / AI”, zatwierdzanie i kłódka, pamięć wyników (bez płacenia dwa razy) | testy jednostkowe opisów i wyboru wzorców |
| 3 | **Sceny i wycinki**: rysunek sceny jako źródło kadrów, automatyczna ramka na postać według ujęcia, ręczne przesuwanie, „Wyostrz”, edycja maską, osobny kadr dla innego kąta | test kadrowania, zrzuty |
| 4 | **Okna w React** (razem z 2 i 3, nie przerabiamy starych okien): Styl, Obsada, Scenariusz, Sceny i kadry, Strony i dymki | zrzuty komputer + telefon, jasny/ciemny, pl/en/uk |
| 5 | **W tle za pół ceny** (Batch): „Narysuj w tle” dla całych zleceń; wyniki pojawiają się przy następnym otwarciu projektu. Czat AI i łącznik MCP korzystają z tych samych dróg | test kolejki |
| 6 | **Stare projekty i instrukcja**: obrazy dotychczasowych kadrów zostają przypisane jak były; rozdział 10.13 instrukcji od nowa | instrukcja pl/en/uk ze zrzutami |

Desktopu nie ruszamy (wstrzymany); wszystko działa w przeglądarce i trafi do desktopu bez zmian.

## 7. Decyzje i stan

- 31.12 (nieaktualne – patrz zmiana kierunku niżej): przybliżenia **wycinkami jednego rysunku sceny** (wybór koordynatora pod nieobecność Andrzeja, zgodny z jego
  prośbą o oszczędność i powtarzalność; do zmiany, jeśli Andrzej zechce inaczej). Kadr z innym kątem, pozą albo miną
  użytkownik może zawsze narysować osobno.
- Piksele do druku (js/komiks-wycinki.js, test komiks-wycinki): rysunek sceny 4K (4096 px wszerz) wystarcza na plan
  ogólny, pełny i średni w kadrach do szerokości strony; **zbliżenie twarzy na kadr 60 mm wychodzi ok. 165 dpi** (próg
  240 dpi), więc takie kadry dostają „Wyostrz” (powiększenie AI 2×) – Makietka sama to wykrywa i proponuje. Na slajdach
  zbliżenie na cały ekran też wymaga powiększenia.
- Zrobione bez kosztów: limit 4 obrazów postaci w zapytaniu (najpierw po jednym na postać), moduł wycinków z oceną
  pikseli; przy włączonym „ujęciu bazowym” rysunek sceny powstaje w 4K, położenie postaci odczytuje raz tani model
  tekstowy (ułamek grosza), a kadry z tym samym punktem widzenia są wycinkami (nowy obraz projektu z polem `zeSceny`
  – skąd i który prostokąt); kadry z góry, z dołu i zza pleców rysuje AI jak dotąd, z rysunkiem sceny jako wzorem.
- Okno „Sceny i kadry” w studiu (React, interfejs/src/komiks/Sceny.tsx, magazyn js/app/komiks-sceny.js, test
  komiks-sceny): lista scen i rysunek sceny z ramkami kadrów; ramkę się przesuwa, róg ją powiększa – kadr wycina się
  od nowa bez AI; przy kadrze znaczek „wycinek sceny / narysowany osobno” i ocena pikseli do druku; „Narysuj osobno”
  i „Wróć do wycinka”. Bez włączonego rysowania scen okno zachęca do włączenia (dotychczasowa opcja zostaje).
- Okno „Postacie i świat” w React (interfejs/src/komiks/Obsada.tsx, magazyn js/app/komiks-obsada.js, test
  komiks-obsada): przy każdym obrazie karty znaczek, skąd jest – „Twój obraz”, „Z AI”, „Z AI według Twojego obrazu” –
  i dopisek, że ten obraz idzie do rysunków; po rysunku AI „Wróć do poprzedniego obrazu” (zatwierdzanie wzorca).
  Arkusz postaci ma teraz z lewej duży portret twarzy, więc liczy się jako jeden obraz: przy arkuszu (`zasob.arkusz`)
  osobna twarz nie idzie do zapytania, a w jednym kadrze mieszczą się cztery postacie. Stare projekty bez zmian
  (ich arkusze nie mają znacznika, twarz nadal idzie osobno).
- Pamięć wyników: każdy obraz z AI ma odcisk zapytania (`zasob.ai.odcisk`, SHA-256 modelu, rozdzielczości, proporcji,
  pełnego opisu i obrazów wzorcowych). Ujęcie bez obrazu i scena bez rysunku biorą obraz o tym samym odcisku bez nowego
  zapytania (np. rysowanie przerwane przed przypisaniem, ponowne zlecenie z łącznika). „Jeszcze raz” rysuje zawsze od
  nowa, a zastąpiony obraz (i stary rysunek sceny) dostaje `ai.odrzucony` i z pamięci nie wraca. Test komiks-pamiec-wynikow.
- „Wyostrz do druku” w oknie „Sceny i kadry”: przy wycinku, który w druku ma mniej niż 240 dpi, uwaga z liczbą dpi
  i przycisk z kosztem. AI rysuje ten wycinek jeszcze raz w 2K/4K jako poprawkę obrazu (bez zmiany treści), wynik
  docięty do proporcji kadru (`zasob.wyostrzony`); ramka wycinka zostaje. Jakość wyniku do sprawdzenia w płatnej próbie
  (obecny model vs Nano Banana 3 z trybem powiększania).
- Próba z etapu 1 wymaga klucza Gemini: sekret `GEMINI_TEST_KEY` w prywatnym repo makietka-server (Settings → Secrets
  and variables → Actions); próbę uruchomię przebiegiem na serwerze, a obrazy pokażę w wątku.
- 31.12, 12:41–12:50 – **zmiana kierunku (Andrzej)**: każde ujęcie ma być dobre; wycinek, gdy tańszy i powtarzalny
  („bilans”); cel: „jak najbardziej powtarzalne rzeczy, łatwo edytowalne i jak najmniejszym kosztem”. Zastępuje
  nocną decyzję o wycinkach jako domyślnej drodze. Zrobione: reguła sposobu kadru z wyborem użytkownika
  (`komiks_ai.sposoby`), opis ujęcia krok po kroku, rysunek sceny tylko gdy się opłaca, polecenia kart do edycji
  (`komiks_ai.polecenia`), strój z obrazu postaci, kolumna „wiek” w Strojach, „starszy wygląd” (`zasob.wzorceKart`).
- Próba 31.12 przez łącznik (6 rysunków, ok. 2,50 zł): miejsce z obrazu karty praktycznie identyczne w scenach,
  stroje i rekwizyt spójne, arkusz postaci trzyma wygląd lepiej niż opis; w szerokiej scenie postacie małe.
- Dalej: sekcja komiksu jako osobny komiks (własny scenariusz i ujęcia, wspólne karty); potem „Nowa część historii”
  (nowy projekt albo nowa sekcja z wybranymi kartami i stylem, bez ujęć i scenariusza).

## Tańszy model i rysowanie w tle (31.12, zrobione)

- Styl → „Model rysunków”: dokładniejszy (dotychczasowy, ok. 0,41 zł za kadr 2K) albo tańszy (ok. 0,22 zł). Wybór w `komiks_ai.jakosc` (`jakoscKomiksu`), używają go historia, okna kart, łącznik (`jakosc: 'oszczedny'`).
- Przy tańszym modelu w historii jest „W tle za pół ceny” (ok. 0,11 zł za kadr): kadry bez obrazu idą jednym zleceniem wsadowym (Batch API), wynik zwykle po kilku minutach (Google: cel 24 h, zlecenie wygasa po 48 h). Zlecenia czekają w `komiks_ai.w_tle`; odbiera je otwarty projekt przy otwarciu, co minutę i przyciskiem „Sprawdź teraz” (klucz Gemini jest tylko w przeglądarce). Wycinki ze scen z tła wycinają się po odebraniu sceny. Kod: `js/app/komiks-w-tle.js`, `js/ai-obrazy.js` (zlecWsad, sprawdzWsad), test `tests/komiks-w-tle.test.cjs`.
- Jakość tańszego modelu sprawdzimy płatną próbą, gdy Andrzej będzie miał otwartą aplikację.

## Sekcja komiksu = osobny komiks (31.12, zrobione)

- Każda sekcja „Komiks” ma własny scenariusz (`sekcja.komiks_scenariusz`), własne ujęcia i ich obrazy (`zasob.ujecie.sekcja`), rysunki scen (klucz sceny z sekcją), układ, kolejność, dymki i wybory sposobu kadru. Karty i styl są wspólne dla projektu.
- Komiks aktywny (`p.komiks_aktywny`) = sekcja bieżącej strony; przejście do niej przełącza stan (`ustawAktywnyKomiks`): stan aktywnego jest jak dotąd w `p.komiks_kadry` i `p.komiks_ai.sposoby`, pozostałych w `sekcja.komiks`.
- Projekty sprzed zmiany: pierwszy komiks przejmuje dotychczasowy scenariusz i obrazy ujęć bez sekcji.
- Rysowanie w tle: zlecenie pamięta komiks i odbiera się, gdy jesteśmy w nim.
- 1.01.2027 zabezpieczenia rysowania w tle (Andrzej: „obrazek się nie straci?”): zlecenie zapisuje się trwale zaraz po wysłaniu każdej paczki – w projekcie, w kopii w przeglądarce i na liście zleceń konta na serwerze (`zlecenia_w_tle`, migracja 20270101010000, `js/app/komiks-w-tle-serwer.js`), więc „Cofnij”, konflikt zapisu ani inne urządzenie go nie gubią. Serwer trzyma tylko opis zlecenia, bez klucza Gemini (dane z kluczem odrzuca), listę widzi tylko właściciel; obrazy nadal odbiera otwarta Makietka. Pozycja znika dopiero po zapisaniu obrazu (znacznik `z_wsadu` chroni przed podwójnym zapisem), kadr, którego Google nie narysował, dostaje znaczek błędu i wraca do „Narysuj brakujące”. Google: cel 24 h, zlecenie wygasa po 48 h. Sposób 2 (serwer sam odbiera z kluczem) na później – warunki w notatkach projektu.
- 1.01.2027 nowe komiksy domyślnie na tańszym modelu („Oszczędny”, próba: ta sama jakość, 0,26–0,34 zł za kadr); starsze projekty bez zmian, „Dokładny” w Styl → Model rysunków.
- Test: `tests/komiks-osobne-sekcje.test.cjs`.

## „Nowa część historii” (31.12, zrobione)

- Na końcu historii (lewy panel) „Nowa część historii…”: okno z wyborem „W tym projekcie – nowa sekcja komiksu” (karty i styl wspólne) albo „Nowy projekt” (kopia z wybranymi postaciami, miejscami i rekwizytami; stroje idą z postaciami). W obu: pusty scenariusz, bez ujęć, rysunków scen i dymków; styl, wygląd kadrów, model rysunków i polecenia kart zostają.
- Kod: `js/app/komiks-nowa-czesc.js`, `interfejs/src/komiks/NowaCzesc.tsx`; test w `tests/komiks-osobne-sekcje.test.cjs`.

## Bez osobnego okna komiksu (31.12, zrobione)

- Andrzej 31.12 13:39–13:40: dawne okno „Komiks krok po kroku” ma zniknąć, zakładka „Kadr” była zbyt zagmatwana.
- `js/app/komiks-okno.js` jest już tylko przekierowaniem: każde stare wejście (pasek, Biblioteka, panel strony, czat AI) otwiera właściwe miejsce widoku – karty w prawym panelu, edycję scenariusza w lewym panelu albo panel „Komiks” (`interfejs/src/komiks/PanelKomiksu.tsx`: tryb i format, strony z ujęć, dymki, gotowy komiks).
- „Kadr”: na górze obraz i jeden przycisk „Narysuj ujęcie” z kosztem (sposób wybiera Makietka), potem kto i gdzie (klik w postać → emocja, strój wg wieku, co robi), przybliżenie i kąt kafelkami, co się dzieje, krótko dymki; scena, sposób, wyostrzanie i układ na stronie w „Więcej”. Karty: obraz i najważniejsze pola, reszta w „Więcej”.
- Telefon: zakładka „Kadr” w dolnym menu (arkusz z kadrem, kartami i panelem „Komiks”). Test: `tests/komiks-jeden-widok.test.cjs`.

## Komiks układany ręcznie (1.01.2027, gałąź PR 240)

- Andrzej 1.01 04:10–05:28: automatyczne składanie stron „bardzo zawodne i trochę się nie klei z edytorem” – komiks układa
  się ręcznie; „0 fallbacków, 0 tłumaczenia starych układów” (swoje komiksy poprawi sam), nic nie kasować z projektów.
- Format najpierw: z sekcji (Ustawienia sekcji – karty formatu, Pionowo/Poziomo); sekcja bez spadu 16:9 albo 4:3 = slajdy.
- Układy w ułamkach dla pionu, poziomu i kwadratu, każdy też jako rozkładówka; slajdy: 1, 2, 2/3+1/3, 1/3+2/3
  (`js/komiks-uklady.js`, okno „Układ strony”: `js/app/komiks-uklad-okno.js` + `interfejs/src/komiks/OknoUkladu.tsx`).
  Strona albo rozkładówka dochodzi z pustymi miejscami; „Na tej stronie” zmienia układ bieżącej.
- Puste miejsce → lista ujęć ze scenariusza w „Kadr” → ujęcie trafia do miejsca (`z_ujecia`), rysuje się w jego kształcie.
  Bez przypisania nic nie trafia do kadru samo (usunięte zgadywanie „kadr k strony n = ujęcie n/k”).
- „Dopasuj do miejsca” (jeden kadr albo wszystkie na stronie); ponowne rysowanie tylko z podanym kosztem.
- Zmiana formatu komiksu: pytanie „Zmienić format komiksu?” z liczbą uciętych kadrów i dymków
  (`js/komiks-format.js`, `js/sekcje.js`, uwagi w oknie zmiany formatu).
- Dymki (Andrzej 05:42–05:47, „Tak spoko”): przychodzą z ujęciem w górnym rogu kadru, należą do kadru i pamiętają miejsce
  względem obrazu, ogonek uchwytem, przyciąganie do marginesu kadru (Alt wyłącza), ostrzeżenie na grzbiecie, tekst
  w obie strony ze scenariuszem, lista kwestii w „Kadr” („Wstaw brakujące dymki”); „Ustaw dymki” zniknęło z panelu.
- Usunięte: składanie stron (`zloz_strony` / MCP `compose_comic_pages`), tryby komiksu (druk/slajdy/swobodny), miejsca
  na stronie, slajd tytułowy, panel i okno „Ujęcia”, okno „Dymki ujęcia”, „Wersja komiksu” w PDF, znacznik „ułożona
  ręcznie”, skrót „Wersja komiksu”, 146 napisów i ok. 100 reguł CSS. Wgrywanie stron z plików zostaje
  (Biblioteka › Komiks). Instrukcja 10.13 (pl/en/uk) napisana od nowa, zrzuty `scripts/zrzuty-komiksu.cjs`.
- Do zrobienia: łączenie dymków „jak bliźnięta syjamskie” (próbka `/mnt/project-files/komiks-ai/dymki-zrosniete.png`
  czeka na ocenę Andrzeja).
