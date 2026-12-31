// Okno raportu przeniesienia (#232) – rysuje React (interfejs/src/okna/Raport.tsx), tu stan i obietnica wyniku.
// Raport (klasa Raport z js/raport-przeniesienia.js) zbiera wpisy przy zapisie albo odczycie innego formatu.
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';
import { RODZAJE } from '../raport-przeniesienia.js';

const dlg = document.getElementById('dlg-raport-przeniesienia');
const sluchacze = new Set();
let widok = { tytul: '', wstep: '', ok: 0, grupy: [], przycisk: '', anuluj: '' };
let pierwsze = new Map(); // `${rodzaj}|${i}` → { idStrony, idObiektu }
let pokazElement = null;
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };

flushSync(() => zamontuj('raport', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    pokaz: (rodzaj, i) => {
      const p = pierwsze.get(`${rodzaj}|${i}`);
      dlg.close('nie');
      if (p) pokazElement?.(p.idStrony, p.idObiektu);
    },
    zamknij: () => dlg.close('nie'),
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu

// Pokazuje raport; Promise<boolean> – true: główny przycisk („Pobierz” albo inny z `przycisk`).
export function pokazRaport({ tytul, wstep, raport, przycisk = 'raportPrzeniesienia.pobierz', anuluj = 'raportPrzeniesienia.anuluj', pokaz }) {
  pokazElement = pokaz || null;
  pierwsze = new Map();
  const wszystkie = raport.grupy();
  const grupy = Object.entries(RODZAJE).map(([rodzaj, nazwa]) => {
    const pozycje = wszystkie.filter((x) => x.rodzaj === rodzaj).map((x, i) => {
      if (x.pierwszy) pierwsze.set(`${rodzaj}|${i}`, x.pierwszy);
      return { powod: x.powod, ile: x.ile, strony: x.strony, pokaz: Boolean(pokaz && x.pierwszy) };
    });
    return { rodzaj, nazwa, pozycje };
  }).filter((g) => g.pozycje.length);
  flushSync(() => ustaw({ tytul, wstep: wstep || '', ok: raport.ok, grupy, przycisk, anuluj: anuluj || '' }));
  return new Promise((ok) => {
    dlg.addEventListener('close', () => ok(dlg.returnValue === 'tak'), { once: true });
    dlg.returnValue = '';
    dlg.showModal();
  });
}
