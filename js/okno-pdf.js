// Okno „Eksport do PDF”: zakres stron, jakość, spady i podział na pliki.

import { uzyteKoloryDruku, trybKolorow, trybyWSekcjach, TRYBY_KOLOROW } from './kolory-druku.js';
import { $, pobierz, powiadom, potwierdz } from './ui.js';
import { powazna, najpierwPowazne } from './kontrola-powaga.js';
import { rozwin } from './serie.js';
import { sprawdzProjekt } from './kontrola.js';
import { sprawdzMieszczenie } from './kontrola-skladu.js';
import { eksportujPdf, wybierzEgzemplarze, planPlikow, JAKOSCI_PDF, Przerwano } from './eksport.js';
import { wypelnijSekcje, wybraneSekcje, uwagaZakresu, zakresProjektu, zapamietajEksport } from './zakres-eksportu.js';
import { WARUNKI_DRUKU } from './profil-icc.js';
import { postep } from './postep.js';
import * as chmura from './chmura.js';
import { planImpozycji, opisPlanu } from './impozycja.js';
import { t as tt } from './jezyk.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

const POCZATEK = {
  tryb: 'wektor', wersjaKomiksu: 'obie', zakres: 'wszystko', strony: '', druk: 'drukarnia', uklad: 'zwykly', formatArkusza: 'auto', skladka: '16',
  pelzanie: '0', dpi: '300', krzywe: false, cmyk: false, uszlachetnienia: 'plyty', pdfx: '', zdjeciaCmyk: false, podzial: 'jeden', ile: '50',
  czcionki: false, nawigacja: true,
};
// Napisy list – do podsumowania zwiniętych „Zaawansowanych” (to samo co w interfejs/src/okna/Pdf.tsx).
const NAPISY = {
  uklad: { zwykly: 'formPdf.zwykleStronyStronaPo', broszura: 'formPdf.broszuraDoSkladaniaZeszyt', skladki: 'formPdf.broszuraZeSkladek', dwie: 'formPdf.2StronyNaArkuszu', cztery: 'formPdf.4StronyNaArkuszu' },
  podzial: { jeden: 'pdfZaawansowane.jedenPlik', sekcje: 'pdfZaawansowane.osobnyPlikDlaKazdej', role: 'pdfZaawansowane.plikiDlaDrukarniOkladka', czesci: 'pdfZaawansowane.czesciPoTyleStron' },
};
const skrot = (tekst) => String(tekst || '').split(/ [–-] /)[0];

export class OknoPdf {
  // projekt() → bieżący projekt, sekcja() → bieżąca sekcja, przedEksportem() –
  // zapisuje to, co jest na płótnie, do projektu.
  // wersjeKomiksu() → { slajdy: id sekcji slajdów, druk: czy jest wersja druku } albo null (#468, #470).
  // Treść okna rysuje React (interfejs/src/okna/Pdf.tsx); tu stan, opisy i eksport.
  constructor({ projekt, sekcja, przedEksportem, wersjeKomiksu = () => null, zapiszProjekt = () => {} }) {
    this.zrodlo = { projekt, sekcja, przedEksportem, wersjeKomiksu, zapiszProjekt };
    this.okno = $('#dlg-pdf');
    this.trwa = false;
    this.przerwane = false;
    this.profilWlasny = null; // profil od drukarni: plik .icc z dysku (zostaje w pamięci okna, nie w projekcie)
    this.widok = {
      opcje: { ...POCZATEK }, jakosci: JAKOSCI_PDF.map((j) => ({ wartosc: String(j.dpi), tekst: j.opis })), wersje: null,
      etykietaDpi: '', opisTrybu: '', opisKolorow: '', pokazUszl: false, etykietaZdjecia: '', nazwaProfilu: '', opisPdfx: '',
      opisArkuszy: '', podsumowanie: '', zaawansowaneOpis: '', nawigacjaWylaczona: false,
      uwagiTytul: '', uwagi: [], uwagiPowazne: false, komunikat: '', trwa: false, eksportujWylaczony: false,
    };
    this.sluchacze = new Set();
    flushSync(() => zamontuj('pdf', this.okno, {
      akcje: {
        sluchaj: (f) => { this.sluchacze.add(f); return () => this.sluchacze.delete(f); },
        stan: () => this.widok,
        ustaw: (z) => this.zmienOpcje(z),
        wybierzProfil: () => this.plikProfilu.click(),
        eksportuj: () => this.eksportuj(),
        zamknij: () => this.zamknij(),
      },
    }));
    dodajUchwyt(this.okno); // React wyczyścił okno przy pierwszym rysowaniu
    this.sekcje = $('#pdf-lista-sekcji'); // pola sekcji rysuje js/zakres-eksportu.js – poza Reactem
    this.sekcje.addEventListener('change', () => { this.dopasujWersjeKomiksu(); this.odswiez(); });
    this.plikProfilu = Object.assign(document.createElement('input'), { type: 'file', accept: '.icc,.icm', hidden: true, id: 'pdf-plik-profilu' });
    document.body.append(this.plikProfilu);
    this.plikProfilu.addEventListener('change', async (e) => {
      const plik = e.target.files[0]; e.target.value = '';
      if (!plik) return;
      this.profilWlasny = { nazwa: plik.name, bajty: new Uint8Array(await plik.arrayBuffer()) };
      this.odswiez();
    });
    this.okno.addEventListener('cancel', (e) => { if (this.trwa) { e.preventDefault(); this.przerwane = true; } });
  }

