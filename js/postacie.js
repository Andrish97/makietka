// Postacie, miejsca i rekwizyty komiksu (#368, plan komiksu A9, uwaga F6): karty zapisane jako zwykłe tabele projektu – „Postacie”
// (imię, wygląd, znak rozpoznawczy, charakter, obraz, kolor dymka) i „Miejsca” (miejsce, opis, pora dnia, światło,
// obraz). Ręcznie wypełnia je okno „Postacie” (karty) albo okno Dane; AI czyta i wypełnia te same tabele (prompty
// do obrazów składa z opisu i obrazu wzorcowego). Tabele rozpoznawane po kolumnach, nie po nazwie.
// Moduł bez zależności od edytora.

const bez = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase().trim();

export const RODZAJE_KART = {
  postacie: {
    nazwa: 'Postacie',
    // obraz – cała postać (strój domyślny), twarz – zbliżenie twarzy (#443: twarz trzyma tożsamość, cała postać strój)
    kolumny: ['imię', 'wygląd', 'znak rozpoznawczy', 'charakter', 'obraz', 'kolor dymka', 'twarz'],
    pola: ['imie', 'wyglad', 'znak', 'charakter', 'obraz', 'kolor', 'twarz'],
    // warianty nazw kolumn (pl, en, uk) – po pierwszym rozpoznaje się tabelę
    warianty: [['imie', 'postac', 'name', 'character', "ім'я", 'імя', 'персонаж'], ['wyglad', 'appearance', 'look', 'вигляд'],
      ['znak rozpoznawczy', 'znak', 'trait', 'feature', 'прикмета'], ['charakter', 'personality', 'характер'], ['obraz', 'image', 'зображення'],
      ['kolor dymka', 'kolor', 'bubble colour', 'bubble color', 'colour', 'color', 'колір'], ['twarz', 'obraz twarzy', 'face', 'face image', 'обличчя']],
  },
  miejsca: {
    nazwa: 'Miejsca',
    kolumny: ['miejsce', 'opis', 'pora dnia', 'światło', 'obraz'],
    pola: ['nazwa', 'opis', 'pora', 'swiatlo', 'obraz'],
    warianty: [['miejsce', 'place', 'location', 'місце'], ['opis', 'description', 'опис'], ['pora dnia', 'pora', 'time of day', 'time', 'час'],
      ['swiatlo', 'light', 'lighting', 'світло'], ['obraz', 'image', 'зображення']],
  },
  // Rekwizyty (uwaga F6): przedmioty, które wracają w wielu kadrach (plecak, latawiec, mapa) – opis i obraz wzorcowy,
  // „czyj” – postać, do której należy. W scenariuszu wybierane w kadrze; idą do opisu obrazu i jako wzorzec.
  rekwizyty: {
    nazwa: 'Rekwizyty',
    kolumny: ['rekwizyt', 'opis', 'czyj', 'obraz'],
    pola: ['nazwa', 'opis', 'czyj', 'obraz'],
    warianty: [['rekwizyt', 'przedmiot', 'prop', 'item', 'реквізит', 'предмет'], ['opis', 'description', 'опис'], ['czyj', 'wlasciciel', 'owner', 'чий', 'власник'], ['obraz', 'image', 'зображення']],
  },
  // Stroje postaci (#443): jedna postać i jej twarz, kilka ubrań. Każdy strój – nazwa, czyj (imię postaci), opis
  // i własny obraz wzorcowy (cała postać w tym stroju, najlepiej arkusz postaci). Pierwszy strój postaci jest domyślny.
  stroje: {
    nazwa: 'Stroje',
    // wiek (Andrzej 31.12): wersja wiekowa postaci – np. „dziecko”, „dorosła”; strój z wiekiem rysuje się z obrazów
    // pozostałych wersji tej postaci, żeby była to ta sama osoba. Pusty – wiek z karty postaci.
    kolumny: ['strój', 'postać', 'opis', 'obraz', 'wiek'],
    pola: ['nazwa', 'postac', 'opis', 'obraz', 'wiek'],
    warianty: [['stroj', 'ubranie', 'costume', 'outfit', 'костюм', 'одяг'], ['postac', 'czyj', 'character', 'персонаж'], ['opis', 'description', 'опис'], ['obraz', 'image', 'зображення'], ['wiek', 'age', 'вік']],
  },
};

// Indeksy kolumn tabeli dla pól karty (−1 – brak kolumny).
function indeksy(tabela, rodzaj) {
  const nazwy = (tabela?.kolumny || []).map(bez);
  return RODZAJE_KART[rodzaj].warianty.map((w) => nazwy.findIndex((n) => w.includes(n)));
}

// Nazwa kolumny tabeli dla pola karty (np. 'obraz', 'twarz'); null – brak kolumny.
export function kolumnaKarty(tabela, rodzaj, pole) {
  const i = indeksy(tabela, rodzaj)[RODZAJE_KART[rodzaj].pola.indexOf(pole)];
  return i >= 0 ? tabela.kolumny[i] : null;
}

// Tabela kart: pierwsza z kolumną nazwy i opisem (wygląd / opis).
export function tabelaKart(projekt, rodzaj) {
  return (projekt.tabele || []).find((tb) => { const k = indeksy(tb, rodzaj); return k[0] >= 0 && k[1] >= 0; }) || null;
}

