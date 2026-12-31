// Sceny i kadry (docs/PLAN-KOMIKS-AI-2.md, etap 3–4): magazyn dla okna React „Sceny” w studiu komiksu. Scena = kadry
// jednej strony scenariusza w jednym miejscu; AI rysuje scenę raz (4K), a kadry z tym samym punktem widzenia to jej
// wycinki – ramki wycinków przesuwa się i powiększa na rysunku sceny. Dane i czynności zostają tu, React tylko rysuje.

import { stan } from './kontekst.js';
import { adresZasobu } from '../zasoby.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { opisKosztu, szacujObraz, JAKOSCI_OBRAZU } from '../ai-koszty.js';
import { jakoscKomiksu } from '../komiks-ai.js';
import { wymagaOsobnegoRysunku, jakoscWycinka, potrzebnePowiekszenie, PROG_DRUKU } from '../komiks-wycinki.js';
import * as K from './komiks-narzedzia.js';

let biezacy = null;
let rysuje = null; // klucz sceny albo ref kadru w trakcie rysowania
let blad = '';
const sluchacze = new Set();
const powiadom = () => { biezacy = null; sluchacze.forEach((f) => f()); };

// Szerokość kadru na złożonej stronie druku (mm) – do oceny pikseli; bez złożonej strony – null.
function szerokoscKadru(p, strona, kadr) {
  for (const st of K.stronyKomiksu(p)) {
    const o = (st.obiekty || []).find((x) => x.kadr_nr != null && x.z_ujecia?.strona === strona && x.z_ujecia.kadr === kadr);
    if (o) return (o.width || 0) * Math.abs(o.scaleX ?? 1) || null;
  }
  return null;
}

function policz() {
  const p = stan.projekt;
  if (!p) return { sceny: [], rysuje, blad };
  let pozycje = [];
  try { pozycje = K.pozycjeUjec(K.listaUjec(p).map((u) => ({ strona: u.strona, kadr: u.kadr }))); } catch { pozycje = []; }
  const grupy = new Map();
  for (const x of pozycje) { const k = K.kluczSceny(x); if (!grupy.has(k)) grupy.set(k, []); grupy.get(k).push(x); }
  const sceny = [...grupy.entries()].map(([klucz, grupa]) => {
    const idSceny = K.obrazBazowy(p, grupa[0]);
    const z = idSceny ? p.zasoby[idSceny] : null;
    const obraz = z && Number(z.szer) > 0 ? { szer: Number(z.szer), wys: Number(z.wys) } : null;
    const kadry = grupa.map((x) => {
      const ref = `${x.strona}/${x.kadr}`;
      const id = K.obrazUjecia(p, x.strona, x.kadr);
      const zk = id ? p.zasoby[id] : null;
      const wycinek = zk?.zeSceny?.id === idSceny ? { x: zk.zeSceny.x, y: zk.zeSceny.y, w: zk.zeSceny.w, h: zk.zeSceny.h } : null;
      const szerMm = szerokoscKadru(p, x.strona, x.kadr);
      // wyostrzony wycinek (AI w większej rozdzielczości) – piksele samego obrazu kadru
      const wyostrzony = Boolean(wycinek && zk?.wyostrzony);
      const dpiObrazu = wyostrzony && Number(zk.szer) > 0 && szerMm ? Math.round(Number(zk.szer) / (szerMm / 25.4)) : null;
      const jakosc = dpiObrazu ? { dpi: dpiObrazu, ocena: dpiObrazu >= PROG_DRUKU.dobrze ? 'dobrze' : dpiObrazu >= PROG_DRUKU.slabo ? 'slabo' : 'za-malo' }
        : wycinek && obraz && szerMm ? jakoscWycinka({ wycinek, obraz, szerMm }) : null;
      const skala = !wyostrzony && wycinek && obraz && szerMm && jakosc?.ocena !== 'dobrze' ? potrzebnePowiekszenie({ wycinek, obraz, szerMm }) : 1;
      const pxKadru = wycinek && obraz ? Math.max(wycinek.w * obraz.szer, wycinek.h * obraz.wys) : 0;
      const kosztWyostrzenia = skala > 1 ? opisKosztu(szacujObraz({ ...JAKOSCI_OBRAZU[jakoscKomiksu(stan.projekt)], rozdzielczosc: pxKadru * skala > 2048 ? '4K' : '2K', znakiOpisu: 400, wzorce: 1 }), biezacyJezyk()) : null;
      return { ref, strona: x.strona, kadr: x.kadr, ujecie: x.ujecie || '', ksztalt: x.ksztalt, opis: x.scena || '',
        postacie: (x.postacie || []).map((q) => q.imie), osobny: wymagaOsobnegoRysunku(x.ujecie), idObrazu: id,
        adresObrazu: zk ? adresZasobu(zk) : null, wycinek, rysowanyOsobno: Boolean(id && !wycinek), jakosc, wyostrzony, skala, kosztWyostrzenia,
        sposob: x.sposob?.sposob || 'rysunek', powod: x.sposob?.powod || '', kosztRysunku: opisKosztu(szacujObraz({ ...JAKOSCI_OBRAZU[jakoscKomiksu(stan.projekt)], znakiOpisu: (x.opis || '').length + 300, wzorce: (x.obrazy || []).length + 1 }), biezacyJezyk()) };
    });
    return { klucz, strona: grupa[0].strona, miejsce: grupa[0].miejsce?.nazwa || '', idSceny, adres: z ? adresZasobu(z) : null, obraz,
      kadry, koszt: opisKosztu(K.szacujUjecia(grupa), biezacyJezyk()) };
  });
  return { sceny, rysuje, blad, wlaczone: K.maUjecieBazowe(p) };
}

