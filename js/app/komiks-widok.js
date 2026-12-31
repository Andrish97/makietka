// Jeden widok komiksu (Andrzej 31.12: „żeby ten układ był jednocześnie edytorem… zbliżony do edytora w całej postaci”).
// Komiks to tryb edytora, nie osobne okno: z lewej obok stron – scenariusz (strony → kadry → kwestie), na środku ta sama
// strona co zawsze, z prawej – kadr. Zaznaczenie jest wspólne: kadr kliknięty w scenariuszu zaznacza się na stronie,
// a kadr albo dymek zaznaczony na stronie podświetla się w scenariuszu. Dane i czynności tu, React tylko rysuje
// (interfejs/src/komiks/PanelScenariusza.tsx). Szkic: /mnt/project-files/komiks-ai/szkic-jeden-widok-*.png.

import { stan, edytor } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { scenariuszZTabeli } from '../komiks-scenariusz.js';
import * as K from './komiks-narzedzia.js';
import { akcjeScen } from './komiks-sceny.js';

let wybrany = null; // „strona/kadr” scenariusza
let biezacy = null;
let zakladka = 'scenariusz'; // lewy panel w komiksie: scenariusz albo strony
const sluchacze = new Set();
const powiadom = () => { biezacy = null; sluchacze.forEach((f) => f()); };

// Kadr scenariusza, do którego należy element strony: kadr ujęcia (z_ujecia) albo dymek ze scenariusza (z_dialogu).
export function refZObiektu(o) {
  if (!o) return null;
  if (o.z_ujecia && o.kadr_nr != null) return `${o.z_ujecia.strona}/${o.z_ujecia.kadr}`;
  const k = String(o.z_dialogu?.klucz || '');
  if (k) { const [s, kd] = k.split('|').map((x) => parseInt(x, 10)); if (s > 0) return `${s}/${Math.max(1, kd || 1)}`; }
  if (o.kadr_nr != null) { const st = stan.projekt?.strony?.[stan.indeks]; const nr = stronaScenariusza(st); if (nr) return `${nr}/${o.kadr_nr}`; }
  return null;
}
// Numer strony scenariusza dla strony edytora (kadry ujęć mówią wprost; bez nich – kolejność stron komiksu).
function stronaScenariusza(st, p = stan.projekt) {
  const u = (st?.obiekty || []).find((o) => o.z_ujecia);
  if (u) return u.z_ujecia.strona;
  const i = K.stronyKomiksu(p).indexOf(st);
  return i >= 0 ? i + 1 : null;
}
// Strona edytora z kadrem „strona/kadr” i sam kadr (obiekt strony).
function gdzieKadr(ref, p = stan.projekt) {
  const [s, k] = ref.split('/').map(Number);
  for (const st of K.stronyKomiksu(p)) {
    const o = (st.obiekty || []).find((x) => x.kadr_nr != null && x.z_ujecia?.strona === s && x.z_ujecia.kadr === k);
    if (o) return { st, id: o.id };
  }
  const st = K.stronaZeScenariusza(s, p);
  const o = st && !(st.obiekty || []).some((x) => x.z_ujecia) ? (st.obiekty || []).find((x) => x.kadr_nr === k) : null;
  return st ? { st, id: o?.id || null } : null;
}

function policz() {
  const p = stan.projekt;
  const tb = p ? K.scenariuszProjektu() : null;
  if (!tb) return { jest: false, strony: [], wybrany, zakladka };
  const naStronie = new Set();
  for (const st of K.stronyKomiksu(p)) for (const o of st.obiekty || []) if (o.kadr_nr != null && o.z_ujecia) naStronie.add(`${o.z_ujecia.strona}/${o.z_ujecia.kadr}`);
  const strony = scenariuszZTabeli(tb).map((s) => ({
    nr: s.nr,
    miejsce: s.kadry.find((kd) => kd.miejsce)?.miejsce || '',
    kadry: s.kadry.map((kd) => {
      const ref = `${s.nr}/${kd.nr}`;
      return { ref, nr: kd.nr, ujecie: kd.ujecie, opis: kd.opis, postacie: kd.wKadrze,
        kwestie: kd.kwestie.map((q) => ({ postac: q.postac, tekst: q.tekst, rodzaj: q.rodzaj })),
        obraz: Boolean(K.obrazUjecia(p, s.nr, kd.nr)), naStronie: naStronie.has(ref) };
    }),
  }));
  return { jest: true, strony, wybrany, zakladka };
}

