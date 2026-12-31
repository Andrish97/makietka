// „Nowa część historii” (Andrzej 31.12: „skopiować projekt, wyczyścić miejsca, ujęcia, część rekwizytów, żeby
// kontynuować historię tych samych postaci”): dalszy ciąg komiksu z tymi samymi kartami i stylem, z pustym
// scenariuszem i bez ujęć. Dwie drogi:
// – nowa sekcja komiksu w tym projekcie (sekcja = osobny komiks; karty i styl wspólne),
// – nowy projekt: kopia z wybranymi kartami (postacie razem ze strojami, miejsca, rekwizyty), stylem i wyglądem
//   kadrów; bez scenariusza, ujęć, rysunków scen i dymków. Pozostałe sekcje (okładka itd.) przechodzą bez zmian.

import { stan } from './kontekst.js';
import { t } from '../jezyk.js';
import { kopiujProjekt, nowaStrona } from '../projekt.js';
import { karty, tabelaKart } from '../postacie.js';
import { kolumnyDialogu } from '../dialogi.js';
import { zaplanujZapis } from './zapis.js';
import * as K from './komiks-narzedzia.js';

const typSekcjiKomiks = (x) => K.sekcjeKomiksu({ sekcje: [x] }).length > 0;

const RODZAJE = ['postacie', 'miejsca', 'rekwizyty'];
const bez = (x) => String(x || '').trim().toLowerCase();
const jestScenariuszem = (tb) => kolumnyDialogu(tb).strona >= 0 && kolumnyDialogu(tb).tekst >= 0;

// Nazwa kolejnej części: „Część 2”, „Część 3”… wśród sekcji komiksu.
export function nazwaKolejnejCzesci(p = stan.projekt) {
  return t('komiksCzesc.czescNr', { nr: K.sekcjeKomiksu(p).length + 1 });
}

// Nowa sekcja komiksu za bieżącym komiksem: ten sam format i układ, jedna pusta strona. Zwraca indeks jej strony.
export function nowaCzescWSekcji({ nazwa = '' } = {}, p = stan.projekt) {
  const wzor = K.aktywnyKomiks(p);
  if (!wzor) throw new Error(t('komiksCzesc.brakKomiksu'));
  const kopia = JSON.parse(JSON.stringify(wzor));
  const sek = { ...kopia, id: `sek_${Date.now().toString(36)}`, nazwa: nazwa.trim() || nazwaKolejnejCzesci(p) };
  delete sek.komiks_scenariusz; delete sek.komiks;
  sek.komiks_osobny = true; // w starym projekcie z jednym komiksem na kilka sekcji – nowa część jest osobna
  const ostatniaSekcja = p.sekcje.reduce((n, x, i) => (typSekcjiKomiks(x) && (x === wzor || (p.komiks_razem && !x.komiks_osobny)) ? i : n), p.sekcje.indexOf(wzor));
  p.sekcje.splice(ostatniaSekcja + 1, 0, sek);
  const doTego = new Set(p.sekcje.slice(0, ostatniaSekcja + 1).map((x) => x.id));
  const ostatnia = p.strony.reduce((n, st, i) => (doTego.has(st.sekcja) ? i : n), p.strony.length - 1);
  const st = nowaStrona(t('komiksCzesc.strona1'), sek.id);
  p.strony.splice(ostatnia + 1, 0, st);
  zaplanujZapis();
  return { sekcja: sek.id, indeks: ostatnia + 1 };
}

