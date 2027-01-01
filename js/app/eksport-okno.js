// Okno „Eksport” (silnik eksportów): spis formatów z js/eksport-formaty.js, okno rysuje React
// (interfejs/src/okna/Eksport.tsx). Wykonanie przez rejestr akcji (data-akcja formatu) – te same czynności co
// z dawnego podmenu „Inne formaty i import”. Krok 2: formaty stron (wyborZakresu) dostają zakres – cały projekt,
// wybrane sekcje albo strony jak w Wordzie; format i zakres zapamiętane w projekcie (projekt.eksport, wspólne
// z oknem PDF), a bez projektu na urządzeniu. „Wszystkie strony jako obrazy” ma tu też rodzaj pliku, rozdzielczość
// i spad (dawniej osobne okno). Od 1.01.2027 (Andrzej: „jedno menu eksportu”) także ustawienia PDF są tu, w szczegółach
// (pojemnik #eksport-pdf, js/okno-pdf.js) – bez osobnego okna; „Eksportuj” w stopce robi plik PDF.
import { $ } from '../ui.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';
import { GRUPY_EKSPORTU, FORMATY_EKSPORTU, formatEksportu } from '../eksport-formaty.js';
import { uwagaZakresu, zakresProjektu, zapamietajEksport } from '../zakres-eksportu.js';
import { wybierzEgzemplarze } from '../eksport.js';
import { rozwin } from '../serie.js';
import { stan } from './kontekst.js';
import { zapiszBiezacyCel, zaplanujZapis } from './zapis.js';

const dlg = $('#dlg-eksport');
const PAMIEC = 'makietka-eksport-format';
const pamietany = () => { try { return localStorage.getItem(PAMIEC); } catch { return null; } };

const sluchacze = new Set();
const ZAKRES_PUSTY = { tryb: 'wszystko', sekcje: [], wybrane: [], strony: '', ileStron: 0, ile: 0 };
const OBRAZY = { format: 'png', dpi: '150', spad: false }; // „Wszystkie strony jako obrazy” (#483)
const PDF_PUSTY = { gotowy: false, wylaczony: true, trwa: false };
const DRUK_PUSTY = { gotowy: false, trwa: false };
let widok = { grupy: GRUPY_EKSPORTU, formaty: FORMATY_EKSPORTU, wybrany: formatEksportu(pamietany())?.id || 'pdf', szczegoly: false, zakres: ZAKRES_PUSTY, obrazy: OBRAZY, pdf: PDF_PUSTY, druk: DRUK_PUSTY, program: 'indesign' };
const trwa = () => widok.pdf.trwa || widok.druk.trwa;
let ciag = null; // strony projektu po rozwinięciu serii – liczone przy otwarciu okna
const ustaw = (zmiany) => { widok = { ...widok, ...zmiany }; for (const f of sluchacze) f(); };

// Ile stron obejmie zakres (napisy i uwagi składa okno – po zmianie języka od razu w nowym).
function przeliczZakres(z) {
  const nowy = { ...widok.zakres, ...z };
  // Puste pole stron = nic do eksportu (wybierzEgzemplarze dałby wtedy całość – dawny zapis od–do).
  const pusteStrony = nowy.tryb === 'strony' && !String(nowy.strony || '').trim();
  nowy.ile = ciag && !pusteStrony ? wybierzEgzemplarze(ciag, { zakres: nowy.tryb, sekcje: nowy.wybrane, strony: nowy.strony }).length : 0;
  ustaw({ zakres: nowy });
}

function przygotujZakres() {
  const projekt = stan.projekt;
  if (!projekt) { ciag = null; ustaw({ zakres: ZAKRES_PUSTY, obrazy: OBRAZY }); return; }
  const ob = projekt.eksport?.obrazy;
  ustaw({ obrazy: ob ? { format: ob.format, dpi: String(ob.dpi), spad: ob.spad } : OBRAZY });
  zapiszBiezacyCel();
  ciag = rozwin(projekt);
  const ile = new Map();
  for (const e of ciag.egzemplarze) ile.set(e.sekcja.id, (ile.get(e.sekcja.id) || 0) + 1);
  const sekcje = projekt.sekcje.filter((s) => ile.get(s.id)).map((s) => ({ id: s.id, nazwa: s.nazwa, ile: ile.get(s.id) }));
  const zap = zakresProjektu(projekt, ciag);
  const n = ciag.egzemplarze.length;
  przeliczZakres({
    tryb: zap.zakres, sekcje, ileStron: n,
    wybrane: zap.zakres === 'sekcje' ? zap.sekcje : sekcje.slice(0, 1).map((s) => s.id),
    strony: zap.strony || (n > 1 ? `1-${n}` : '1'),
  });
}

