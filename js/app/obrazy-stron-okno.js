// Wszystkie strony jako obrazy (#483): okno z formatem (PNG, JPG), rozdzielczością, zakresem i spadem, potem archiwum
// ZIP z obrazem każdej strony wydruku (z powieleniami serii). Menu ⋯ → Inne formaty i import.

import { $, powiadom, bezpiecznaNazwa, pobierz } from '../ui.js';
import { postep as pasekPostepu } from '../postep.js';
import { stan } from './kontekst.js';
import { zapiszBiezacyCel } from './zapis.js';
import { t } from '../jezyk.js';

const el = (tag, wl = {}, ...dzieci) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(wl)) { if (k === 'tekst') e.textContent = v; else e.setAttribute(k, v); }
  e.append(...dzieci.filter(Boolean));
  return e;
};
const opcja = (wartosc, tekst, wybrana = false) => { const o = el('option', { value: wartosc, tekst }); if (wybrana) o.selected = true; return o; };

export async function oknoObrazowStron() {
  zapiszBiezacyCel();
  const [{ rozwin }, { parsujZakresStron }] = await Promise.all([import('../serie.js'), import('../eksport.js')]);
  const ciag = rozwin(stan.projekt);
  const ile = ciag.egzemplarze.length;
  let dlg = $('#dlg-obrazy-stron');
  if (!dlg) { dlg = el('dialog', { id: 'dlg-obrazy-stron' }); document.body.append(dlg); }
  const format = el('select', { name: 'format' }, opcja('png', t('obrazyStron.png'), true), opcja('jpg', t('obrazyStron.jpg')));
  const dpi = el('select', { name: 'dpi' }, opcja('96', t('obrazyStron.dpi96')), opcja('150', t('obrazyStron.dpi150'), true), opcja('300', t('obrazyStron.dpi300')));
  const zakres = el('select', { name: 'zakres' }, opcja('wszystko', t('obrazyStron.wszystkie', { ile }), true), opcja('strony', t('obrazyStron.wybrane')));
  const strony = el('input', { name: 'strony', type: 'text', inputmode: 'text', autocomplete: 'off', placeholder: t('obrazyStron.stronyPrzyklad'), value: ile > 1 ? `1-${ile}` : '1' });
  const poleStron = el('label', { class: 'pole' }, el('span', { tekst: t('obrazyStron.strony') }), strony);
  poleStron.hidden = true;
  const spad = el('input', { name: 'spad', type: 'checkbox' });
  const blad = el('p', { class: 'blad-ai', role: 'alert', hidden: '' });
  zakres.addEventListener('change', () => { poleStron.hidden = zakres.value !== 'strony'; });
  const anuluj = el('button', { type: 'button', class: 'przycisk', tekst: t('obrazyStron.anuluj') });
  const pobierzB = el('button', { type: 'submit', class: 'przycisk glowny', 'data-akcja-okna': 'pobierz', tekst: t('obrazyStron.pobierz') });
  const f = el('form', { class: 'formularz', method: 'dialog' },
    el('h2', { tekst: t('obrazyStron.tytul') }),
    el('p', { class: 'ciche', tekst: t('obrazyStron.opis') }),
    el('label', { class: 'pole' }, el('span', { tekst: t('obrazyStron.format') }), format),
    el('label', { class: 'pole' }, el('span', { tekst: t('obrazyStron.rozdzielczosc') }), dpi),
    el('label', { class: 'pole' }, el('span', { tekst: t('obrazyStron.zakres') }), zakres),
    poleStron,
    el('label', { class: 'przelacznik' }, spad, el('span', { tekst: t('obrazyStron.spad') })),
    blad,
    el('div', { class: 'przyciski-dialogu' }, anuluj, pobierzB));
  dlg.replaceChildren(f);
  anuluj.addEventListener('click', () => dlg.close());
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    blad.hidden = true;
    let numery = null;
    if (zakres.value === 'strony') {
      const z = parsujZakresStron(strony.value, ile);
      if (z.bledy.length || !z.numery.length) { blad.textContent = t('obrazyStron.zlyZakres', { ile }); blad.hidden = false; return; }
      numery = z.numery;
    }
    dlg.close();
    let przerwano = false;
    const pasek = pasekPostepu(t('obrazyStron.trwa'), { razem: numery?.length || ile, anuluj: () => { przerwano = true; } });
    try {
      const [{ biblioteka }, { obrazyStron }] = await Promise.all([import('../biblioteki.js'), import('../eksport.js')]);
      const JSZip = await biblioteka('js/zewnetrzne/jszip-3.10.1.min.js', 'JSZip', 'modułu ZIP');
      const w = await obrazyStron(stan.projekt, JSZip, { format: format.value, dpi: Number(dpi.value), spad: spad.checked, numery, ciag, postep: (i, n) => pasek.krok(i, n), przerwij: () => przerwano });
      pobierz(`${bezpiecznaNazwa(stan.projekt.nazwa || 'projekt')} - ${format.value.toUpperCase()}.zip`, URL.createObjectURL(w.blob));
      powiadom(t('obrazyStron.gotowe', { stron: w.stron }));
    } catch (er) { powiadom(er.message || String(er), true); } finally { pasek.koniec(); }
  });
  dlg.showModal();
}
