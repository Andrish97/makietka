// Obsada komiksu (docs/PLAN-KOMIKS-AI-2.md, etap 2 i 4): magazyn dla okna React „Postacie i świat” w studiu komiksu –
// styl rysunków, karty postaci, miejsc, rekwizytów i strojów (zwykłe tabele projektu, js/postacie.js). Przy każdym
// obrazie karty widać, skąd jest: „Twój” (wgrany), „Z AI” (narysowany z opisu) albo „Z AI według Twojego obrazu”
// (z obrazem referencyjnym), i że to on idzie do rysunków. Rysunek AI zastępuje obraz karty, ale poprzedni da się
// przywrócić jednym przyciskiem. Dane i czynności zostają tu, React tylko rysuje.

import { karty, zapiszKarte, usunKarte, strojePostaci } from '../postacie.js';
import { przyjmijPlik, poNazwie } from '../obrazy-projektu.js';
import { adresZasobu, dataUrlZasobu } from '../zasoby.js';
import { zapiszBiezacyCel, zaplanujZapis } from './zapis.js';
import { powiadom, potwierdz } from '../ui.js';
import { stan } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { STYLE_RYSUNKOW, STYL_DOMYSLNY, STYL_WLASNY, jakoscKomiksu, JAKOSCI_KOMIKSU, wzorStyluProjektu, stylProjektu, opisWzorcaPostaci, opisWzorcaMiejsca, opisWzorcaRekwizytu, opisTwarzyPostaci, opisArkuszaPostaci, opisWzorcaStroju, dopisekStroju } from '../komiks-ai.js';
import { generujIWstaw } from './generuj-obraz.js';
import { JAKOSCI_OBRAZU, szacujObraz, opisKosztu, maWTle } from '../ai-koszty.js';

export const RODZAJE = ['postacie', 'miejsca', 'rekwizyty'];
// Style z przykładowym obrazkiem w img/style/.
const OBRAZKI_STYLOW = new Set(['bajka', 'akwarela', 'cartoon', 'manga', 'retro', 'olowek', 'ligne', 'superbohater', 'anime', 'wycinanka', 'polrealizm', 'fotorealizm']);

let biezacy = null;
let zaznaczonyKadr = null; // obraz zaznaczonego kadru przy otwarciu studia – „wzór stylu z kadru”
let maKlucz = false;
let rysuje = null; // `${pole}|${akcja}` w trakcie rysowania
const poprzednie = new Map(); // `${rodzaj}|${wiersz}|${pole}` → nazwa obrazu sprzed rysunku AI (przywracanie)
const sluchacze = new Set();
const odswiez = () => { biezacy = null; sluchacze.forEach((f) => f()); };

// Skąd jest obraz: twoje (wgrany), ai (z opisu), ai-ref (z AI według obrazu referencyjnego); null – brak obrazu.
export function zrodloObrazu(p, nazwa) {
  const id = nazwa ? poNazwie(p, nazwa) : null;
  if (!id) return null;
  const ai = p.zasoby[id]?.ai;
  if (!ai) return 'twoje';
  return ai.zReferencja ? 'ai-ref' : 'ai';
}
const jestArkuszem = (p, nazwa) => { const id = nazwa ? poNazwie(p, nazwa) : null; return Boolean(id && p.zasoby[id]?.arkusz); };

function obrazInfo(p, nazwa, klucz) {
  const id = nazwa ? poNazwie(p, nazwa) : null;
  return { nazwa: nazwa || '', adres: id ? adresZasobu(p.zasoby[id]) : null, zrodlo: zrodloObrazu(p, nazwa), arkusz: jestArkuszem(p, nazwa), poprzedni: poprzednie.get(klucz) || null };
}

