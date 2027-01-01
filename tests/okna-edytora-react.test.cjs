// Okna edytora w React (interfejs/src/okna/): nic nie wychodzi poza okno, nie jest przycięte ani nie nachodzi na inne
// w czterech rozmiarach okna (tests/uklad.cjs – warunek Andrzeja przy przejściu na React). Kolejne okna dopisywać do OKNA.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');
const { sprawdzUklad, ROZMIARY } = require('./uklad.cjs');

// [nazwa, otwarcie (w przeglądarce), selektor okna, gotowe]
const OKNA = [
  ['współpraca', async () => { await (await import('./js/app/wspolpraca.js')).otworzWspolprace(window.seriodruk.stan.projekt); }, '#dlg-wspolpraca', '#wspolpraca-email'], // osoby dochodzą chwilę później – lista sprawdzana w tests/wspolpraca.test.cjs,
  ['asystent AI', async () => { await (await import('./js/app/czat-ai.js')).otworzCzatAi(); }, '#dlg-czat-ai', '#czat-ai-tekst'],
  ['hasło do kluczy AI', async () => { (await import('./js/app/sejf-ai.js')).otwartySejf(); }, '#dlg-sejf-ai', 'input[name="powtorz"]'],
  ['generuj obraz AI', async () => { (await import('./js/app/generuj-obraz.js')).oknoGenerowania({ opis: 'Kot w kapeluszu na dachu' }); }, '#dlg-ai-obraz', '#ai-obraz-pole-proporcja'],
  ['tekst AI', async () => {
    const e = window.seriodruk.edytor; e.canvas.setActiveObject(e.canvas.getObjects().find((o) => o.type === 'textbox')); (await import('./js/app/tekst-ai.js')).oknoTekstuAi();
  }, '#dlg-ai-tekst', '[data-czynnosc="uk"]'],
  ['wypełnij kolumnę AI', async () => {
    (await import('./js/app/tekst-ai.js')).oknoKolumnyAi({ kolumny: ['dzien', 'mysl'], wiersze: [['poniedziałek', ''], ['wtorek', 'Już jest.']] }, 1);
  }, '#dlg-ai-kolumna', 'textarea[name="polecenie"]'],
  ['paleta poleceń', async () => { (await import('./js/paleta-polecen.js')).otworzPalete(); }, '#paleta-polecen', '.paleta-lista li'],
  ['potwierdzenie', async () => { (await import('./js/ui.js')).potwierdz('Usunąć projekt „Kalendarz rodzinny na rok 2027”?', 'Projekt i jego obrazy znikną z konta. Tego nie da się cofnąć.', 'Usuń', true); }, '#dlg-potwierdz', '#potwierdz-tak'],
  ['pytanie o nazwę', async () => { (await import('./js/ui.js')).zapytajONazwe('Zmień nazwę strony', 'Nazwa', 'Strona 1'); }, '#dlg-nazwa', 'input[name="wartosc"]'],
  ['gotowe sekcje', async () => { (await import('./js/app/gotowe-sekcje-okno.js')).otworzGotoweSekcje(); }, '#dlg-gotowe-sekcje', '#gotowe-lista .karta-szablonu'],
  ['gotowe sekcje – szczegóły', async () => { (await import('./js/app/gotowe-sekcje-okno.js')).otworzGotoweSekcje({ szablon: 'kalendarz-scienny' }); }, '#dlg-gotowe-sekcje', '#gotowe-podglad img'],
  ['eksport', async () => { (await import('./js/app/eksport-okno.js')).otworzEksport(); }, '#dlg-eksport', '.lista-formatow'],
  ['raport przeniesienia', async () => {
    const [{ Raport }, { pokazRaport }] = await Promise.all([import('./js/raport-przeniesienia.js'), import('./js/app/raport-okno.js')]);
    const r = new Raport(); r.bezZmian(12);
    const id = window.seriodruk.stan.projekt.strony[0].id;
    r.dodaj('obraz', 'element z cieniem', { idStrony: id, idObiektu: 'x', nr: 1 }); r.dodaj('uproszczone', 'style tekstu zapisane jako zwykłe formatowanie (bez nazwanych stylów)');
    r.dodaj('pominiete', 'przypisy dolne (zostają jako numery w tekście)', { idStrony: id, nr: 1 }); r.dodaj('uwaga', 'dzielenie wyrazów – włącz je w programie (łamanie wierszy może wyjść inaczej)');
    pokazRaport({ tytul: 'Co przejdzie do programu Scribus', wstep: 'Nie wszystko ma odpowiednik w innym programie. Tak zapiszemy elementy projektu – „Pokaż” otwiera pierwszy taki element.', raport: r, pokaz: () => {} });
  }, '#dlg-raport-przeniesienia', '.raport-lista li'],
  ['biblioteka', async () => { (await import('./js/app/biblioteka-okno.js')).otworzBiblioteke(); }, '#dlg-biblioteka', '#elementy-biblioteki .kafel-biblioteki'],
  ['znajdź i zamień', async () => { (await import('./js/app/znajdz-okno.js')).otworzZnajdz({ zamiana: true }); }, '#dlg-znajdz', '#znajdz-zamien-wszystkie'],
  ['zmień format', async () => { (await import('./js/app/zmiana-formatu.js')).otworzZmianeFormatu(null); }, '#dlg-format', '#format-po svg'],
  ['podgląd separacji', async () => { (await import('./js/app/separacje-okno.js')).otworzSeparacje(window.seriodruk.stan.projekt); }, '#dlg-separacje', '#separacje-plyty input'],
  ['kolory projektu', async () => { (await import('./js/app/kolory-druku-okno.js')).otworzKoloryDruku(); }, '#dlg-kolory-druku', '#kolory-dodaj'],
  ['czcionki', async () => { window.seriodruk.oknoCzcionek.otworz(); }, '#dlg-czcionki', '#czcionki-zestaw li'],
  ['drukuj w domu', async () => { (await import('./js/app/edytor-start.js')).akcje.drukuj(); }, '#dlg-eksport', '#druk-plan .arkusz-planu'],
  ['eksport do PDF', async () => { (await import('./js/app/edytor-start.js')).akcje.pdf(); }, '#dlg-eksport', '#pdf-eksportuj'],
  // Oba okna obrazów potrzebują obrazu w projekcie – wystarczy wpis w zasobach (okno usuwania tła pokaże wtedy błąd wczytania).
  ['skąd wziąć obraz', async () => { const z = window.seriodruk.stan.projekt.zasoby ||= {}; z.uklad = { nazwa: 'a.png', typ: 'image/png' }; (await import('./js/app/zrodlo-obrazu.js')).wybierzZrodloObrazu({ tytul: 'Wstaw obraz', zUrzadzenia() {}, zProjektu() {} }); delete z.uklad; }, '#dlg-zrodlo-obrazu', '#zrodlo-projekt'],
  ['usuń tło', async () => { const z = window.seriodruk.stan.projekt.zasoby ||= {}; z.uklad = { nazwa: 'a.png', typ: 'image/png' }; await (await import('./js/app/usun-tlo.js')).otworzUsuwanieTla({ zasob: 'uklad' }); delete z.uklad; }, '#dlg-usun-tlo', '#usun-tlo-zapisz'],
  ['wstaw tabelę', async () => { document.querySelector('#dlg-tabela').showModal(); }, '#dlg-tabela', 'button[value=tak]'],
  ['seria dla innego programu', async () => { (await import('./js/app/eksport-okno.js')).otworzEksport('seria-programy'); }, '#dlg-eksport', '#seria-programy-lista'],
  ['konflikt zapisu', async () => { const d = { nazwa: 'Strona „Okładka”: tekst „Kalendarz na rok 2027 – wersja z bardzo długim tytułem”', moje: 'zmieniony tutaj', konto: 'zmieniony na koncie' }; (await import('./js/app/zapis.js')).zapytajOKonflikty(window.seriodruk.stan.projekt, [{ klucz: 'a', ...d }, { klucz: 'b', ...d }]); }, '#dlg-konflikt', '#konflikt-zastosuj'],
  ['zestaw marki', async () => {
    const m = await import('./js/zestaw-marki.js');
    await m.zapiszMarke({ kolory: [{ nazwa: 'Granat marki', kolor: '#1d3557', cmyk: [100, 70, 0, 40] }, { nazwa: 'Czerwień', kolor: '#e63946' }], czcionki: { naglowek: 'Lora', tekst: 'Inter' }, style: [{ nazwa: 'Tytuł', rola: 'tytul', czcionka: 'Lora', rozmiar: 24, kolor: '#1d3557' }] });
    await (await import('./js/marka-okno.js')).otworzMarke();
    document.querySelector('#marka-style details').open = true;
  }, '#dlg-marka', '#marka-kolory .cmyk'],
  ['zastosuj markę', async () => { const m = await import('./js/zestaw-marki.js'); await m.zapiszMarke({ kolory: [{ nazwa: 'Granat marki', kolor: '#1d3557' }, { nazwa: 'Czerwień', kolor: '#e63946' }], czcionki: { naglowek: 'Lora', tekst: 'Inter' }, style: [{ nazwa: 'Tytuł', czcionka: 'Lora', rozmiar: 24, kolor: '#1d3557' }] }); await (await import('./js/app/marka-zastosuj.js')).otworzZastosowanieMarki(); }, '#dlg-marka-zastosuj', '#marka-zastosuj-ok'],
  ['wzorce stron', async () => { (await import('./js/app/wzorce.js')).otworzWzorce(); }, '#dlg-wzorce', '#wzorce-standardowe .karta-wzorca'],
  ['obraz o tej nazwie', async () => { (await import('./js/okna-pytan.js')).zapytajODuplikatObrazu({ opis: 'W projekcie jest już obraz „Okładka kalendarza na rok 2027 – wersja ostateczna.png”.', stary: '', nowy: '', nowaNazwa: 'Jeśli zachowasz oba, nowy plik dostanie nazwę „Okładka kalendarza na rok 2027 – wersja ostateczna (2).png”.', zostalo: 3 }); }, '#dlg-obraz-duplikat', '#duplikat-zastap'],
  ['lista wartości kolumny', async () => { (await import('./js/okna-pytan.js')).zapytajOListeKolumny('Dozwolone wartości kolumny „Rodzaj dnia”', ['święto', 'wolne', 'zwykły']); }, '#dlg-lista-kolumny', '#lista-kolumny-usun'],
  ['ustawienia sekcji', async () => { (await import('./js/app/sekcje.js')).otworzUstawieniaSekcji(window.seriodruk.stan.projekt.sekcje[0].id); }, '#dlg-sekcja', '#lista-typow-sekcji .karta-typu'],
  ['makieta 3D', async () => { await (await import('./js/app/makieta-okno.js')).otworzMakiete(window.seriodruk.stan.projekt); }, '#dlg-makieta', '#makieta-ujecia .makieta-ujecie'],
  ['sprawdź przed drukiem', async () => { window.seriodruk.oknoKontroli.otworz(); }, '#dlg-kontrola', '#kontrola-kopiuj:not([disabled])'],
];