async function wykonaj(co, fn) {
  rysuje = co; blad = ''; powiadom();
  try { await fn(); } catch (e) { blad = e?.message || String(e); } finally { rysuje = null; powiadom(); }
}
const pozycjeSceny = (klucz) => K.pozycjeUjec(K.listaUjec().map((u) => ({ strona: u.strona, kadr: u.kadr }))).filter((x) => K.kluczSceny(x) === klucz);

export const akcjeScen = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => { biezacy ||= policz(); return biezacy; },
  odswiez: powiadom,
  wlacz: () => { stan.projekt.komiks_ai = { ...(stan.projekt.komiks_ai || {}), ujecie_bazowe: true }; powiadom(); },
  // Rysunek sceny i wszystkie jej kadry (wycinki bez kosztu, inne kąty – AI). Jeszcze raz: stary rysunek sceny
  // przestaje być rysunkiem tej sceny (zostaje w obrazach projektu).
  rysujScene: (klucz, { odNowa = false } = {}) => wykonaj(klucz, async () => {
    const p = stan.projekt;
    // stary rysunek sceny odrzucony – nie wraca z pamięci wyników
    if (odNowa) for (const id of Object.keys(p.zasoby || {})) if (p.zasoby[id]?.bazowe?.klucz === klucz) { delete p.zasoby[id].bazowe; if (p.zasoby[id].ai) p.zasoby[id].ai.odrzucony = true; }
    await K.rysujUjecia(pozycjeSceny(klucz));
  }),
  // Ramka wycinka przesunięta albo powiększona na rysunku sceny – kadr wycina się jeszcze raz (bez AI).
  ustawWycinek: (ref, wycinek) => wykonaj(ref, async () => {
    const [strona, kadr] = ref.split('/').map(Number);
    const x = K.pozycjeUjec([{ strona, kadr }])[0];
    const id = K.obrazBazowy(stan.projekt, x);
    if (!id) return;
    await K.wytnijZeSceny(id, x, { wycinek });
    await K.poWycieciu();
  }),
  // Kadr narysowany osobno przez AI (inna poza, mina, kąt) – z rysunkiem sceny jako wzorem.
  narysujOsobno: (ref) => wykonaj(ref, async () => {
    const [strona, kadr] = ref.split('/').map(Number);
    await K.rysujUjecia(K.pozycjeUjec([{ strona, kadr }]), { osobno: new Set([ref]) });
  }),
  // „Wyostrz”: wycinek z za małą liczbą pikseli do druku – AI rysuje go jeszcze raz w większej rozdzielczości.
  wyostrz: (ref) => wykonaj(ref, async () => {
    const [strona, kadr] = ref.split('/').map(Number);
    const x = K.pozycjeUjec([{ strona, kadr }])[0];
    const k = akcjeScen.stan().sceny.flatMap((sc) => sc.kadry).find((q) => q.ref === ref);
    if (!k?.idObrazu) return;
    await K.wyostrzWycinek(k.idObrazu, x, { skala: k.skala > 1 ? k.skala : 2 });
    await K.poWycieciu();
  }),
  // Sposób kadru wybrany przez użytkownika ('wycinek' | 'rysunek'; null – automatycznie według reguły).
  ustawSposob: (ref, wybor) => { K.ustawSposob(ref, wybor); powiadom(); },
  // Powrót do wycinka po osobnym rysunku.
  wrocDoWycinka: (ref) => akcjeScen.ustawWycinek(ref, null),
  t: (k, z) => t(k, z),
};
