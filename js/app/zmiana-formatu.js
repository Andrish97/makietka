// Okno „Zmień format” (#131D): format sekcji (z okna ustawień sekcji) albo całego projektu (menu ⋯ projektu),
// sposób postępowania z elementami i podgląd przed/po. Logika w js/format-projektu.js. Treść okna rysuje React
// (interfejs/src/okna/Format.tsx); tu stan i akcje.

import { wymiaryFormatu } from '../projekt.js';
import { listaFormatow, etykietaFormatu } from './formaty-opcje.js';
import { zmienFormat, elementyPozaStrona, nazwaFormatu } from '../format-projektu.js';
import { przeliczOkladki } from '../okladka.js';
import { skutkiFormatuKomiksu, opisUciecia } from '../komiks-format.js';
import { $, powiadom } from '../ui.js';
import { przedDlugaCzynnoscia } from '../postep.js';
import { stan, biezacaStrona, edytor } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis, cofnijKrok } from './zapis.js';
import { panel } from './skladniki.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-format');
let zakres = []; // id sekcji
let stanF = {
  tytul: '', zakres: '', format: 'A4', formaty: [], szerokosc: '', wysokosc: '', sposob: 'skaluj', dopasowanie: 'zmiesc',
  przed: null, po: null, uwagi: '',
};
const sluchacze = new Set();
function ustaw(zmiany, podglad = true) {
  stanF = { ...stanF, ...zmiany };
  if (podglad) stanF = { ...stanF, ...podgladFormatu() };
  for (const fn of sluchacze) fn();
}

const liczba = (v) => Math.max(20, parseFloat(String(v).replace(',', '.')) || 0);
const sekcjeZakresu = () => stan.projekt.sekcje.filter((s) => zakres.includes(s.id) && !s.okladka);

// Sekcja do podglądu: bieżąca strona, jeśli jest w zakresie, inaczej pierwsza strona zakresu.
function stronaPodgladu() {
  const wZakresie = (s) => zakres.includes(s.sekcja) && !stan.projekt.sekcje.find((x) => x.id === s.sekcja)?.okladka;
  const b = biezacaStrona();
  if (b && wZakresie(b)) return b;
  return stan.projekt.strony.find(wZakresie) || null;
}

// Schemat strony do rysowania w React: kartka, marginesy i prostokąty elementów (tekst – paski, reszta – ramki).
function schemat(sekcja, strona) {
  const { szerokosc_mm: W, wysokosc_mm: H, marginesy: m = {} } = sekcja.wydruk;
  const el = [];
  for (const o of (strona?.obiekty || []).slice(0, 200)) {
    const w = (o.width || 0) * Math.abs(o.scaleX ?? 1);
    const h = (o.height || (o.fontSize ? o.fontSize * 1.3 : 0)) * Math.abs(o.scaleY ?? 1);
    if (!w || !h) continue;
    el.push({ kl: /text/i.test(o.type) ? 'tekst' : (o.type === 'image' ? 'obraz' : 'ksztalt'), x: o.left || 0, y: o.top || 0, w, h, kat: o.angle || 0 });
  }
  return {
    W, H, el,
    m: { x: m.wewnetrzny ?? m.lewy ?? 0, y: m.gora ?? 0, w: Math.max(0, W - (m.wewnetrzny ?? 0) - (m.zewnetrzny ?? 0)), h: Math.max(0, H - (m.gora ?? 0) - (m.dol ?? 0)) },
  };
}

function opcje() {
  return { szerokosc_mm: liczba(stanF.szerokosc), wysokosc_mm: liczba(stanF.wysokosc), sposob: stanF.sposob, dopasowanie: stanF.dopasowanie };
}

function podgladFormatu() {
  if (!stan.projekt || !zakres.length) return {};
  const o = opcje();
  const strona = stronaPodgladu();
  const sekcja = strona && stan.projekt.sekcje.find((s) => s.id === strona.sekcja);
  if (!sekcja) return { przed: null, po: null, uwagi: '' };
  // Po: ta sama zmiana na kopii (sekcja + jej strona + wzorce), bez ruszania projektu.
  const kopia = JSON.parse(JSON.stringify({ sekcje: [sekcja], strony: [strona], wzorce: [] }));
  zmienFormat(kopia, [sekcja.id], o, o);
  const poza = elementyPozaStrona(kopia, [sekcja.id]).length;
  const uwagi = [];
  if (poza) uwagi.push(tt('zmianaFormatu.naTejStroniePoza', { poza, x: poza === 1 ? tt('zmianaFormatu.elementWyjdzie') : tt('zmianaFormatu.elementyWyjda') }));
  const okl = stan.projekt.sekcje.filter((s) => zakres.includes(s.id) && s.okladka);
  if (okl.length) uwagi.push('Okładka zmieni się sama – liczy się z formatu środka.');
  // komiks: ucięte kadry i dymki oraz kadry z obrazem o innym kształcie (całe sekcje komiksu, nie tylko ta strona)
  const k = skutkiFormatuKomiksu(stan.projekt, zakres, o, o);
  if (k.kadry || k.dymki) uwagi.push(tt('komiksFormat.uwagaPoza', { ile: opisUciecia(k) }));
  if (k.przyciete) uwagi.push(tt('komiksFormat.uwagaPrzyciete', { n: k.przyciete }));
  if (k.kadry || k.dymki || k.przyciete) uwagi.push(tt('komiksFormat.uwagaCofnij'));
  return { przed: schemat(sekcja, strona), po: schemat(kopia.sekcje[0], kopia.strony[0]), uwagi: uwagi.join(' ') };
}