test('okna edytora (React) bez rozjeżdżania w 4 rozmiarach okna', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Okna');
  await strona.evaluate(async () => {
    window.seriodruk.edytor.dodajTekst('Kalendarz na rok – kalendarz');
    window.seriodruk.edytor.zatwierdz();
    await window.seriodruk.zapiszTeraz();
  });
  const problemy = [];
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    for (const [nazwa, otworzOkno, okno, gotowe] of OKNA) {
      await strona.evaluate(otworzOkno);
      // Długie okna w działach: pole gotowości bywa w innym dziale niż pierwszy (sprawdzamy widoczny dział).
      await strona.waitForSelector(`${okno}[open] ${gotowe}`, { state: 'attached' });
      if (okno === '#dlg-znajdz') { await strona.fill('#znajdz-fraza', 'kalendarz'); await strona.waitForSelector('#znajdz-lista .trafienie'); }
      await strona.waitForTimeout(150);
      for (const p of await sprawdzUklad(strona, okno)) problemy.push(`${r.nazwa}, ${nazwa}: ${p}`);
      await strona.evaluate((sel) => document.querySelector(sel).close(), okno);
    }
  }
  assert.deepEqual(problemy, []);
  assert.deepEqual(bledy, []);
});

// Okna narzędzi składanki (React, interfejs/src/okna/Skladanka.tsx) – tylko w sekcji składanki.
const OKNA_SKLADANKI = [
  ['bryła z kształtu', async () => { const e = window.seriodruk.edytor; e.odznacz(); const r = e.dodajProstokat(); r.set({ left: 150, top: 120, width: 50, height: 30 }); r.setCoords(); e.zaznacz(r.id); (await import('./js/app/skladanka-narzedzia.js')).oknoBryly(); }, '#dlg-bryla-skladanki', '#bryla-pole-rodzaj'],
  ['model 3D', async () => { (await import('./js/app/skladanka-narzedzia.js')).oknoModelu3D(); }, '#dlg-model-3d', 'input[name="rozmiar"]'],
  ['szablon składanki', async () => { (await import('./js/app/skladanka-narzedzia.js')).oknoSzablonow(); }, '#dlg-szablon-skladanki', '.parametry-szablonu input'],
  ['instrukcja montażu', async () => { (await import('./js/app/skladanka-narzedzia.js')).oknoInstrukcji(); }, '#dlg-instrukcja-montazu', '.kroki-montazu li'],
];