// Ustawienia PDF w szczegółach okna: wczytanie zapisu PDF przy pierwszym wyborze, potem przygotowanie przy każdym.
let oknoPdf = null;
async function pokazPdf() {
  if (widok.wybrany !== 'pdf' || !dlg.open || !stan.projekt) return;
  const o = await (await import('./edytor-start.js')).pdfWEksporcie({ kontener: $('#eksport-pdf'), okno: dlg });
  if (!o) return;
  if (!oknoPdf) {
    oknoPdf = o;
    const stanPdf = () => ustaw({ pdf: { gotowy: true, wylaczony: o.widok.eksportujWylaczony, trwa: o.widok.trwa } });
    o.sluchacze.add(stanPdf);
    stanPdf();
  }
}

// Ustawienia „Drukuj w domu” (js/okno-druku.js) – tak samo: wczytanie przy pierwszym wyborze, przygotowanie przy każdym.
let oknoDruku = null;
async function pokazDruk() {
  if (widok.wybrany !== 'drukuj' || !dlg.open || !stan.projekt) return;
  const o = await (await import('./edytor-start.js')).drukWEksporcie({ kontener: $('#eksport-druk'), okno: dlg });
  if (!o) return;
  if (!oknoDruku) {
    oknoDruku = o;
    const stanDruku = () => ustaw({ druk: { gotowy: true, trwa: o.widok.trwa } });
    o.sluchacze.add(stanDruku);
    stanDruku();
  }
}
const pokazWbudowane = () => { pokazPdf(); pokazDruk(); };

// Czynność formatu przez rejestr akcji – jak kliknięcie przycisku z data-akcja.
function wykonaj(akcja) {
  const b = Object.assign(document.createElement('button'), { hidden: true });
  b.dataset.akcja = akcja;
  document.body.append(b);
  b.click();
  b.remove();
}

async function eksportuj() {
  const f = formatEksportu(widok.wybrany);
  if (!f) return;
  // PDF: zatwierdzenie formularza przechodzi przez sprawdzanie pól (js/kontrolki.js – np. pełzanie ponad 5 mm
  // zatrzymuje eksport z komunikatem przy polu); jego onSubmit woła eksport. Okno zamyka się samo po zrobieniu pliku.
  if (f.id === 'pdf') { const form = $('#form-pdf'); if (form) form.requestSubmit(); else oknoPdf?.eksportuj(); return; }
  // Drukuj w domu: „Drukuj” w stopce zatwierdza formularz ustawień druku (okno zamyka się przed oknem drukarki).
  if (f.id === 'drukuj') { $('#form-druk')?.requestSubmit(); return; }
  const z = widok.zakres;
  if (f.wyborZakresu && !z.ile) return; // pusty zakres – przycisk i tak wyłączony
  const opcje = f.wyborZakresu ? { zakres: z.tryb, sekcje: z.wybrane, strony: z.strony } : {};
  if (f.ustawienia === 'obrazy') opcje.obrazy = { ...widok.obrazy, dpi: Number(widok.obrazy.dpi) };
  if (stan.projekt && zapamietajEksport(stan.projekt, { format: f.id, ...opcje })) zaplanujZapis({ historia: false }); // bez kroku cofania
  if (f.ustawienia === 'program') opcje.program = widok.program;
  dlg.close();
  if (f.wyborZakresu || f.ustawienia === 'program') (await import('./edytor-start.js')).akcje[f.id](opcje);
  else wykonaj(f.id);
}

flushSync(() => zamontuj('eksport', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    wybierz: (id) => {
      if (trwa()) return; // w trakcie robienia PDF format się nie zmienia
      ustaw({ wybrany: id, szczegoly: true }); try { localStorage.setItem(PAMIEC, id); } catch { /* tryb prywatny */ }
      pokazWbudowane();
    },
    doListy: () => ustaw({ szczegoly: false }),
    ustawZakres: (tryb) => przeliczZakres({ tryb }),
    przelaczSekcje: (id, wl) => przeliczZakres({ wybrane: widok.zakres.sekcje.map((s) => s.id).filter((x) => (x === id ? wl : widok.zakres.wybrane.includes(x))) }),
    ustawStrony: (strony) => przeliczZakres({ strony }),
    ustawObrazy: (z) => ustaw({ obrazy: { ...widok.obrazy, ...z } }),
    ustawProgram: (program) => ustaw({ program }),
    uwagaStron: uwagaZakresu,
    eksportuj,
    pobierzDruk: () => oknoDruku?.wykonaj(false), // „Pobierz PDF do druku” – drugi przycisk stopki przy „Drukuj w domu”
    zamknij: () => { if (widok.pdf.trwa) oknoPdf?.zamknij(); else dlg.close(); }, // w trakcie PDF – przerywa
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

// format – od razu ten format (np. 'pdf'); bez – ostatni format tego projektu albo urządzenia.
export function otworzEksport(format = null) {
  przygotujZakres();
  const wybrany = formatEksportu(format)?.id || formatEksportu(stan.projekt?.eksport?.format)?.id || formatEksportu(pamietany())?.id || widok.wybrany;
  ustaw({ wybrany, szczegoly: Boolean(formatEksportu(format)) });
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[aria-current="true"]')?.focus();
  pokazWbudowane();
}
