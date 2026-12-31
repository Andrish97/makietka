// Okno „Dane”: tabele projektu z lekkim edytorem (komórki, wiersze, kolumny,
// wklejanie z arkusza, import CSV i Excela) oraz okno ustawień serii.
//
// Zmiany trafiają od razu do projektu; aplikacja zapisuje je tak jak resztę.

import { nowaTabela, normalizujTabele, nowaSeria } from './projekt.js';
import { wczytajPlik, parsujTekst, doCsv, doXlsx, zmienNazwePola, zmienNazweTabeliWPolach } from './tabele.js';
import { kolumnySerii, brakujaceKolumny, szablonSerii, powtorzenia, opisKroku, spozaListy } from './kontrola.js';
import { blokiSerii, bilansSerii, tabeleSerii, polePoTabelach, kolumnyZmiany, zapisZmiany, wierszPomijany, znacznikPomijania } from './serie.js';
import { WSZYSTKIE_POLA_DOKUMENTU } from './pola.js';
import { $, powiadom, potwierdz, pobierz, bezpiecznaNazwa } from './ui.js';
import { zPostepem } from './postep.js';
import { przypnijZrodlo, odepnijZrodlo, zmienionaWMakietce, podpisDanych, porownajTabele, opisPorownania, zapamietajUchwyt, uchwytTabeli, plikZUchwytu, moznaZapamietacPlik, wybierzPlikZDostepem, plikZLinku } from './zrodla-danych.js';
import { dataUrlZasobu } from './zasoby.js';
import { t as tt, jezykDat } from './jezyk.js';
import { zapytajOListeKolumny } from './okna-pytan.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

// Długa tabela rysuje się porcjami: kolejne wiersze dochodzą przy przewijaniu.
const PORCJA_WIERSZY = 400;

export class Dane {
  // projekt: () => bieżący projekt; przedOtwarciem() – aplikacja przepisuje
  // płótno do projektu i odłącza je (okna zmieniają projekt bezpośrednio);
  // poZmianie() – zapisz i odśwież miniatury; poZamknieciu() – wczytaj otwartą
  // stronę od nowa.
  constructor({ projekt, przedOtwarciem, poZmianie, poZamknieciu }) {
    this.projekt = projekt;
    this.przedOtwarciem = przedOtwarciem;
    this.poZmianie = poZmianie;
    this.poZamknieciu = poZamknieciu;
    this.idTabeli = null;
    this.dlg = $('#dlg-dane');
    // Okno rysuje React (interfejs/src/okna/Dane.tsx); siatkę komórek (#dane-siatka) rysuje dalej ten moduł.
    this._sluchaczeDanych = new Set();
    this._widokDanych = null;
    this._uwagi = { spoza: '', powtorzenia: '' };
    this._uchwytZrodla = null; // id tabeli, której plik źródłowy da się wczytać ponownie z dysku
    this.akcjeDanych = this._akcjeDanych();
    flushSync(() => zamontuj('dane', this.dlg, { akcje: this.akcjeDanych }));
    dodajUchwyt(this.dlg);
    this.siatka = $('#dane-siatka');
    for (const id of ['plik-dane', 'plik-dane-wersja']) { // pliki poza oknem – jego treść rysuje React
      const pole = document.createElement('input');
      Object.assign(pole, { type: 'file', id, accept: '.csv,.txt,.tsv,.xlsx,.xls,.xlsm,.ods', hidden: true });
      document.body.append(pole);
    }
    this._zdarzeniaTabel();
    this._zdarzeniaSerii();
  }

  // ---------- Tabele ----------

  tabela() {
    return this.projekt()?.tabele.find((t) => t.id === this.idTabeli) || null;
  }

  otworz(idTabeli = null) {
    const { tabele } = this.projekt();
    this.idTabeli = tabele.some((t) => t.id === idTabeli) ? idTabeli : (this.tabela()?.id || tabele[0]?.id || null);
    this.rysuj();
    if (!this.dlg.open) { this.przedOtwarciem(); this.dlg.showModal(); }
  }

  rysuj() {
    this.rysujTabele();
    this._zmianaDanych();
  }

  _zmianaDanych() {
    this._widokDanych = null;
    this._sluchaczeDanych.forEach((f) => f());
  }

