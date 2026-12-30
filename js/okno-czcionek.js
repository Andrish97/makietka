// Okno „Czcionki”: własne pliki czcionek projektu i lista czcionek wbudowanych. Treść okna rysuje React
// (interfejs/src/okna/Czcionki.tsx); tu stan i akcje.

import { $, powiadom, potwierdz, pobierz } from './ui.js';
import { uid } from './projekt.js';
import { zPostepem } from './postep.js';
import {
  CZCIONKI, ROZSZERZENIA_CZCIONEK, dodajCzcionkiDoProjektu, zarejestrujCzcionkiProjektu, nazwaOdmiany, uzyteCzcionki,
} from './czcionki.js';
import { mojeCzcionki, zapamietaj, zapomnij, dodajRodzineDoProjektu, kluczOdmiany } from './moje-czcionki.js';
import { t } from './jezyk.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { dodajUchwyt } from './zaslonki.js';

const probki = new Map(); // rodzina ze zbioru → nazwa, pod którą przeglądarka zna jej próbkę

// Rodzaje czcionek z js/zestaw-czcionek.js → klucze napisów.
const RODZAJE = { bezszeryfowa: 'czcionkiOkno.rodzajBezszeryfowa', szeryfowa: 'czcionkiOkno.rodzajSzeryfowa', 'wąska': 'czcionkiOkno.rodzajWaska', 'odręczna': 'czcionkiOkno.rodzajOdreczna', ozdobna: 'czcionkiOkno.rodzajOzdobna', maszynowa: 'czcionkiOkno.rodzajMaszynowa' };

export class OknoCzcionek {
  // projekt() → bieżący projekt; przedZmiana() – płótno oddaje treść do projektu;
  // poZmianie(rodzina) – zapis i ponowne wczytanie strony (tekst trzeba zmierzyć od nowa);
  // wlasciciel() – czyje są „Moje czcionki”; poZmianieZbioru() – po zmianie tego zbioru.
  constructor({ projekt, przedZmiana, poZmianie, wlasciciel = () => 'lokalny', poZmianieZbioru = () => {} }) {
    this.zrodlo = { projekt, przedZmiana, poZmianie, wlasciciel, poZmianieZbioru };
    this.okno = $('#dlg-czcionki');
    this.plik = $('#pliki-czcionki');
    this.plik.accept = ROZSZERZENIA_CZCIONEK.map((r) => `.${r}`).join(',');
    this.plik.addEventListener('change', async (e) => { const pliki = [...e.target.files]; e.target.value = ''; await this.dodaj(pliki); });
    this.widok = { wlasne: [], moje: [], zestaw: [] };
    this.sluchacze = new Set();
    flushSync(() => zamontuj('czcionki', this.okno, {
      akcje: {
        sluchaj: (f) => { this.sluchacze.add(f); return () => this.sluchacze.delete(f); },
        stan: () => this.widok,
        zamknij: () => this.okno.close(),
        wgraj: () => this.wybierzPliki(),
        usun: (id) => this.usun(id),
        zmienRodzine: (id, nazwa) => this.zmienRodzine(id, nazwa),
        dodajZMoich: (rodzina) => this.dodajZMoich(rodzina),
        usunZMoich: (rodzina) => this.usunZMoich(rodzina),
        pobierzZestaw: (rodziny) => this.pobierzZestaw(rodziny),
      },
    }));
    dodajUchwyt(this.okno); // React wyczyścił okno przy pierwszym rysowaniu
  }

  ustaw(zmiany) {
    this.widok = { ...this.widok, ...zmiany };
    for (const f of this.sluchacze) f();
  }

  otworz() { this.rysuj(); this.okno.showModal(); }

  wybierzPliki() { this.plik.click(); }

  rysuj() {
    const p = this.zrodlo.projekt();
    const uzyte = uzyteCzcionki(p);
    const wlasne = [...(p.czcionki || [])].sort((a, b) => a.rodzina.localeCompare(b.rodzina, 'pl') || a.waga - b.waga || a.kursywa - b.kursywa);
    flushSync(() => this.ustaw({
      wlasne: wlasne.map((c) => ({ id: c.id, rodzina: c.rodzina, waga: c.waga, kursywa: Boolean(c.kursywa), opis: `${nazwaOdmiany(c)} · ${p.zasoby[c.id]?.nazwa || t('czcionkiOkno.plik')}${uzyte.has(c.rodzina) ? ` · ${t('czcionkiOkno.uzywana')}` : ''}` })),
      // Oficjalny zestaw czcionek aplikacji: próbka każdej rodziny i pobieranie jej plików.
      zestaw: CZCIONKI.map((c) => ({ nazwa: c.nazwa, opis: this._opisZestawu(c.nazwa, uzyte) })),
    }));
    this.rysujMoje();
  }