  ustaw(zmiany) {
    this.widok = { ...this.widok, ...zmiany };
    for (const f of this.sluchacze) f();
  }

  // Zmiana pola w oknie.
  zmienOpcje(z) {
    const o = { ...this.widok.opcje, ...z };
    // Plik bez czcionek w środku (obrazy stron, tekst na krzywe): pliki czcionek dołączają się do pobrania,
    // chyba że to pole zostało już przestawione ręcznie.
    if ('czcionki' in z) this.czcionkiRecznie = true;
    if ('nawigacja' in z) this.nawigacjaRecznie = true;
    else if (!this.czcionkiRecznie && ('tryb' in z || 'krzywe' in z)) o.czcionki = o.tryb === 'obraz' || o.krzywe;
    flushSync(() => this.ustaw({ opcje: o }));
    if ('wersjaKomiksu' in z) this.ustawWersjeKomiksu(z.wersjaKomiksu);
    else if ('zakres' in z) this.dopasujWersjeKomiksu();
    this.odswiez();
  }

  otworz() {
    this.zrodlo.przedEksportem();
    this.ciag = rozwin(this.zrodlo.projekt());
    const ile = this.ciag.egzemplarze.length;
    // Zakres (#312): wybrane sekcje i strony jak w Wordzie. Na start zakres ostatniego eksportu tego projektu
    // (projekt.eksport, wspólny z oknem „Eksport”); bez niego – cały projekt, a sekcja do zaznaczenia – bieżąca.
    const zap = zakresProjektu(this.zrodlo.projekt(), this.ciag);
    wypelnijSekcje(this.sekcje, this.zrodlo.projekt(), this.ciag, zap.zakres === 'sekcje' ? zap.sekcje : [this.zrodlo.sekcja()?.id].filter(Boolean));
    const opcje = { ...this.widok.opcje, zakres: zap.zakres, strony: zap.strony || '' };
    if (!opcje.strony.trim()) opcje.strony = ile > 1 ? `1-${ile}` : '1';
    // Składka z ustawień sekcji (#120), gdy jakaś sekcja ją ma.
    const skl = this.zrodlo.projekt().sekcje.map((s) => Number(s.skladka)).find((k) => [4, 8, 16, 32].includes(k));
    if (skl) opcje.skladka = String(skl);
    flushSync(() => this.ustaw({ opcje, komunikat: '' }));
    // Komiks w dwóch wersjach (#468): skrót „Wersja komiksu” – na start wersja bieżącej sekcji.
    const slajdy = this.sekcjaSlajdow();
    if (slajdy && zap.zapisany) this.dopasujWersjeKomiksu(); // także zapisany „cały projekt” (obie wersje)
    else if (slajdy) this.ustawWersjeKomiksu(this.zrodlo.sekcja()?.id === slajdy.id || !this.zrodlo.wersjeKomiksu()?.druk ? 'slajdy' : 'druk');
    // Rzeczy do sprawdzenia przed drukiem – nie blokują eksportu.
    const pokazUwagi = (wszystkie) => {
      const uwagi = najpierwPowazne(wszystkie);
      const powazneIle = uwagi.filter(powazna).length;
      this.powazneUwagi = uwagi.filter(powazna); // eksport pyta o potwierdzenie (#420)
      flushSync(() => this.ustaw({
        uwagi: uwagi.map((u) => ({ opis: u.opis, powazna: powazna(u) })),
        uwagiPowazne: powazneIle > 0,
        uwagiTytul: powazneIle ? tt('oknoPdf.wTymPowazne', { uwagiIle: uwagi.length, powazneIle }) : tt('oknoPdf.doSprawdzeniaPrzedDrukiem', { uwagiIle: uwagi.length }),
      }));
      $('#pdf-uwagi').open = uwagi.length > 0 && (uwagi.length <= 3 || powazneIle > 0);
    };
    const uwagi = sprawdzProjekt(this.zrodlo.projekt(), this.ciag);
    pokazUwagi(uwagi);
    // Na telefonie ustawienia zaawansowane zwinięte (podsumowanie w nagłówku); na większym ekranie rozwinięte (#103).
    $('#pdf-zaawansowane').open = document.documentElement.dataset.urzadzenie !== 'telefon';
    this.odswiez();
    this.okno.showModal();
    // Teksty w ramkach na wszystkich powielonych stronach – to trwa chwilę, więc lista uzupełnia się po otwarciu okna.
    const nr = this.nrSprawdzenia = (this.nrSprawdzenia || 0) + 1;
    sprawdzMieszczenie(this.zrodlo.projekt(), this.ciag, { przerwij: () => nr !== this.nrSprawdzenia || !this.okno.open }).then((teksty) => {
      if (nr === this.nrSprawdzenia && this.okno.open && teksty.length) pokazUwagi([...uwagi, ...teksty]);
    });
  }