const akcje = {
  sluchaj: (fn) => { sluchacze.add(fn); return () => sluchacze.delete(fn); },
  stan: () => stanF,
  ustawFormat: (format) => {
    const wym = wymiaryFormatu(format);
    if (!wym) { ustaw({ format }, false); return; }
    const poziomo = liczba(stanF.szerokosc) > liczba(stanF.wysokosc);
    ustaw({ format, szerokosc: String(poziomo ? Math.max(...wym) : wym[0]), wysokosc: String(poziomo ? Math.min(...wym) : wym[1]) });
  },
  ustawWymiar: (k, v) => {
    const z = { ...stanF, [k]: v };
    ustaw({ [k]: v, format: nazwaFormatu(liczba(z.szerokosc), liczba(z.wysokosc)) });
  },
  obroc: () => obrocFormat(),
  ustaw: (z) => ustaw(z),
  zamknij: () => dlg.close(),
};
flushSync(() => zamontuj('format', dlg, { akcje }));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

// zakresSekcji: lista id sekcji; null – cały projekt.
export function otworzZmianeFormatu(zakresSekcji = null) {
  const { projekt } = stan;
  zakres = zakresSekcji || projekt.sekcje.map((s) => s.id);
  const pierwsza = sekcjeZakresu()[0];
  if (!pierwsza) { powiadom(tt('zmianaFormatu.tuJestTylkoOkladka'), true); return; }
  const w = pierwsza.wydruk;
  const ile = sekcjeZakresu().length;
  flushSync(() => ustaw({
    formaty: listaFormatow(),
    format: nazwaFormatu(w.szerokosc_mm, w.wysokosc_mm),
    szerokosc: String(w.szerokosc_mm), wysokosc: String(w.wysokosc_mm), sposob: 'skaluj', dopasowanie: 'zmiesc',
    tytul: zakresSekcji ? tt('zmianaFormatu.zmienFormatSekcji') : tt('zmianaFormatu.zmienFormatProjektu'),
    zakres: zakresSekcji
      ? tt('zmianaFormatu.sekcjaStr', { nazwa: pierwsza.nazwa, filterIle: projekt.strony.filter((s) => s.sekcja === pierwsza.id).length })
      : tt('zmianaFormatu.wszystkieSekcjeProjektu', { ile, x: projekt.sekcje.some((s) => s.okladka) ? tt('zmianaFormatu.okladkaPrzeliczySieSama') : '' }),
  }));
  if (!dlg.open) dlg.showModal();
}

async function zastosuj() {
  const o = opcje();
  zapiszBiezacyCel();
  const { projekt } = stan;
  let wynik = null;
  await przedDlugaCzynnoscia('Zmiana formatu stron…', projekt.strony.length > 24, async () => {
    wynik = zmienFormat(projekt, zakres, o, o);
    if (!wynik.sekcje.length) return;
    przeliczOkladki(projekt); // okładka idzie za nowym formatem środka (#119)
    stan.miniatury.clear();
    await zaladujCel({ dopasuj: true });
  });
  if (!wynik.sekcje.length) { powiadom(tt('zmianaFormatu.formatSieNieZmienil')); return; }
  if (!edytor.aktywny) panel.zbuduj();
  zaplanujZapis();
  const poza = elementyPozaStrona(projekt, wynik.sekcje).length;
  const nazwa = nazwaFormatu(o.szerokosc_mm, o.wysokosc_mm);
  powiadom(tt('zmianaFormatu.nowyFormatStr', { x: nazwa === 'wlasny' ? `${o.szerokosc_mm} × ${o.wysokosc_mm} mm` : etykietaFormatu(nazwa), strony: wynik.strony, x2: wynik.wzorce ? tt('zmianaFormatu.wzorce', { wzorce: wynik.wzorce }) : '', x3: poza ? tt('zmianaFormatu.pozaStronaSprawdzOstrzezenia', { poza }) : '' }),
    Boolean(poza), { etykieta: tt('zmianaFormatu.cofnij'), fn: () => cofnijKrok(-1) });
}

dlg.addEventListener('close', () => { if (dlg.returnValue === 'ok') zastosuj(); dlg.returnValue = ''; });

export function obrocFormat() {
  const { szerokosc, wysokosc } = stanF;
  ustaw({ szerokosc: wysokosc, wysokosc: szerokosc, format: nazwaFormatu(liczba(wysokosc), liczba(szerokosc)) });
}