  // Wszystko poza siatką komórek: lista tabel, pasek, źródło danych, opisy.
  _widok() {
    const p = this.projekt();
    const t = this.tabela();
    const z = t?.zrodlo;
    const serie = t && p ? p.serie.filter((s) => s.tabela === t.id).map((s) => `„${s.nazwa}”`) : [];
    const maWyglad = Boolean(t?.wyglad?.some(Boolean));
    const pomijane = t ? t.wiersze.filter(wierszPomijany).length : 0;
    const kiedy = z?.wczytano ? new Date(z.wczytano).toLocaleString(jezykDat(), { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    return {
      tabele: (p?.tabele || []).map((x) => ({ id: x.id, nazwa: x.nazwa, opis: tt('dane.tekst', { wierszeIle: x.wiersze.length, kolumnyIle: x.kolumny.length }) })),
      tabela: t ? {
        id: t.id,
        nazwa: t.nazwa,
        opis: serie.length ? tt('dane.uzywanaWSeriach', { n: serie.length, serie: serie.join(', ') }) : tt('dane.nieUzywana'),
        pomijane: pomijane ? tt('dane.wPierwszejKomorceMiejsce', { ile: pomijane, ZNACZNIK_POMIJANIA: znacznikPomijania() }) : '',
        maWyglad,
        wyglad: maWyglad && !t.wyglad_wyl,
        zrodlo: z ? {
          opis: tt('dane.daneZ', { x: z.plik || z.url, x2: z.arkusz && z.arkusz !== t.nazwa ? tt('dane.arkusz', { arkusz: z.arkusz }) : '', x3: kiedy ? tt('dane.wczytano2', { kiedy }) : '' }),
          zmienione: zmienionaWMakietce(t),
          link: z.rodzaj === 'link',
          oryginal: Boolean(z.zasob && p.zasoby?.[z.zasob]),
          odswiez: this._uchwytZrodla === t.id,
        } : null,
      } : null,
      uwagi: this._uwagi,
    };
  }

  rysujTabele() {
    const t = this.tabela();
    if (!t) { this.siatka.replaceChildren(); this._uwagi = { spoza: '', powtorzenia: '' }; return; }
    this.rysujZrodlo(t);

    const html = ['<thead><tr><th class="rog"></th>'];
    t.kolumny.forEach((k, i) => {
      html.push(`<th><div class="naglowek-kolumny"><span class="nazwa-kolumny" contenteditable="plaintext-only" spellcheck="false" data-k="${i}" title="${tt('dane.nazwaKolumnyWTekscie')}"></span><button type="button" class="pilnuj-kolumne" data-k="${i}" aria-pressed="${Boolean(t.unikalne?.includes(k))}" title="${tt('dane.pilnujZebyWartosciW')}" aria-label="${tt('dane.pilnujPowtorzenWKolumnie')}">≠</button><button type="button" class="lista-kolumny" data-k="${i}" aria-pressed="${Boolean(t.listy?.[k]?.length)}" title="${tt('dane.listaDozwolonychWartosciKolumny')}" aria-label="${tt('dane.listaDozwolonychWartosciKolumny2')}">☰</button>${this.wypelnijKolumneAi ? `<button type="button" class="ai-kolumny" data-k="${i}" title="${tt('dane.wypelnijAi')}" aria-label="${tt('dane.wypelnijAi')}">✦</button>` : ''}<button type="button" class="usun-kolumne" data-k="${i}" title="${tt('dane.usunKolumne')}" aria-label="${tt('dane.usunKolumne')}">×</button></div></th>`);
    });
    html.push('</tr></thead><tbody></tbody>');
    this.siatka.innerHTML = html.join('');
    this.siatka.querySelectorAll('.nazwa-kolumny').forEach((el) => { el.textContent = t.kolumny[Number(el.dataset.k)]; });
    this._narysowane = 0;
    this._dopiszWiersze(PORCJA_WIERSZY);
    this._oznaczPowtorzenia();
    this._opiszPomijane();
  }

  // Dorysowuje wiersze tabeli, aż będzie ich co najmniej `doIlu` (albo wszystkie).
  _dopiszWiersze(doIlu) {
    const t = this.tabela();
    const cel = Math.min(t.wiersze.length, doIlu);
    if (cel <= this._narysowane) return;
    const html = [];
    for (let w = this._narysowane; w < cel; w += 1) {
      html.push(`<tr${wierszPomijany(t.wiersze[w]) ? ` class="pomijany" title="${tt('dane.wierszPomijany')}"` : ''}><th class="nr"><span>${w + 1}</span><button type="button" class="usun-wiersz" data-w="${w}" title="${tt('dane.usunWiersz')}" aria-label="${tt('dane.usunWierszNr', { n: w + 1 })}">×</button></th>`);
      for (let k = 0; k < t.kolumny.length; k += 1) html.push(`<td contenteditable="plaintext-only" spellcheck="false" data-w="${w}" data-k="${k}"></td>`);
      html.push('</tr>');
    }
    const od = this._narysowane;
    this._narysowane = cel;
    const tbody = this.siatka.tBodies[0];
    tbody.insertAdjacentHTML('beforeend', html.join(''));
    for (let w = od; w < cel; w += 1) {
      const komorki = tbody.rows[w].cells;
      for (let k = 0; k < t.kolumny.length; k += 1) this._pokazKomorke(komorki[k + 1], w, k);
    }
    this._oznaczZaznaczone();
    if (od > 0 && (t.unikalne?.length || t.listy)) this._oznaczPowtorzenia();
  }

  // Powtórzone wartości w kolumnach pilnowanych i wartości spoza listy dozwolonych: podświetlone komórki
  // i opis pod tabelą.
  _oznaczPowtorzenia() {
    const t = this.tabela();
    for (const td of this.siatka.querySelectorAll('td.powtorzona, td.spoza-listy')) td.classList.remove('powtorzona', 'spoza-listy');
    const spoza = [];
    for (const kolumna of Object.keys(t.listy || {})) {
      const k = t.kolumny.indexOf(kolumna);
      const znalezione = spozaListy(t, kolumna);
      for (const s of znalezione) for (const w of s.wiersze) this._komorka(w, k)?.classList.add('spoza-listy');
      if (znalezione.length) spoza.push(`„${kolumna}”: ${znalezione.slice(0, 4).map((s) => tt('dane.tekst2', { wartosc: s.wartosc, wierszeIle: s.wiersze.length, join: s.wiersze.map((w) => w + 1).join(', ') })).join('; ')}${znalezione.length > 4 ? tt('dane.iWiecej', { n: znalezione.length - 4 }) : ''}`);
    }
    const tekstSpoza = spoza.length ? tt('dane.wartosciSpozaListy', { join: spoza.join('. ') }) : '';
    const opisy = [];
    for (const kolumna of t.unikalne || []) {
      const k = t.kolumny.indexOf(kolumna);
      const znalezione = powtorzenia(t, kolumna);
      for (const p of znalezione) for (const w of p.wiersze) this._komorka(w, k)?.classList.add('powtorzona');
      if (znalezione.length) opisy.push(`„${kolumna}”: ${znalezione.slice(0, 4).map((p) => tt('dane.wiersze', { wartosc: p.wartosc, join: p.wiersze.map((w) => w + 1).join(', ') })).join('; ')}${znalezione.length > 4 ? tt('dane.iWiecej', { n: znalezione.length - 4 }) : ''}`);
    }
    this._uwagi = { spoza: tekstSpoza, powtorzenia: opisy.length ? tt('dane.powtorzoneWartosci', { join: opisy.join('. ') }) : '' };
    this._zmianaDanych();
  }

  _oznaczPomijany(tr, w) {
    const pomijany = wierszPomijany(this.tabela().wiersze[w]);
    tr.classList.toggle('pomijany', pomijany);
    tr.title = pomijany ? tt('dane.wierszPomijanyZajmujeMiejsce') : '';
    this._opiszPomijane();
  }

  // Ile wierszy tabeli jest pomijanych – zdanie pod nazwą tabeli liczy _widok().
  _opiszPomijane() { this._zmianaDanych(); }

  // Wstawia wiersz pomijany nad wierszem `przed` (bez wskazania – na początku tabeli).
  _wstawPomijany(przed = 0) {
    const t = this.tabela();
    const w = Math.min(Math.max(0, przed), t.wiersze.length);
    t.wiersze.splice(w, 0, t.kolumny.map((_, k) => (k === 0 ? znacznikPomijania() : '')));
    t.wyglad?.splice(w, 0, null);
    return w;
  }

  // Treść komórki i jej wygląd: komórka wygląda tak, jak jej wartość będzie wyglądać na stronie
  // (wygląd całej komórki i części tekstu – z arkusza albo ustawiony tutaj).
  _pokazKomorke(td, w, k) {
    const t = this.tabela();
    const tekst = t.wiersze[w][k];
    const wyglad = t.wyglad && !t.wyglad_wyl ? t.wyglad[w]?.[k] : null;
    const css = (x) => ({ fontWeight: x?.pogrubienie ? '700' : '', fontStyle: x?.kursywa ? 'italic' : '', color: x?.kolor || '' });
    Object.assign(td.style, css(wyglad));
    if (!wyglad?.czesci?.length) { td.textContent = tekst; return; }
    td.textContent = '';
    let poz = 0;
    for (const c of wyglad.czesci) {
      if (c.od > poz) td.append(tekst.slice(poz, c.od));
      const s = document.createElement('span');
      s.textContent = tekst.slice(c.od, c.do);
      Object.assign(s.style, Object.fromEntries(Object.entries(css(c)).filter(([, v]) => v)));
      td.append(s);
      poz = c.do;
    }
    if (poz < tekst.length) td.append(tekst.slice(poz));
  }

  // Zaznaczone komórki: prostokąt od komórki-kotwicy do komórki klikniętej z Shiftem.
  _komorkiZaznaczone() {
    const z = this._zaznaczenie;
    if (!z || z.tabela !== this.idTabeli) return [];
    const t = this.tabela();
    const wynik = [];
    for (let w = Math.min(z.w0, z.w1); w <= Math.min(Math.max(z.w0, z.w1), t.wiersze.length - 1); w += 1) {
      for (let k = Math.min(z.k0, z.k1); k <= Math.min(Math.max(z.k0, z.k1), t.kolumny.length - 1); k += 1) wynik.push([w, k]);
    }
    return wynik;
  }

  _oznaczZaznaczone() {
    for (const td of this.siatka.querySelectorAll('td.zaznaczona')) td.classList.remove('zaznaczona');
    const komorki = this._komorkiZaznaczone();
    if (komorki.length > 1) for (const [w, k] of komorki) this.siatka.querySelector(`td[data-w="${w}"][data-k="${k}"]`)?.classList.add('zaznaczona');
  }

  // Zmienia wygląd zaznaczonych komórek. zmiana: { pogrubienie | kursywa: 'przelacz' } | { kolor } | { bez: true }.
  // Ustawiona cecha obowiązuje w całej komórce – znika też z części tekstu.
  _ustawWyglad(zmiana) {
    const t = this.tabela();
    const komorki = this._komorkiZaznaczone();
    if (!t || !komorki.length) { powiadom(tt('dane.kliknijKomorkeShiftKlikniecie')); return; }
    const wyglad = (t.wyglad || []).slice(0, t.wiersze.length);
    while (wyglad.length < t.wiersze.length) wyglad.push(null);
    const komorka = (w, k) => wyglad[w]?.[k] || null;
    let wlacz;
    for (const cecha of ['pogrubienie', 'kursywa']) if (zmiana[cecha]) wlacz = !komorki.every(([w, k]) => komorka(w, k)?.[cecha]);
    for (const [w, k] of komorki) {
      let x = { ...komorka(w, k) };
      if (zmiana.bez) x = {};
      for (const cecha of ['pogrubienie', 'kursywa']) {
        if (!zmiana[cecha]) continue;
        if (wlacz) x[cecha] = true; else delete x[cecha];
        if (x.czesci) x.czesci = x.czesci.map((c) => { const { [cecha]: _pomin, ...reszta } = c; return reszta; });
      }
      if ('kolor' in zmiana) {
        if (zmiana.kolor && zmiana.kolor !== '#000000') x.kolor = zmiana.kolor; else delete x.kolor;
        if (x.czesci) x.czesci = x.czesci.map((c) => { const { kolor: _pomin, ...reszta } = c; return reszta; });
      }
      if (x.czesci) { x.czesci = x.czesci.filter((c) => Object.keys(c).length > 2); if (!x.czesci.length) delete x.czesci; }
      if (!wyglad[w]) wyglad[w] = t.kolumny.map(() => null);
      wyglad[w][k] = Object.keys(x).length ? x : null;
      if (!wyglad[w].some(Boolean)) wyglad[w] = null;
    }
    if (wyglad.some(Boolean)) t.wyglad = wyglad; else { delete t.wyglad; delete t.wyglad_wyl; }
    // Ustawiony wygląd ma być widać – także gdy przenoszenie było wyłączone.
    if (!zmiana.bez) delete t.wyglad_wyl;
    for (const [w, k] of komorki) { const td = this.siatka.querySelector(`td[data-w="${w}"][data-k="${k}"]`); if (td) this._pokazKomorke(td, w, k); }
    this._zmieniono();
  }

  // Okno listy dozwolonych wartości kolumny: zwraca listę wartości, [] (usuń listę) albo null (anulowano).
  _zapytajOListe(nazwa, wartosci) {
    return zapytajOListeKolumny(tt('dane.dozwoloneWartosciKolumny', { nazwa }), wartosci);
  }

  _komorka(w, k) {
    if (w >= (this._narysowane || 0)) this._dopiszWiersze(w + PORCJA_WIERSZY);
    return this.siatka.querySelector(`td[data-w="${w}"][data-k="${k}"]`);
  }

  _zmieniono() {
    this._zmianaDanych();
    this.poZmianie();
  }

  _dodajWiersz() {
    const t = this.tabela();
    t.wiersze.push(t.kolumny.map(() => ''));
  }

  // Wstawia wiersze komórek od komórki (w, k); tabela rośnie w razie potrzeby.
  wklej(wiersze, w, k) {
    const t = this.tabela();
    wiersze.forEach((komorki, dw) => {
      while (t.wiersze.length <= w + dw) this._dodajWiersz();
      komorki.forEach((wartosc, dk) => {
        while (t.kolumny.length <= k + dk) this._dodajKolumne();
        t.wiersze[w + dw][k + dk] = wartosc;
      });
    });
    Object.assign(t, normalizujTabele(t));
  }

  _dodajKolumne() {
    const t = this.tabela();
    let n = t.kolumny.length + 1;
    while (t.kolumny.includes(`kolumna_${n}`)) n += 1;
    t.kolumny.push(`kolumna_${n}`);
    for (const w of t.wiersze) w.push('');
  }

  _zmienNazweKolumny(el) {
    const t = this.tabela();
    const k = Number(el.dataset.k);
    const stara = t.kolumny[k];
    const nowa = el.textContent.replace(/[{}:\n]/g, ' ').trim();
    if (!nowa || nowa === stara) { el.textContent = stara; return; }
    if (t.kolumny.includes(nowa)) {
      el.textContent = stara;
      powiadom(tt('dane.kolumnaJuzJestW', { nowa }), true);
      return;
    }
    if (WSZYSTKIE_POLA_DOKUMENTU.has(nowa)) {
      powiadom(tt('dane.uwagaToTakzeNazwa', { nowa }));
    }
    // Samo {stara} poprawiamy tylko tam, gdzie bierze dane z tej tabeli: na stronach serii, w których
    // ta nazwa wskazuje właśnie ją, a poza seriami i we wzorcach – gdy żadna inna tabela nie ma takiej kolumny.
    const p = this.projekt();
    const jedyna = !p.tabele.some((x) => x !== t && x.kolumny.includes(stara));
    const zTejTabeli = new Set(p.strony.filter((s) => {
      const seria = p.serie.find((x) => x.id === s.seria);
      const tabele = seria ? tabeleSerii(p, seria) : [];
      return tabele.length ? polePoTabelach(stara, tabele)?.tabela === t : jedyna;
    }));
    t.kolumny[k] = nowa;
    if (t.unikalne) t.unikalne = t.unikalne.map((u) => (u === stara ? nowa : u));
    if (t.listy?.[stara]) { t.listy[nowa] = t.listy[stara]; delete t.listy[stara]; }
    // Tabele dodatkowe, które zmieniają wiersz razem z tą kolumną, idą za nową nazwą.
    for (const x of p.serie) if (x.tabela === t.id) for (const d of x.dodatkowe || []) if (kolumnyZmiany(d.zmiana).includes(stara)) d.zmiana = zapisZmiany(kolumnyZmiany(d.zmiana).map((z) => (z === stara ? nowa : z)));
    el.textContent = nowa;
    const n = zmienNazwePola(p, stara, nowa, (cel) => (p.strony.includes(cel) ? zTejTabeli.has(cel) : jedyna))
      + zmienNazwePola(p, `${t.nazwa}.${stara}`, `${t.nazwa}.${nowa}`);
    if (n) powiadom(tt('dane.zmienionoNaW', { stara: `{${stara}}`, nowa: `{${nowa}}`, n }));
    this._zmieniono();
  }

  _zdarzeniaTabel() {
    const s = this.siatka;
    // Przewijanie blisko końca narysowanej części dorysowuje następną porcję wierszy.
    const opak = s.closest('.dane-siatka-opak');
    opak.addEventListener('scroll', () => {
      if (this.tabela() && opak.scrollTop + opak.clientHeight > opak.scrollHeight - 600) this._dopiszWiersze(this._narysowane + PORCJA_WIERSZY);
    }, { passive: true });
    s.addEventListener('input', (e) => {
      const td = e.target.closest('td');
      if (!td) return;
      const tab = this.tabela();
      const [nw, nk] = [Number(td.dataset.w), Number(td.dataset.k)];
      tab.wiersze[nw][nk] = td.textContent.replace(/\n$/, '');
      // Po zmianie tekstu wygląd części (zakresy znaków) przestaje pasować – zostaje wygląd całej komórki.
      const x = tab.wyglad?.[nw]?.[nk];
      if (x?.czesci) {
        delete x.czesci;
        if (!Object.keys(x).length) {
          tab.wyglad[nw][nk] = null;
          if (!tab.wyglad[nw].some(Boolean)) tab.wyglad[nw] = null;
          if (!tab.wyglad.some(Boolean)) { delete tab.wyglad; delete tab.wyglad_wyl; }
        }
      }
      // Znacznik [pomiń] wpisany (albo usunięty) w pierwszej komórce od razu zmienia wygląd wiersza.
      if (td.dataset.k === '0') this._oznaczPomijany(td.closest('tr'), Number(td.dataset.w));
      if (this.tabela().unikalne?.length || this.tabela().listy) this._oznaczPowtorzenia();
      this.poZmianie();
    });
    s.addEventListener('focusout', (e) => {
      const el = e.target.closest('.nazwa-kolumny');
      if (el) this._zmienNazweKolumny(el);
    });
    // Wiersz, w którym ostatnio stał kursor – nad nim staje wstawiany wiersz pomijany.
    s.addEventListener('focusin', (e) => {
      const td = e.target.closest('td');
      if (!td) return;
      this._ostatniWiersz = { tabela: this.idTabeli, w: Number(td.dataset.w) };
      if (!this._shift) {
        const [w, k] = [Number(td.dataset.w), Number(td.dataset.k)];
        this._zaznaczenie = { tabela: this.idTabeli, w0: w, k0: k, w1: w, k1: k };
        this._oznaczZaznaczone();
      }
    });
    // Shift+kliknięcie komórki zaznacza prostokąt komórek od poprzednio klikniętej (do zmiany wyglądu).
    s.addEventListener('pointerdown', (e) => {
      this._shift = e.shiftKey;
      const td = e.target.closest('td');
      if (!td || !e.shiftKey || this._zaznaczenie?.tabela !== this.idTabeli) return;
      Object.assign(this._zaznaczenie, { w1: Number(td.dataset.w), k1: Number(td.dataset.k) });
      this._oznaczZaznaczone();
    });
    s.addEventListener('pointerup', () => { this._shift = false; });
    s.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.shiftKey) return; // Shift+Enter: nowa linia w komórce
      const naglowek = e.target.closest('.nazwa-kolumny');
      if (naglowek) { e.preventDefault(); naglowek.blur(); return; }
      const td = e.target.closest('td');
      if (!td) return;
      e.preventDefault();
      const w = Number(td.dataset.w) + 1;
      const k = Number(td.dataset.k);
      if (w >= this.tabela().wiersze.length) { this._dodajWiersz(); this.rysujTabele(); this._zmieniono(); }
      this._komorka(w, k)?.focus();
    });
    // Dane skopiowane z Excela albo Arkuszy Google (komórki rozdzielone tabulatorami).
    s.addEventListener('paste', (e) => {
      const td = e.target.closest('td');
      const tekst = e.clipboardData?.getData('text/plain') ?? '';
      if (!td || !/[\t\n]/.test(tekst.replace(/\r?\n$/, ''))) return;
      e.preventDefault();
      const [w, k] = [Number(td.dataset.w), Number(td.dataset.k)];
      this.wklej(parsujTekst(tekst, '\t'), w, k);
      this.rysujTabele();
      this._komorka(w, k)?.focus();
      this._zmieniono();
    });
    s.addEventListener('click', async (e) => {
      const t = this.tabela();
      // Wypełnij kolumnę z AI (#373) – okno daje aplikacja (js/app/tekst-ai.js); po wpisaniu odświeżenie i zapis.
      const ai = e.target.closest('.ai-kolumny');
      if (ai && this.wypelnijKolumneAi) {
        if (await this.wypelnijKolumneAi(t, Number(ai.dataset.k))) { this.rysujTabele(); this._zmieniono(); }
        return;
      }
      const kolumna = e.target.closest('.usun-kolumne');
      const wiersz = e.target.closest('.usun-wiersz');
      const pilnuj = e.target.closest('.pilnuj-kolumne');
      const lista = e.target.closest('.lista-kolumny');
      if (lista) {
        // Lista dozwolonych wartości: każda w osobnym wierszu albo po średniku; „Usuń listę” ją usuwa.
        const nazwa = t.kolumny[Number(lista.dataset.k)];
        const wartosci = await this._zapytajOListe(nazwa, t.listy?.[nazwa] || []);
        if (wartosci === null) return;
        t.listy = { ...t.listy };
        if (wartosci.length) t.listy[nazwa] = wartosci; else delete t.listy[nazwa];
        if (!Object.keys(t.listy).length) delete t.listy;
        lista.setAttribute('aria-pressed', String(wartosci.length > 0));
        this._oznaczPowtorzenia();
        this._zmieniono();
        return;
      }
      if (pilnuj) {
        const nazwa = t.kolumny[Number(pilnuj.dataset.k)];
        const bylo = t.unikalne?.includes(nazwa);
        t.unikalne = bylo ? t.unikalne.filter((u) => u !== nazwa) : [...(t.unikalne || []), nazwa];
        if (!t.unikalne.length) delete t.unikalne;
        pilnuj.setAttribute('aria-pressed', String(!bylo));
        this._oznaczPowtorzenia();
        this._zmieniono();
        return;
      }
      if (kolumna) {
        if (t.kolumny.length <= 1) { powiadom(tt('dane.tabelaMusiMiecPrzynajmniej'), true); return; }
        const k = Number(kolumna.dataset.k);
        if (!await potwierdz(tt('dane.usunacKolumne', { x: t.kolumny[k] }), tt('dane.polaZTejKolumny'), tt('dane.usunKolumne'), true)) return;
        if (t.unikalne) t.unikalne = t.unikalne.filter((u) => u !== t.kolumny[k]);
        if (t.listy) { delete t.listy[t.kolumny[k]]; if (!Object.keys(t.listy).length) delete t.listy; }
        for (const x of this.projekt().serie) if (x.tabela === t.id) for (const d of x.dodatkowe || []) if (d.zmiana) { d.zmiana = zapisZmiany(kolumnyZmiany(d.zmiana).filter((z) => z !== t.kolumny[k])); if (!d.zmiana) delete d.zmiana; }
        t.kolumny.splice(k, 1);
        for (const w of t.wiersze) w.splice(k, 1);
        for (const w of t.wyglad || []) w?.splice(k, 1);
      } else if (wiersz) { t.wiersze.splice(Number(wiersz.dataset.w), 1); t.wyglad?.splice(Number(wiersz.dataset.w), 1); } else return;
      this.rysujTabele();
      this._zmieniono();
    });

