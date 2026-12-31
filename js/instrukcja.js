// Instrukcja – podręcznik aplikacji (decyzja #114), w układzie podręcznika Familiady:
// części → rozdziały (każdy na osobnej stronie) → numerowane podrozdziały.
// Treść: js/instrukcja-tresc.js, budowana skryptem scripts/instrukcja-buduj.cjs z docs/instrukcja/*.md.
// Zrzuty: img/instrukcja/*.png (ciemne w img/instrukcja/ciemny/), robi je scripts/zrzuty-instrukcji.cjs.
//
// Nawigacja: strona główna (części z listą rozdziałów), spis z lewej – części, rozdziały, a przy
// otwartym rozdziale jego podrozdziały; Poprzedni / Następny w stopce. Na wąskim ekranie spis otwiera
// przycisk z nazwą bieżącego rozdziału, a podrozdziały pokazuje „W tym rozdziale” nad treścią.

import { wstawIkony } from './ikony.js';
import { SKROTY, opisKlawiszy } from './skroty.js';
import { POLA_DOKUMENTU, ZAPISY_LICZB, nazwaPola } from './pola.js';
import { czyCiemny } from './motyw.js';
import { biezacyJezyk, t as tt } from './jezyk.js';
import { zamontuj, flushSync } from './react/wyspy.js';
import { CZESCI as CZESCI_PL, ROZDZIALY as ZRODLO_PL } from './instrukcja-tresc.js';
// Klawisze skrótu: „Ctrl++” to Ctrl i plus – plus jako klawisz nie może zniknąć przy dzieleniu (#174).
const klawiszeSkrotu = (t) => t.split(/\+(?!$)/).map((k) => k || '+');


