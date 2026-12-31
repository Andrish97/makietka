// Kadry jako wycinki rysunku sceny (docs/PLAN-KOMIKS-AI-2.md): wycinek według ujęcia i postaci, ujęcia z innym
// punktem widzenia jako osobny rysunek, ognisko w zapisie Makietki, piksele do druku i na ekran. Bez AI i bez kosztów.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const modul = (p) => import(pathToFileURL(path.join(__dirname, '..', 'js', p)).href);
const OBRAZ = { szer: 4096, wys: 2304 }; // rysunek sceny 16:9 w 4K
const ALA = { imie: 'Ala', x: 0.3, y: 0.3, w: 0.1, h: 0.65 };
const OLA = { imie: 'Ola', x: 0.6, y: 0.32, w: 0.1, h: 0.6 };
const wPikselach = (r) => ({ w: r.w * OBRAZ.szer, h: r.h * OBRAZ.wys });

test('wycinki: plan ogólny, pełny, średni, zbliżenie na wskazaną postać; kąt z góry osobno', async () => {
  const m = await modul('komiks-wycinki.js');
  const ramki = [ALA, OLA];
  const ogolny = m.wycinekKadru({ obraz: OBRAZ, ramki, ujecie: 'widok ogólny', proporcja: '16:9' });
  assert.deepEqual(ogolny, { x: 0, y: 0, w: 1, h: 1 }, 'cały obraz');
  const pelny = m.wycinekKadru({ obraz: OBRAZ, ramki, ujecie: 'plan pełny', proporcja: '4:3' });
  assert.ok(pelny.y <= ALA.y && pelny.y + pelny.h >= ALA.y + ALA.h, 'obie postacie od głowy do stóp');
  assert.ok(pelny.x <= ALA.x && pelny.x + pelny.w >= OLA.x + OLA.w, 'obie postacie wszerz');
  const px = wPikselach(pelny);
  assert.ok(Math.abs(px.w / px.h - 4 / 3) < 0.01, 'proporcja kadru');
  const sredni = m.wycinekKadru({ obraz: OBRAZ, ramki, ujecie: 'medium shot', naKogo: ['Ola'], proporcja: '4:3' });
  assert.ok(sredni.h < pelny.h && sredni.y <= OLA.y, 'od pasa w górę, z głową');
  assert.ok(sredni.x <= OLA.x && sredni.x + sredni.w >= OLA.x + OLA.w, 'Ola w kadrze');
  const zbl = m.wycinekKadru({ obraz: OBRAZ, ramki, ujecie: 'zbliżenie', proporcja: '1:1' });
  assert.ok(Math.abs(zbl.x + zbl.w / 2 - (ALA.x + ALA.w / 2)) < 1e-3, 'bez wskazania – pierwsza postać');
  assert.ok(zbl.y <= ALA.y && zbl.y + zbl.h < ALA.y + ALA.h * 0.3, 'głowa i ramiona');
  assert.deepEqual(m.wycinekKadru({ obraz: OBRAZ, ramki, ujecie: 'z góry' }), { osobny: true });
  assert.equal(m.wymagaOsobnegoRysunku('over the shoulder'), true);
  assert.equal(m.wymagaOsobnegoRysunku('plan średni'), false);
  // bez ramek – środek obrazu
  const bezRamek = m.wycinekKadru({ obraz: OBRAZ, ujecie: 'zbliżenie', proporcja: '1:1' });
  assert.ok(bezRamek.x > 0 && Math.abs(bezRamek.x + bezRamek.w / 2 - 0.5) < 1e-3);
  // przy krawędzi wycinek nie wychodzi poza obraz
  const brzeg = m.wycinekKadru({ obraz: OBRAZ, ramki: [{ imie: 'Kot', x: 0.95, y: 0.02, w: 0.05, h: 0.3 }], ujecie: 'plan pełny', proporcja: '3:4' });
  assert.ok(brzeg.x + brzeg.w <= 1 && brzeg.y >= 0);
});

