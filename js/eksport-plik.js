// Silnik eksportów, krok 4: plik w formacie ze spisu (js/eksport-formaty.js) bez okien i bez pobierania –
// wspólne dla czynności edytora (one pobierają plik i pokazują raport) i dla zleceń łącznika AI (js/app/eksport-ai.js
// wgrywa plik na konto i oddaje AI link). Wejście: projekt (z podłączonymi zasobami i czcionkami) i zakres jak
// w projekt.eksport ({ zakres, sekcje, strony }; brak – cały projekt).
// Wynik: { blob, nazwa, stron, ...szczegóły formatu (ile, czcionki, akapity) }; błąd z czytelnym opisem, gdy pliku
// nie da się zrobić (np. projekt bez tekstu).
import { rozwin } from './serie.js';
import { t } from './jezyk.js';
import { bezpiecznaNazwa } from './ui.js';

// Formaty, które da się zrobić bez okna i bez otwartej strony (PDF i PNG mają własną drogę, druk i seria – okna,
// ploter – bieżąca strona edytora).
export const FORMATY_PLIKU = ['idml', 'scribus', 'docx-uklad', 'svg-strony', 'tekst-docx', 'tekst-epub', 'obrazy-stron', 'specyfikacja'];

const ZIP = async () => {
  const { biblioteka } = await import('./biblioteki.js');
  return biblioteka('js/zewnetrzne/jszip-3.10.1.min.js', 'JSZip', 'modułu ZIP');
};

// Ciąg stron projektu i wybrane egzemplarze (null – cały projekt).
// Sekcje podaje się id albo nazwą (łącznik AI); nieznana sekcja to błąd, a nie pusty plik.
export async function ciagZakresu(projekt, z) {
  const ciag = rozwin(projekt);
  if (!z?.zakres || z.zakres === 'wszystko') return { ciag, egzemplarze: null };
  const znajdz = (x) => { const n = String(x ?? '').trim().toLowerCase(); return n ? projekt.sekcje.find((s) => s.id === x || String(s.nazwa || '').trim().toLowerCase() === n) : null; };
  const sekcje = (Array.isArray(z.sekcje) ? z.sekcje : []).map((x) => { const s = znajdz(x); if (!s) throw new Error(t('kod.brakSekcji', { sekcja: x })); return s.id; });
  const { wybierzEgzemplarze } = await import('./eksport.js');
  return { ciag, egzemplarze: wybierzEgzemplarze(ciag, { ...z, sekcje }) };
}

// opcje: { raport (Raport z js/raport-przeniesienia.js – IDML, Scribus, Word z układem), postep(i, n),
// przerwij() → true przerywa obrazy stron, obrazy: { format, dpi, spad } (obrazy-stron) }.
export async function zrobPlik(projekt, format, z = null, { raport = null, postep, przerwij, obrazy } = {}) {
  const baza = bezpiecznaNazwa(projekt.nazwa || 'projekt');
  const { ciag, egzemplarze } = await ciagZakresu(projekt, z);
  const ciagWybrany = egzemplarze ? { ...ciag, egzemplarze } : ciag;
  switch (format) {
    case 'idml': {
      const { zapiszIdml } = await import('./idml.js');
      const w = await zapiszIdml(projekt, await ZIP(), { ciag, egzemplarze, raport, postep });
      return { ...w, nazwa: `${baza}.idml` };
    }
    case 'scribus': {
      const { zapiszSla } = await import('./scribus.js');
      const w = await zapiszSla(projekt, { ciag, egzemplarze, raport, postep });
      return { ...w, blob: new Blob([w.sla], { type: 'application/vnd.scribus' }), nazwa: `${baza}.sla` };
    }
    case 'docx-uklad': {
      const { zapiszDocxUklad } = await import('./eksport-uklad.js');
      const w = await zapiszDocxUklad(projekt, await ZIP(), { ciag, egzemplarze, raport });
      return { ...w, nazwa: `${baza}.docx` };
    }
    case 'svg-strony': {
      const { zapiszSvgStron } = await import('./eksport-uklad.js');
      const w = await zapiszSvgStron(projekt, await ZIP(), { ciag: ciagWybrany });
      return { ...w, nazwa: `${baza} - SVG.zip` };
    }
    case 'tekst-docx':
    case 'tekst-epub': {
      const E = await import('./eksport-tekstu.js');
      const akapity = E.akapityProjektu(projekt, ciagWybrany, { tylkoTeStrony: Boolean(egzemplarze) });
      if (!akapity.length) throw new Error(t('edytorStart.wProjekcieNieMa'));
      const JSZip = await ZIP();
      const docx = format === 'tekst-docx';
      const blob = docx ? await E.zapiszDocx(projekt, JSZip, akapity) : await E.zapiszEpub(projekt, JSZip, akapity);
      return { blob, nazwa: `${baza}.${docx ? 'docx' : 'epub'}`, akapity: akapity.length, stron: (egzemplarze || ciag.egzemplarze).length };
    }
    case 'obrazy-stron': {
      const { obrazyStron } = await import('./eksport.js');
      const o = { format: 'png', dpi: 150, spad: false, ...obrazy };
      const numery = egzemplarze ? egzemplarze.map((e) => ciag.egzemplarze.indexOf(e) + 1) : null;
      const w = await obrazyStron(projekt, await ZIP(), { ...o, numery, ciag, postep, przerwij });
      return { ...w, nazwa: `${baza} - ${o.format.toUpperCase()}.zip` };
    }
    case 'specyfikacja': {
      const { specyfikacja, specyfikacjaTekst } = await import('./specyfikacja.js');
      const spec = specyfikacja(projekt, ciag);
      return {
        blob: new Blob([specyfikacjaTekst(spec)], { type: 'text/plain;charset=utf-8' }),
        nazwa: `${baza} – specyfikacja.txt`,
        stron: ciag.egzemplarze.length,
        dodatkowe: [{ blob: new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' }), nazwa: `${baza} – specyfikacja.json` }],
      };
    }
    default:
      throw new Error(t('eksportPlik.nieznanyFormat', { format }));
  }
}
