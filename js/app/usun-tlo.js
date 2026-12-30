// Okno „Usuń tło” (decyzja #123): różdżka po kolorze, pędzel usuwania i przywracania, wygładzenie krawędzi,
// podgląd na szachownicy, Cofnij. Wszystko w przeglądarce, bez AI. Wynik zapisuje się jako NOWY plik PNG
// w obrazach projektu i trafia do zaznaczonego obrazu (albo kształtu z obrazem); oryginał zostaje w projekcie.
// Narzędzia i przyciski rysuje React (interfejs/src/okna/UsunTlo.tsx); tu zostaje stan, płótno i czynności.

import { $, powiadom } from '../ui.js';
import { postep } from '../postep.js';
import { stan, edytor } from './kontekst.js';
import { blobZasobu } from '../zasoby.js';
import { przyjmijPlik } from '../obrazy-projektu.js';
import { maObraz } from '../obraz-w-ksztalcie.js';
import { rozdzka, pociagniecie, wygladz, skladaj, KOD_WATKU } from '../usun-tlo-rdzen.js';
import { panel } from './skladniki.js';
import { t as tt } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const MAKS_BOK = 4096; // większe zdjęcia są zmniejszane do pracy (druk 300 dpi: ok. 35 cm boku)
const MAKS_COFNIEC = 12;

const dlg = $('#dlg-usun-tlo');
const st = { obj: null, zasob: null, nazwa: '', szer: 0, wys: 0, dane: null, maska: null, cofnij: [], ostatni: null, zapisuje: false };
let watek = null;
let plotno = null;
let ctx = null;

const POCZATEK = { tryb: 'rozdzka', tolerancja: '30', pedzel: '30', wygladzenie: '1', ciagle: true, stan: '', moznaCofnac: false, zapisuje: false };
const ZAKRES = { tolerancja: [0, 100, 30], pedzel: [2, 200, 30], wygladzenie: [0, 8, 1] };
let widok = { ...POCZATEK };
const sluchacze = new Set();
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };
function stanTekst(t) { flushSync(() => ustaw({ stan: t })); }

function rysuj() {
  if (!st.dane) return;
  const krycie = wygladz(st.maska, st.szer, st.wys, wartosc('wygladzenie'));
  ctx.putImageData(new window.ImageData(skladaj(st.dane, krycie), st.szer, st.wys), 0, 0);
}
let klatka = 0;
const rysujPozniej = () => { cancelAnimationFrame(klatka); klatka = requestAnimationFrame(rysuj); };

function zapamietaj() {
  st.cofnij.push(new Uint8Array(st.maska));
  if (st.cofnij.length > MAKS_COFNIEC) st.cofnij.shift();
  ustaw({ moznaCofnac: true });
}

// Różdżka – w osobnym wątku przy dużych zdjęciach (okno nie zamarza); gdy wątku nie ma, na miejscu.
function rozdzkaWTle(x, y) {
  const parametry = { dane: st.dane, szer: st.szer, wys: st.wys, maska: st.maska, x, y, tolerancja: wartosc('tolerancja'), ciagle: widok.ciagle };
  if (st.szer * st.wys < 1.5e6 || typeof window.Worker === 'undefined') return Promise.resolve(rozdzka(...Object.values(parametry)));
  try {
    watek = watek || new window.Worker(URL.createObjectURL(new Blob([KOD_WATKU], { type: 'text/javascript' })));
  } catch { return Promise.resolve(rozdzka(...Object.values(parametry))); }
  return new Promise((ok) => {
    watek.onmessage = (e) => ok(e.data);
    watek.onerror = () => ok(rozdzka(...Object.values(parametry)));
    watek.postMessage(parametry);
  });
}

// Punkt zdarzenia w pikselach obrazu.
function wObrazie(e) {
  const r = plotno.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * st.szer, y: ((e.clientY - r.top) / r.height) * st.wys, skala: st.szer / r.width };
}

// Liczby w polach: poza zakresem – przycięte do najbliższej dozwolonej (puste albo błędne – wartość początkowa).
const wartosc = (pole) => { const [min, max, dom] = ZAKRES[pole]; const w = widok[pole]; const v = Number(w); return Math.min(max, Math.max(min, w !== '' && Number.isFinite(v) ? v : dom)); };
dlg.addEventListener('close', () => { st.dane = null; st.maska = null; st.cofnij = []; st.obj = null; });

async function zapisz() {
  if (!st.dane || st.zapisuje) return;
  if (!st.maska.some((v) => v < 255)) { powiadom(tt('usunTlo.nicNieZostaloUsuniete')); return; }
  st.zapisuje = true;
  ustaw({ zapisuje: true });
  stanTekst(tt('usunTlo.zapisuje'));
  const pasek = postep(tt('usunTlo.zapisywanieObrazuBezTla'));
  try {
    rysuj();
    const blob = await new Promise((ok) => plotno.toBlob(ok, 'image/png'));
    const baza = (st.nazwa || 'obraz').replace(/\.[a-z0-9]+$/i, '');
    const { id, nazwa } = await przyjmijPlik(stan.projekt, blob, `${baza}-bez-tla.png`);
    const obj = st.obj;
    if (obj?.type === 'image') await edytor.podmienObraz(obj, null, nazwa, stan.projekt.zasoby, { id });
    else if (maObraz(obj)) { const kadr = obj.obraz_kadr; await edytor.wstawObrazDoKsztaltu(obj, id); obj.obraz_kadr = kadr; edytor.canvas.requestRenderAll(); }
    panel.zbuduj();
    dlg.close();
    powiadom(tt('usunTlo.zapisanoOryginalZostalW', { nazwa }));
  } catch (e) {
    powiadom(e.message || tt('usunTlo.nieUdaloSieZapisac'), true);
  } finally {
    pasek.koniec();
    st.zapisuje = false;
    ustaw({ zapisuje: false });
  }
}