export const akcjeWidoku = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => { biezacy ||= policz(); return biezacy; },
  odswiez: powiadom,
  // Kadr wybrany w scenariuszu: przejście na jego stronę i zaznaczenie kadru na płótnie.
  wybierz: async (ref) => {
    wybrany = ref; powiadom();
    const g = gdzieKadr(ref);
    if (!g) return;
    const i = stan.projekt.strony.indexOf(g.st);
    if (i >= 0 && i !== stan.indeks) await window.seriodruk?.przejdzDoStrony(i);
    const c = edytor.canvas;
    const o = g.id ? c?.getObjects().find((x) => x.id === g.id) : null;
    if (o) { c.setActiveObject(o); c.requestRenderAll(); }
    wybrany = ref; powiadom();
  },
  ustawZakladke: (z) => {
    zakladka = z;
    document.body.classList.toggle('lewy-scenariusz', z === 'scenariusz');
    for (const b of document.querySelectorAll('[data-lewy]')) b.setAttribute('aria-selected', String(b.dataset.lewy === z));
    powiadom();
  },
  otworzTabele: () => K.otworzScenariusz(),
  napiszZAi: () => K.oknoScenariuszaAi(),
  studio: (sekcja) => import('./komiks-okno.js').then((m) => m.oknoKomiksu(sekcja)),
  t: (k, z) => t(k, z),
  jezyk: () => biezacyJezyk(),
};

// Podpięcie do edytora (raz): zaznaczenie na płótnie → kadr w scenariuszu; zmiany strony → odświeżenie.
let podlaczone = false;
export function podlaczWidok() {
  const c = edytor.canvas;
  if (podlaczone || !c) return;
  podlaczone = true;
  const zZaznaczenia = () => {
    const ref = refZObiektu(c.getActiveObject());
    if (ref && ref !== wybrany) { wybrany = ref; powiadom(); }
  };
  c.on('selection:created', zZaznaczenia);
  c.on('selection:updated', zZaznaczenia);
  c.on('object:modified', () => { powiadom(); akcjeScen.odswiez(); });
  akcjeScen.sluchaj(() => { biezacy = null; sluchacze.forEach((f) => f()); }); // obraz kadru narysowany – kropka w scenariuszu
  document.body.classList.toggle('lewy-scenariusz', zakladka === 'scenariusz');
}

// Scenariusz w lewym panelu (raz montowany; potem tylko odświeżany przy zmianie strony i danych).
let zamontowany = false;
export async function pokazWidokKomiksu() {
  podlaczWidok();
  const el = document.getElementById('scenariusz-komiksu');
  if (!el) return;
  if (!zamontowany) {
    zamontowany = true;
    const { zamontuj } = await import('../react/wyspy.js');
    zamontuj('komiks-scenariusz', el, { akcje: akcjeWidoku });
    const kadr = document.getElementById('kadr-komiksu');
    if (kadr) zamontuj('komiks-kadr', kadr, { akcje: akcjeWidoku, sceny: akcjeScen });
    for (const b of document.querySelectorAll('[data-lewy]')) b.addEventListener('click', () => akcjeWidoku.ustawZakladke(b.dataset.lewy));
  }
  for (const b of document.querySelectorAll('[data-lewy]')) b.setAttribute('aria-selected', String(b.dataset.lewy === zakladka));
  powiadom(); akcjeScen.odswiez();
}
