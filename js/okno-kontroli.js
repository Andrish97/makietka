// Okno „Sprawdź przed drukiem”: uwagi do całego projektu, już po powieleniu serii.

import { $, powiadom } from './ui.js';
import { rozwin } from './serie.js';
import { sprawdzProjekt } from './kontrola.js';
import { sprawdzMieszczenie } from './kontrola-skladu.js';
import { t, jezykDat } from './jezyk.js';
import { powazna, najpierwPowazne } from './kontrola-powaga.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

// Przyciski przy uwadze. Przy uwadze z numerami stron jest „Pokaż” – otwiera podgląd na pierwszej z tych stron (już
// z danymi tego powielenia); przy uwadze o konkretnym elemencie także „Otwórz wzór” – stronę w edytorze, z zaznaczonym
// elementem. Treść okna rysuje React (interfejs/src/okna/Kontrola.tsx); tu stan i akcje.
export function przyciskiUwagi(u, { wPodgladzie, wzor, napraw } = {}) {
  const p = [];
  const dodaj = (napis, tytul, czynnosc) => p.push({ napis, tytul, czynnosc });
  if (wPodgladzie && u.strony?.length) dodaj('Pokaż', 'Pokaż tę stronę w podglądzie – z danymi tego powielenia', () => wPodgladzie(Math.min(...u.strony)));
  if (wzor && u.idStrony) dodaj('Otwórz wzór', 'Otwórz stronę-wzór w edytorze i zaznacz element', () => wzor(u.idStrony, u.idObiektu));
  if (napraw && u.naprawa === 'kolory_trybu') dodaj('Zamień na dozwolone', 'Zamień kolory spoza trybu kolorów na najbliższe dozwolone (czerń albo kolor trybu)', () => napraw(u));
  if (napraw && u.naprawa === 'z_importu') dodaj('Sprawdzone', 'Usuń oznaczenie „z importu” z tego elementu', () => napraw(u));
  if (napraw && u.naprawa === 'znaki') dodaj(t('oknoKontroli.poprawZnaki'), t('oknoKontroli.poprawZnakiTytul'), () => napraw(u));
  if (napraw && u.naprawa === 'wyklejki') dodaj('Dodaj wyklejki', 'Dodaj brakujące wyklejki (czyste) – przednią za okładką i tylną na końcu', () => napraw(u));
  return p;
}

export class OknoKontroli {
  // projekt() → bieżący projekt; przedSprawdzeniem() – płótno oddaje treść do projektu;
  // pokaz(idStrony, idObiektu) – otwiera stronę-wzór i zaznacza element;
  // pokazWPodgladzie(nr) – otwiera podgląd na stronie o tym numerze w wydruku.
  constructor({ projekt, przedSprawdzeniem, pokaz, pokazWPodgladzie, napraw }) {
    this.zrodlo = { projekt, przedSprawdzeniem, pokaz, pokazWPodgladzie, napraw };
    this.okno = $('#dlg-kontrola');
    this.nr = 0;
    this.widok = { uwagi: [], stan: '', kopiujGotowe: false };
    this.sluchacze = new Set();
    this.okno.addEventListener('close', () => { this.nr += 1; });
    flushSync(() => zamontuj('kontrola', this.okno, {
      akcje: {
        sluchaj: (f) => { this.sluchacze.add(f); return () => this.sluchacze.delete(f); },
        stan: () => this.widok,
        kopiuj: () => this.kopiujRaport(),
        zamknij: () => this.okno.close(),
      },
    }));
    dodajUchwyt(this.okno); // React wyczyścił okno przy pierwszym rysowaniu
  }

  ustaw(zmiany) {
    this.widok = { ...this.widok, ...zmiany };
    for (const f of this.sluchacze) f();
  }

  pokazUwagi(uwagi, pokaz) {
    this.ustaw({ uwagi: uwagi.map((u) => ({ opis: u.opis, powazna: powazna(u), przyciski: przyciskiUwagi(u, pokaz) })) });
  }