// Rozdziały z nazwą części (grupa) i tekstem do wyszukiwania (rozdział i każdy podrozdział).
const naTekst = (html) => String(html || '').replace(/<pre>[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').toLowerCase();
const zGrupa = (lista) => lista.map((r) => ({ ...r, grupa: r.czesc }));
// Treść w języku interfejsu (#346): js/instrukcja-tresc-<język>.js – ta sama budowa co po polsku; brak pliku – polska.
export let ROZDZIALY = zGrupa(ZRODLO_PL);
export let CZESCI = CZESCI_PL;
const TRESCI = { en: () => import('./instrukcja-tresc-en.js'), uk: () => import('./instrukcja-tresc-uk.js') };
let jezykTresci = 'pl';
export async function wczytajTrescInstrukcji(j = biezacyJezyk()) {
  if (j === jezykTresci) return false;
  let m = { CZESCI: CZESCI_PL, ROZDZIALY: ZRODLO_PL };
  if (TRESCI[j]) { try { m = await TRESCI[j](); } catch { m = { CZESCI: CZESCI_PL, ROZDZIALY: ZRODLO_PL }; } }
  CZESCI = m.CZESCI;
  ROZDZIALY = zGrupa(m.ROZDZIALY);
  jezykTresci = j;
  return true;
}
export const tekstRozdzialu = (r) => naTekst(`${r.tytul} ${r.sekcje.map((s) => `${s.tytul} ${s.html}`).join(' ')}`);

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tabelaPol() {
  const pola = POLA_DOKUMENTU.map(([nazwa, opis]) => `<tr><td><code>{${nazwaPola(nazwa, jezykTresci)}}</code>${nazwaPola(nazwa, jezykTresci) !== nazwa ? ` <small>(<code>{${nazwa}}</code>)</small>` : ''}</td><td>${opis.replace(/\{[^}]+\}/g, (m) => `<code>${m}</code>`)}</td></tr>`).join('');
  const zapisy = ZAPISY_LICZB.map(([zapis, opis]) => `<tr><td><code>{${nazwaPola('nr', jezykTresci)}${zapis ? `:${zapis}` : ''}}</code></td><td>${opis}</td></tr>`).join('');
  return `<div class="tabela-instrukcji"><table><thead><tr><th>${tt('instrukcja.pole')}</th><th>${tt('instrukcja.znaczenie')}</th></tr></thead><tbody>${pola}</tbody></table></div>`
    + `<h4>${tt('instrukcja.zapisLiczby')}</h4><div class="tabela-instrukcji"><table><thead><tr><th>${tt('instrukcja.zapis')}</th><th>${tt('instrukcja.znaczenie')}</th></tr></thead><tbody>${zapisy}</tbody></table></div>`;
}

function tabelaSkrotow() {
  const grupy = [];
  for (const s of SKROTY) {
    let g = grupy.find((x) => x.nazwa === s.grupa);
    if (!g) { g = { nazwa: s.grupa, wiersze: [] }; grupy.push(g); }
    g.wiersze.push(`<tr><td>${klawiszeSkrotu(opisKlawiszy(s)).map((k) => `<kbd>${k}</kbd>`).join(' ')}</td><td>${s.opis}</td></tr>`);
  }
  return grupy.map((g) => `<h4>${g.nazwa}</h4><div class="tabela-instrukcji"><table class="skroty"><tbody>${g.wiersze.join('')}</tbody></table></div>`).join('');
}

async function kopiujTekst(tekst) {
  try { await navigator.clipboard.writeText(tekst); return true; } catch { /* niżej */ }
  const t = document.createElement('textarea');
  t.value = tekst; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}

const idSekcji = (id) => `s-${String(id).replace(/\./g, '-')}`;
const rozdzialNr = (nr) => ROZDZIALY.findIndex((r) => r.nr === String(nr));

// Okno rysuje React (interfejs/src/ekrany/Instrukcja.tsx); ta klasa trzyma stan, buduje treść i otwiera okno.
export class Instrukcja {
  constructor() {
    this.dlg = document.getElementById('dlg-instrukcja');
    this.stanOkna = { indeks: -1, sekcja: null, skok: 0, przewin: true, spisOtwarty: false, zapytanie: '', lupa: null, wersja: 0 }; // -1 = strona główna
    this.sluchacze = new Set();
    this.przygotujTresc();
    flushSync(() => zamontuj('instrukcja', this.dlg, {
      ster: {
        sluchaj: (f) => { this.sluchacze.add(f); return () => this.sluchacze.delete(f); },
        stan: () => this.stanOkna,
        ustaw: (z) => this.ustaw(z),
        dane: () => ({ czesci: CZESCI, rozdzialy: ROZDZIALY, teksty: this.teksty }),
        html: (i) => this.html(i),
        poRysowaniu: (el) => wstawIkony(el),
        przewinDo: (tresc, el) => this.przewinDo(tresc, el),
        pokaz: (i) => this.pokaz(i),
      },
    }));
    this.tresc = document.getElementById('instrukcja-tresc');
    // Zmiana motywu przy otwartej instrukcji podmienia zrzuty na pasujące.
    document.addEventListener('motyw', () => this.ustaw({ wersja: this.stanOkna.wersja + 1, sekcja: null, przewin: false }));
    // Nowy język: treść instrukcji i zrzuty w tym języku (#334, #346).
    document.addEventListener('jezyk', async () => {
      await wczytajTrescInstrukcji();
      this.przygotujTresc();
      this.ustaw({ wersja: this.stanOkna.wersja + 1, sekcja: null, przewin: false });
    });

    // Kliknięcia w spisie, na stronie głównej i w treści: rozdział, podrozdział, kopiowanie, powiększenie obrazu.
    this.dlg.addEventListener('click', async (e) => {
      const start = e.target.closest('[data-instrukcja-start]');
      if (start) { e.preventDefault(); this.pokaz(-1); return; }
      const cel = e.target.closest('[data-cel]');
      if (cel) { e.preventDefault(); this.przejdz(cel.dataset.cel); return; }
      const kop = e.target.closest('[data-kopiuj-prompt]');
      if (kop) {
        const ok = await kopiujTekst(kop.closest('.prompt-instrukcji').querySelector('pre').textContent);
        const tekst = kop.lastChild;
        const przed = tekst.textContent;
        tekst.textContent = ok ? tt('instrukcja.skopiowano') : tt('instrukcja.zaznaczISkopiujRecznie');
        setTimeout(() => { tekst.textContent = przed; }, 1800);
        return;
      }
      const obraz = e.target.closest('.instrukcja-tresc figure img');
      if (obraz) this.ustaw({ lupa: { src: obraz.getAttribute('src'), alt: obraz.alt } });
    });
    this.dlg.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.stanOkna.spisOtwarty) { e.preventDefault(); this.ustaw({ spisOtwarty: false }); return; }
      if (e.key === 'Escape' && this.stanOkna.lupa) { e.preventDefault(); this.ustaw({ lupa: null }); return; }
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowRight' && this.stanOkna.indeks < ROZDZIALY.length - 1) this.pokaz(this.stanOkna.indeks + 1);
      if (e.key === 'ArrowLeft' && this.stanOkna.indeks >= 0) this.pokaz(this.stanOkna.indeks - 1);
    });
    this.dlg.addEventListener('close', () => {
      this.ustaw({ spisOtwarty: false, lupa: null });
      // Instrukcja otwarta z adresu #/instrukcja – po zamknięciu adres wraca na poprzedni. Zdarzenie „close”
      // przychodzi z opóźnieniem: gdy instrukcja zdążyła się już otworzyć na nowo (np. z adresu), adres zostaje.
      const zAdresu = this.zAdresu;
      this.zAdresu = false;
      if (this.dlg.open) return;
      if (zAdresu && /^#\/(instrukcja|docs)/.test(location.hash)) history.replaceState(null, '', this.adresPrzed || '#/');
    });
  }

  get indeks() { return this.stanOkna.indeks; }

  // Zmiana stanu rysuje okno od razu (flushSync): kod i testy zaraz po otwarciu czytają treść.
  ustaw(zmiany) {
    this.stanOkna = { ...this.stanOkna, ...zmiany };
    flushSync(() => { for (const f of this.sluchacze) f(); });
  }

  przygotujTresc() {
    this.teksty = ROZDZIALY.map((r) => r.sekcje.map((s) => naTekst(`${r.tytul} ${s.tytul} ${s.html}`)));
  }

  html(i) {
    const r = ROZDZIALY[i];
    return (r ? this.stronaRozdzialu(r, i) : this.stronaGlowna())
      .replace(/<div[^>]*data-wstaw="pola"[^>]*><\/div>/g, () => tabelaPol())
      .replace(/<div[^>]*data-wstaw="skroty"[^>]*><\/div>/g, () => tabelaSkrotow());
  }

  otworz(indeks = -1) {
    if (!this.dlg.open) this.zAdresu = false;
    this.pokaz(indeks);
    if (!this.dlg.open) this.dlg.showModal();
    this.tresc.focus({ preventScroll: true });
  }

  // Z adresu #/instrukcja – zapamiętuje adres sprzed, żeby po zamknięciu do niego wrócić.
  // cel – „25” albo „25.10” z adresu #/instrukcja/<cel> (link do dokumentacji łącznika AI dla katalogu Claude).
  otworzZAdresu(adresPrzed, cel = null) {
    this.adresPrzed = adresPrzed;
    if (cel && /^\d+(\.\d+)?$/.test(cel) && rozdzialNr(cel.split('.')[0]) >= 0) this.przejdz(cel);
    else this.otworz(-1);
    this.zAdresu = true;
  }

  otworzRozdzial(tytul) {
    // Wywołania w kodzie podają polski tytuł – rozdział o tym samym numerze w bieżącym języku.
    const i = ZRODLO_PL.findIndex((r) => r.tytul === tytul);
    this.otworz(Math.max(0, i >= 0 ? i : ROZDZIALY.findIndex((r) => r.tytul === tytul)));
  }

  // „7” – rozdział, „7.3” – podrozdział (strona rozdziału przewinięta do niego).
  przejdz(cel) {
    const [nr] = String(cel).split('.');
    const i = rozdzialNr(nr);
    if (i < 0) return;
    if (!this.dlg.open) this.dlg.showModal();
    this.pokaz(i, { sekcja: String(cel).includes('.') ? cel : null });
  }

  zamknij() {
    this.dlg.close();
  }

  pokaz(i, { sekcja = null } = {}) {
    if (i < -1 || i >= ROZDZIALY.length) return;
    this.ustaw({ indeks: i, sekcja, przewin: true, skok: this.stanOkna.skok + 1, spisOtwarty: false });
  }

  stronaGlowna() {
    return `<header class="instrukcja-naglowek"><h1 class="instrukcja-h1">${tt('instrukcja.tytulGlowny')}</h1>`
      + `<p class="instrukcja-lead">${tt('instrukcja.lead')}</p></header>`
      + `<div class="instrukcja-czesci">${CZESCI.map((c) => `<section class="karta-czesci"><h2><span data-ikona="${c.ikona}" data-rozmiar="18"></span>${tt('instrukcja.czesc')} ${c.nr}. ${esc(c.tytul)}</h2>`
        + `<p class="ciche">${esc(c.opis)}</p><ol>${c.rozdzialy.map((nr) => `<li><a href="#" data-cel="${nr}"><small>${nr}</small>${esc(ROZDZIALY[rozdzialNr(nr)].tytul)}</a></li>`).join('')}</ol></section>`).join('')}</div>`;
  }

  stronaRozdzialu(r, i) {
    // Zrzuty w języku interfejsu (#334): img/instrukcja/<język>/[ciemny/]; gdy jakiegoś brakuje – polski.
    const motyw = czyCiemny() ? 'ciemny/' : '';
    const j = biezacyJezyk();
    const katalog = `img/instrukcja/${j !== 'pl' ? `${j}/` : ''}${motyw}`;
    const zapas = `img/instrukcja/${motyw}`;
    const html = r.sekcje.map((s) => `<section class="podrozdzial" id="${idSekcji(s.id)}" data-sekcja="${s.id}"><h2><small>${s.id}</small>${esc(s.tytul)}</h2>${s.html}</section>`).join('')
      .replace(/src="img\/instrukcja\/([^"]+)"/g, (_, plik) => (katalog === zapas ? `src="${zapas}${plik}"`
        : tt('instrukcja.srcOnerrorThisOnerror', { katalog, plik, zapas })));
    // Bez okruszków (#169): część i rozdział pokazuje już spis z boku, a na telefonie przycisk nad treścią.
    return `<header class="instrukcja-naglowek"><h1 class="instrukcja-h1"><small>${r.nr}.</small> ${esc(r.tytul)}</h1>`
      + (r.wstep ? `<p class="instrukcja-lead wstep-rozdzialu">${r.wstep}</p>` : '')
      + (r.sekcje.length > 1 ? `<nav class="w-rozdziale" aria-label="${tt('instrukcja.wTymRozdziale')}"><span class="ciche">${tt('instrukcja.wTymRozdziale')}</span><ol>${r.sekcje.map((s) => `<li><a href="#" data-cel="${s.id}"><small>${s.id}</small>${esc(s.tytul)}</a></li>`).join('')}</ol></nav>` : '')
      + `</header><div class="instrukcja-dokument">${html}</div>`;
  }

  // Podrozdział u góry treści. Zrzuty nad nim doczytują się leniwie i bez zapisanych wymiarów, więc po doczytaniu
  // przesuwały go w dół – na wolniejszym komputerze lądował w połowie ekranu albo niżej. Zrzuty nad celem ładujemy
  // od razu i po każdym doczytaniu wracamy do podrozdziału, dopóki czytelnik sam nie przewinie (najwyżej 5 s).
  przewinDo(t, el) {
    const doCelu = () => { t.scrollTop += el.getBoundingClientRect().top - t.getBoundingClientRect().top - 8; };
    doCelu();
    const nad = [...t.querySelectorAll('img')].filter((img) => !img.complete && (el.compareDocumentPosition(img) & window.Node.DOCUMENT_POSITION_PRECEDING));
    if (!nad.length) return;
    const ctrl = new AbortController();
    const koniec = () => ctrl.abort();
    for (const zdarzenie of ['wheel', 'touchstart', 'keydown', 'pointerdown']) t.addEventListener(zdarzenie, koniec, { once: true, signal: ctrl.signal });
    setTimeout(koniec, 5000);
    for (const img of nad) {
      img.loading = 'eager';
      img.addEventListener('load', () => { if (el.isConnected) doCelu(); }, { once: true, signal: ctrl.signal });
    }
  }
}