  // Sekcja slajdów komiksu, gdy skrót ma sens: slajdy już złożone i obok nich inne sekcje (druk, okładka…); inaczej null.
  sekcjaSlajdow() {
    const w = this.zrodlo.wersjeKomiksu();
    const lista = [...this.sekcje.querySelectorAll('input[name="sekcje_eksportu"]')].map((i) => i.value);
    const sl = w && lista.includes(w.slajdy) && lista.length > 1 ? this.zrodlo.projekt().sekcje.find((s) => s.id === w.slajdy) : null;
    // tryb Slajdy: bez „Druk”, a „cały projekt” to slajdy z okładką
    const wersje = sl ? [
      { wartosc: 'druk', tekst: tt('formPdf.wersjaDruk'), ukryta: !w.druk },
      { wartosc: 'slajdy', tekst: tt('formPdf.wersjaSlajdy') },
      { wartosc: 'obie', tekst: tt(w.druk ? 'formPdf.wersjaObie' : 'formPdf.wersjaZOkladka') },
      { wartosc: 'wlasne', tekst: tt('formPdf.wersjaWlasne'), ukryta: true },
    ] : null;
    if (JSON.stringify(wersje) !== JSON.stringify(this.widok.wersje)) flushSync(() => this.ustaw({ wersje }));
    return sl;
  }
  // druk – wszystkie sekcje bez slajdów; slajdy – sama sekcja slajdów, do oglądania; obie – cały projekt.
  ustawWersjeKomiksu(wersja) {
    const sl = this.sekcjaSlajdow();
    if (!sl || !['druk', 'slajdy', 'obie'].includes(wersja)) return;
    for (const i of this.sekcje.querySelectorAll('input[name="sekcje_eksportu"]')) i.checked = wersja === 'slajdy' ? i.value === sl.id : i.value !== sl.id;
    const z = { wersjaKomiksu: wersja, zakres: wersja === 'obie' ? 'wszystko' : 'sekcje' };
    if (wersja === 'slajdy') z.druk = 'podglad';
    flushSync(() => this.ustaw({ opcje: { ...this.widok.opcje, ...z } }));
    this.odswiez();
  }
  // Zakres zmieniony ręcznie – skrót pokazuje pasującą wersję albo „Własny wybór sekcji”.
  dopasujWersjeKomiksu() {
    const sl = this.sekcjaSlajdow();
    if (!sl) return;
    const o = this.widok.opcje;
    const wybrane = new Set(wybraneSekcje(this.sekcje));
    const wszystkie = [...this.sekcje.querySelectorAll('input[name="sekcje_eksportu"]')].map((i) => i.value);
    const druk = wszystkie.filter((id) => id !== sl.id);
    const drukDostepny = this.zrodlo.wersjeKomiksu()?.druk;
    const wersjaKomiksu = o.zakres === 'wszystko' ? 'obie'
      : o.zakres !== 'sekcje' ? 'wlasne'
        : wybrane.size === 1 && wybrane.has(sl.id) ? 'slajdy'
          : !wybrane.has(sl.id) && druk.every((id) => wybrane.has(id)) && drukDostepny ? 'druk' : 'wlasne';
    flushSync(() => this.ustaw({ opcje: { ...o, wersjaKomiksu } }));
  }

