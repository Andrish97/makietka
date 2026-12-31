// Dawne studio „Komiks krok po kroku” (#377) usunięte 31.12 – Andrzej: ma zostać jeden widok komiksu w edytorze.
// oknoKomiksu zostaje jako jedno wejście dla wszystkich miejsc, które otwierały studio, i prowadzi do właściwej części
// widoku: scenariusz w lewym panelu, karty i panel „Komiks” (tryb, strony, dymki, gotowe) w prawym, „Kadr” po prawej.

import * as K from './komiks-narzedzia.js';

const CZESCI = { przeglad: 'tryb', obrazy: 'strony', dymki: 'dymki', gotowe: 'gotowe' };

export async function oknoKomiksu(sekcja = null, opcje = {}) {
  if (!K.wKomiksie()) return;
  const { akcjeWidoku, pokazWidokKomiksu } = await import('./komiks-widok.js');
  await pokazWidokKomiksu();
  if (sekcja === 'postacie') return akcjeWidoku.swiat('postacie', opcje.karta || null);
  if (sekcja === 'historia' && !opcje.doKadru) { akcjeWidoku.edytuj(true); return null; }
  if (sekcja === 'historia' || sekcja === 'sceny') {
    akcjeWidoku.ustawZakladke('scenariusz');
    const ref = opcje.doKadru || akcjeWidoku.stan().wybrany || akcjeWidoku.stan().strony?.[0]?.kadry?.[0]?.ref;
    if (ref) await akcjeWidoku.wybierz(ref);
    akcjeWidoku.pokazKadr();
    return null;
  }
  return akcjeWidoku.panelKomiksu(CZESCI[sekcja] || null);
}
