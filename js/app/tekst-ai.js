// Okno „Tekst AI” (#373, plan AI B4): zaznaczona ramka tekstu (albo zaznaczony fragment w trakcie pisania) →
// skróć, wydłuż, prościej, uroczyściej, popraw błędy, przetłumacz na polski / angielski / ukraiński. Wynik najpierw
// w podglądzie – [Zastąp] wstawia go w miejsce tekstu (jeden krok cofania). Koszt – ułamki grosza, w liczniku AI.
// Okna rysuje React (interfejs/src/okna/TekstAi.tsx); tu stan, zapytania i zmiany w projekcie.

import { przerobTekst, wypelnijKolumne, CZYNNOSCI } from '../ai-tekst.js';
import { MODEL_TEKSTU, kosztZUzycia, szacujTekst, opisKosztu, zapiszWydatek, wLimicie, wydatki } from '../ai-koszty.js';
import { zadanie } from '../ai-dostawcy.js';
import { otwartySejf } from './sejf-ai.js';
import { zaplanujZapis } from './zapis.js';
import { $, powiadom } from '../ui.js';
import { stan, edytor } from './kontekst.js';
import { t, biezacyJezyk } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const tekstowy = (o) => o && ['textbox', 'i-text', 'text'].includes(o.type) && !o.zWzorca;

export async function przerobIZwroc({ czynnosc, tekst }) {
  const zl0 = szacujTekst({ znakiWe: tekst.length + 400, znakiWy: tekst.length * 1.6 });
  if (!wLimicie(zl0)) throw new Error(t('aiObraz.ponadLimit', { limit: opisKosztu(wydatki().limit) }));
  const klucz = (await otwartySejf())?.klucz('gemini');
  if (!klucz) throw new Error(t('aiObraz.brakKlucza'));
  const w = await przerobTekst({ klucz, model: MODEL_TEKSTU, fetchJson: zadanie, czynnosc, tekst });
  const zl = kosztZUzycia(MODEL_TEKSTU, w.uzycie) ?? zl0;
  zapiszWydatek(zl, { projekt: stan.projekt, model: MODEL_TEKSTU, rodzaj: 'tekst' });
  return { ...w, zl };
}

// mały magazyn stanu okna React: sluchaj/stan + ustaw
function magazyn(poczatek) {
  const sluchacze = new Set();
  let stan = poczatek;
  return {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => stan,
    ustaw: (z) => { stan = { ...stan, ...z }; for (const f of sluchacze) f(); },
  };
}
const opisKosztuTu = (zl) => opisKosztu(zl, biezacyJezyk());

function zamontowane(id, wyspa, akcje) {
  let dlg = $(`#${id}`);
  if (dlg?.dataset.wyspa === wyspa) return dlg;
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = id; document.body.append(dlg); }
  dlg.dataset.wyspa = wyspa;
  dlg.setAttribute('data-bez-tlumaczenia', '');
  dlg.setAttribute('aria-labelledby', `${id.replace('dlg-', '')}-tytul`);
  flushSync(() => zamontuj(wyspa, dlg, { akcje }));
  dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
  return dlg;
}

// ---------- Tekst AI ----------
const mTekstu = magazyn({ czynnosci: Object.keys(CZYNNOSCI), fragment: false, wybrana: '', wynik: '', gotowy: false, trwa: false, blad: '', zl: 0, po: false });
let biezacyTekst = null; // { o, fragment, zrodlo }

async function czynnoscTekstu(c) {
  if (!biezacyTekst || mTekstu.stan().trwa) return;
  mTekstu.ustaw({ wybrana: c, trwa: true, blad: '', wynik: '', gotowy: false });
  try {
    const w = await przerobIZwroc({ czynnosc: c, tekst: biezacyTekst.zrodlo });
    mTekstu.ustaw({ wynik: w.tekst, gotowy: true, zl: w.zl, po: true });
  } catch (er) { mTekstu.ustaw({ blad: er.message }); } finally { mTekstu.ustaw({ trwa: false }); }
}

function zastapTekst() {
  const { o, fragment } = biezacyTekst ?? {};
  const nowy = mTekstu.stan().wynik;
  if (!o || !mTekstu.stan().gotowy || !nowy.trim()) return;
  if (fragment) {
    if (o.isEditing) o.exitEditing();
    o.removeChars(fragment[0], fragment[1]);
    o.insertChars(nowy, null, fragment[0], fragment[0]);
  } else o.set({ text: nowy, styles: {} });
  o.initDimensions?.(); o.dirty = true; o.setCoords();
  edytor.canvas.requestRenderAll();
  edytor.oznaczZmiane?.();
  zaplanujZapis();
  $('#dlg-ai-tekst').close('tak');
  powiadom(t('aiTekst.zastapiono'));
}

