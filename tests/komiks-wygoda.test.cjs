// Przegląd 1.01.2027 (komiks jak nowy użytkownik): pusty scenariusz prowadzi do pierwszego kroku, przyciski komiksu
// na pasku mają podpisy, a na telefonie przytrzymanie przycisku paska pokazuje podpowiedź zamiast go klikać.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otworz } = require('./pomoc.cjs');

async function nowyKomiks(strona) {
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Pusty komiks');
  await strona.locator('#form-nowy [name*="komiks"]').first().evaluate((el) => { if (!el.checked) el.click(); });
  await strona.locator('#dlg-nowy [type="submit"], #dlg-nowy button.glowny').last().click();
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && document.body.classList.contains('w-komiksie'), null, { timeout: 15000 });
}

test('komiks: pusty scenariusz i podpisy przycisków komiksu', async (t) => {
  const { strona, bledy } = await otworz(t);
  await nowyKomiks(strona);
  const pusty = strona.locator('.panel-scenariusza.pusty');
  await pusty.waitFor();
  assert.match(await pusty.textContent(), /Historia jest jeszcze pusta/);
  assert.equal(await pusty.locator('[data-akcja-widoku="edytuj"]').count(), 1);
  const podpis = await strona.locator('.pasek-narzedzi [data-komiks-swiat="postacie"] > span').evaluate((s) => getComputedStyle(s).display);
  assert.equal(podpis, 'block', 'przycisk Postacie ma podpis pod ikoną');
  await strona.locator('.pasek-narzedzi [data-komiks-swiat="postacie"]').click();
  await strona.locator('.swiat-w-panelu .opis-pustych-kart').waitFor();
  assert.deepEqual(bledy, []);
});

test('telefon: przytrzymanie przycisku paska pokazuje podpowiedź i nie klika', async (t) => {
  const { strona, bledy } = await otworz(t, { telefon: true });
  await nowyKomiks(strona);
  const przycisk = strona.locator('.pasek-narzedzi [data-komiks-swiat="miejsca"]');
  await strona.waitForTimeout(1500); // pasek i panele po otwarciu projektu już stoją
  const r = await przycisk.boundingBox();
  const cdp = await strona.context().newCDPSession(strona);
  const punkt = [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punkt });
  await strona.waitForTimeout(800);
  assert.match(await strona.evaluate(() => document.querySelector('#dymek')?.textContent || ''), /Miejsca/);
  assert.equal(await strona.evaluate(() => [...document.querySelectorAll('.menu-kontekstowe')].some((m) => !m.hidden && m.getClientRects().length)), false, 'bez menu przytrzymania');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await strona.waitForTimeout(400);
  assert.equal(await przycisk.getAttribute('aria-pressed'), 'false', 'przytrzymanie nie otworzyło miejsc');
  // zwykłe stuknięcie dalej działa
  await przycisk.tap();
  await strona.waitForFunction(() => document.querySelector('.pasek-narzedzi [data-komiks-swiat="miejsca"]').getAttribute('aria-pressed') === 'true');
  assert.deepEqual(bledy, []);
});