  zamknij() {
    if (this.trwa) { this.przerwane = true; return; }
    this.okno.close();
  }

  opcje() {
    const e = this.widok.opcje;
    return {
      zakres: e.zakres,
      sekcje: wybraneSekcje(this.sekcje),
      strony: e.strony,
      tryb: e.tryb,
      krzywe: e.tryb === 'wektor' && e.krzywe,
      cmyk: e.tryb === 'wektor' && e.cmyk,
      pdfx: e.pdfx,
      profilWlasny: e.pdfx === 'wlasny' ? this.profilWlasny : null,
      // W pliku wektorowym: zdjęcia przez profil; w obrazach stron: cały obraz strony przez profil.
      zdjeciaCmyk: Boolean(e.pdfx) && e.zdjeciaCmyk,
      dpi: Number(e.dpi),
      spad: e.druk === 'drukarnia',
      znaki: e.druk === 'drukarnia' ? 'sekcje' : false,
      podzial: e.podzial,
      ileStron: Number(e.ile),
      dolaczCzcionki: e.czcionki,
      uszlachetnienia: e.uszlachetnienia,
      uklad: e.uklad,
      formatArkusza: e.formatArkusza,
      skladka: Number(e.skladka),
      pelzanie: Math.max(0, Number(String(e.pelzanie).replace(',', '.')) || 0),
      // Zakładki i linki: nie w PDF/X (plik dla drukarni) i nie na arkuszach broszury.
      nawigacja: e.nawigacja && !e.pdfx && e.uklad === 'zwykly',
    };
  }