  // Raport podsumowujący (#419): wszystkie uwagi jako zwykły tekst – do wklejenia w wiadomości, notatce
  // albo rozmowie z AI. Nagłówek z nazwą projektu, datą i liczbą uwag, potem uwagi ponumerowane.
  raport() {
    const projekt = this.zrodlo.projekt();
    const data = new Date().toLocaleString(jezykDat(), { dateStyle: 'medium', timeStyle: 'short' });
    const uwagi = this.uwagi || [];
    return [
      t('oknoKontroli.raportNaglowek', { nazwa: projekt?.nazwa || '' }),
      data,
      this.widok.stan,
      '',
      ...uwagi.map((u, i) => `${i + 1}. ${u.opis}`),
    ].join('\n');
  }

  async kopiujRaport() {
    try {
      await navigator.clipboard.writeText(this.raport());
      powiadom(t('oknoKontroli.skopiowanoRaport', { n: (this.uwagi || []).length }));
    } catch {
      powiadom(t('oknoKontroli.nieUdaloSieSkopiowac'), true);
    }
  }

  async otworz() {
    this.zrodlo.przedSprawdzeniem();
    const projekt = this.zrodlo.projekt();
    const ciag = rozwin(projekt);
    const nr = this.nr += 1;
    // „Kopiuj raport” cały czas widoczny (#422), w trakcie sprawdzania tekstów (duży projekt – nawet kilkanaście
    // sekund) wyszarzony (#423) – raport byłby niepełny. Wcześniej przycisk znikał do końca sprawdzania i nie
    // wracał, gdy sprawdzanie się przerwało; po błędzie jest aktywny (kopiuje pozostałe uwagi).
    this.ustaw({ kopiujGotowe: false });
    this.uwagi = null;
    const pokaz = {
      wzor: (idStrony, idObiektu) => { this.okno.close(); this.zrodlo.pokaz(idStrony, idObiektu); },
      wPodgladzie: this.zrodlo.pokazWPodgladzie ? (nrStrony) => { this.okno.close(); this.zrodlo.pokazWPodgladzie(nrStrony); } : null,
      napraw: this.zrodlo.napraw ? async (u) => { await this.zrodlo.napraw(u); this.okno.close(); this.otworz(); } : null,
    };
    let uwagi = najpierwPowazne(sprawdzProjekt(projekt, ciag));
    this.uwagi = uwagi;
    flushSync(() => {
      this.pokazUwagi(uwagi, pokaz);
      this.ustaw({ stan: t('oknoKontroli.sprawdzamCzyTekstyMieszcza', { egzemplarzeIle: ciag.egzemplarze.length }) });
    });
    this.okno.showModal();
    let teksty = [];
    try {
      teksty = await sprawdzMieszczenie(projekt, ciag, { przerwij: () => nr !== this.nr });
    } catch (e) {
      if (nr !== this.nr) return;
      console.error(e);
      flushSync(() => this.ustaw({ stan: t('oknoKontroli.nieUdaloSieSprawdzicTekstow', { blad: e?.message || '' }), kopiujGotowe: true }));
      return;
    }
    if (nr !== this.nr) return;
    uwagi = najpierwPowazne([...uwagi, ...teksty]);
    this.pokazUwagi(uwagi, pokaz);
    const powazneIle = uwagi.filter(powazna).length;
    const opisStanu = !uwagi.length ? t('oknoKontroli.wszystkoWPorzadkuBez', { egzemplarzeIle: ciag.egzemplarze.length })
      : powazneIle ? t('oknoKontroli.wTymPowazne', { uwagiIle: uwagi.length, powazneIle })
        : t('oknoKontroli.doSprawdzeniaZadnaNie', { uwagiIle: uwagi.length });
    this.uwagi = uwagi; // do testów i raportu
    flushSync(() => this.ustaw({ stan: opisStanu, kopiujGotowe: true }));
  }
}