export function oknoTekstuAi() {
  const o = edytor.canvas?.getActiveObject();
  if (!tekstowy(o)) { powiadom(t('aiTekst.zaznaczTekst'), true); return; }
  // fragment zaznaczony w trakcie pisania – tylko on; inaczej cały tekst ramki
  const fragment = o.isEditing && o.selectionEnd > o.selectionStart ? [o.selectionStart, o.selectionEnd] : null;
  const zrodlo = fragment ? o.text.slice(...fragment) : o.text;
  const dlg = zamontowane('dlg-ai-tekst', 'tekstAi', {
    sluchaj: mTekstu.sluchaj, stan: mTekstu.stan,
    czynnosc: czynnoscTekstu,
    ustawWynik: (wynik) => mTekstu.ustaw({ wynik }),
    zastap: zastapTekst,
    zamknij: () => $('#dlg-ai-tekst').close('nie'),
    opisKosztu: opisKosztuTu,
  });
  biezacyTekst = { o, fragment, zrodlo };
  flushSync(() => mTekstu.ustaw({ fragment: Boolean(fragment), wybrana: '', wynik: '', gotowy: false, trwa: false, blad: '', po: false,
    zl: szacujTekst({ znakiWe: zrodlo.length + 400, znakiWy: zrodlo.length * 1.6 }) }));
  dlg.returnValue = '';
  dlg.showModal();
}

// ---------- Wypełnij kolumnę tabeli (#373) – przycisk ✦ przy nazwie kolumny w oknie Dane ----------
const mKolumny = magazyn({ kolumna: '', polecenie: '', puste: true, n: 0, zl: 0, trwa: false, blad: '', nr: 0 });
let biezacaKolumna = null; // { tabela, k, ok }

const ktoreWiersze = () => {
  const { tabela, k } = biezacaKolumna;
  const puste = mKolumny.stan().puste;
  return tabela.wiersze.map((w, i) => i).filter((i) => !puste || !String(tabela.wiersze[i][k] ?? '').trim());
};
function policzKolumne() {
  const { tabela } = biezacaKolumna;
  const n = ktoreWiersze().length;
  const znaki = JSON.stringify(tabela.wiersze.slice(0, 50)).length / Math.max(1, Math.min(50, tabela.wiersze.length)) * n;
  return { n, zl: szacujTekst({ znakiWe: znaki + 600, znakiWy: n * 120 }) };
}

async function wypelnijKolumneAi() {
  if (!biezacaKolumna || mKolumny.stan().trwa) return;
  const { tabela, k, ok } = biezacaKolumna;
  const nr = ktoreWiersze();
  if (!nr.length) { mKolumny.ustaw({ blad: t('aiKolumna.brakPustych') }); return; }
  mKolumny.ustaw({ trwa: true, blad: '' });
  try {
    const klucz = (await otwartySejf())?.klucz('gemini');
    if (!klucz) throw new Error(t('aiObraz.brakKlucza'));
    const kolumna = tabela.kolumny[k];
    const wynik = [];
    let zl = 0;
    for (let i = 0; i < nr.length; i += 100) { // paczki po 100 wierszy
      const czesc = nr.slice(i, i + 100);
      const w = await wypelnijKolumne({ klucz, model: MODEL_TEKSTU, fetchJson: zadanie, polecenie: mKolumny.stan().polecenie, kolumny: tabela.kolumny, wiersze: czesc.map((r) => tabela.wiersze[r]), kolumna });
      wynik.push(...w.wartosci);
      zl += kosztZUzycia(MODEL_TEKSTU, w.uzycie) || 0;
    }
    nr.forEach((r, i) => { tabela.wiersze[r][k] = wynik[i]; });
    zapiszWydatek(zl, { projekt: stan.projekt, model: MODEL_TEKSTU, rodzaj: 'kolumna' });
    biezacaKolumna = null;
    $('#dlg-ai-kolumna').close('tak');
    powiadom(t('aiKolumna.gotowe', { n: nr.length, zl: opisKosztu(zl, biezacyJezyk()) }));
    ok(true);
  } catch (er) { mKolumny.ustaw({ blad: er.message }); } finally { mKolumny.ustaw({ trwa: false }); }
}

export function oknoKolumnyAi(tabela, k) {
  const dlg = zamontowane('dlg-ai-kolumna', 'kolumnaAi', {
    sluchaj: mKolumny.sluchaj, stan: mKolumny.stan,
    ustaw: (z) => { mKolumny.ustaw(z); if ('puste' in z && biezacaKolumna) mKolumny.ustaw(policzKolumne()); },
    wypelnij: wypelnijKolumneAi,
    zamknij: () => $('#dlg-ai-kolumna').close('nie'),
    opisKosztu: opisKosztuTu,
  });
  return new Promise((ok) => {
    biezacaKolumna = { tabela, k, ok };
    flushSync(() => mKolumny.ustaw({ kolumna: tabela.kolumny[k], polecenie: '', puste: true, trwa: false, blad: '', nr: mKolumny.stan().nr + 1 }));
    flushSync(() => mKolumny.ustaw(policzKolumne()));
    dlg.addEventListener('close', () => { if (dlg.returnValue !== 'tak') ok(false); }, { once: true });
    dlg.returnValue = '';
    dlg.showModal();
  });
}
