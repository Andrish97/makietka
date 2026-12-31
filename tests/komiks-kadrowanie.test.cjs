// Kadrowanie ujęć (#474): ognisko obrazu w karcie ujęcia – ramka druku, przeciąganie, ognisko zostaje po złożeniu stron;
// kadrowanie z edytora staje się ogniskiem. (Proporcja pośrednia druk/slajd odeszła z trybem łączonym – 31.12.)
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { otworz } = require('./pomoc.cjs');

function png(w, h, [r, g, b]) {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const kawalek = (typ, dane) => { const d = Buffer.concat([Buffer.from(typ), dane]); const o = Buffer.alloc(4); o.writeUInt32BE(dane.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(d)); return Buffer.concat([o, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const wiersz = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), kawalek('IHDR', ihdr), kawalek('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(wiersz)))), kawalek('IEND', Buffer.alloc(0))]);
}

async function projekt(strona) {
  let n = 0;
  await strona.route('https://generativelanguage.googleapis.com/**', async (r) => {
    n += 1;
    const z = JSON.parse(r.request().postData() || '{}');
    const [a, b] = String(z.generationConfig?.imageConfig?.aspectRatio || '1:1').split(':').map(Number);
    await r.fulfill({ json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png(a * 8, b * 8, [30 + n * 13, 110, 160]).toString('base64') } }] } }] } });
  });
  await strona.locator('[data-akcja="nowy-projekt"]:visible').first().click();
  await strona.waitForSelector('#dlg-nowy[open]');
  await strona.fill('#form-nowy [name="nazwa"]', 'Skala');
  await strona.check('#form-nowy input[name="start"][value="szablon"]', { force: true });
  await strona.click('#nowy-szablony .karta-szablonu[data-id="komiks"]');
  await strona.waitForSelector('#nowy-szablony #gotowe-szczegoly:not([hidden])');
  await strona.click('#gotowe-wstaw');
  await strona.waitForFunction(() => !document.querySelector('#dlg-nowy').open && window.seriodruk.stan.projekt?.nazwa === 'Skala', null, { timeout: 15000 });
  await strona.evaluate(async () => {
    const { sejfKonta } = await import('./js/app/sejf-ai.js'); const s = sejfKonta(); await s.zaloz('haslo-do-kluczy-1'); await s.ustaw('gemini', 'klucz-testowy');
    const x = window.seriodruk.stan.projekt;
    await window.seriodruk.przejdzDoStrony(x.strony.findIndex((q) => q.sekcja === x.sekcje.find((s2) => s2.typ === 'komiks').id));
  });
  await strona.waitForFunction(() => document.body.classList.contains('w-komiksie'));
}

