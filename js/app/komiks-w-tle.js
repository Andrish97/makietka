// Rysowanie ujęć komiksu w tle za pół ceny (Batch API Gemini; docs/PLAN-KOMIKS-AI-2.md, etap 5; Andrzej 31.12: „jak
// najmniejszym kosztem”). Zlecenie idzie od razu, wynik przychodzi zwykle po kilku minutach (Google: cel 24 h, zlecenie
// bez wyniku wygasa po 48 h). Klucz Gemini jest tylko w przeglądarce, więc wyniki odbiera otwarty projekt: przy otwarciu
// i co minutę, dopóki coś czeka. Zlecenia czekające są w projekcie (komiks_ai.w_tle) i – na wypadek „Cofnij” albo
// konfliktu zapisu – w pamięci przeglądarki i na liście zleceń konta na serwerze (komiks-w-tle-serwer.js, bez klucza),
// więc odbiór działa też po zamknięciu, ponownym otwarciu i na innym urządzeniu.
// Odebrany obraz zapisuje się jak zwykły rysunek (zapiszWynik), dostaje ujęcie albo rysunek sceny; kadry wycinane ze
// sceny z tła wycinają się po jej odebraniu (bez kosztu).
// Zabezpieczenia (Andrzej 1.01: „obrazek się nie straci?”): pozycja znika ze zlecenia dopiero po zapisaniu obrazu, a
// nieudany zapis zostaje do ponowienia; każda paczka zapisuje się trwale zaraz po zleceniu; obraz ze zlecenia ma znacznik
// (zasob.z_wsadu), więc nie zapisze się drugi raz (druga karta, ponowny odbiór); druga karta tej samej przeglądarki czeka
// (blokada odbioru); kadr, którego Google nie narysował, dostaje znaczek błędu i wraca do „Narysuj brakujące”.

import { stan } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { powiadom } from '../ui.js';
import { zaplanujZapis, zapiszTeraz } from './zapis.js';
import { otwartySejf } from './sejf-ai.js';
import { zadanie } from '../ai-dostawcy.js';
import { podzielNaWsady, zlecWsad, sprawdzWsad, obrazZOdpowiedzi } from '../ai-obrazy.js';
import { zapiszWynik } from './generuj-obraz.js';
import { opisKosztu } from '../ai-koszty.js';
import * as K from './komiks-narzedzia.js';
import { dodajNaSerwer, zmienNaSerwerze, usunZSerwera, listaZSerwera } from './komiks-w-tle-serwer.js';

const sluchacze = new Set();
const powiadomSluchaczy = () => sluchacze.forEach((f) => f());
export const sluchajWTle = (f) => { sluchacze.add(f); return () => sluchacze.delete(f); };

