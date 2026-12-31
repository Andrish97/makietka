// Wybór zakresu w oknach eksportu PDF i druku (zgłoszenie 19.11: „zapis bardziej zaawansowany – wybrane sekcje,
// a nie sekcja, i strony nie tylko od–do, ale jak w Wordzie 1-5, 8”).
import { parsujZakresStron } from './eksport.js';
import { t as tt } from './jezyk.js';

// Lista sekcji z polami do zaznaczenia: „Nazwa (N str.)” – liczba egzemplarzy sekcji w wydruku (z powieleniami).
export function wypelnijSekcje(kontener, projekt, ciag, zaznaczone = []) {
  const ile = new Map();
  for (const e of ciag.egzemplarze) ile.set(e.sekcja.id, (ile.get(e.sekcja.id) || 0) + 1);
  const wybrane = new Set(zaznaczone);
  kontener.replaceChildren(...projekt.sekcje.filter((s) => ile.get(s.id)).map((s) => {
    const l = document.createElement('label');
    l.className = 'przelacznik';
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.name = 'sekcje_eksportu';
    i.value = s.id;
    i.checked = wybrane.has(s.id);
    const t = document.createElement('span');
    t.textContent = tt('zakresEksportu.str', { nazwa: s.nazwa, get: ile.get(s.id) });
    l.append(i, t);
    return l;
  }));
}

export const wybraneSekcje = (kontener) => [...kontener.querySelectorAll('input[name="sekcje_eksportu"]:checked')].map((i) => i.value);

// Kłopot z wpisanym zakresem stron (null – w porządku): kawałki nie do odczytania i numery poza projektem.
export function uwagaZakresu(tekst, n) {
  if (!String(tekst || '').trim()) return tt('tresc.zakresEksportu.wpiszNumeryStronNp1');
  const { bledy, poza, numery } = parsujZakresStron(tekst, n);
  if (bledy.length) return tt('zakresEksportu.nieRozumiemWpiszNumery', { join: bledy.map((b) => `„${b}”`).join(', ') });
  if (poza.length) return tt('zakresEksportu.projektMa', { n, x: n === 1 ? tt('zakresEksportu.strone') : tt('zakresEksportu.stron'), x2: poza.length === 1 ? tt('zakresEksportu.numerPominiety', { x: poza[0] }) : tt('zakresEksportu.numeryPonadTeLiczbe'), x3: numery.length ? '' : tt('zakresEksportu.wZakresieNieMa') });
  return null;
}

// ---------- Zakres zapamiętany w projekcie (silnik eksportów, krok 2) ----------
// projekt.eksport = { format?, zakres?: 'sekcje' | 'strony', sekcje?: [id], strony?: '1-5, 8', obrazy?: { format, dpi,
// spad } } – wspólne dla okna
// „Eksport” i okna PDF: ostatnio użyty zakres wraca przy następnym eksporcie tego projektu (na każdym urządzeniu).
// Bez pola zakres = cały projekt. Sekcje, których już nie ma w wydruku, wypadają z wyboru.
export function zakresProjektu(projekt, ciag) {
  const e = projekt?.eksport || {};
  const sa = new Set(ciag.egzemplarze.map((x) => x.sekcja.id));
  const sekcje = (e.sekcje || []).filter((id) => sa.has(id));
  const zakres = e.zakres === 'strony' && e.strony ? 'strony' : e.zakres === 'sekcje' && sekcje.length ? 'sekcje' : 'wszystko';
  return { zapisany: zakres !== 'wszystko' || Boolean(e.format), zakres, sekcje, strony: e.strony || '' };
}

// Zapisuje w projekcie format i zakres ostatniego eksportu; true, gdy coś się zmieniło (wtedy projekt do zapisu).
export function zapamietajEksport(projekt, { format, zakres, sekcje, strony, obrazy } = {}) {
  if (!projekt) return false;
  const stare = projekt.eksport || {};
  const nowe = {};
  const f = format === undefined ? stare.format : format;
  if (f) nowe.format = f;
  const z = zakres === undefined ? stare.zakres : zakres;
  if (z === 'sekcje' && sekcje?.length) { nowe.zakres = 'sekcje'; nowe.sekcje = [...sekcje]; }
  else if (z === 'strony' && String(strony || '').trim()) { nowe.zakres = 'strony'; nowe.strony = String(strony).trim(); }
  else if (zakres === undefined && stare.zakres) Object.assign(nowe, { zakres: stare.zakres, ...(stare.sekcje ? { sekcje: stare.sekcje } : {}), ...(stare.strony ? { strony: stare.strony } : {}) });
  const ob = obrazy === undefined ? stare.obrazy : obrazy;
  if (ob) nowe.obrazy = { format: ob.format, dpi: Number(ob.dpi), spad: Boolean(ob.spad) };
  if (JSON.stringify(nowe) === JSON.stringify(stare)) return false;
  if (Object.keys(nowe).length) projekt.eksport = nowe; else delete projekt.eksport;
  return true;
}
