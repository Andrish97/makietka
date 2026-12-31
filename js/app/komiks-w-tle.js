// Rysowanie ujęć komiksu w tle za pół ceny (Batch API Gemini; docs/PLAN-KOMIKS-AI-2.md, etap 5; Andrzej 31.12: „jak
// najmniejszym kosztem”). Zlecenie idzie od razu, wynik przychodzi zwykle po kilku minutach, najpóźniej w 24 h. Klucz
// Gemini jest tylko w przeglądarce, więc wyniki odbiera otwarty projekt: przy otwarciu i co minutę, dopóki coś czeka.
// Zlecenia czekające są w projekcie (komiks_ai.w_tle), więc odbiór działa też po zamknięciu i ponownym otwarciu.
// Odebrany obraz zapisuje się jak zwykły rysunek (zapiszWynik), dostaje ujęcie albo rysunek sceny; kadry wycinane ze
// sceny z tła wycinają się po jej odebraniu (bez kosztu).

import { stan } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { powiadom } from '../ui.js';
import { zaplanujZapis } from './zapis.js';
import { otwartySejf } from './sejf-ai.js';
import { zadanie } from '../ai-dostawcy.js';
import { podzielNaWsady, zlecWsad, sprawdzWsad, obrazZOdpowiedzi } from '../ai-obrazy.js';
import { zapiszWynik } from './generuj-obraz.js';
import { opisKosztu } from '../ai-koszty.js';
import * as K from './komiks-narzedzia.js';

const sluchacze = new Set();
const powiadomSluchaczy = () => sluchacze.forEach((f) => f());
export const sluchajWTle = (f) => { sluchacze.add(f); return () => sluchacze.delete(f); };

// Czekające zlecenia projektu: [{ nazwa, model, zlecono, pozycje: [{ klucz, rodzaj: 'scena' | 'kadr', … }], doWyciecia }]
export const czekajace = (p = stan.projekt) => (Array.isArray(p?.komiks_ai?.w_tle) ? p.komiks_ai.w_tle : []);
const ustaw = (lista, p = stan.projekt) => { p.komiks_ai = { ...(p.komiks_ai || {}), w_tle: lista }; zaplanujZapis(); powiadomSluchaczy(); };
// Ile kadrów czeka i od kiedy (do paska nad scenariuszem).
export function stanWTle(p = stan.projekt) {
  const l = czekajace(p);
  return { kadrow: l.reduce((n, z) => n + z.pozycje.filter((x) => x.rodzaj === 'kadr').length + (z.doWyciecia || []).length, 0), zlecen: l.length, od: l.map((z) => z.zlecono).sort()[0] || null };
}

// Przygotowanie → zadanie wsadu (bez pól, których nie trzeba trzymać w projekcie: obrazy wzorcowe idą tylko w zleceniu).
const bezWzorcow = ({ wzorce, pelny, ...reszta }) => reszta;

// Zlecenie w tle: ujęcia (pozycje z pozycjeUjec) – sceny i kadry rysowane, wycinki z gotowych scen od razu.
export async function zlecWTle(pozycje, opcje = {}) {
  const p = stan.projekt;
  const klucz = (await otwartySejf())?.klucz('gemini');
  if (!klucz) throw new Error(t('aiObraz.brakKlucza'));
  const w = await K.rysujUjecia(pozycje, { ...opcje, wTle: true });
  const { sceny, kadry, doWyciecia } = w.wsad;
  const zadania = [
    ...sceny.map((x) => ({ klucz: `scena|${x.klucz}`, rodzaj: 'scena', x })),
    ...kadry.map((x) => ({ klucz: `kadr|${x.strona}/${x.kadr}${x.slajd ? '|s' : ''}`, rodzaj: 'kadr', x })),
  ];
  if (!zadania.length) { if (w.gotowe) await K.poWycieciu(); return { zlecone: 0, wyciete: w.wyciete || 0, zl: 0 }; }
  const model = zadania[0].x.prz.model;
  const nowe = [];
  for (const czesc of podzielNaWsady(zadania.map((z) => ({ klucz: z.klucz, opis: z.x.prz.pelny, proporcja: z.x.prz.proporcja, rozdzielczosc: z.x.prz.rozdzielczosc, wzorce: z.x.prz.wzorce })))) {
    const klucze = new Set(czesc.map((c) => c.klucz));
    const nazwa = await zlecWsad({ klucz, model, zadania: czesc, nazwa: `makietka-${p.id || 'projekt'}`, fetchJson: zadanie });
    nowe.push({
      nazwa, model, zlecono: new Date().toISOString(), sekcja: K.aktywnyKomiks(p)?.id || null,
      pozycje: zadania.filter((z) => klucze.has(z.klucz)).map((z) => ({ klucz: z.klucz, rodzaj: z.rodzaj, ...z.x, prz: bezWzorcow(z.x.prz) })),
      doWyciecia: [],
    });
  }
  nowe.at(-1).doWyciecia = doWyciecia; // wycinki po odebraniu ostatniego zlecenia (sceny mogą być w każdym)
  ustaw([...czekajace(p), ...nowe]);
  return { zlecone: zadania.length, wyciete: w.wyciete || 0, zl: w.zl };
}

