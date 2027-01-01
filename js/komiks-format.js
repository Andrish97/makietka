// Zmiana formatu sekcji komiksu (Andrzej 1.01: „uprzedzać, jeżeli ktoś próbuje zmienić format, że ujęcia mogą zostać
// ucięte”): ile kadrów i dymków wyjdzie poza stronę i ile kadrów z obrazem zmieni kształt (obraz przytnie się inaczej).
// Liczy na kopii stron – projekt się nie zmienia. Obrazów nic nie usuwa.
import { zmienFormat } from './format-projektu.js';
import { typSekcji } from './typ-sekcji.js';
import { t } from './jezyk.js';

const ramka = (o) => ({ x: o.left || 0, y: o.top || 0, w: (o.width || 0) * Math.abs(o.scaleX ?? 1), h: (o.height || 0) * Math.abs(o.scaleY ?? 1) });

// sposob: 'format' – elementy zostają, jak są; 'skaluj' – razem ze stroną (dopasowanie jak w oknie „Zmień format”).
export function skutkiFormatuKomiksu(projekt, idSekcji, nowy, { sposob = 'format', dopasowanie = 'zmiesc' } = {}) {
  const wynik = { kadry: 0, dymki: 0, przyciete: 0 };
  for (const sekcja of projekt.sekcje.filter((s) => idSekcji.includes(s.id) && typSekcji(s) === 'komiks')) {
    const strony = projekt.strony.filter((s) => s.sekcja === sekcja.id);
    const kopia = JSON.parse(JSON.stringify({ sekcje: [sekcja], strony, wzorce: [] }));
    zmienFormat(kopia, [sekcja.id], nowy, { sposob, dopasowanie });
    const { szerokosc_mm: W, wysokosc_mm: H, spad_mm: b = 0 } = kopia.sekcje[0].wydruk;
    const tol = 0.5;
    kopia.strony.forEach((st, i) => {
      (st.obiekty || []).forEach((o, j) => {
        const kadr = o.kadr_nr != null; const dymek = Boolean(o.dymek);
        if (!kadr && !dymek) return;
        const r = ramka(o);
        const poza = r.x < -b - tol || r.y < -b - tol || r.x + r.w > W + b + tol || r.y + r.h > H + b + tol;
        if (poza) wynik[kadr ? 'kadry' : 'dymki'] += 1;
        if (kadr && o.zasob) {
          const p = ramka(strony[i].obiekty[j]);
          const a = p.w / (p.h || 1); const n = r.w / (r.h || 1);
          if (Math.abs(a - n) / a > 0.03) wynik.przyciete += 1;
        }
      });
    });
  }
  return wynik;
}

// „kadry: 2, dymki: 1” – bez zer (do opisów ostrzeżeń)
export const opisUciecia = (w) => [w.kadry ? t('komiksFormat.kadry', { n: w.kadry }) : '', w.dymki ? t('komiksFormat.dymki', { n: w.dymki }) : ''].filter(Boolean).join(', ');