test('wycinki: ognisko w zapisie Makietki i piksele do druku', async () => {
  const m = await modul('komiks-wycinki.js');
  const zbl = m.wycinekKadru({ obraz: OBRAZ, ramki: [ALA], ujecie: 'zbliżenie', proporcja: '1:1' });
  const og = m.ogniskoZWycinka(zbl, OBRAZ, '1:1');
  assert.ok(Math.abs(og.skala - 1 / zbl.h) < 0.01, 'powiększenie względem kadru wypełnionego obrazem');
  assert.equal(m.ogniskoZWycinka({ x: 0, y: 0, w: 1, h: 1 }, OBRAZ, '16:9').skala, 1);
  // zbliżenie z 4K na kadr 60 mm – za mało do druku, trzeba powiększyć 2×
  const j = m.jakoscWycinka({ wycinek: zbl, obraz: OBRAZ, szerMm: 60 });
  assert.equal(j.ocena, 'slabo');
  assert.equal(m.potrzebnePowiekszenie({ wycinek: zbl, obraz: OBRAZ, szerMm: 60 }), 2);
  // cały obraz na szerokość strony A4 (190 mm) – dobrze
  assert.equal(m.jakoscWycinka({ wycinek: { x: 0, y: 0, w: 1, h: 1 }, obraz: OBRAZ, szerMm: 190 }).ocena, 'dobrze');
  // slajd: połowa slajdu 1920 px z pełnego obrazu – dobrze; zbliżenie na cały slajd – za mało
  assert.equal(m.jakoscWycinka({ wycinek: { x: 0, y: 0, w: 1, h: 1 }, obraz: OBRAZ, czescSlajdu: 0.5 }).ocena, 'dobrze');
  assert.equal(m.jakoscWycinka({ wycinek: zbl, obraz: OBRAZ }).ocena, 'za-malo');
});

test('wzorce: najwyżej 4 obrazy postaci – najpierw po jednym na postać', async () => {
  const m = await modul('komiks-ai.js');
  const [a, b, c] = [{ imie: 'A' }, { imie: 'B' }, { imie: 'C' }];
  const lista = [a, b, c].flatMap((kto) => [{ rodzaj: 'twarz', kto }, { rodzaj: 'postac', kto }]).concat([{ rodzaj: 'miejsce' }]);
  const w = m.wybierzWzorce(lista, 8);
  assert.equal(w.filter((x) => x.rodzaj === 'twarz' || x.rodzaj === 'postac').length, 4);
  assert.deepEqual([a, b, c].map((kto) => w.some((x) => x.kto === kto && x.rodzaj === 'twarz')), [true, true, true], 'każda postać ma twarz');
  assert.ok(w.some((x) => x.rodzaj === 'miejsce'), 'miejsce zostaje');
  // dwie postacie – oba obrazy każdej
  assert.equal(m.wybierzWzorce(lista.filter((x) => x.kto !== c), 8).length, 5);
});

test('wycinki: położenie postaci z odpowiedzi modelu', async () => {
  const m = await modul('komiks-wycinki.js');
  const z = m.zapytaniePolozenia({ obraz: { typ: 'image/png', dane: 'AAAA' }, postacie: [{ imie: 'Ala', wyglad: 'rude warkocze' }, { imie: 'Ola' }] });
  assert.match(z.contents[0].parts[1].text, /- Ala: rude warkocze\n- Ola$/);
  assert.equal(z.generationConfig.responseMimeType, 'application/json');
  const odp = { candidates: [{ content: { parts: [{ text: JSON.stringify([{ imie: 'ala', box_2d: [300, 300, 950, 400] }, { imie: 'Kot', box_2d: [0, 0, 10, 10] }, { imie: 'Ola', box_2d: [1, 2, 3] }]) }] } }] };
  assert.deepEqual(m.polozenieZOdpowiedzi(odp, ['Ala', 'Ola']), [{ imie: 'Ala', x: 0.3, y: 0.3, w: 0.1, h: 0.65 }]);
  assert.deepEqual(m.polozenieZOdpowiedzi({ candidates: [{ content: { parts: [{ text: 'nie wiem' }] } }] }, ['Ala']), []);
});

test('sposób ujęcia: wycinek tylko dla planu ogólnego/pełnego/średniego bez emocji i opisu; reszta – nowy rysunek; wybór użytkownika wygrywa', async () => {
  const m = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'komiks-wycinki.js')).href);
  assert.deepEqual(m.sposobUjecia({ ujecie: 'plan pełny' }), { sposob: 'wycinek', powod: 'plan' });
  assert.deepEqual(m.sposobUjecia({ ujecie: '' }), { sposob: 'wycinek', powod: 'plan' });
  assert.equal(m.sposobUjecia({ ujecie: 'z dołu' }).powod, 'kat');
  assert.equal(m.sposobUjecia({ ujecie: 'close-up' }).powod, 'ostrosc');
  assert.equal(m.sposobUjecia({ ujecie: 'plan średni', gra: [{ imie: 'Ala', emocja: 'radość', robi: '' }] }).powod, 'emocje');
  assert.equal(m.sposobUjecia({ ujecie: 'widok ogólny', opis: 'Ala podnosi latawiec' }).powod, 'opis');
  assert.deepEqual(m.sposobUjecia({ ujecie: 'zbliżenie', wybor: 'wycinek' }), { sposob: 'wycinek', powod: 'wybor' });
  assert.deepEqual(m.sposobUjecia({ ujecie: 'plan pełny', wybor: 'rysunek' }), { sposob: 'rysunek', powod: 'wybor' });
});