test('kadrowanie ujęć: ramka druku, przeciąganie, ognisko po złożeniu i z edytora', async (t) => {
  const { strona, bledy } = await otworz(t);
  const wyjatki = [];
  strona.on('pageerror', (e) => wyjatki.push(e.message));
  const zapytania = [];
  strona.on('request', (r) => { if (r.url().includes('generativelanguage')) { try { zapytania.push(JSON.parse(r.postData() || '{}')); } catch { /* */ } } });
  await projekt(strona);
  const K = (fn, arg) => strona.evaluate(fn, arg);
  await K(async () => {
    const M = await import('./js/app/komiks-narzedzia.js');
    await M.ustawTrybKomiksu('ksiazka');
    await M.rysujUjecia(M.pozycjeUjec(M.listaUjec().map((u) => ({ strona: u.strona, kadr: u.kadr }))));
    await M.zlozStrony({ zPlotna: false, sila: true });
  });
  assert.ok(zapytania.length > 0);

  // karta ujęcia: ramka druku na obrazie (bez ramki slajdu)
  await K(async () => (await import('./js/app/komiks-okno.js')).oknoKomiksu('historia'));
  const kadr = strona.locator('.scenariusz-w-panelu [data-kadrowanie="1/1"]'); // edycja scenariusza w lewym panelu
  await kadr.locator('.ramka-wersji.druk').waitFor();
  assert.equal(await kadr.locator('.ramka-wersji.slajdy').count(), 0);
  // przeciągnięcie w prawo i w dół – ognisko obrazu, kadr na stronie z tym samym punktem
  await kadr.scrollIntoViewIfNeeded();
  const r = await kadr.boundingBox();
  await strona.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await strona.mouse.down();
  await strona.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.7, { steps: 6 });
  await strona.mouse.up();
  await strona.waitForFunction(async () => { const M = await import('./js/app/komiks-narzedzia.js'); const p = window.seriodruk.stan.projekt; const id = M.obrazUjecia(p, 1, 1); return p.zasoby[id].ognisko?.x > 0.55; });
  const w2 = await K(async () => {
    const M = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const id = M.obrazUjecia(p, 1, 1);
    const kadry = p.strony.flatMap((st) => (st.obiekty || []).filter((o) => o.z_ujecia?.strona === 1 && o.z_ujecia.kadr === 1 && o.kadr_nr != null));
    return { og: p.zasoby[id].ognisko, punkty: kadry.map((o) => o.obraz_kadr?.punkt), ile: kadry.length };
  });
  assert.equal(w2.ile, 1, 'ujęcie na stronie druku');
  assert.ok(w2.og.x > 0.55 && w2.og.y > 0.5, JSON.stringify(w2.og));
  for (const pk of w2.punkty) assert.deepEqual(pk, { x: w2.og.x, y: w2.og.y });
  // po złożeniu od nowa ognisko zostaje
  await K(async () => (await import('./js/app/komiks-narzedzia.js')).zlozStrony({ zPlotna: false, sila: true }));
  assert.ok(await K(() => window.seriodruk.stan.projekt.strony.flatMap((st) => st.obiekty || []).filter((o) => o.z_ujecia?.strona === 1 && o.z_ujecia.kadr === 1 && o.kadr_nr != null).every((o) => o.obraz_kadr?.punkt)));
  // dwuklik – środek
  await kadr.dblclick();
  await strona.waitForFunction(async () => { const M = await import('./js/app/komiks-narzedzia.js'); const p = window.seriodruk.stan.projekt; return !p.zasoby[M.obrazUjecia(p, 1, 1)].ognisko; });
  await strona.evaluate(async () => { const { akcjeWidoku } = await import('./js/app/komiks-widok.js'); akcjeWidoku.edytuj(false); akcjeWidoku.wrocDoKadru(); });

  // kadrowanie z edytora (przesunięcie x) – ognisko obrazu
  const w3 = await K(async () => {
    const M = await import('./js/app/komiks-narzedzia.js');
    const p = window.seriodruk.stan.projekt;
    const kadry = p.strony.flatMap((st) => (st.obiekty || []).filter((o) => o.z_ujecia?.strona === 1 && o.z_ujecia.kadr === 2 && o.kadr_nr != null));
    kadry[0].obraz_kadr = { x: 0.08, y: 0.08, skala: 1 }; // przesunięcie w prawo i w dół (obraz ma zapas w jednej z osi)
    M.zapamietajKadrowanie(p);
    const id = M.obrazUjecia(p, 1, 2);
    return { og: p.zasoby[id].ognisko, punkty: kadry.map((o) => o.obraz_kadr?.punkt) };
  });
  assert.ok(w3.og && w3.og.x <= 0.5 && w3.og.y <= 0.5 && (w3.og.x < 0.5 || w3.og.y < 0.5), `przesunięcie pokazuje lewą albo górną część: ${JSON.stringify(w3.og)}`);
  for (const pk of w3.punkty) assert.deepEqual(pk, { x: w3.og.x, y: w3.og.y });
  assert.deepEqual(wyjatki, []);
  assert.deepEqual(bledy, []);
});