  odswiez() {
    if (!this.ciag) return;
    const o = this.opcje();
    const wektor = o.tryb === 'wektor';
    const z = {};
    z.etykietaDpi = wektor ? tt('oknoPdf.jakoscElementowZapisanychJako') : tt('oknoPdf.jakosc');
    z.opisTrybu = wektor
      ? (o.krzywe ? tt('oknoPdf.tekstJestZamienionyNa') : tt('oknoPdf.tekstJestPrawdziwymTekstem'))
      : tt('oknoPdf.kazdaStronaJestJednym');
    // Kolory do druku (#127): uszlachetnienia i kolory dodatkowe – tylko w pliku wektorowym.
    const druk = uzyteKoloryDruku(this.zrodlo.projekt());
    const tryb = trybKolorow(this.zrodlo.projekt());
    z.pokazUszl = druk.uszlachetnienia.length > 0;
    z.opisKolorow = [
      druk.spoty.length ? tt('kod.pdf.spoty', { lista: druk.spoty.map((x) => x.nazwa).join(', ') }) : '',
      druk.uszlachetnienia.length ? `Uszlachetnienia: ${druk.uszlachetnienia.map((x) => tt('oknoPdf.plyta', { etykieta: x.etykieta, plyta: x.plyta })).join(', ')} – z nadrukiem, bez wybijania farby pod spodem.` : '',
      tryb === 'szarosc' ? 'Projekt w skali szarości: wszystko jedną czarną farbą, zdjęcia w odcieniach szarości.' : '',
      tryb === 'czb1' ? 'Projekt czarno-biały + 1 kolor: czerń i jedna płyta koloru dodatkowego, zdjęcia w odcieniach szarości.' : '',
      trybyWSekcjach(this.zrodlo.projekt()) ? tt('kod.pdf.sekcjeTryby', { lista: this.zrodlo.projekt().sekcje.filter((s) => s.tryb_kolorow).map((s) => `„${s.nazwa}” – ${tt(TRYBY_KOLOROW.find((x) => x.id === s.tryb_kolorow).nazwa).toLowerCase()}`).join(', ') }) : '',
    ].filter(Boolean).join(' ');
    // Standard dla drukarni: co plik będzie zawierał, prostymi słowami.
    z.etykietaZdjecia = wektor ? tt('oknoPdf.zdjeciaTezWCmyk') : tt('oknoPdf.obrazyStronWCmyk');
    z.nazwaProfilu = this.profilWlasny ? this.profilWlasny.nazwa : tt('oknoPdf.nieWybranoPliku');
    z.opisPdfx = '';
    if (o.pdfx) {
      const papier = o.pdfx === 'wlasny' ? 'warunki druku z profilu drukarni' : `warunki druku: ${WARUNKI_DRUKU[o.pdfx].nazwa}`;
      const kolory = !wektor
        ? (o.zdjeciaCmyk
          ? 'Obrazy stron są przeliczone na CMYK przez ten profil. Czarny i szary tekst, kształty i cienie idą samą czarną farbą (także gdy leżą na zdjęciu) i są zapisane bez strat, więc litery są ostre; same zdjęcia – czterema farbami, jak wynika z profilu, jako JPEG. Plik jest większy niż zwykłe obrazy stron.'
          : 'Obrazy stron zostają w RGB z opisem sRGB – na farby drukarskie przeliczy je drukarnia według dołączonego profilu.')
        : `${o.cmyk ? 'Tekst i kształty są przeliczone na CMYK przez ten profil (czerń i szarości samą czarną farbą).' : 'Tekst i kształty zostają w RGB z opisem sRGB.'} ${o.zdjeciaCmyk ? 'Zdjęcia są przeliczone na CMYK przez ten profil, w rozdzielczości z pola „Jakość” (zdjęcia JPEG zostają JPEG-iem w czterech farbach, pozostałe obrazy bez strat) – plik będzie większy.' : 'Zdjęcia zostają w RGB z opisem sRGB – na farby przeliczy je drukarnia według dołączonego profilu (to zgodne z PDF/X-4).'}`;
      z.opisPdfx = tt('oknoPdf.plikPdfX4', { papier, kolory, x: o.pdfx === 'fogra39' ? tt('oknoPdf.profilPapieruPowlekanegoDodaje') : '' });
    }
    // Układ arkuszy (#131C): broszura, składki, 2 albo 4 strony na arkuszu.
    const arkusze = o.uklad !== 'zwykly';
    // PDF do czytania: domyślnie dla zwykłego pliku; przy PDF/X i arkuszach – wyłączone.
    z.nawigacjaWylaczona = Boolean(o.pdfx) || arkusze;
    const opcjeOkna = { ...this.widok.opcje };
    if (!this.nawigacjaRecznie) opcjeOkna.nawigacja = !o.pdfx && !arkusze;
    z.opcje = opcjeOkna;
    const projekt = this.zrodlo.projekt();
    const egz = wybierzEgzemplarze(this.ciag, o);
    z.opisArkuszy = arkusze ? tt('oknoPdf.stronyStojaRownoDo', { opisPlanu: opisPlanu(egz.length, o), x: o.formatArkusza === 'auto' ? '' : tt('oknoPdf.iWRaziePotrzeby'), x2: o.uklad === 'broszura' || o.uklad === 'skladki' ? tt('oknoPdf.iZlamuPrzerywane') : '' }) : '';
    const pliki = planPlikow(projekt, egz, o);
    const powielone = egz.filter((e) => e.nrEgz > 1).length;
    const stron = tt('oknoPdf.tekst', { egzIle: egz.length });
    z.podsumowanie = egz.length
      ? tt('oknoPdf.doEksportu', { stron, x: powielone ? tt('oknoPdf.wTymZPowielen', { powielone }) : '', x2: pliki.length > 1 ? tt('oknoPdf.pdfWJednymArchiwum', { plikiIle: pliki.length }) : '' })
      : tt('oknoPdf.wWybranymZakresieNie');
    const uwagaStron = o.zakres === 'strony' ? uwagaZakresu(o.strony, this.ciag.egzemplarze.length) : null;
    if (uwagaStron) z.podsumowanie = `${uwagaStron} ${z.podsumowanie}`;
    // Podsumowanie zwiniętej sekcji „Zaawansowane”: jakość, kolory, standard, podział.
    const jakosc = this.widok.jakosci.find((j) => j.wartosc === String(o.dpi))?.tekst;
    z.zaawansowaneOpis = [arkusze ? skrot(tt(NAPISY.uklad[o.uklad])) : '', skrot(jakosc), o.cmyk && wektor ? 'CMYK' : 'RGB', o.pdfx ? 'PDF/X-4' : '', skrot(tt(NAPISY.podzial[o.podzial]))].filter(Boolean).join(' · ');
    z.eksportujWylaczony = this.trwa || !egz.length || (o.pdfx === 'wlasny' && !this.profilWlasny);
    flushSync(() => this.ustaw(z));
    if (arkusze) pokazPlanArkuszy($('#pdf-plan-arkuszy'), egz, o);
  }