// Czekające zlecenia projektu: [{ nazwa, model, zlecono, pozycje: [{ klucz, rodzaj: 'scena' | 'kadr', … }], doWyciecia }]
export const czekajace = (p = stan.projekt) => (Array.isArray(p?.komiks_ai?.w_tle) ? p.komiks_ai.w_tle : []);
// Kopia czekających zleceń w pamięci przeglądarki (projekt → lista): „Cofnij” albo konflikt zapisu nie gubi zlecenia.
const PAMIEC = 'makietka-komiks-w-tle';
const pamiec = () => { try { return JSON.parse(globalThis.localStorage?.getItem(PAMIEC) || '{}') || {}; } catch { return {}; } };
function zapamietaj(p, lista) {
  if (!p?.id) return;
  const m = pamiec();
  if (lista.length) m[p.id] = lista; else delete m[p.id];
  try { globalThis.localStorage?.setItem(PAMIEC, JSON.stringify(m)); } catch { /* bez pamięci – zostaje projekt */ }
}
const ustaw = (lista, p = stan.projekt) => { p.komiks_ai = { ...(p.komiks_ai || {}), w_tle: lista }; zapamietaj(p, lista); zaplanujZapis(); powiadomSluchaczy(); };
// Zlecenia z kopii (przeglądarka, serwer), których projekt nie ma (cofnięte, nadpisane, inne urządzenie), i których
// obrazów jeszcze nie ma – wracają. Zlecenia projektu, których serwer nie ma (np. projekt nie był jeszcze na koncie
// przy zleceniu), dopisują się na serwer. Serwer pytany przy otwarciu i najwyżej co 5 minut.
const pytanoSerwer = new Map(); // projekt → czas
async function przywroc(p = stan.projekt, { wymus = false } = {}) {
  let serwer = null;
  if (p?.id && (wymus || Date.now() - (pytanoSerwer.get(p.id) || 0) > 300_000)) {
    pytanoSerwer.set(p.id, Date.now());
    serwer = await listaZSerwera(p);
  }
  const kopia = [...(pamiec()[p?.id] || []), ...(serwer || [])];
  const sa = new Set(czekajace(p).map((z) => z.nazwa));
  const odebrane = new Set(Object.values(p?.zasoby || {}).map((z) => z?.z_wsadu).filter(Boolean));
  const brak = [];
  for (const z of kopia) {
    if (sa.has(z.nazwa)) continue;
    sa.add(z.nazwa);
    const zz = { ...z, pozycje: z.pozycje.filter((x) => !odebrane.has(`${z.nazwa}|${x.klucz}`)) };
    if (zz.pozycje.length || zz.doWyciecia?.length) brak.push(zz);
    else if (serwer?.some((s) => s.nazwa === z.nazwa)) usunZSerwera(p, z.nazwa); // wszystko już odebrane
  }
  if (brak.length) ustaw([...czekajace(p), ...brak], p);
  if (serwer) {
    const naSerwerze = new Set(serwer.map((z) => z.nazwa));
    for (const z of czekajace(p)) if (!naSerwerze.has(z.nazwa)) await dodajNaSerwer(p, z);
  }
}
// Blokada odbioru między kartami tej samej przeglądarki (2 minuty – odbiór trwa krócej).
const BLOKADA = 'makietka-komiks-w-tle-odbior';
function zablokuj(p) {
  try {
    const b = JSON.parse(globalThis.localStorage?.getItem(BLOKADA) || 'null');
    if (b && b.projekt === p.id && b.karta !== KARTA && Date.now() - b.od < 120_000) return false;
    globalThis.localStorage?.setItem(BLOKADA, JSON.stringify({ projekt: p.id, karta: KARTA, od: Date.now() }));
  } catch { /* bez pamięci – bez blokady */ }
  return true;
}
function odblokuj() { try { const b = JSON.parse(globalThis.localStorage?.getItem(BLOKADA) || 'null'); if (b?.karta === KARTA) globalThis.localStorage.removeItem(BLOKADA); } catch { /* */ } }
const KARTA = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const MAX_PROB = 20; // nieudany zapis obrazu (sieć, miejsce) – tyle prób odbioru, potem głośny błąd (zlecenie zostaje)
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
  // każda paczka od razu do projektu i trwały zapis – opłacone zlecenie nie zginie, gdy następna paczka albo karta padnie
  const dopisz = async () => { if (nowe.length) { nowe.at(-1).doWyciecia = doWyciecia; ustaw([...czekajace(p).filter((z) => !nowe.some((n) => n.nazwa === z.nazwa)), ...nowe]); await zapiszTeraz(); } };
  try {
    for (const czesc of podzielNaWsady(zadania.map((z) => ({ klucz: z.klucz, opis: z.x.prz.pelny, proporcja: z.x.prz.proporcja, rozdzielczosc: z.x.prz.rozdzielczosc, wzorce: z.x.prz.wzorce })))) {
      const klucze = new Set(czesc.map((c) => c.klucz));
      const nazwa = await zlecWsad({ klucz, model, zadania: czesc, nazwa: `makietka-${p.id || 'projekt'}`, fetchJson: zadanie });
      nowe.push({
        nazwa, model, zlecono: new Date().toISOString(), sekcja: K.aktywnyKomiks(p)?.id || null,
        pozycje: zadania.filter((z) => klucze.has(z.klucz)).map((z) => ({ klucz: z.klucz, rodzaj: z.rodzaj, ...z.x, prz: bezWzorcow(z.x.prz) })),
        doWyciecia: [],
      });
      await dopisz();
      await dodajNaSerwer(p, nowe.at(-1)); // lista konta – niezależna od projektu i „Cofnij”
    }
  } catch (e) {
    // część zleceń poszła – zostają i się odbiorą; błąd mówi, że nie wszystko
    if (nowe.length) { const n = nowe.reduce((a2, z) => a2 + z.pozycje.length, 0); throw new Error(t('komiksWTle.czesciowo', { n, blad: e?.message || String(e) })); }
    throw e;
  }
  return { zlecone: zadania.length, wyciete: w.wyciete || 0, zl: w.zl };
}