    $('#plik-dane').addEventListener('change', async (e) => {
      const plik = e.target.files[0];
      if (plik) await this.importuj(plik);
      e.target.value = '';
    });
    // Źródło danych (#227).
    $('#plik-dane-wersja').addEventListener('change', async (e) => {
      const plik = e.target.files[0];
      e.target.value = '';
      const t = this.tabela();
      if (plik && t) await this.nowaWersja(t, plik);
    });
    this.dlg.addEventListener('close', () => this.poZamknieciu());
  }

  // Czynności okna dla Reacta.
  _akcjeDanych() {
    return {
      sluchaj: (f) => { this._sluchaczeDanych.add(f); return () => this._sluchaczeDanych.delete(f); },
      stan: () => (this._widokDanych ??= this._widok()),
      wybierz: (id) => { this.idTabeli = id; this.rysuj(); },
      // Zwraca nazwę po poprawkach (bez nawiasów klamrowych, dwukropka i nowych linii).
      nazwa: (tekst) => {
        const t = this.tabela();
        if (!t) return '';
        const stara = t.nazwa;
        t.nazwa = tekst.trim().replace(/[{}:\n]/g, ' ').trim() || t.nazwa;
        if (stara !== t.nazwa) { zmienNazweTabeliWPolach(this.projekt(), stara, t.nazwa); this._zmieniono(); }
        return t.nazwa;
      },
      // Wygląd przeniesiony z arkusza można wyłączyć – zostaje zapisany, ale strony go nie pokazują.
      wyglad: (wl) => {
        const t = this.tabela();
        if (wl) delete t.wyglad_wyl; else t.wyglad_wyl = true;
        this.rysujTabele();
        this._zmieniono();
      },
      pogrubienie: () => this._ustawWyglad({ pogrubienie: 'przelacz' }),
      kursywa: () => this._ustawWyglad({ kursywa: 'przelacz' }),
      kolor: (k) => this._ustawWyglad({ kolor: k.toLowerCase() }),
      bezWygladu: () => this._ustawWyglad({ bez: true }),
      wiersz: () => {
        this._dodajWiersz();
        this.rysujTabele();
        this._komorka(this.tabela().wiersze.length - 1, 0)?.focus();
        this._zmieniono();
      },
      pomijany: () => {
        const gdzie = this._ostatniWiersz?.tabela === this.idTabeli ? this._ostatniWiersz.w : 0;
        const w = this._wstawPomijany(gdzie);
        this._ostatniWiersz = { tabela: this.idTabeli, w: w + 1 }; // kolejny pomijany stanie pod tym, nad tym samym wierszem danych
        this.rysujTabele();
        this._komorka(w, 0)?.scrollIntoView({ block: 'nearest' });
        this._zmieniono();
      },
      kolumna: () => {
        this._dodajKolumne();
        this.rysujTabele();
        const el = this.siatka.querySelector(`.nazwa-kolumny[data-k="${this.tabela().kolumny.length - 1}"]`);
        el?.focus();
        if (el) window.getSelection().selectAllChildren(el);
        this._zmieniono();
      },
      csv: () => {
        const t = this.tabela();
        pobierz(`${bezpiecznaNazwa(t.nazwa)}.csv`, URL.createObjectURL(new Blob([doCsv(t)], { type: 'text/csv;charset=utf-8' })));
      },
      usun: async () => {
        const t = this.tabela();
        const p = this.projekt();
        const serie = p.serie.filter((x) => x.tabela === t.id);
        const opis = serie.length ? tt('dane.serieKtoreZNiej', { join: serie.map((x) => `„${x.nazwa}”`).join(', ') }) : tt('dawne.tejOperacjiNieDaSie');
        if (!await potwierdz(tt('dane.usunacTabele', { nazwa: t.nazwa }), opis, tt('dane.usunTabele'), true)) return;
        p.tabele = p.tabele.filter((x) => x !== t);
        for (const x of serie) x.tabela = null;
        for (const x of p.serie) x.dodatkowe = (x.dodatkowe || []).filter((d) => d.tabela !== t.id);
        this.idTabeli = p.tabele[0]?.id || null;
        this.rysuj();
        this.poZmianie();
      },
      nowa: () => {
        const p = this.projekt();
        const t = nowaTabela(tt('dane.domyslnaNazwaTabeli', { n: p.tabele.length + 1 }), ['kolumna_1', 'kolumna_2'], [['', '']]);
        p.tabele.push(t);
        this.idTabeli = t.id;
        this.rysuj();
        this.poZmianie();
      },
      importuj: () => $('#plik-dane').click(),
      zrodloWersja: async () => {
        const t = this.tabela();
        if (!t) return;
        if (moznaZapamietacPlik()) {
          let w = null;
          try { w = await wybierzPlikZDostepem(); } catch { $('#plik-dane-wersja').click(); return; }
          if (w) await this.nowaWersja(t, w.plik, { uchwyt: w.uchwyt });
        } else $('#plik-dane-wersja').click();
      },
      zrodloOdswiez: async () => {
        const t = this.tabela();
        const uchwyt = t && await uchwytTabeli(this.projekt().id, t.id);
        let plik = null;
        try { plik = await plikZUchwytu(uchwyt); } catch { plik = null; }
        if (!plik) { powiadom(tt('dane.nieMaDostepuDo'), true); return; }
        await this.nowaWersja(t, plik, { uchwyt });
      },
      zrodloLink: async () => {
        const t = this.tabela();
        if (!t?.zrodlo?.url) return;
        try { await this.nowaWersja(t, await zPostepem(tt('dane.pobieranieDanychZLinku'), () => plikZLinku(t.zrodlo.url)), { url: t.zrodlo.url }); } catch (e) { powiadom(e.message, true); }
      },
      zrodloOryginal: async () => {
        const t = this.tabela();
        const z = t?.zrodlo?.zasob && this.projekt().zasoby[t.zrodlo.zasob];
        const url = z && await dataUrlZasobu(this.projekt(), t.zrodlo.zasob);
        if (url) pobierz(z.nazwa, url); else powiadom(tt('dane.plikuZrodlowegoNieMa'), true);
      },
      zrodloXlsx: async () => {
        const t = this.tabela();
        if (!t) return;
        const blob = await doXlsx([{ nazwa: t.nazwa, wiersze: [t.kolumny, ...t.wiersze] }]);
        pobierz(`${bezpiecznaNazwa(t.nazwa)}.xlsx`, URL.createObjectURL(blob));
      },
      zrodloOdepnij: async () => {
        const t = this.tabela();
        if (!t || !await potwierdz(tt('dane.odpiacZrodloDanych'), tt('dane.tabelaZostajeZObecnymi'), tt('dane.odepnij'))) return;
        odepnijZrodlo(this.projekt(), t);
        this.rysuj();
        this.poZmianie();
      },
      // Dane z linku: true, gdy wczytane (pole linku się zamyka).
      zLinku: async (adres) => {
        const url = adres.trim();
        if (!/^https?:\/\//i.test(url)) { powiadom(tt('dane.wklejAdresZaczynajacySie'), true); return false; }
        try {
          const plik = await zPostepem(tt('dane.pobieranieDanychZLinku'), () => plikZLinku(url));
          await this.importuj(plik, { url });
          return true;
        } catch (er) { powiadom(er.message, true); return false; }
      },
      zamknij: () => this.dlg.close(),
    };
  }

  // Import pliku. Tabela o tej samej nazwie dostaje nowe dane (serie zostają
  // z nią powiązane) – tak aktualizuje się dane poprawione w arkuszu.
  // plik – File; uchwyt – zapamiętany dostęp do pliku (#227); url – dane z linku (plik pobrany spod adresu).
  async importuj(plik, { uchwyt = null, url = null } = {}) {
    const p = this.projekt();
    let wczytane;
    try { wczytane = await zPostepem(tt('dane.wczytywaniePliku', { nazwa: plik.name || tt('dane.pliku') }), () => wczytajPlik(plik)); } catch (e) { powiadom(tt('dane.nieUdaloSieWczytac', { message: e.message }), true); return; }
    let ostatnia = null;
    let zachowano = null; // wygląd zachowany przy imporcie pliku bez wyglądu: { ile, bylo }
    const doPrzypiecia = [];
    for (const surowa of wczytane) {
      const nowa = normalizujTabele({ ...surowa, id: undefined });
      const stara = p.tabele.find((t) => t.nazwa.trim().toLowerCase() === nowa.nazwa.trim().toLowerCase());
      if (stara && await potwierdz(tt('dane.zaktualizowacTabele', { nazwa: stara.nazwa }), tt('dane.wProjekcieJestJuz', { wierszeIle: stara.wiersze.length, wierszeIle2: nowa.wiersze.length, _opisZmian: this._opisZmian(stara, nowa) }), tt('dane.podmienDane'), false, tt('dane.dodajOsobno'))) {
        zachowano = this._podmienDane(stara, nowa) || zachowano;
        doPrzypiecia.push([stara, surowa.arkusz]);
        ostatnia = stara;
      } else {
        if (stara) nowa.nazwa = `${nowa.nazwa} (2)`;
        p.tabele.push(nowa);
        doPrzypiecia.push([nowa, surowa.arkusz]);
        ostatnia = nowa;
      }
    }
    this.idTabeli = ostatnia.id;
    this.rysuj();
    this.poZmianie();
    // Źródło danych (#227) – po narysowaniu (zapis oryginału trwa chwilę).
    for (const [t, arkusz] of doPrzypiecia) {
      await przypnijZrodlo(p, t, { plik: url ? null : plik, arkusz, url });
      if (uchwyt) await zapamietajUchwyt(p.id, t.id, uchwyt);
    }
    if (doPrzypiecia.length) { this.rysujZrodlo(this.tabela()); this.poZmianie(); }
    const oWygladzie = zachowano ? tt('dane.plikNieNiesieWygladu', { ile: zachowano.ile, bylo: zachowano.bylo }) : '';
    powiadom(tt('dane.wczytano', { wierszeIle: ostatnia.wiersze.length, kolumnyIle: ostatnia.kolumny.length, oWygladzie }));
  }

  // Podmiana danych tabeli na wczytane (te same serie i pola). Zwraca { ile, bylo } zachowanego wyglądu albo null.
  _podmienDane(stara, nowa) {
    let zachowano = null;

    // Plik bez wyglądu (CSV, .xls, .ods, szablon danych) nie kasuje wyglądu komórek, których wartość się nie zmieniła
    // (dopasowanie po numerze wiersza i nazwie kolumny).
    if (!nowa.wyglad && stara.wyglad) {
      let ile = 0;
      const wyglad = nowa.wiersze.map((wiersz, w) => {
        const komorki = nowa.kolumny.map((kol, k) => {
          const ks = stara.kolumny.indexOf(kol);
          const x = ks >= 0 ? stara.wyglad[w]?.[ks] : null;
          return x && stara.wiersze[w]?.[ks] === wiersz[k] ? x : null;
        });
        ile += komorki.filter(Boolean).length;
        return komorki.some(Boolean) ? komorki : null;
      });
      if (ile) { nowa.wyglad = wyglad; if (stara.wyglad_wyl) nowa.wyglad_wyl = true; }
      zachowano = { ile, bylo: stara.wyglad.reduce((s, w) => s + (w || []).filter(Boolean).length, 0) };
    }
    stara.kolumny = nowa.kolumny;
    stara.wiersze = nowa.wiersze;
    if (nowa.wyglad) { stara.wyglad = nowa.wyglad; if (!nowa.wyglad_wyl) delete stara.wyglad_wyl; } else { delete stara.wyglad; delete stara.wyglad_wyl; }
    if (stara.unikalne) stara.unikalne = stara.unikalne.filter((u) => nowa.kolumny.includes(u));
    if (stara.listy) { for (const k of Object.keys(stara.listy)) if (!nowa.kolumny.includes(k)) delete stara.listy[k]; if (!Object.keys(stara.listy).length) delete stara.listy; }
    return zachowano;
  }

  // Kolumny tabeli używane w polach stron (serie z tą tabelą).
  _uzyteKolumny(t) {
    const p = this.projekt();
    return new Set(p.serie.filter((s) => s.tabela === t.id).flatMap((s) => kolumnySerii(p, s).map((k) => k.nazwa)));
  }

  // Zdanie o zmianach przed podmianą: co się zmieni, ostrzeżenie o kolumnach używanych w polach i o poprawkach w Makietce.
  _opisZmian(stara, nowa) {
    const r = porownajTabele(stara, nowa, this._uzyteKolumny(stara));
    let t = ` Zmiany: ${opisPorownania(r)}.`;
    if (r.brakujaceUzywane.length) t += tt('dane.brakKolumnWPolach', { kolumny: r.brakujaceUzywane.join(', ') });
    if (zmienionaWMakietce(stara)) t += tt('dane.poprawkiZastapione');
    return t;
  }

  // Nowa wersja danych dla tej tabeli (z pliku, uchwytu albo linku): porównanie, potwierdzenie, podmiana.
  async nowaWersja(t, plik, { uchwyt = null, url = null } = {}) {
    const p = this.projekt();
    let wczytane;
    try { wczytane = await zPostepem(tt('dane.wczytywaniePliku', { nazwa: plik.name || tt('dane.pliku') }), () => wczytajPlik(plik)); } catch (e) { powiadom(tt('dane.nieUdaloSieWczytac', { message: e.message }), true); return false; }
    const surowa = wczytane.find((x) => t.zrodlo?.arkusz && x.arkusz === t.zrodlo.arkusz) || wczytane.find((x) => x.nazwa.trim().toLowerCase() === t.nazwa.trim().toLowerCase()) || wczytane[0];
    const nowa = normalizujTabele({ ...surowa, id: undefined });
    if (podpisDanych(nowa) === podpisDanych(t) && !zmienionaWMakietce(t)) {
      await przypnijZrodlo(p, t, { plik: url ? null : plik, arkusz: surowa.arkusz, url });
      if (uchwyt) await zapamietajUchwyt(p.id, t.id, uchwyt);
      this.rysuj();
      this.poZmianie();
      powiadom(tt('dane.daneWPlikuSa'));
      return true;
    }
    if (!await potwierdz(tt('dane.nowaWersjaDanych', { nazwa: t.nazwa }), tt('dane.plik', { name: plik.name, x: surowa.arkusz ? tt('dane.arkusz', { arkusz: surowa.arkusz }) : '', _opisZmian: this._opisZmian(t, nowa) }), tt('dane.podmienDane'))) return false;
    const zachowano = this._podmienDane(t, nowa);
    await przypnijZrodlo(p, t, { plik: url ? null : plik, arkusz: surowa.arkusz, url });
    if (uchwyt) await zapamietajUchwyt(p.id, t.id, uchwyt);
    this.rysuj();
    this.poZmianie();
    powiadom(tt('dane.wczytanoNowaWersje', { wierszeIle: t.wiersze.length, x: zachowano ? tt('dane.wygladKomorekZostalTam', { ile: zachowano.ile }) : '' }));
    return true;
  }

  // Pasek źródła danych pod nazwą tabeli (opis liczy _widok()); tu tylko sprawdzenie, czy plik z dysku
  // da się wczytać ponownie (zapamiętany dostęp – trwa chwilę).
  async rysujZrodlo(t) {
    this._zmianaDanych();
    const uchwyt = t?.zrodlo?.rodzaj === 'plik' ? await uchwytTabeli(this.projekt().id, t.id) : null;
    if (this.tabela() !== t) return; // spóźniona odpowiedź dla innej tabeli – nie ruszać stanu bieżącej
    const id = uchwyt ? t.id : null;
    if (id !== this._uchwytZrodla) { this._uchwytZrodla = id; this._zmianaDanych(); }
  }

  // ---------- Serie ----------

  // Tworzy serię (z pierwszą tabelą projektu, jeśli jakaś jest) i zwraca ją.
  nowaSeria() {
    const p = this.projekt();
    const seria = nowaSeria(tt('seria.domyslnaNazwa', { n: p.serie.length + 1 }));
    seria.tabela = p.tabele[0]?.id || null;
    // W projekcie z rozkładówkami nowa seria od razu pilnuje, żeby strony lewe wychodziły po lewej, a prawe po prawej.
    seria.pilnuj_stron = p.sekcje.some((s) => s.uklad === 'rozkladowki');
    if (!seria.tabela) seria.tryb = 'stala';
    p.serie.push(seria);
    return seria;
  }

  // Opis serii jednym zdaniem: ile stron liczy blok i ile ich wyjdzie w wydruku.
  opisSerii(seria) {
    const p = this.projekt();
    const bloki = blokiSerii(p).filter((b) => b.seria === seria);
    if (!bloki.length) return tt('dane.zadnaStronaNieNalezy');
    return bilansSerii(p, seria).map((b) => {
      const { dlugosc: n, powielen: ile, stron } = b;
      const koniec = (b.ostatniePelne ? '' : tt('dane.ostatnieNiepelneKrotko'))
        + (b.puste.length ? tt('dane.doTegoZebyLewe', { pusteIle: b.puste.length }) : '')
        + (b.zamianaOd !== null ? tt('dane.zamianaStronKrotko', { od: b.zamianaOd }) : '');
      if (b.pominietych) return tt('dane.wBlokuWWydruku', { n, stron, pominietych: b.pominietych, koniec });
      return tt('dane.wWydruku', { n, ile, stron, koniec });
    }).join('; ');
  }

  // Braki danych serii jednym zdaniem (pusty tekst, gdy wszystko jest): tabele dodatkowe, którym zabraknie wierszy.
  brakiSerii(seria, projekt = this.projekt()) {
    return bilansSerii(projekt, seria).flatMap((b) => b.dodatkowe.filter((d) => d.potrzeba > d.jest).map((d) => {
      const brak = d.potrzeba - d.jest;
      return tt('dane.brakujeDanychTabelaMa', { nazwa: d.tabela.nazwa, jest: d.jest, potrzeba: d.potrzeba, brak, brakOd: d.brakOd });
    })).join(' ');
  }

  // ---------- Okno serii (rysuje React: interfejs/src/okna/Seria.tsx) ----------
  // Formularz (forma) trzyma React; tu jest projekt: podsumowanie liczone z formy jeszcze przed zapisaniem,
  // dodawanie kolumn i tabel, szablon Excela, zapis i usuwanie serii.

  // Forma okna z zapisanej serii.
  _formaSerii(seria) {
    return {
      nazwa: seria.nazwa,
      tabela: seria.tabela || '',
      tryb: seria.tabela ? seria.tryb : 'stala',
      ile: String(seria.ile),
      uklad: seria.uklad === 'dlugi' ? 'dlugi' : 'szeroki',
      dopelnij: Boolean(seria.dopelnij),
      pilnuj_stron: Boolean(seria.pilnuj_stron),
      dodatkowe: (seria.dodatkowe || []).map((d) => this._wierszDodatkowej(d)),
    };
  }

  _wierszDodatkowej(d = {}) {
    return { tabela: d.tabela || '', kiedy: kolumnyZmiany(d.zmiana), co: String(d.co || 7), pierwszy: d.pierwszy ? String(d.pierwszy) : '' };
  }

  // Seria w wersji z formy (jeszcze przed zapisaniem).
  _zFormy(f) {
    const p = this.projekt();
    const tabela = f.tabela && p.tabele.some((t) => t.id === f.tabela) ? f.tabela : null;
    const kolumny = p.tabele.find((t) => t.id === tabela)?.kolumny || [];
    return {
      nazwa: f.nazwa.trim(),
      tabela,
      tryb: tabela && f.tryb === 'tabela' ? 'tabela' : 'stala',
      ile: Math.min(2000, Math.max(1, Math.round(Number(f.ile)) || 1)),
      uklad: f.uklad === 'dlugi' ? 'dlugi' : 'szeroki',
      dopelnij: Boolean(f.dopelnij),
      pilnuj_stron: Boolean(f.pilnuj_stron),
      dodatkowe: f.dodatkowe.map((w) => {
        const co = Math.min(2000, Math.max(1, Math.round(Number(w.co)) || 1));
        const pierwszy = Math.round(Number(w.pierwszy));
        // Tylko kolumny, które ma tabela główna; jedna kolumna to napis, kilka – lista.
        const kiedy = [...new Set(w.kiedy)].filter((k) => kolumny.includes(k));
        const zmiana = kiedy.length ? zapisZmiany(kolumnyZmiany(kiedy)) : undefined;
        return { tabela: w.tabela, co, ...(pierwszy >= 1 && pierwszy < co ? { pierwszy } : {}), ...(zmiana ? { zmiana } : {}) };
      }).filter((d) => d.tabela && d.tabela !== tabela),
    };
  }

  _proba(f) {
    const seria = this.projekt().serie.find((s) => s.id === this._seria.id);
    return { seria, proba: { ...seria, ...this._zFormy(f) } };
  }

  // Wszystko, co okno pokazuje poza samą formą.
  _obliczSerie(f) {
    const p = this.projekt();
    const { seria, proba } = this._proba(f);
    if (!seria) return null;
    const maTabele = Boolean(proba.tabela);
    const bloki = blokiSerii(p).filter((b) => b.seria === seria);
    const probny = { ...p, serie: p.serie.map((s) => (s.id === proba.id ? proba : s)) };
    const bilans = bilansSerii(probny, proba);
    const podsumowanie = bloki.length
      ? bilans.map((b) => {
        const opis = b.pominietych
          ? tt('dane.blokWWydrukuMiejsce', { dlugosc: b.dlugosc, stron: b.stron, pominietych: b.pominietych, ZNACZNIK_POMIJANIA: znacznikPomijania() })
          : tt('dane.blokWWydruku', { dlugosc: b.dlugosc, powielen: b.powielen, stron: b.stron });
        const koniec = (b.ostatniePelne ? '' : tt('dane.ostatnieNiepelne'))
          + (b.puste.length ? tt('dane.doTegoZebyLewe2', { pusteIle: b.puste.length, join: b.puste.join(', ') }) : '')
          + (b.zamianaOd !== null ? tt('dane.zamianaStron', { od: b.zamianaOd }) : '');
        const dodatkowe = b.dodatkowe.map((d) => tt('dane.tabelaPotrzeba', { nazwa: d.tabela.nazwa, opisKroku: opisKroku(d), potrzeba: d.potrzeba, x: d.jest >= d.potrzeba ? tt('dane.jest', { jest: d.jest }) : tt('dane.aJestTylko', { jest: d.jest }) })).join('');
        return opis + koniec + dodatkowe;
      }).join(' ')
      : tt('dane.zadnaStronaNieNalezy');
    const potrzebne = kolumnySerii(p, proba);
    const brak = brakujaceKolumny(p, proba);
    return {
      podsumowanie,
      braki: bloki.length ? this.brakiSerii(proba, probny) : '',
      polaOpis: potrzebne.length
        ? tt('dane.polaNaStronachSerii', { join: potrzebne.map((k) => `{${k.nazwa}}`).join(', '), x: brak.length ? tt('dane.wTabeliBrakuje', { brakIle: brak.length, join: brak.join(', ') }) : (maTabele ? tt('dane.tabelaMaWszystkiePotrzebne') : '') })
        : tt('dane.brakPolSerii'),
      brakKolumn: brak.length,
      maTabele,
      maBloki: bloki.length > 0,
      rozkladowki: p.sekcje.some((s) => s.uklad === 'rozkladowki'),
      moznaDodacTabele: p.tabele.some((t) => t.id !== proba.tabela),
      kolumnyGlownej: p.tabele.find((t) => t.id === proba.tabela)?.kolumny || [],
    };
  }

  _zmianaSerii() {
    this._seria.widok = null;
    this._sluchaczeSerii.forEach((f) => f());
  }

  _akcjeSerii() {
    return {
      sluchaj: (f) => { this._sluchaczeSerii.add(f); return () => this._sluchaczeSerii.delete(f); },
      stan: () => {
        if (this._seria.widok) return this._seria.widok;
        const p = this.projekt();
        const seria = p?.serie.find((s) => s.id === this._seria.id);
        this._seria.widok = {
          nr: this._seria.nr,
          forma: seria ? this._formaSerii(seria) : null,
          tabele: (p?.tabele || []).map((t) => ({ id: t.id, tekst: tt('dane.tekst3', { nazwa: t.nazwa, wierszeIle: t.wiersze.length }) })),
          znacznik: znacznikPomijania(),
        };
        return this._seria.widok;
      },
      oblicz: (f) => this._obliczSerie(f),
      // Nowa tabela dodatkowa: pierwsza niezajęta; nowy wiersz raz na powielenie bloku, a dla bloku jednej strony – co 7 stron (tydzień).
      dodajTabele: (f) => {
        const p = this.projekt();
        const { seria, proba } = this._proba(f);
        const zajete = new Set([proba.tabela, ...f.dodatkowe.map((d) => d.tabela)]);
        const wolna = p.tabele.find((t) => !zajete.has(t.id)) || p.tabele.find((t) => t.id !== proba.tabela);
        if (!wolna) return null;
        const dlugosc = blokiSerii(p).find((b) => b.seria === seria)?.strony.length || 1;
        return this._wierszDodatkowej({ tabela: wolna.id, co: dlugosc > 1 ? dlugosc : 7 });
      },
      // Dopisuje brakujące kolumny do tabeli serii (bez tabeli – tworzy ją). Zwraca id tabeli.
      dodajKolumny: (f) => {
        const p = this.projekt();
        const { proba } = this._proba(f);
        const brak = brakujaceKolumny(p, proba);
        let t = p.tabele.find((x) => x.id === proba.tabela);
        if (t) {
          // Pusta kolumna „kolumna_1” z nowej tabeli ustępuje miejsca prawdziwym.
          if (t.kolumny.length === 1 && /^kolumna_\d+$/.test(t.kolumny[0]) && t.wiersze.every((w) => w[0] === '')) { t.kolumny = []; t.wiersze = t.wiersze.map(() => []); }
          for (const k of brak) { t.kolumny.push(k); for (const w of t.wiersze) w.push(''); }
        } else {
          const ile = proba.tryb === 'stala' ? Math.min(proba.ile, 500) : 1;
          t = nowaTabela(proba.nazwa || tt('seria.daneSerii'), brak, Array.from({ length: ile }, () => brak.map(() => '')));
          p.tabele.push(t);
        }
        this.poZmianie();
        this._zmianaSerii();
        powiadom(tt('dane.dodanoDaneWpiszeszW', { brakIle: brak.length, join: brak.join(', ') }));
        return t.id;
      },
      szablon: async (f) => {
        const p = this.projekt();
        const { proba } = this._proba(f);
        const s = szablonSerii(p, proba);
        try {
          const blob = await doXlsx([{ nazwa: s.nazwa, wiersze: [s.kolumny, ...s.wiersze], listy: s.listy }, { nazwa: 'Instrukcja', wiersze: s.instrukcja }]);
          this.ostatniSzablon = blob; // do testów
          pobierz(`${bezpiecznaNazwa(p.nazwa)} - ${bezpiecznaNazwa(s.nazwa)} - szablon.xlsx`, URL.createObjectURL(blob));
        } catch (e) {
          powiadom(e.message, true);
        }
      },
      usun: async () => {
        const p = this.projekt();
        const seria = p.serie.find((s) => s.id === this._seria.id);
        if (!seria || !await potwierdz(tt('dane.usunacSerie', { nazwa: seria.nazwa }), tt('dane.stronyZostajaWProjekcie'), tt('dane.usunSerie'), true)) return;
        p.serie = p.serie.filter((s) => s !== seria);
        for (const s of p.strony) if (s.seria === seria.id) delete s.seria;
        this._dlgSerii.close('usun');
      },
      // Zapis w chwili zamknięcia (zdarzenie „close”), razem z wczytaniem strony od nowa – jak w dawnym formularzu.
      zapisz: (f) => {
        this._seria.doZapisu = this._zFormy(f);
        this._dlgSerii.close('ok');
      },
      anuluj: () => this._dlgSerii.close('anuluj'),
    };
  }

  otworzSerie(id) {
    if (!this.projekt().serie.some((s) => s.id === id)) return;
    this._seria = { id, nr: this._seria.nr + 1, widok: null };
    this._zmianaSerii();
    this._dlgSerii.returnValue = '';
    this.przedOtwarciem();
    this._dlgSerii.showModal();
  }

  _zdarzeniaSerii() {
    const dlg = $('#dlg-seria');
    this._dlgSerii = dlg;
    this._seria = { id: null, nr: 0, widok: null };
    this._sluchaczeSerii = new Set();
    this.akcjeSerii = this._akcjeSerii();
    flushSync(() => zamontuj('seria', dlg, { akcje: this.akcjeSerii }));
    dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
    dlg.addEventListener('close', () => {
      const seria = this.projekt()?.serie.find((s) => s.id === this._seria.id);
      const nowe = this._seria.doZapisu;
      this._seria.doZapisu = null;
      if (dlg.returnValue === 'ok' && seria && nowe) Object.assign(seria, nowe, { nazwa: nowe.nazwa || seria.nazwa });
      if (dlg.returnValue === 'ok' || dlg.returnValue === 'usun') this.poZmianie();
      this.poZamknieciu();
    });
  }
}