const akcje = {
  sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
  stan: () => widok,
  ustawTryb: (tryb) => ustaw({ tryb }),
  ustawLiczbe: (pole, w) => { ustaw({ [pole]: w }); if (pole === 'wygladzenie') rysujPozniej(); },
  ustawCiagle: (ciagle) => ustaw({ ciagle }),
  cofnij: () => {
    const m = st.cofnij.pop();
    if (m) { st.maska = m; rysujPozniej(); }
    ustaw({ moznaCofnac: st.cofnij.length > 0 });
  },
  odNowa: () => { if (!st.maska) return; zapamietaj(); st.maska.fill(255); rysujPozniej(); },
  zapisz,
  zamknij: () => dlg.close(),
};

// Okno powstaje przy pierwszym otwarciu; płótno wstawia React raz i już go nie podmienia.
function zamontujOkno() {
  if (plotno) return;
  flushSync(() => zamontuj('usunTlo', dlg, { akcje }));
  dodajUchwyt(dlg);
  plotno = dlg.querySelector('#usun-tlo-plotno');
  ctx = plotno.getContext('2d', { willReadFrequently: true });
  plotno.addEventListener('pointerdown', async (e) => {
    if (!st.dane || st.zapisuje) return;
    e.preventDefault();
    const p = wObrazie(e);
    zapamietaj();
    if (widok.tryb === 'rozdzka') {
      stanTekst(tt('usunTlo.usuwam'));
      const pasek = postep(tt('usunTlo.usuwanieTla'));
      try { st.maska = await rozdzkaWTle(p.x, p.y); } finally { pasek.koniec(); }
      stanTekst(tt('usunTlo.kliknijKolejneMiejsceTla'));
      rysujPozniej();
      return;
    }
    plotno.setPointerCapture(e.pointerId);
    st.ostatni = p;
    const r = (wartosc('pedzel') / 2) * p.skala;
    pociagniecie(st.maska, st.szer, st.wys, p, p, r, widok.tryb === 'usun' ? 0 : 255);
    rysujPozniej();
  });
  plotno.addEventListener('pointermove', (e) => {
    if (!st.ostatni) return;
    const p = wObrazie(e);
    const r = (wartosc('pedzel') / 2) * p.skala;
    pociagniecie(st.maska, st.szer, st.wys, st.ostatni, p, r, widok.tryb === 'usun' ? 0 : 255);
    st.ostatni = p;
    rysujPozniej();
  });
  for (const z of ['pointerup', 'pointercancel']) plotno.addEventListener(z, () => { st.ostatni = null; });
}

// obj: zaznaczony obraz albo kształt z obrazem.
export async function otworzUsuwanieTla(obj) {
  const zasob = obj?.zasob;
  if (!zasob || !stan.projekt?.zasoby?.[zasob]) { powiadom(tt('usunTlo.tenElementNieMa')); return; }
  if (/svg/i.test(stan.projekt.zasoby[zasob].typ || '') || /\.svg$/i.test(stan.projekt.zasoby[zasob].nazwa || '')) { powiadom(tt('usunTlo.rysunekSvgMaJuz')); return; }
  Object.assign(st, { obj, zasob, nazwa: stan.projekt.zasoby[zasob].nazwa, cofnij: [], dane: null, maska: null });
  zamontujOkno();
  flushSync(() => ustaw({ tryb: 'rozdzka', moznaCofnac: false }));
  stanTekst(tt('usunTlo.wczytujeObraz'));
  ctx.clearRect(0, 0, plotno.width, plotno.height);
  if (!dlg.open) dlg.showModal();
  const pasek = postep(tt('usunTlo.wczytywanieObrazu'));
  try {
    const blob = await blobZasobu(stan.projekt, zasob);
    if (!blob) throw new Error('Nie ma oryginału tego obrazu na urządzeniu – otwórz projekt z internetem i spróbuj jeszcze raz.');
    const bitmapa = await window.createImageBitmap(blob);
    const skala = Math.min(1, MAKS_BOK / Math.max(bitmapa.width, bitmapa.height));
    st.szer = Math.max(1, Math.round(bitmapa.width * skala));
    st.wys = Math.max(1, Math.round(bitmapa.height * skala));
    plotno.width = st.szer;
    plotno.height = st.wys;
    ctx.clearRect(0, 0, st.szer, st.wys);
    ctx.drawImage(bitmapa, 0, 0, st.szer, st.wys);
    bitmapa.close?.();
    st.dane = ctx.getImageData(0, 0, st.szer, st.wys).data;
    st.maska = new Uint8Array(st.szer * st.wys).fill(255);
    stanTekst(skala < 1
      ? tt('usunTlo.kliknijWTloZeby2', { szer: st.szer, wys: st.wys })
      : tt('usunTlo.kliknijWTloZeby'));
    rysuj();
  } catch (e) {
    stanTekst(e.message || tt('usunTlo.nieUdaloSieWczytac'));
  } finally {
    pasek.koniec();
  }
}