// Odbiór: każde czekające zlecenie raz; gotowe – obrazy do projektu, potem wycinki ze scen z tła. Pozycja znika ze
// zlecenia dopiero po zapisaniu obrazu (i trwałym zapisie projektu); zlecenie znika, gdy nic w nim nie zostało.
let trwa = false;
const opisPozycji = (poz) => (poz.rodzaj === 'scena' ? String(poz.strona) : `${poz.strona}/${poz.kadr}`);
export async function odbierzWTle({ cicho = false } = {}) {
  const p = stan.projekt;
  if (trwa || !p) return null;
  await przywroc(p, { wymus: !cicho }); // „Sprawdź teraz” pyta też serwer
  if (!czekajace(p).length) return null;
  const klucz = (await otwartySejf())?.klucz('gemini');
  if (!klucz) return null;
  if (!zablokuj(p)) return null; // odbiera inna karta
  trwa = true;
  const wynik = { kadrow: 0, scen: 0, bledy: [], nieudane: [], zl: 0 };
  const znacznik = (z, poz) => `${z.nazwa}|${poz.klucz}`;
  try {
    for (const z0 of [...czekajace(p)]) {
      // zlecenie innego komiksu projektu odbierze się, gdy będziemy w nim (ujęcia należą do komiksu)
      if (z0.sekcja && z0.sekcja !== K.aktywnyKomiks(p)?.id) continue;
      let s;
      try { s = await sprawdzWsad({ klucz, nazwa: z0.nazwa, fetchJson: zadanie }); } catch (e) { wynik.bledy.push(e?.message || String(e)); continue; }
      if (!s.gotowe) continue;
      const z = { ...z0, pozycje: [...z0.pozycje] };
      const odebrane = new Set(Object.values(stan.projekt.zasoby || {}).map((x) => x?.z_wsadu).filter(Boolean));
      const zostaja = [];
      for (const poz of z.pozycje) {
        if (odebrane.has(znacznik(z, poz))) continue; // już zapisany (druga karta, wcześniejszy odbiór)
        const r = s.wyniki.find((x) => x.klucz === poz.klucz);
        // bez wyniku w gotowym zleceniu albo błąd modelu – Google tego nie narysował: znaczek i „Narysuj brakujące”
        if (!r || r.blad) {
          wynik.nieudane.push(`${opisPozycji(poz)}${r?.blad ? ` (${r.blad})` : ''}`);
          if (poz.rodzaj === 'kadr') K.bledyUjec.set(`${poz.strona}/${poz.kadr}`, r?.blad || t('komiksWTle.nieudane', { stan: s.stan }));
          continue;
        }
        let oplacone = Boolean(poz.oplacone);
        try {
          const obraz = obrazZOdpowiedzi(r.odp);
          oplacone = true; // zapiszWynik liczy koszt przed zapisem pliku – ponowna próba go nie dolicza
          const { id, zl } = await zapiszWynik(poz.prz, obraz, { wTle: true, bezWydatku: Boolean(poz.oplacone) });
          if (!poz.oplacone) wynik.zl += zl;
          const zas = stan.projekt.zasoby[id];
          zas.wzorceKart = poz.wzorceKart || [];
          zas.z_wsadu = znacznik(z, poz);
          if (poz.rodzaj === 'scena') { zas.bazowe = { klucz: poz.klucz.replace(/^scena\|/, ''), strona: poz.strona, miejsce: poz.miejsce }; wynik.scen += 1; }
          else {
            const poprzedni = K.obrazUjecia(stan.projekt, poz.strona, poz.kadr, poz.slajd);
            if (poprzedni && stan.projekt.zasoby[poprzedni]?.ai) stan.projekt.zasoby[poprzedni].ai.odrzucony = true;
            zas.ujecie = K.ujecieZasobu(poz.strona, poz.kadr, poz.slajd);
            K.bledyUjec.delete(`${poz.strona}/${poz.kadr}`);
            wynik.kadrow += 1;
          }
        } catch (e) {
          // nieudany zapis (sieć, miejsce): pozycja zostaje w zleceniu – następny odbiór spróbuje znowu
          zostaja.push({ ...poz, proby: (poz.proby || 0) + 1, ...(oplacone ? { oplacone: true } : {}) });
          wynik.bledy.push(`${opisPozycji(poz)}: ${e?.message || String(e)}`);
        }
      }
      const scenCzeka = zostaja.some((x) => x.rodzaj === 'scena');
      // wycinki ze scen odebranych w tym zleceniu – gdy żadna scena tego zlecenia już nie czeka
      let doWyciecia = z.doWyciecia || [];
      if (doWyciecia.length && !scenCzeka) {
        try { const w = await K.rysujUjecia(K.pozycjeUjec(doWyciecia.map(({ strona, kadr }) => ({ strona, kadr }))), { wTle: true }); wynik.kadrow += w.wyciete || 0; doWyciecia = []; } catch (e) { wynik.bledy.push(e?.message || String(e)); }
      }
      const reszta = czekajace(stan.projekt).filter((x) => x.nazwa !== z.nazwa);
      const dalej = zostaja.length || doWyciecia.length ? { ...z, pozycje: zostaja, doWyciecia } : null;
      ustaw(dalej ? [...reszta, dalej] : reszta);
      await zapiszTeraz();
      // serwer na końcu: obrazy są już zapisane w projekcie
      if (dalej) await zmienNaSerwerze(stan.projekt, dalej); else await usunZSerwera(stan.projekt, z.nazwa);
    }
    if (wynik.kadrow || wynik.scen) {
      await K.poWycieciu();
      powiadom(t('komiksWTle.odebrane', { n: wynik.kadrow, zl: opisKosztu(wynik.zl, biezacyJezyk()) }));
    }
    // kadry, których Google nie narysował – zawsze głośno (raz: zlecenie już ich nie ma)
    const uparte = czekajace(stan.projekt).some((z) => z.pozycje.some((x) => (x.proby || 0) >= MAX_PROB));
    const zle = [...(wynik.nieudane.length ? [t('komiksWTle.nieNarysowane', { lista: wynik.nieudane.join(', ') })] : []), ...(wynik.bledy.length && (!cicho || uparte) ? wynik.bledy : [])];
    if (zle.length) powiadom(zle.join('\n'), true);
    return wynik;
  } finally { trwa = false; odblokuj(); powiadomSluchaczy(); }
}

// Odbiór przy otwarciu projektu i co minutę, dopóki coś czeka.
let zegar = null;
export function pilnujWTle() {
  if (zegar) return;
  // zlecenia mogą być tylko na serwerze (inne urządzenie, „Cofnij”) – projekt z komiksem pyta go najwyżej co 5 minut
  const krok = async () => {
    const p = stan.projekt;
    if (!p) return;
    if (!czekajace(p).length && p.komiks_ai) await przywroc(p).catch(() => {});
    if (czekajace(p).length) await odbierzWTle({ cicho: true }).catch(() => {});
  };
  zegar = setInterval(krok, 60_000);
  setTimeout(krok, 3000);
}