test('okna składanki (React) bez rozjeżdżania w 4 rozmiarach okna', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyProjekt(strona, 'Składanka');
  await strona.evaluate(async () => {
    const { przeliczOkladki } = await import('./js/okladka.js');
    const p = window.seriodruk.stan.projekt;
    Object.assign(p.sekcje[0], { typ: 'skladanka', specjalna: { rodzaj: 'skladanka', arkusz: 'A4', material: 'karton', gramatura: 300 } });
    przeliczOkladki(p);
    await window.seriodruk.przeladuj();
    (await import('./js/app/skladanka-narzedzia.js')).wstawSzablon('pudelko', {});
    await window.seriodruk.zapiszTeraz();
  });
  const problemy = [];
  for (const r of ROZMIARY) {
    await strona.setViewportSize({ width: r.width, height: r.height });
    for (const [nazwa, otworzOkno, okno, gotowe] of OKNA_SKLADANKI) {
      await strona.evaluate(otworzOkno);
      await strona.waitForSelector(`${okno}[open] ${gotowe}`);
      await strona.waitForTimeout(150);
      for (const p of await sprawdzUklad(strona, okno)) problemy.push(`${r.nazwa}, ${nazwa}: ${p}`);
      await strona.evaluate((sel) => document.querySelector(sel).close(), okno);
    }
  }
  assert.deepEqual(problemy, []);
  assert.deepEqual(bledy, []);
});
