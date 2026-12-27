// Zasada Andrzeja: przyciski okna zawsze na samym dole. Stopka (.przyciski-dialogu) jest ostatnim elementem
// .formularz i dotyka dolnej krawędzi okna – także gdy treść jest dłuższa niż okno (przewija się nad stopką,
// nie wychodzi pod nią). Sprawdzane na komputerze i na telefonie (zasłonka od dołu).

const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz, nowyProjekt } = require('./pomoc.cjs');

async function sprawdzOkna(strona) {
  return strona.evaluate(async () => {
    const zle = [];
    const czekaj = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const okno of document.querySelectorAll('dialog[id]')) {
      const stopki = [...okno.querySelectorAll('.formularz .przyciski-dialogu')].filter((s) => !s.closest('li, .lista-podpowiedzi'));
      if (!stopki.length) continue;
      const glowna = stopki[stopki.length - 1];
      const formularz = glowna.parentElement;
      // Ostatni element formularza (bez <template> i skryptów) to stopka.
      const ostatni = [...formularz.children].filter((e) => !['TEMPLATE', 'SCRIPT'].includes(e.tagName)).pop();
      if (ostatni !== glowna || !formularz.classList.contains('formularz')) { zle.push(`${okno.id}: przyciski nie są ostatnim elementem .formularz`); continue; }
      // Okna z własną przewijaną listą i stałą wysokością (Obrazy): stopka stoi pod listą bez przyklejania.
      const wlasnePrzewijanie = okno.matches('.dialog-obrazy');
      if (!wlasnePrzewijanie && getComputedStyle(glowna).position !== 'sticky') zle.push(`${okno.id}: stopka nie jest przyklejona`);
      okno.showModal();
      // Treść dłuższa niż okno: stopka nadal przy dolnej krawędzi.
      const wypelniacz = document.createElement('div');
      wypelniacz.style.height = wlasnePrzewijanie ? '0' : '3000px';
      formularz.insertBefore(wypelniacz, glowna);
      okno.scrollTop = 0;
      await czekaj();
      if (glowna.offsetParent) {
        const o = okno.getBoundingClientRect();
        const s = glowna.getBoundingClientRect();
        const dol = o.bottom - parseFloat(getComputedStyle(okno).borderBottomWidth);
        if (Math.abs(s.bottom - dol) > 1.5) zle.push(`${okno.id}: stopka ${Math.round(dol - s.bottom)} px nad dolną krawędzią okna`);
      }
      wypelniacz.remove();
      okno.close();
    }
    return zle;
  });
}

for (const [nazwa, opcje] of [['komputer', {}], ['telefon', { telefon: true }]]) {
  test(`stopka okien (${nazwa}): przyciski zawsze na samym dole okna`, async (t) => {
    const { strona } = await otworz(t, opcje);
    await nowyProjekt(strona, 'Stopki');
    await strona.waitForFunction(() => window.seriodruk?.edytor);
    assert.deepEqual(await sprawdzOkna(strona), []);
  });
}