function policz() {
  const p = stan.projekt;
  if (!p) return null;
  const k = p.komiks_ai || {};
  const lista = (rodzaj) => karty(p, rodzaj).map((c) => ({ ...c, nazwaKarty: rodzaj === 'postacie' ? c.imie : c.nazwa,
    obrazy: Object.fromEntries(['obraz', 'twarz'].map((pole) => [pole, obrazInfo(p, c[pole], `${rodzaj}|${c.wiersz}|${pole}`)])),
    stroje: rodzaj === 'postacie' ? strojePostaci(p, c.imie).map((s) => ({ ...s, obrazy: { obraz: obrazInfo(p, s.obraz, `stroje|${s.wiersz}|obraz`) } })) : [] }));
  const nazwaZKadru = zaznaczonyKadr?.zasob ? p.zasoby[zaznaczonyKadr.zasob]?.nazwa || null : null;
  return {
    styl: k.styl || STYL_DOMYSLNY, stylOpis: k.styl_opis || '',
    style: [...Object.keys(STYLE_RYSUNKOW), STYL_WLASNY].map((id) => ({ id, obrazek: OBRAZKI_STYLOW.has(id) ? `img/style/${id}.webp` : null })),
    wzorStylu: obrazInfo(p, wzorStyluProjektu(p), 'styl'), wzorZKadru: nazwaZKadru,
    karty: Object.fromEntries([...RODZAJE].map((r) => [r, lista(r)])),
    koszt: opisKosztu(szacujObraz({ ...JAKOSCI_OBRAZU[jakoscKomiksu(stan.projekt)], znakiOpisu: 500 }), biezacyJezyk()),
    jakosc: jakoscKomiksu(p),
    modele: JAKOSCI_KOMIKSU.map((id) => ({ id, koszt: opisKosztu(szacujObraz({ ...JAKOSCI_OBRAZU[id], znakiOpisu: 800, wzorce: 4 }), biezacyJezyk()), wTle: maWTle(id) ? opisKosztu(szacujObraz({ ...JAKOSCI_OBRAZU[id], znakiOpisu: 800, wzorce: 4, wTle: true }), biezacyJezyk()) : null })),
    maKlucz, rysuje,
  };
}

// Opisy do rysunków AI (akcja → opis z pól karty i proporcja obrazu).
function opisRysunku(rodzaj, karta, akcja) {
  const j = biezacyJezyk();
  if (rodzaj === 'stroje') {
    const postac = karty(stan.projekt, 'postacie').find((x) => x.imie === karta.postac) || { imie: karta.postac };
    const stroj = { nazwa: karta.nazwa, opis: karta.opis, wiek: karta.wiek };
    return akcja === 'arkusz' ? [opisArkuszaPostaci(postac, stroj, j), '16:9'] : [opisWzorcaStroju(postac, stroj, j), '3:4'];
  }
  if (rodzaj === 'postacie') {
    if (akcja === 'arkusz') return [opisArkuszaPostaci(karta, null, j), '16:9'];
    if (akcja === 'twarz-ai') return [opisTwarzyPostaci(karta, j), '1:1'];
    return [opisWzorcaPostaci(karta, j), '3:4'];
  }
  if (rodzaj === 'miejsca') return [opisWzorcaMiejsca(karta, j), '4:3'];
  return [opisWzorcaRekwizytu(karta, j), '1:1'];
}

// Strój rysuje się z obrazów tej postaci (Andrzej 31.12: „strój generuje się z karty postaci, zmieniając tylko strój,
// fryzurę”): obraz karty postaci (albo twarz) i – przy wersji wiekowej – obrazy innych wersji wiekowych (najwyżej 3).
async function wzorceStroju(karta) {
  const p = stan.projekt;
  const postac = karty(p, 'postacie').filter((x) => x.imie === karta.postac).sort((a, b) => Number(Boolean(b.obraz || b.twarz)) - Number(Boolean(a.obraz || a.twarz)))[0];
  const inne = strojePostaci(p, karta.postac).filter((x) => x.wiersz !== karta.wiersz && x.obraz && (karta.wiek ? x.wiek !== karta.wiek : true));
  const nazwy = [...new Set([postac?.obraz || postac?.twarz, ...(karta.wiek ? inne.map((x) => x.obraz) : [])].filter(Boolean))].slice(0, 3);
  const wynik = [];
  for (const n of nazwy) {
    const id = poNazwie(p, n);
    const m = id ? /^data:([^;]+);base64,(.*)$/.exec(await dataUrlZasobu(p, id).catch(() => '') || '') : null;
    if (m) wynik.push({ typ: m[1], dane: m[2] });
  }
  return wynik;
}
// Polecenie dla AI przy obrazie karty (Andrzej 31.12: „mają być swoje prompty, które możemy podedytować”): domyślne
// z pól karty, własne (poprawione) zapamiętane przy karcie w komiks_ai.polecenia.
const kluczPolecenia = (rodzaj, karta, akcja) => `${rodzaj}|${rodzaj === 'postacie' ? karta.imie : rodzaj === 'stroje' ? `${karta.postac}/${karta.nazwa}` : karta.nazwa}|${akcja}`;

