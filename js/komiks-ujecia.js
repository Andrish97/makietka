// Kształty obrazów ujęć komiksu. Komiks układa się ręcznie (Andrzej 1.01.2027): ujęcie bierze kształt miejsca na
// stronie (najblizszyKsztalt), a bez miejsca – wybrany w scenariuszu albo automatyczny z rodzaju ujęcia.
// Moduł bez zależności od edytora.

import { idUjecia } from './komiks-scenariusz.js';

// Kształty obsługiwane przez Gemini (podzbiór czytelny dla użytkownika).
export const KSZTALTY = ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'];
// Kształt automatyczny z ujęcia (id z UJECIA): szeroki plan – poziomo, cała postać – pionowo, twarz i detal – kwadrat.
const Z_UJECIA = { ogolny: '16:9', pelny: '3:4', sredni: '4:3', zblizenie: '1:1', detal: '1:1', zGory: '4:3', zDolu: '3:4', zaPlecami: '4:3' };
export const ksztaltAuto = (ujecie) => Z_UJECIA[idUjecia(ujecie)] || '4:3';
export const proporcjaLiczbowo = (k) => { const [a, b] = String(k).split(':').map(Number); return a > 0 && b > 0 ? a / b : 4 / 3; };
// Najbliższy kształt obrazu (proporcje Gemini) dla prostokąta w × h.
const PROPORCJE_OBRAZU = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
export function najblizszyKsztalt(w, h) {
  const r = Math.log(w / h);
  return PROPORCJE_OBRAZU.reduce((a, k) => (Math.abs(Math.log(proporcjaLiczbowo(k)) - r) < Math.abs(Math.log(proporcjaLiczbowo(a)) - r) ? k : a), '1:1');
}