// Tworzy tabelę kart, gdy jej nie ma; zwraca ją.
export function zapewnijTabeleKart(projekt, rodzaj, { nazwa = RODZAJE_KART[rodzaj].nazwa, noweId = () => `t_${rodzaj}_${Date.now().toString(36)}` } = {}) {
  let tb = tabelaKart(projekt, rodzaj);
  if (!tb) {
    tb = { id: noweId(), nazwa, kolumny: [...RODZAJE_KART[rodzaj].kolumny], wiersze: [] };
    projekt.tabele = [...(projekt.tabele || []), tb];
  }
  return tb;
}

// Karty z tabeli: [{ wiersz, imie|nazwa, … }] – wiersze bez nazwy pominięte.
export function karty(projekt, rodzaj) {
  const tb = tabelaKart(projekt, rodzaj);
  if (!tb) return [];
  const k = indeksy(tb, rodzaj);
  const pola = RODZAJE_KART[rodzaj].pola;
  return tb.wiersze.map((w, wiersz) => ({ wiersz, ...Object.fromEntries(pola.map((p, i) => [p, k[i] >= 0 ? String(w[k[i]] ?? '').trim() : ''])) }))
    .filter((c) => c[pola[0]]);
}

// Zapis karty (nowa: wiersz = null). Brakujące kolumny tabeli dochodzą na końcu. Zwraca numer wiersza.
export function zapiszKarte(projekt, rodzaj, karta, opcje = {}) {
  const tb = zapewnijTabeleKart(projekt, rodzaj, opcje);
  const R = RODZAJE_KART[rodzaj];
  let k = indeksy(tb, rodzaj);
  R.pola.forEach((p, i) => {
    if (k[i] < 0 && karta[p]) {
      tb.kolumny.push(R.kolumny[i]);
      tb.wiersze.forEach((w) => w.push(''));
    }
  });
  k = indeksy(tb, rodzaj);
  const nr = Number.isInteger(karta.wiersz) && tb.wiersze[karta.wiersz] ? karta.wiersz : tb.wiersze.push(tb.kolumny.map(() => '')) - 1;
  const w = tb.wiersze[nr];
  while (w.length < tb.kolumny.length) w.push('');
  R.pola.forEach((p, i) => { if (k[i] >= 0 && karta[p] !== undefined) w[k[i]] = String(karta[p] ?? '').trim(); });
  return nr;
}

export function usunKarte(projekt, rodzaj, wiersz) {
  const tb = tabelaKart(projekt, rodzaj);
  if (tb && tb.wiersze[wiersz]) tb.wiersze.splice(wiersz, 1);
}

// Kolor dymka postaci (po imieniu, bez wielkości liter i ogonków) – #rrggbb albo null.
export function kolorPostaci(projekt, imie) {
  const c = karty(projekt, 'postacie').find((x) => bez(x.imie) === bez(imie));
  return c && /^#[0-9a-f]{6}$/i.test(c.kolor) ? c.kolor.toLowerCase() : null;
}

// Stroje postaci (#443) w kolejności z tabeli – pierwszy jest domyślny.
export const strojePostaci = (projekt, imie) => karty(projekt, 'stroje').filter((x) => bez(x.postac) === bez(imie));
// Strój postaci w kadrze: wybrany w kadrze, domyślny strony, pierwszy z karty; null – postać bez strojów.
export function strojPostaci(projekt, imie, ...wybory) {
  const lista = strojePostaci(projekt, imie);
  for (const w of wybory) {
    const s = w && lista.find((x) => bez(x.nazwa) === bez(w));
    if (s) return s;
  }
  return lista[0] || null;
}

// Komórka obrazu karty komiksu („postacie:Ala”) → { tabela, wiersz, kolumna, nazwa } – rysunek z łącznika idzie
// prosto do karty, nie na stronę (Andrzej 31.12: „czemu postać się rysuje na głównym arkuszu, a nie w swojej sekcji?”).
export function komorkaKarty(projekt, opis, pole = 'obraz') {
  const m = /^\s*(postacie|miejsca|rekwizyty|stroje)\s*:\s*(.+?)\s*$/i.exec(String(opis || ''));
  if (!m) throw new Error('karta: „postacie:<imię>”, „miejsca:<nazwa>”, „rekwizyty:<nazwa>” albo „stroje:<nazwa stroju>”.');
  const rodzaj = m[1].toLowerCase();
  const pp = pole === 'twarz' && rodzaj === 'postacie' ? 'twarz' : 'obraz';
  const tb = tabelaKart(projekt, rodzaj);
  const lista = karty(projekt, rodzaj);
  const pierwsze = rodzaj === 'postacie' ? 'imie' : 'nazwa';
  const prosty = (x) => String(x).toLocaleLowerCase('pl').trim();
  const c = lista.find((x) => prosty(x[pierwsze]) === prosty(m[2]));
  if (!tb || !c) throw new Error(`Nie ma karty „${m[2]}” (${rodzaj}). Karty: ${lista.map((x) => x[pierwsze]).join(', ') || 'brak – dodaj wiersz w tabeli kart (zmien_tabele)'}.`);
  const kol = kolumnaKarty(tb, rodzaj, pp);
  if (!kol) throw new Error(`Tabela „${tb.nazwa}” nie ma kolumny „${pp}” – dodaj ją (zmien_tabele, kolumny).`);
  return { tabela: tb.id, wiersz: c.wiersz, kolumna: kol, nazwa: c[pierwsze] };
}