  async eksportuj() {
    if (this.trwa) return;
    // Poważne uwagi (#420): tekst ucięty, brak obrazu albo czcionki, zdjęcie poniżej 150 dpi… – najpierw pytanie.
    const powazne = this.powazneUwagi || [];
    if (powazne.length) {
      const lista = powazne.slice(0, 3).map((u) => `• ${u.opis}`).join('\n') + (powazne.length > 3 ? `\n${tt('oknoPdf.iJeszcze', { n: powazne.length - 3 })}` : '');
      const tak = await potwierdz(tt('oknoPdf.powazneTytul', { n: powazne.length }), `${lista}\n\n${tt('oknoPdf.powazneTresc')}`, tt('oknoPdf.eksportujMimoTo'), true, tt('oknoPdf.wrocIPopraw'));
      if (!tak) return;
    }
    const o = this.opcje();
    if (zapamietajEksport(this.zrodlo.projekt(), { format: 'pdf', zakres: o.zakres, sekcje: o.sekcje, strony: o.strony })) this.zrodlo.zapiszProjekt();
    this.trwa = true; this.przerwane = false;
    const komunikat = (tekst) => this.ustaw({ komunikat: tekst });
    this.ustaw({ trwa: true, eksportujWylaczony: true, komunikat: tt('oknoPdf.przygotowujeStrony') });
    // Wspólny wskaźnik postępu (js/postep.js): pasek „strona i z n” i „Anuluj”, jak przy innych dłuższych czynnościach.
    const pasek = postep(tt('oknoPdf.eksportDoPdf'), { anuluj: () => { this.przerwane = true; } });
    try {
      const krok = (i, n) => { komunikat(tt('oknoPdf.stronaZ', { i, n })); pasek.krok(i, n); };
      // Duży projekt (#338): plik robi serwer – urządzenie nie mieli setek stron; przy kłopocie z serwerem – jak dotąd.
      const wynik = await pdfNaSerwerze(this.zrodlo.projekt(), this.opcje(), {
        postep: krok, przerwij: () => this.przerwane, start: () => { pasek.opis(tt('oknoPdf.eksportDoPdfPlik')); komunikat(tt('oknoPdf.plikRobiSerwerMakietki')); },
      }) || await eksportujPdf(this.zrodlo.projekt(), {
        ...this.opcje(),
        postep: krok,
        przerwij: () => this.przerwane,
      });
      this.ostatni = wynik; // do testów i ponownego pobrania
      pobierz(wynik.nazwa, URL.createObjectURL(wynik.blob));
      this.trwa = false;
      this.okno.close();
      // Co w pliku wektorowym zapisano inaczej niż tekstem i wektorem: osobno obrazy, osobno tekst jako krzywe.
      const lista = (pary) => pary.map(([powod, n]) => `${powod}${n > 1 ? ` (${n})` : ''}`).join('; ');
      const suma = (pary) => pary.reduce((s, [, n]) => s + n, 0);
      const jakoObraz = wynik.uwagi || [];
      const jakoKrzywe = wynik.krzywe || [];
      const ile = suma(jakoObraz);
      const ileKrzywych = suma(jakoKrzywe);
      const czesci = [`Gotowe: ${wynik.nazwa}${ile || ileKrzywych ? '.' : ''}`];
      if (ile) czesci.push(tt('oknoPdf.jakoObraz', { ile, lista: lista(jakoObraz) }));
      if (ileKrzywych) czesci.push(tt('oknoPdf.tekstJakoKrzyweNie', { ileKrzywych, lista: lista(jakoKrzywe) }));
      powiadom(czesci.join(' '));
    } catch (blad) {
      komunikat(blad instanceof Przerwano ? tt('oknoPdf.eksportPrzerwany') : (blad.message || tt('oknoPdf.nieUdaloSiePrzygotowac')));
    } finally {
      pasek.koniec();
      this.trwa = false;
      this.ustaw({ trwa: false });
      this.odswiez();
    }
  }
}