// Plik obrazu jako wzorzec dla AI (#478): pomniejszony do 1536 px dłuższego boku (JPEG) – mniej danych, ta sama treść.
async function obrazDoWzorca(plik, maks = 1536) {
  const bitmapa = await window.createImageBitmap(plik);
  const k = Math.min(1, maks / Math.max(bitmapa.width, bitmapa.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmapa.width * k); c.height = Math.round(bitmapa.height * k);
  const g = c.getContext('2d');
  g.fillStyle = 'white'; g.fillRect(0, 0, c.width, c.height); // przezroczystość PNG – białe tło
  g.drawImage(bitmapa, 0, 0, c.width, c.height);
  bitmapa.close?.();
  const url = c.toDataURL('image/jpeg', 0.9);
  return { typ: 'image/jpeg', dane: url.slice(url.indexOf(',') + 1), url };
}

const ustawKomiks = (zmiana) => { stan.projekt.komiks_ai = { ...(stan.projekt.komiks_ai || {}), ...zmiana }; zaplanujZapis(); odswiez(); };
const NAGLOWKI = { postacie: 'komiks.postacie', miejsca: 'komiks.miejsca', rekwizyty: 'komiks.rekwizyty', stroje: 'komiks.stroje' };

export const akcjeObsady = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => { biezacy ||= policz(); return biezacy; },
  start: ({ zaznaczony = null, poZmianie = () => {} } = {}) => {
    zaznaczonyKadr = zaznaczony;
    akcjeObsady.poZmianie = poZmianie;
    import('./sejf-ai.js').then(({ maKluczGemini }) => maKluczGemini()).then((ma) => { maKlucz = Boolean(ma); odswiez(); }); // F3
    odswiez();
  },
  poZmianie: () => {},
  ustawStyl: (id) => ustawKomiks({ styl: id }),
  ustawOpisStylu: (opis) => ustawKomiks({ styl_opis: opis }),
  ustawWzorStylu: (nazwa) => ustawKomiks({ wzor_stylu: nazwa || '' }),
  ustawJakosc: (j) => { ustawKomiks({ jakosc: j }); akcjeObsady.poZmianie(); },
  // Plik z urządzenia → obraz projektu; zwraca jego nazwę (null – to nie obraz).
  wgraj: async (plik) => {
    if (!plik?.type?.startsWith('image/')) { powiadom(t('edytorStart.toNieJestPlik'), true); return null; }
    const { nazwa } = await przyjmijPlik(stan.projekt, plik, plik.name);
    odswiez();
    return nazwa;
  },
  wzorzecZPliku: (plik) => (plik?.type?.startsWith('image/') ? obrazDoWzorca(plik) : (powiadom(t('edytorStart.toNieJestPlik'), true), null)),
  // Rysunek AI do pola karty (karta – pola z formularza, jeszcze niezapisane). referencja – { typ, dane, co } albo null.
  // Zwraca nazwę nowego obrazu albo null; poprzedni obraz pola zostaje do przywrócenia.
  polecenie: (rodzaj, karta, akcja) => {
    const domyslne = opisRysunku(rodzaj, karta, akcja)[0];
    return { domyslne, wlasne: stan.projekt?.komiks_ai?.polecenia?.[kluczPolecenia(rodzaj, karta, akcja)] || '' };
  },
  ustawPolecenie: (rodzaj, karta, akcja, tekst) => {
    const k = kluczPolecenia(rodzaj, karta, akcja);
    const pol = { ...(stan.projekt.komiks_ai?.polecenia || {}) };
    const domyslne = opisRysunku(rodzaj, karta, akcja)[0];
    if (tekst && tekst.trim() !== domyslne.trim()) pol[k] = tekst.trim(); else delete pol[k];
    ustawKomiks({ polecenia: pol });
  },
  narysuj: async ({ rodzaj, karta, pole, akcja, referencja = null }) => {
    rysuje = `${pole}|${akcja}`; odswiez();
    try {
      const [domyslny, proporcja] = opisRysunku(rodzaj, karta, akcja);
      const opis = stan.projekt.komiks_ai?.polecenia?.[kluczPolecenia(rodzaj, karta, akcja)] || domyslny;
      const co = referencja?.co?.trim();
      // strój bez własnego obrazu referencyjnego – z obrazów tej postaci
      const zPostaci = rodzaj === 'stroje' && !referencja ? await wzorceStroju(karta) : [];
      const opisZRef = referencja ? `${opis.trim().replace(/[.!]?$/, '.')} ${co ? t('komiks.referencjaPolecenie', { co }) : t('komiks.referencjaPolecenieOgolne')}`
        : zPostaci.length ? `${opis.trim().replace(/[.!]?$/, '.')} ${dopisekStroju(karta.wiek, biezacyJezyk())}` : opis;
      const w = await generujIWstaw({ opis: opisZRef, jakosc: jakoscKomiksu(stan.projekt), proporcja, styl: stylProjektu(stan.projekt), wzorStylu: wzorStyluProjektu(stan.projekt), wzorce: referencja ? [{ typ: referencja.typ, dane: referencja.dane }] : zPostaci, naStrone: false, potwierdzono: true });
      const z = stan.projekt.zasoby[w.id];
      if (referencja || zPostaci.length) z.ai = { ...(z.ai || {}), zReferencja: true };
      if (akcja === 'arkusz') z.arkusz = true; // arkusz ma twarz z bliska – osobny obraz twarzy niepotrzebny
      if (karta.wiersz != null && karta[pole] && karta[pole] !== w.nazwa) poprzednie.set(`${rodzaj}|${karta.wiersz}|${pole}`, karta[pole]);
      zaplanujZapis();
      powiadom(t('aiObraz.gotowe', { zl: opisKosztu(w.zl, biezacyJezyk()) }));
      return w.nazwa;
    } catch (e) { powiadom(e.message, true); return null; } finally { rysuje = null; odswiez(); }
  },
  zapomnijPoprzedni: (rodzaj, wiersz, pole) => { poprzednie.delete(`${rodzaj}|${wiersz}|${pole}`); odswiez(); },
  // Zapis karty (wiersz null – nowa); przy zmianie imienia postaci jej stroje idą za nią (#443). Zwraca numer wiersza.
  zapisz: (rodzaj, karta, { stareImie = null } = {}) => {
    zapiszBiezacyCel();
    if (rodzaj === 'postacie' && stareImie && stareImie !== karta.imie) {
      for (const st of strojePostaci(stan.projekt, stareImie)) zapiszKarte(stan.projekt, 'stroje', { ...st, postac: karta.imie });
    }
    const wiersz = zapiszKarte(stan.projekt, rodzaj, karta, { nazwa: t(NAGLOWKI[rodzaj]) });
    zaplanujZapis();
    odswiez();
    akcjeObsady.poZmianie();
    return wiersz;
  },
  usun: async (rodzaj, karta, nazwa) => {
    if (!await potwierdz(t('komiks.usunKarte'), t('komiks.usunKartePytanie', { nazwa }), t('komiks.usunKarte'), true)) return false;
    zapiszBiezacyCel();
    usunKarte(stan.projekt, rodzaj, karta.wiersz);
    zaplanujZapis();
    odswiez();
    akcjeObsady.poZmianie();
    return true;
  },
  adresObrazu: (nazwa) => { const id = nazwa ? poNazwie(stan.projekt, nazwa) : null; return id ? adresZasobu(stan.projekt.zasoby[id]) : null; },
  zrodlo: (nazwa) => (stan.projekt ? zrodloObrazu(stan.projekt, nazwa) : null),
  arkusz: (nazwa) => (stan.projekt ? jestArkuszem(stan.projekt, nazwa) : false),
};
