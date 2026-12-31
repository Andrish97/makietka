// Sprawdzenie układu (warunek Andrzeja do przejścia na React: „nic się nie chowa i nie rozjeżdża”).
// sprawdzUklad(strona, selektor) zwraca listę problemów z elementami sterującymi w obszarze:
//   – poza oknem (wystaje w poziomie albo cały jest pod/nad ekranem przy braku przewijania; nie w rzędzie przewijanym w poziomie),
//   – ucięty tekst (treść szersza niż element, chyba że celowo skracana wielokropkiem),
//   – nachodzenie na siebie dwóch elementów sterujących (żaden nie zawiera drugiego; wyjątki: przycisk w polu, .z-przyciskiem,
//     i pole przewijanej treści pod przyklejoną stopką okna – da się je przewinąć w widok).
// Pusta lista = układ w porządku. Używa: tests/react-wyspy.test.cjs (i kolejne ekrany w React).

async function sprawdzUklad(strona, selektor) {
  return strona.evaluate((sel) => {
    const problemy = [];
    const opis = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''} „${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}”`;
    const widoczny = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      // checkVisibility: także treść zwiniętego <details> i elementy w ukrytym przodku (mają wymiary, ale ich nie widać).
      if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      const s = getComputedStyle(el);
      return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0;
    };
    const korzenie = [...document.querySelectorAll(sel)];
    const elementy = korzenie.flatMap((k) => [...k.querySelectorAll('button, input, textarea, select, [role="option"], h2, h3, label > span:first-child')]).filter(widoczny);
    const szer = document.documentElement.clientWidth;
    // Rząd przewijany w poziomie (np. kategorie Biblioteki na telefonie): element poza oknem da się przewinąć w widok.
    const wPrzewijanymRzedzie = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true;
      }
      return false;
    };
    for (const el of elementy) {
      const r = el.getBoundingClientRect();
      if ((r.left < -0.5 || r.right > szer + 0.5) && !wPrzewijanymRzedzie(el)) problemy.push(`poza oknem w poziomie: ${opis(el)} (${Math.round(r.left)}–${Math.round(r.right)} przy szerokości ${szer})`);
      const s = getComputedStyle(el);
      const celowo = s.textOverflow === 'ellipsis' || el.querySelector?.('[style*="ellipsis"], .wybor-tekst');
      if (!celowo && !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && s.overflowX !== 'visible') {
        problemy.push(`ucięty tekst: ${opis(el)} (${el.scrollWidth} > ${el.clientWidth})`);
      }
    }
    const stopka = (el) => el.closest('.przyciski-dialogu');
    const przewijany = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
      }
      return null;
    };
    const podStopka = (wStopce, inny) => {
      const st = stopka(wStopce);
      if (!st || stopka(inny) || getComputedStyle(st).position !== 'sticky') return false;
      const pojemnik = przewijany(inny);
      return Boolean(pojemnik && pojemnik.contains(st));
    };
    // Element przewinięty poza pojemnik (np. dalsze rzędy kategorii w przewijanym pasku) jest przycięty – nie nachodzi.
    const przewinietyPoza = (el) => {
      const r = el.getBoundingClientRect();
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.overflowY === 'visible' && s.overflowX === 'visible') continue;
        const q = p.getBoundingClientRect();
        if (r.bottom <= q.top + 0.5 || r.top >= q.bottom - 0.5 || r.right <= q.left + 0.5 || r.left >= q.right - 0.5) return true;
      }
      return false;
    };
    const sterujace = elementy.filter((el) => el.matches('button, input:not([type="radio"]):not([type="checkbox"]), textarea, select') && !przewinietyPoza(el));
    for (let i = 0; i < sterujace.length; i++) {
      for (let j = i + 1; j < sterujace.length; j++) {
        const a = sterujace[i];
        const b = sterujace[j];
        if (a.contains(b) || b.contains(a)) continue;
        // Przycisk w polu (oczko przy haśle, .z-przyciskiem) – celowo nad polem.
        if (a.parentElement === b.parentElement && a.parentElement.matches('.z-przyciskiem')) continue;
        // Przyklejona stopka okna nad przewijaną treścią: pole pod stopką da się przewinąć w widok – to nie nachodzenie.
        if (podStopka(a, b) || podStopka(b, a)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (w > 1 && h > 1) problemy.push(`nachodzą na siebie: ${opis(a)} i ${opis(b)}`);
      }
    }
    return problemy;
  }, selektor);
}

// Rozmiary okna do sprawdzenia: telefon, tablet pionowo, laptop, duży monitor.
const ROZMIARY = [
  { nazwa: 'telefon', width: 375, height: 740 },
  { nazwa: 'tablet', width: 820, height: 1100 },
  { nazwa: 'laptop', width: 1280, height: 800 },
  { nazwa: 'monitor', width: 1920, height: 1080 },
];

module.exports = { sprawdzUklad, ROZMIARY };