// Kopia projektu jako nowa część: zostaw = { postacie: [nazwy], miejsca: [nazwy], rekwizyty: [nazwy] } (null – wszystkie).
export function projektNowejCzesci(p, { nazwa, zostaw = {} } = {}) {
  const kopia = kopiujProjekt(p, nazwa || `${p.nazwa} – ${t('komiksCzesc.czescNr', { nr: 2 })}`);
  // karty: tylko wybrane; stroje idą z postaciami
  const zostaje = {};
  for (const r of RODZAJE) {
    const wszystkie = karty(kopia, r);
    const wybrane = zostaw[r] ? new Set(zostaw[r].map(bez)) : null;
    zostaje[r] = new Set(wszystkie.filter((k) => !wybrane || wybrane.has(bez(r === 'postacie' ? k.imie : k.nazwa))).map((k) => k.wiersz));
    const tb = tabelaKart(kopia, r);
    if (tb) tb.wiersze = tb.wiersze.filter((_, i) => zostaje[r].has(i) || !wszystkie.some((k) => k.wiersz === i));
  }
  const imiona = new Set(karty(kopia, 'postacie').map((k) => bez(k.imie)));
  const tbStrojow = tabelaKart(kopia, 'stroje');
  if (tbStrojow) {
    const stroje = karty(kopia, 'stroje');
    tbStrojow.wiersze = tbStrojow.wiersze.filter((_, i) => { const s = stroje.find((k) => k.wiersz === i); return !s || imiona.has(bez(s.postac)); });
  }
  // komiks: pierwsza (aktywna) sekcja komiksu z jedną pustą stroną, bez scenariusza; pozostałe komiksy odpadają
  const aktywna = K.aktywnyKomiks(kopia);
  const komiksy = new Set(K.sekcjeKomiksu(kopia).map((x) => x.id));
  if (aktywna) {
    kopia.sekcje = kopia.sekcje.filter((x) => !komiksy.has(x.id) || x.id === aktywna.id);
    delete aktywna.komiks_scenariusz; delete aktywna.komiks; delete aktywna.komiks_osobny;
    const pierwsza = kopia.strony.findIndex((st) => komiksy.has(st.sekcja));
    kopia.strony = kopia.strony.filter((st) => !komiksy.has(st.sekcja));
    kopia.strony.splice(Math.max(0, pierwsza), 0, nowaStrona(t('komiksCzesc.strona1'), aktywna.id));
  }
  kopia.tabele = (kopia.tabele || []).filter((tb) => !jestScenariuszem(tb));
  const kk = kopia.komiks_kadry || {};
  kopia.komiks_kadry = Object.fromEntries(['wyglad', 'rynna', 'tryb', 'slajd', 'slajd_tytulowy'].filter((k) => kk[k] !== undefined).map((k) => [k, kk[k]]));
  const ai = { ...(kopia.komiks_ai || {}) };
  delete ai.sposoby; delete ai.w_tle;
  kopia.komiks_ai = ai;
  delete kopia.komiks_aktywny;
  kopia.komiks_razem = false;
  // obrazy: bez obrazów ujęć, rysunków scen i wycinków; rysunki AI, których już nic nie używa – też
  const uzyte = JSON.stringify({ strony: kopia.strony, sekcje: kopia.sekcje, tabele: kopia.tabele, wzorce: kopia.wzorce, style: kopia.style, komiks_ai: kopia.komiks_ai });
  for (const [id, z] of Object.entries(kopia.zasoby || {})) {
    const komiksowy = z?.ujecie || z?.bazowe || z?.zeSceny || z?.wyostrzony;
    const nieuzyty = z?.ai && !uzyte.includes(id) && !(z.nazwa && uzyte.includes(JSON.stringify(z.nazwa).slice(1, -1)));
    if (komiksowy || nieuzyty) delete kopia.zasoby[id];
  }
  return kopia;
}

// Nowy projekt jako dalsza część: zapis z obrazami kart, potem otwarcie.
export async function nowaCzescWProjekcie(opcje) {
  const { zapiszTeraz } = await import('./zapis.js');
  await zapiszTeraz();
  const zrodlo = stan.projekt;
  const kopia = projektNowejCzesci(zrodlo, opcje);
  const { kopiujPliki } = await import('../zasoby.js');
  const { zKontem } = await import('./kontekst.js');
  const chmura = await import('../chmura.js');
  // tylko obrazy, które przechodzą do kopii
  await kopiujPliki({ ...zrodlo, zasoby: Object.fromEntries(Object.keys(kopia.zasoby || {}).map((id) => [id, zrodlo.zasoby[id]])) }, kopia, { pobierz: zKontem(zrodlo) ? (sc) => chmura.pobierzZasob(sc) : null });
  const { zapiszGdziekolwiek } = await import('./projekty.js');
  await zapiszGdziekolwiek(kopia);
  const { otworzProjekt } = await import('./zapis.js');
  await otworzProjekt(kopia);
  return kopia;
}
