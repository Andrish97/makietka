// Okno „Układ” komiksu (Andrzej 1.01.2027: „format papieru nadrzędny, dla niego propozycje; dodajemy je jako stronę
// albo jako rozkładówki”). Format bierze się z sekcji – okno o niego nie pyta. Układ dodaje nową stronę (albo dwie
// strony rozkładówki) z pustymi miejscami na ujęcia albo zastępuje kadry bieżącej strony. Treść okna rysuje React
// (interfejs/src/komiks/OknoUkladu.tsx); tu stan i czynności.

import { powiadom } from '../ui.js';
import { t } from '../jezyk.js';
import { nowaStrona } from '../projekt.js';
import { rozwin, arkuszStrony } from '../serie.js';
import { ukladyDlaFormatu, podgladUkladuSvg } from '../komiks-uklady.js';
import { wygladKadrow } from '../kadry.js';
import { stan, edytor, biezacaSekcja, biezacaStrona } from './kontekst.js';
import { zapiszBiezacyCel, zaladujCel, zaplanujZapis } from './zapis.js';
import { ulozUklad, zacznijPodzial } from './komiks-narzedzia.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

let dlg = null;
let stanOkna = null;
const sluchacze = new Set();
const ustaw = (zm) => { stanOkna = { ...stanOkna, ...zm }; for (const f of sluchacze) f(); };

function policz() {
  const sekcja = biezacaSekcja();
  const w = sekcja.wydruk;
  const { rodzaj, strony, rozkladowki } = ukladyDlaFormatu(w);
  const proporcja = w.szerokosc_mm / w.wysokosc_mm;
  const wRozkladowkach = sekcja.uklad === 'rozkladowki';
  const mini = (u, rozk) => ({ id: u.id, nazwa: t(rozk ? `komiksUklady.rozkladowka.${rodzaj}.${u.id}` : `komiksUklady.${rodzaj}.${u.id}`), svg: podgladUkladuSvg(u, proporcja, { rozkladowka: rozk, szer: rodzaj === 'slajd' ? 92 : (rodzaj === 'poziom' ? 84 : 60), naCalosc: rodzaj === 'slajd' }) });
  return {
    rodzaj,
    strony: strony.map((u) => mini(u, false)),
    rozkladowki: rodzaj === 'slajd' ? [] : rozkladowki.map((u) => mini(u, true)),
    wRozkladowkach,
    naRozkladowce: edytor.rozkladowka,
    format: `${Math.round(w.szerokosc_mm)} × ${Math.round(w.wysokosc_mm)} mm`,
  };
}

const ukladPoId = (id, rozkladowka) => {
  const { strony, rozkladowki } = ukladyDlaFormatu(biezacaSekcja().wydruk);
  return (rozkladowka ? rozkladowki : strony).find((u) => u.id === id) || null;
};

const opcjeUkladu = () => ({ wyglad: stanOkna.wyglad, rynna: stanOkna.rynna });
function zapamietajWyglad() {
  stan.projekt.komiks_kadry = { ...(stan.projekt.komiks_kadry || {}), wyglad: stanOkna.wyglad, rynna: stanOkna.rynna };
}

// Nowa strona (albo dwie) za bieżącą, w tej samej sekcji.
async function dodaj() {
  const { id, rozkladowka } = stanOkna.wybor;
  const uklad = ukladPoId(id, rozkladowka);
  if (!uklad) return;
  zapiszBiezacyCel();
  zapamietajWyglad();
  const p = stan.projekt;
  const sekcja = biezacaSekcja().id;
  const wzorce = biezacaStrona()?.wzorce;
  const nowa = () => { const s = nowaStrona(`Strona ${p.strony.length + 1}`, sekcja); if (Array.isArray(wzorce)) s.wzorce = [...wzorce]; return s; };
  const gdzie = p.strony.indexOf(biezacaStrona()) + 1;
  const a = nowa();
  const dodane = [a];
  p.strony.splice(gdzie, 0, a);
  let pusta = false;
  if (rozkladowka) {
    const b = nowa();
    p.strony.splice(gdzie + 1, 0, b);
    dodane.push(b);
    // pierwsza nowa strona musi być lewą – inaczej przed nią dochodzi pusta strona
    const ciag = rozwin(p);
    const ark = arkuszStrony(a, ciag);
    if (ark[0] !== a || ark[1] !== b) {
      p.strony.splice(gdzie, 0, nowa());
      pusta = true;
    }
  }
  stan.tryb = 'strona';
  stan.indeks = p.strony.indexOf(a);
  await zaladujCel();
  const ile = ulozUklad(uklad, { rozkladowka, ...opcjeUkladu() });
  zaplanujZapis();
  dlg?.close();
  (await import('./lista-stron.js')).renderujListe();
  powiadom(pusta ? t('komiksUklad.dodanoRozkladowkeZPusta', { ile }) : t(rozkladowka ? 'komiksUklad.dodanoRozkladowke' : 'komiksUklad.dodanoStrone', { ile }));
}

// Kadry bieżącej strony (albo widocznej rozkładówki) według układu; obrazy zostają w kadrach o tych samych numerach.
function naTejStronie() {
  const { id, rozkladowka } = stanOkna.wybor;
  const uklad = ukladPoId(id, rozkladowka);
  if (!uklad) return;
  zapamietajWyglad();
  const ile = ulozUklad(uklad, { rozkladowka, ...opcjeUkladu() });
  zaplanujZapis();
  dlg?.close();
  powiadom(t('komiks.ulozonoKadry', { ile }));
}

// Rozkładówki w sekcji (ustawienie sekcji „Układ stron”) – od razu z okna, bez szukania w ustawieniach.
async function wlaczRozkladowki() {
  zapiszBiezacyCel();
  biezacaSekcja().uklad = 'rozkladowki';
  await zaladujCel();
  zaplanujZapis();
  ustaw(policz());
}

function przygotuj() {
  if (dlg) return;
  dlg = document.createElement('dialog');
  dlg.id = 'dlg-komiks-uklad';
  dlg.className = 'okno-ukladu';
  dlg.setAttribute('aria-labelledby', 'komiks-uklad-tytul');
  document.body.append(dlg);
  flushSync(() => zamontuj('komiksUklad', dlg, {
    akcje: {
      sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
      stan: () => stanOkna,
      wybierz: (id, rozkladowka) => ustaw({ wybor: { id, rozkladowka } }),
      ustaw: (zm) => ustaw(zm),
      dodaj,
      naTejStronie,
      wlaczRozkladowki,
      podziel: () => { dlg.close(); zacznijPodzial(); },
      zamknij: () => dlg.close(),
    },
  }));
  dodajUchwyt(dlg);
}

export function otworzOknoUkladu() {
  if (!stan.projekt || stan.tryb !== 'strona') return;
  przygotuj();
  const kk = stan.projekt.komiks_kadry || {};
  const w = wygladKadrow(stan.projekt);
  stanOkna = {
    ...policz(),
    wybor: stanOkna?.wybor?.id ? stanOkna.wybor : { id: 'cala', rozkladowka: false },
    wyglad: w === 'slajdy' ? 'bez-ramek' : w,
    rynna: kk.rynna ?? 4,
  };
  if (!stanOkna[stanOkna.wybor.rozkladowka ? 'rozkladowki' : 'strony'].some((u) => u.id === stanOkna.wybor.id)) stanOkna.wybor = { id: 'cala', rozkladowka: false };
  for (const f of sluchacze) f();
  dlg.showModal();
}
