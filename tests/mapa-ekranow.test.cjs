// Mapa ekranów: tabela js/app/mapa-ekranow.js jest jedynym źródłem adresów. Test pilnuje, żeby kod, tabela
// i dokument docs/MAPA-EKRANOW.md się nie rozjechały.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const KORZEN = path.join(__dirname, '..');
const czytaj = (p) => fs.readFileSync(path.join(KORZEN, p), 'utf8');
const mapa = () => import(pathToFileURL(path.join(KORZEN, 'js/app/mapa-ekranow.js')).href);

function plikiJs(kat = 'js') {
  return fs.readdirSync(path.join(KORZEN, kat), { withFileTypes: true }).flatMap((d) => {
    const p = `${kat}/${d.name}`;
    if (d.isDirectory()) return p === 'js/jezyki' || p === 'js/vendor' ? [] : plikiJs(p);
    return d.name.endsWith('.js') ? [p] : [];
  });
}

test('mapa ekranów: dokument jest wygenerowany z aktualnej tabeli', async () => {
  const { zbuduj, START, KONIEC } = require('../scripts/mapa-ekranow-buduj.cjs');
  const dok = czytaj('docs/MAPA-EKRANOW.md');
  const czesc = dok.slice(dok.indexOf(START), dok.indexOf(KONIEC) + KONIEC.length);
  assert.equal(czesc, await zbuduj(), 'uruchom: node scripts/mapa-ekranow-buduj.cjs');
});

test('mapa ekranów: każdy ekran z index.html jest w tabeli, przejścia wskazują istniejące ekrany i adresy', async () => {
  const { EKRANY, ADRESY, PRZEJSCIA } = await mapa();
  const elementy = Object.values(EKRANY).map((e) => e.element);
  const html = czytaj('index.html');
  for (const [, id] of html.matchAll(/id="(ekran-[a-z-]+)"/g)) assert.ok(elementy.includes(id), `ekran #${id} nie jest w EKRANY`);
  for (const e of elementy) assert.ok(html.includes(`id="${e}"`), `#${e} z EKRANY nie ma w index.html`);
  for (const a of Object.values(ADRESY)) {
    if (a.pokazuje) assert.ok(EKRANY[a.pokazuje], `pokazuje: ${a.pokazuje}`);
    if (a.wraca) assert.ok(ADRESY[a.wraca], `wraca: ${a.wraca}`);
  }
  for (const p of PRZEJSCIA) {
    assert.ok(p.z === '*' || EKRANY[p.z], `przejście z: ${p.z}`);
    assert.ok(EKRANY[p.do], `przejście do: ${p.do}`);
    if (p.adres) assert.ok(ADRESY[p.adres], `przejście adres: ${p.adres}`);
  }
});