  _opisZestawu(rodzina, uzyte) {
    const c = CZCIONKI.find((x) => x.nazwa === rodzina);
    const odmiany = [t(c.pogrubiona ? 'czcionkiOkno.zwyklaIPogrubiona' : 'czcionkiOkno.jednaGrubosc'), t(c.kursywa ? 'czcionkiOkno.prostaIKursywa' : 'czcionkiOkno.bezKursywy')].join(', ');
    return `${t(RODZAJE[c.rodzaj] || '') || c.rodzaj} · ${odmiany}${uzyte.has(rodzina) ? ` · ${t('czcionkiOkno.uzywanaWTymProjekcie')}` : ''}`;
  }

  // Pliki TTF oficjalnego zestawu (całego albo jednej rodziny) jako archiwum ZIP.
  async pobierzZestaw(rodziny) {
    try {
      const { zestawCzcionek } = await import('./eksport.js');
      const wynik = await zestawCzcionek(rodziny);
      this.ostatniZestaw = wynik; // do testów
      pobierz(wynik.nazwa, URL.createObjectURL(wynik.blob));
    } catch (e) { powiadom(t('oknoCzcionek.nieUdaloSiePrzygotowac', { message: e.message }), true); }
  }

  // „Moje czcionki”: rodziny wgrane w innych projektach, których w tym jeszcze nie ma.
  async rysujMoje() {
    const p = this.zrodlo.projekt();
    const wProjekcie = new Set((p.czcionki || []).map((c) => c.rodzina));
    let moje = [];
    try { moje = (await mojeCzcionki(this.zrodlo.wlasciciel())).filter((c) => !wProjekcie.has(c.rodzina)); } catch { /* przeglądarka bez pamięci lokalnej */ }
    const rodziny = new Map();
    for (const c of moje) rodziny.set(c.rodzina, [...(rodziny.get(c.rodzina) || []), c]);
    const wpisy = [...rodziny].map(([rodzina, odmiany]) => ({ rodzina, styl: null, opis: t('oknoCzcionek.tekst', { join: odmiany.map(nazwaOdmiany).join(', '), odmianyIle: odmiany.length }) }));
    flushSync(() => this.ustaw({ moje: wpisy }));
    for (const [rodzina, odmiany] of rodziny) {
      const wzor = odmiany.find((c) => c.waga === 400 && !c.kursywa) || odmiany[0];
      this._probka(wzor).then((nazwa) => {
        if (!nazwa) return;
        const styl = { fontFamily: `"${nazwa}"`, fontWeight: wzor.waga, fontStyle: wzor.kursywa ? 'italic' : 'normal' };
        this.ustaw({ moje: this.widok.moje.map((m) => (m.rodzina === rodzina ? { ...m, styl } : m)) });
      });
    }
  }

  // Próbka pisma dla czcionki, której nie ma w projekcie: osobna nazwa, żeby nie mieszała się z czcionkami projektu.
  async _probka(c) {
    if (probki.has(c.id)) return probki.get(c.id);
    const nazwa = `probka-pisma-${probki.size + 1}`;
    try {
      const face = new FontFace(nazwa, await (await fetch(c.dataUrl)).arrayBuffer(), { weight: String(c.waga), style: c.kursywa ? 'italic' : 'normal' });
      await face.load();
      document.fonts.add(face);
      probki.set(c.id, nazwa);
      return nazwa;
    } catch { return null; }
  }

  // Dodaje do projektu rodzinę z „Moich czcionek” (wszystkie jej odmiany).
  async dodajZMoich(rodzina) {
    this.zrodlo.przedZmiana();
    const ile = await dodajRodzineDoProjektu(this.zrodlo.wlasciciel(), this.zrodlo.projekt(), rodzina, uid);
    if (!ile) { powiadom(t('oknoCzcionek.nieZnalezionoCzcionkiW', { rodzina }), true); return; }
    powiadom(t('oknoCzcionek.dodanoDoProjektuCzcionke', { rodzina, ile }));
    await this.zrodlo.poZmianie(rodzina);
    await this.zrodlo.poZmianieZbioru();
    if (this.okno.open) this.rysuj();
  }