// Odbiór: każde czekające zlecenie raz; gotowe – obrazy do projektu, potem wycinki ze scen z tła.
let trwa = false;
export async function odbierzWTle({ cicho = false } = {}) {
  const p = stan.projekt;
  if (trwa || !p || !czekajace(p).length) return null;
  const klucz = (await otwartySejf())?.klucz('gemini');
  if (!klucz) return null;
  trwa = true;
  const wynik = { kadrow: 0, scen: 0, bledy: [], zl: 0 };
  try {
    for (const z of [...czekajace(p)]) {
      // zlecenie innego komiksu projektu odbierze się, gdy będziemy w nim (ujęcia należą do komiksu)
      if (z.sekcja && z.sekcja !== K.aktywnyKomiks(p)?.id) continue;
      let s;
      try { s = await sprawdzWsad({ klucz, nazwa: z.nazwa, fetchJson: zadanie }); } catch (e) { wynik.bledy.push(e?.message || String(e)); continue; }
      if (!s.gotowe) continue;
      for (const r of s.wyniki) {
        const poz = z.pozycje.find((x) => x.klucz === r.klucz);
        if (!poz) continue;
        if (r.blad) { wynik.bledy.push(`${poz.rodzaj === 'scena' ? poz.strona : `${poz.strona}/${poz.kadr}`}: ${r.blad}`); continue; }
        try {
          const obraz = obrazZOdpowiedzi(r.odp);
          const { id, zl } = await zapiszWynik(poz.prz, obraz, { wTle: true });
          wynik.zl += zl;
          const zas = stan.projekt.zasoby[id];
          zas.wzorceKart = poz.wzorceKart || [];
          if (poz.rodzaj === 'scena') { zas.bazowe = { klucz: poz.klucz.replace(/^scena\|/, ''), strona: poz.strona, miejsce: poz.miejsce }; wynik.scen += 1; }
          else {
            const poprzedni = K.obrazUjecia(stan.projekt, poz.strona, poz.kadr, poz.slajd);
            if (poprzedni && stan.projekt.zasoby[poprzedni]?.ai) stan.projekt.zasoby[poprzedni].ai.odrzucony = true;
            zas.ujecie = K.ujecieZasobu(poz.strona, poz.kadr, poz.slajd);
            wynik.kadrow += 1;
          }
        } catch (e) { wynik.bledy.push(e?.message || String(e)); }
      }
      if (!s.udane && !s.wyniki.length) wynik.bledy.push(t('komiksWTle.nieudane', { stan: s.stan }));
      // wycinki ze scen odebranych w tym zleceniu
      if (z.doWyciecia?.length) {
        try { const w = await K.rysujUjecia(K.pozycjeUjec(z.doWyciecia.map(({ strona, kadr }) => ({ strona, kadr }))), { wTle: true }); wynik.kadrow += w.wyciete || 0; } catch (e) { wynik.bledy.push(e?.message || String(e)); }
      }
      ustaw(czekajace(stan.projekt).filter((x) => x.nazwa !== z.nazwa));
    }
    if (wynik.kadrow || wynik.scen) {
      await K.poWycieciu();
      powiadom(t('komiksWTle.odebrane', { n: wynik.kadrow, zl: opisKosztu(wynik.zl, biezacyJezyk()) }));
    }
    if (wynik.bledy.length && !cicho) powiadom(wynik.bledy.join('\n'), true);
    return wynik;
  } finally { trwa = false; powiadomSluchaczy(); }
}

// Odbiór przy otwarciu projektu i co minutę, dopóki coś czeka.
let zegar = null;
export function pilnujWTle() {
  if (zegar) return;
  const krok = () => { if (czekajace().length) odbierzWTle({ cicho: true }).catch(() => {}); };
  zegar = setInterval(krok, 60_000);
  setTimeout(krok, 3000);
}