// ---------- PDF dużego projektu na serwerze (#338) ----------
// Od PROG_PDF_SERWERA stron w pliku (jeden plik, bez własnego profilu ICC): zlecenie do serwera (projekt i opcje
// okna), postęp stron, plik z konta (pobrany i usunięty z serwera). null – robi urządzenie.
export const PROG_PDF_SERWERA = 150;
const czekaj = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
async function pdfNaSerwerze(projekt, opcje, { postep: krok, przerwij, start }) {
  if (globalThis.__bezSerwera || !navigator.onLine || opcje.profilWlasny || opcje.podzial !== 'jeden') return null;
  if (wybierzEgzemplarze(rozwin(projekt), opcje).length < (globalThis.__progPdfSerwera ?? PROG_PDF_SERWERA)) return null;
  try {
    if (!chmura.chmuraSkonfigurowana() || !await chmura.biezacyUzytkownik()) return null;
    // Projekt bez treści plików, które są już na koncie (serwer bierze je z magazynu).
    const kopia = JSON.parse(JSON.stringify(projekt));
    for (const z of Object.values(kopia.zasoby || {})) if (z?.sciezka && !String(z.sciezka).startsWith('ai:')) delete z.dataUrl;
    const { id } = await chmura.zlecPdfNaSerwerze(kopia, opcje);
    start();
    for (let proba = 0; proba < 1800; proba += 1) {
      await czekaj(proba ? 2000 : 800);
      if (przerwij()) throw new Przerwano();
      const st = await chmura.stanRysowaniaLinku(projekt.id, 'pdf');
      if (st.id && id && st.id !== id) continue;
      if (st.stan === 'rysuje' && st.wszystkie) krok(st.gotowe || 0, st.wszystkie);
      if (st.stan === 'gotowe' && st.plik) return { blob: await chmura.odbierzPlikSerwera(st.plik), nazwa: st.nazwa, uwagi: [], krzywe: [], naSerwerze: true };
      if (['blad', 'limit', 'brak'].includes(st.stan)) return null;
    }
    return null;
  } catch (e) {
    if (e instanceof Przerwano) throw e;
    return null;
  }
}

// Podgląd układu: miniaturki arkuszy z numerami stron (pierwsze 12 stron arkuszy; reszta jako „…”).
export function pokazPlanArkuszy(lista, egz, o) {
  const plan = planImpozycji(egz.length, o);
  const numer = (i) => (i === null || i === undefined ? '' : String(egz[i]?.nr ?? i + 1));
  const broszura = o.uklad === 'broszura' || o.uklad === 'skladki';
  const pozycje = plan.strony.slice(0, 12).map((a, k) => {
    const li = document.createElement('li');
    li.className = `arkusz-planu${a.wiersze > 1 ? ' cztery' : ''}${a.falc ? ' falc' : ''}`;
    li.title = broszura ? tt('oknoPdf.arkusz', { x: Math.floor(k / 2) + 1, x2: k % 2 ? tt('oknoPdf.tyl') : tt('oknoPdf.przod') }) : tt('oknoPdf.arkusz2', { x: k + 1 });
    li.innerHTML = a.pola.map((i) => `<span class="${i === null ? 'pusta' : ''}">${numer(i)}</span>`).join('') + (broszura ? `<small>${Math.floor(k / 2) + 1}${k % 2 ? ' tył' : ' przód'}</small>` : '');
    return li;
  });
  if (plan.strony.length > 12) pozycje.push(Object.assign(document.createElement('li'), { className: 'arkusz-planu reszta', textContent: `+${plan.strony.length - 12}` }));
  lista.replaceChildren(...pozycje);
}