  async usunZMoich(rodzina) {
    await zapomnij(this.zrodlo.wlasciciel(), rodzina);
    powiadom(t('oknoCzcionek.usunietoZMoichCzcionek', { rodzina }));
    await this.zrodlo.poZmianieZbioru();
    if (this.okno.open) this.rysuj();
  }

  // Dodaje pliki; zwraca wpisy dodanych czcionek.
  async dodaj(pliki) {
    if (!pliki.length) return [];
    this.zrodlo.przedZmiana();
    const { dodane, odrzucone } = await zPostepem(pliki.length > 1 ? `Wczytywanie czcionek (${pliki.length})…` : 'Wczytywanie czcionki…', () => dodajCzcionkiDoProjektu(this.zrodlo.projekt(), pliki, uid));
    if (odrzucone.length) powiadom(t('oknoCzcionek.nieUdaloSieWczytac', { join: odrzucone.join(', ') }), true);
    if (dodane.length) {
      const rodziny = [...new Set(dodane.map((c) => c.rodzina))];
      powiadom(t('oknoCzcionek.dodano', { dodaneIle: dodane.length, join: rodziny.join(', ') }));
      await this.zrodlo.poZmianie(rodziny[0]);
      try { await zapamietaj(this.zrodlo.wlasciciel(), this.zrodlo.projekt(), dodane); } catch { /* zbiór jest tylko ułatwieniem */ }
      this.zrodlo.poZmianieZbioru();
    }
    if (this.okno.open) this.rysuj();
    return dodane;
  }

  async usun(id) {
    const p = this.zrodlo.projekt();
    const c = p.czcionki.find((x) => x.id === id);
    if (!c) return;
    const ostatnia = p.czcionki.filter((x) => x.rodzina === c.rodzina).length === 1;
    const wUzyciu = ostatnia && uzyteCzcionki(p).has(c.rodzina);
    if (wUzyciu && !await potwierdz(t('oknoCzcionek.usunacCzcionke', { rodzina: c.rodzina }), t('oknoCzcionek.tekstyKtoreJejUzywaja'), t('oknoCzcionek.usunCzcionke'), true)) return;
    this.zrodlo.przedZmiana();
    p.czcionki = p.czcionki.filter((x) => x !== c);
    delete p.zasoby[id];
    await zarejestrujCzcionkiProjektu(p);
    await this.zrodlo.poZmianie(null);
    this.rysuj();
    this.zrodlo.poZmianieZbioru();
  }

  // Poprawka nazwy rodziny (gdy plik nie podaje jej dobrze). Teksty z dawną nazwą przechodzą na nową.
  async zmienRodzine(id, nazwa) {
    const p = this.zrodlo.projekt();
    const c = p.czcionki.find((x) => x.id === id);
    const nowa = nazwa.replace(/["{}]/g, '').trim();
    if (!c || !nowa || nowa === c.rodzina) { this.rysuj(); return; }
    this.zrodlo.przedZmiana();
    const stara = c.rodzina;
    const staryKlucz = kluczOdmiany(c);
    c.rodzina = nowa;
    // „Moje czcionki” idą za poprawioną nazwą.
    try { await zapomnij(this.zrodlo.wlasciciel(), stara, staryKlucz); await zapamietaj(this.zrodlo.wlasciciel(), p, [c]); } catch { /* zbiór jest tylko ułatwieniem */ }
    if (!p.czcionki.some((x) => x.rodzina === stara)) {
      const popraw = (obiekty) => {
        for (const o of obiekty || []) {
          if (o.fontFamily === stara) o.fontFamily = nowa;
          for (const s of Array.isArray(o.styles) ? o.styles : []) if (s.style?.fontFamily === stara) s.style.fontFamily = nowa;
          if (Array.isArray(o.objects)) popraw(o.objects);
        }
      };
      for (const s of p.strony) popraw(s.obiekty);
      for (const w of p.wzorce) popraw(w.obiekty);
      for (const s of p.style || []) if (s.fontFamily === stara) s.fontFamily = nowa;
    }
    await zarejestrujCzcionkiProjektu(p);
    await this.zrodlo.poZmianie(null);
    this.rysuj();
    this.zrodlo.poZmianieZbioru();
  }
}