test('mapa ekranów: odczyt adresu daje to samo co dawny trasa.odczytaj', async () => {
  const { odczytajAdres } = await mapa();
  // Dawna wersja trasa.odczytaj (przed tabelą) – wzorzec zgodności.
  const dawny = (hash, pathname) => {
    const krotki = /^\/([a-hj-km-np-z2-9]{6})\/?$/.exec(pathname.replace(/^.*?(\/[^/]*\/?)$/, '$1'));
    if (krotki && !hash.replace(/^#\/?/, '')) return { ekran: 'udostepnione', krotki: krotki[1] };
    const [rodzaj, id, typ, cel] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (rodzaj === 'p' && id) return { ekran: 'projekt', id, strona: typ === 's' ? cel : null, wzorzec: typ === 'w' ? cel : null, podglad: typ === 'podglad', obrazy: typ === 'obrazy', asystent: typ === 'asystent', komentarz: typ === 'k' ? cel : null, eksport: typ === 'eksport' ? cel : null };
    if (rodzaj === 'konto') return { ekran: 'konto', sekcja: id || null };
    if (rodzaj === 'instrukcja' || rodzaj === 'docs') return { ekran: 'instrukcja', cel: id || null };
    if (rodzaj === 'kontakt' || rodzaj === 'contact') return { ekran: 'kontakt' };
    if (rodzaj === 'zaproszenie' && id) return { ekran: 'zaproszenie', kod: id };
    if (rodzaj === 'polacz-ai' && id) return { ekran: 'polacz-ai', id };
    if (rodzaj === 'u' && id && typ && cel) return { ekran: 'udostepnione', konto: id, projekt: typ, kod: cel };
    return { ekran: 'projekty' };
  };
  const przypadki = [
    ['', '/'], ['#/', '/'], ['#/projekty', '/'], ['#/cos-nieznanego', '/'], ['#/p/abc', '/'], ['#/p/abc/s/s1', '/'],
    ['#/p/abc/w/w1', '/'], ['#/p/abc/podglad', '/'], ['#/p/abc/obrazy', '/'], ['#/p/abc/asystent', '/'], ['#/p/abc/k/w9', '/'],
    ['#/p/abc/eksport/z1', '/'], ['#/p/a%20b/s/x%2Fy', '/'], ['#/konto', '/'], ['#/konto/ai', '/'], ['#/admin', '/'],
    ['#/admin/poczta', '/'], ['#/instrukcja', '/'], ['#/instrukcja/25.10', '/'], ['#/docs/3', '/'], ['#/kontakt', '/'],
    ['#/contact', '/'], ['#/zaproszenie/KOD1', '/'], ['#/zaproszenie', '/'], ['#/polacz-ai/x1', '/'], ['#/polacz-ai', '/'],
    ['#/u/k/p/c', '/'], ['#/u/k/p', '/'], ['', '/abc234'], ['', '/abc234/'], ['', '/sciezka/abc234'], ['#/projekty', '/abc234'], ['', '/abcde'],
  ];
  for (const [hash, p] of przypadki) {
    const a = dawny(hash, p);
    const b = odczytajAdres(hash, p);
    // Brakujący cel dawniej dawał undefined, teraz null – obie wartości są „brak”.
    for (const k of Object.keys(a)) if (a[k] === undefined) a[k] = null;
    assert.deepEqual(b, a, `${hash} ${p}`);
  }
});

test('mapa ekranów: każdy wpis daje adres, który odczytuje się z powrotem jako ten wpis', async () => {
  const { ADRESY, adresEkranu, odczytajAdres, wpisAdresu } = await mapa();
  for (const [id, a] of Object.entries(ADRESY)) {
    const params = Object.fromEntries(a.wzor.filter((w) => w.startsWith(':')).map((w) => [w.slice(1), `x-${w.slice(1)}`]));
    const adres = adresEkranu(id, params);
    assert.equal(wpisAdresu(`#/${adres}`), id, adres);
    const wynik = odczytajAdres(`#/${adres}`, '/');
    assert.equal(wynik.ekran, a.ekran);
    for (const [k, v] of Object.entries(params)) assert.equal(wynik[k], v, `${id}.${k}`);
  }
});

test('mapa ekranów: każdy adres #/… składany w kodzie i w index.html pasuje do wpisu tabeli', async () => {
  const { wpisAdresu } = await mapa();
  const braki = [];
  const pliki = [...plikiJs(), 'index.html'];
  for (const p of pliki) {
    if (p === 'js/app/mapa-ekranow.js' || p === 'js/app/kontekst.js') continue;
    // Panel administratora to osobna strona (admin.html) z własnymi adresami zakładek.
    if (p === 'js/app/admin.js' || p === 'js/admin-start.js') continue;
    let tekst = czytaj(p);
    for (let i = 0; i < 4; i += 1) tekst = tekst.replace(/\$\{[^{}`]*\}/g, 'x');
    for (const [, surowy] of tekst.matchAll(/["'`(]#\/([a-z][\w%./<>-]*)/g)) {
      const adres = surowy.replace(/<[^>]*>/g, 'x');
      // Komentarze i przykłady w podręczniku też muszą prowadzić do istniejącego adresu.
      if (!wpisAdresu(`#/${adres}`)) braki.push(`${p}: #/${adres}`);
    }
  }
  assert.deepEqual(braki, [], 'dopisz adres do ADRESY w js/app/mapa-ekranow.js');
});

test('mapa ekranów: kod przechodzi na adres przez trasa.idz, nie składa ścieżki dla trasa.ustaw', () => {
  const zle = [];
  for (const p of plikiJs()) {
    if (p === 'js/app/kontekst.js') continue;
    for (const [w] of czytaj(p).matchAll(/trasa\.ustaw\([^)]*\)/g)) zle.push(`${p}: ${w}`);
  }
  assert.deepEqual(zle, [], 'użyj trasa.idz(<wpis z ADRESY>, { … })');
});

test('mapa ekranów: sekcje ustawień konta i zakładki panelu administratora są w spisie', () => {
  const dok = czytaj('docs/MAPA-EKRANOW.md');
  const html = czytaj('index.html');
  const braki = [];
  for (const [, s] of html.matchAll(/href="#\/konto\/([a-z]+)"/g)) if (!dok.includes(`\`${s}\``)) braki.push(`sekcja konta ${s}`);
  for (const [, z] of html.matchAll(/data-admin="([a-z]+)"/g)) if (!dok.includes(`\`${z}\``)) braki.push(`zakładka panelu ${z}`);
  assert.deepEqual(braki, [], 'dopisz do docs/MAPA-EKRANOW.md');
});
