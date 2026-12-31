// Okno „Znajdź i zamień” (#131C): Ctrl+F / Ctrl+H, paleta poleceń, menu ⋯. Na komputerze panel obok strony
// (zostaje otwarty, można klikać trafienia), na telefonie zasłonka. Szukanie i zamiana – js/znajdz.js.
// „Zamień wszystkie” to jeden krok cofania. Treść okna rysuje React (interfejs/src/okna/Znajdz.tsx); tu stan i akcje.

import { $, powiadom } from '../ui.js';
import { przedDlugaCzynnoscia } from '../postep.js';
import { szukaj, zamien } from '../znajdz.js';
import { edytor, stan } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis } from './zapis.js';
import { przejdzDoStrony, renderujListe } from './lista-stron.js';
import { edytujWzorzec } from './wzorce.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-znajdz');
let timer = null;
let stanZnajdz = {
  fraza: '', zamiennik: '', opcje: { wielkosc: false, slowa: false, dane: false, style: false },
  trafienia: [], wybrane: -1, zamiana: false, fokus: 0, fokusNa: 'fraza',
};
const sluchacze = new Set();
function ustaw(zmiany) {
  stanZnajdz = { ...stanZnajdz, ...zmiany };
  dlg.classList.toggle('z-zamiana', stanZnajdz.zamiana);
  for (const f of sluchacze) f();
}

const naKomputerze = () => window.matchMedia('(pointer: fine)').matches && window.innerWidth > 860;

function pokaz() {
  const { fraza, opcje } = stanZnajdz;
  if (stan.projekt && edytor.wydruk) zapiszBiezacyCel(); // to, co na płótnie, też ma być znalezione
  const trafienia = fraza ? szukaj(stan.projekt, fraza, opcje) : [];
  ustaw({ trafienia, wybrane: Math.min(stanZnajdz.wybrane, trafienia.length - 1) });
}

async function idzDo(i) {
  const t = stanZnajdz.trafienia[i];
  if (!t) return;
  ustaw({ wybrane: i });
  if (t.gdzie === 'strona') {
    if (stan.tryb !== 'strona' || stan.projekt.strony[stan.indeks]?.id !== t.cel) await przejdzDoStrony(t.indeksStrony);
  } else if (t.gdzie === 'wzorzec') {
    if (stan.tryb !== 'wzorzec' || stan.idWzorca !== t.cel) await edytujWzorzec(t.cel);
  } else {
    if (t.gdzie === 'dane') powiadom(tt('znajdzOkno.wDanychOtworzOkno', { nazwaCelu: t.nazwaCelu }));
    return;
  }
  edytor.zaznacz(t.element);
  const obj = edytor.aktywny;
  // Zaznaczony fragment: tekst w trybie pisania (na komputerze – na telefonie samo zaznaczenie elementu).
  if (obj?.type === 'textbox' && naKomputerze() && obj.text === t.tekst) {
    obj.enterEditing();
    obj.selectionStart = t.start;
    obj.selectionEnd = t.koniec;
    obj._updateTextarea?.();
    edytor.canvas.requestRenderAll();
    $('#znajdz-fraza')?.focus({ preventScroll: true });
  }
}

async function zamienTrafienia(lista) {
  if (!lista.length || !stan.projekt) return;
  if (edytor.aktywny?.isEditing) edytor.aktywny.exitEditing();
  zapiszBiezacyCel();
  const zaznaczony = edytor.aktywny?.id;
  let zm = null;
  await przedDlugaCzynnoscia(tt('kod.znajdz.zamiana', { n: lista.length }), lista.length > 60, async () => {
    zm = zamien(stan.projekt, lista, stanZnajdz.zamiennik);
    if (!zm.liczba) return;
    stan.miniatury.clear();
    await zaladujCel();
  });
  if (!zm.liczba) { powiadom(tt('znajdzOkno.tekstZmienilSieW')); pokaz(); return; }
  if (zaznaczony) edytor.zaznacz(zaznaczony);
  renderujListe();
  zaplanujZapis();
  powiadom(tt('znajdzOkno.zamieniono', { liczba: zm.liczba }));
  pokaz();
}

// Treść okna rysuje się od razu (flushSync) – otworzZnajdz zaraz po wczytaniu modułu ustawia kursor w polu.
flushSync(() => zamontuj('znajdz', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => stanZnajdz,
    ustawFraze: (fraza) => { ustaw({ fraza, wybrane: -1 }); clearTimeout(timer); timer = setTimeout(pokaz, 180); },
    ustawZamiennik: (zamiennik) => ustaw({ zamiennik }),
    ustawOpcje: (o) => { ustaw({ opcje: { ...stanZnajdz.opcje, ...o } }); pokaz(); },
    idzDo,
    nastepne: (wstecz) => { const n = stanZnajdz.trafienia.length; if (n) idzDo((stanZnajdz.wybrane + (wstecz ? -1 : 1) + n) % n); },
    pokazZamiane: () => ustaw({ zamiana: true, fokus: stanZnajdz.fokus + 1, fokusNa: 'zamiennik' }),
    zamienJedno: () => zamienTrafienia([stanZnajdz.trafienia[Math.max(0, stanZnajdz.wybrane)]].filter(Boolean)),
    zamienWszystkie: () => zamienTrafienia(stanZnajdz.trafienia),
    zamknij: () => dlg.close(),
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

export function otworzZnajdz({ zamiana = false } = {}) {
  if (!stan.projekt) return;
  // Zaznaczony fragment pisanego tekstu od razu trafia do pola szukania.
  const akt = edytor.aktywny;
  const fraza = akt?.isEditing && akt.selectionEnd > akt.selectionStart ? akt.text.slice(akt.selectionStart, akt.selectionEnd).slice(0, 200) : stanZnajdz.fraza;
  const zZamiana = zamiana || Boolean(stanZnajdz.zamiennik);
  if (!dlg.open) {
    dlg.classList.toggle('obok-strony', naKomputerze());
    if (naKomputerze()) dlg.show(); else dlg.showModal();
  }
  flushSync(() => ustaw({ fraza, zamiana: zZamiana, wybrane: -1, fokus: stanZnajdz.fokus + 1, fokusNa: zamiana && fraza ? 'zamiennik' : 'fraza' }));
  pokaz();
}

dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.matches(':modal')) { e.preventDefault(); dlg.close(); } });
