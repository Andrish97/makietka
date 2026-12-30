#!/usr/bin/env node
// Wybór testów punktowych (docs/TESTY.md, „Testy punktowe”): na podstawie zmienionych plików wskazuje pliki testów,
// które ich dotyczą, plus krótki zestaw podstawowy. Pełny zestaw: zmiana atrapy bazy, zależności albo uruchamiania
// testów, wspólny moduł bez wskazanych funkcji, ręcznie (Run workflow) i co noc na main.
//
// Użycie: node scripts/testy-wybor.cjs <baza> [<głowa>]   (np. origin/main HEAD)
//         node scripts/testy-wybor.cjs --pliki a.js b.css     (lista plików wprost)
// Wynik (stdout, JSON): { pelny, powod, testy: [...], czesci: [[...], ...] }. Z --opis – czytelne podsumowanie na stderr.
const { readdirSync, readFileSync, existsSync, statSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const KORZEN = path.join(__dirname, '..');
const TESTY = path.join(KORZEN, 'tests');
const ILE_CZESCI = 4;
// Pliki do jednej części – małe zestawy nie zajmują czterech maszyn.
const PLIKOW_NA_CZESC = 12;

// Zawsze: start aplikacji, edytor, konto, poprawność CSS, tłumaczenia i spójność modułów (kilka minut).
const PODSTAWOWE = [
  'start-odporny', 'edytor', 'konto', 'css-poprawny', 'i18n-klucze-kodu', 'tlumaczenia-kodu',
  'importy-kolejnosc', 'moduly-aktualne', 'straznik-stylow',
].map((n) => `tests/${n}.test.cjs`);

// Nowy interfejs w React (interfejs/): jego zmiana uruchamia te testy (wyspy React w stronie i katalog komponentów).
const INTERFEJS = ['react-wyspy', 'katalog-komponentow'].map((n) => `tests/${n}.test.cjs`);

// Zmiana tych plików uruchamia pełny zestaw: atrapa bazy i uruchamianie testów, zależności, wejście aplikacji.
const PELNY = [
  /^package(-lock)?\.json$/, /^tests\/pomoc\.cjs$/, /^scripts\/testy-[^/]+\.cjs$/, /^\.github\/workflows\/testy\.yml$/,
  /^sw\.js$/, /^eslint\.config\.mjs$/, /^js\/zewnetrzne\//, /^supabase\/migrations\//,
];
// Bez testów: dokumentacja, zrzuty do instrukcji, aplikacja na komputer (ma własny workflow), inne workflowy.
const POMIJANE = [
  /^docs\/(?!instrukcja\/)/, /\.md$/, /^img\/instrukcja\//, /^desktop\//, /^\.github\/(?!workflows\/testy\.yml$)/,
  /^\.claude\//, /^LICENSE/,
];
// Pliki pokryte w całości zestawem podstawowym (klucze tłumaczeń sprawdzają i18n-klucze-kodu i tlumaczenia-kodu).
const TYLKO_PODSTAWOWE = [/^js\/jezyki\//];
// Moduł importowany przez więcej plików niż tyle to wspólny kod – pełny zestaw.
const WSPOLNY_OD = 15;

let zakres = null; // „baza...głowa” dla git diff – do odczytu zmienionych wierszy index.html i CSS

function zmienionePliki(argv) {
  if (argv[0] === '--pliki') return argv.slice(1);
  const [baza, glowa = 'HEAD'] = argv;
  zakres = `${baza}...${glowa}`;
  if (!baza || /^0+$/.test(baza)) return null; // brak bazy (np. pierwszy push) – pełny zestaw
  try {
    const wynik = execFileSync('git', ['diff', '--name-only', `${baza}...${glowa}`], { cwd: KORZEN, encoding: 'utf8' });
    return wynik.split('\n').filter(Boolean);
  } catch {
    return null;
  }
}

function plikiTestow() {
  return readdirSync(TESTY).filter((f) => f.endsWith('.test.cjs')).sort().map((f) => `tests/${f}`);
}

function wszystkieJs(katalog, wynik = []) {
  for (const f of readdirSync(katalog)) {
    const p = path.join(katalog, f);
    if (statSync(p).isDirectory()) { if (!/^js[\\/]react$/.test(path.relative(KORZEN, p))) wszystkieJs(p, wynik); }
    else if (/\.(m?js)$/.test(f)) wynik.push(path.relative(KORZEN, p).split(path.sep).join('/'));
  }
  return wynik;
}

// Kto importuje dany moduł js/ (import … from, import(), export … from).
function importujacy() {
  const mapa = new Map();
  for (const plik of wszystkieJs(path.join(KORZEN, 'js'))) {
    const tresc = readFileSync(path.join(KORZEN, plik), 'utf8');
    for (const m of tresc.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const cel = path.posix.normalize(path.posix.join(path.posix.dirname(plik), m[1]));
      if (!mapa.has(cel)) mapa.set(cel, new Set());
      mapa.get(cel).add(plik);
    }
  }
  return mapa;
}

// Identyfikatory, akcje i klasy z dodanych i usuniętych wierszy pliku (index.html, CSS) – po nich szukamy testów,
// które dotykają tego samego okna albo elementu.
function znacznikiZmian(plik) {
  if (!zakres) return [];
  let diff = '';
  try {
    diff = execFileSync('git', ['diff', '-U0', zakres, '--', plik], { cwd: KORZEN, encoding: 'utf8' });
  } catch {
    return [];
  }
  const znaczniki = new Set();
  for (const wiersz of diff.split('\n')) {
    if (!/^[+-](?![+-])/.test(wiersz)) continue;
    for (const m of wiersz.matchAll(/\b(?:id|data-akcja|for)="([\w-]{4,})"/g)) znaczniki.add(m[1]);
    if (plik.endsWith('.css')) for (const m of wiersz.matchAll(/[.#]([a-z][\w-]{3,})/g)) znaczniki.add(m[1]);
  }
  return [...znaczniki];
}

// Nazwy funkcji i stałych, które zmiana dotyka w module: deklaracje w zmienionych wierszach i funkcja z nagłówka
// fragmentu diffu („@@ … @@ function nazwa”).
function nazwyZmian(plik) {
  if (!zakres) return null;
  let diff = '';
  try {
    diff = execFileSync('git', ['diff', '-U0', zakres, '--', plik], { cwd: KORZEN, encoding: 'utf8' });
  } catch {
    return null;
  }
  const nazwy = new Set();
  const deklaracja = /(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g;
  for (const wiersz of diff.split('\n')) {
    const naglowek = wiersz.match(/^@@[^@]+@@(.*)$/);
    const tekst = naglowek ? naglowek[1] : /^[+-](?![+-])/.test(wiersz) ? wiersz : '';
    for (const m of tekst.matchAll(deklaracja)) nazwy.add(m[1]);
  }
  return nazwy;
}

// Zmieniona funkcja pomocnicza (nieeksportowana, np. dajHost w js/postep.js) działa przez funkcje, które ją
// wywołują: dokładamy nazwy deklaracji najwyższego poziomu, w których treści występuje któraś ze zmienionych nazw,
// aż zbiór przestanie rosnąć – w nim są eksporty, których używają inne pliki.
function nazwyZEksportami(plik, nazwy) {
  const tresc = readFileSync(path.join(KORZEN, plik), 'utf8');
  const bloki = [];
  for (const kawalek of tresc.split(/\n(?=(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s)/)) {
    const m = kawalek.match(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/);
    if (m) bloki.push({ nazwa: m[1], tresc: kawalek });
  }
  const wynik = new Set(nazwy);
  for (let zmiana = true; zmiana;) {
    zmiana = false;
    for (const b of bloki) {
      if (wynik.has(b.nazwa)) continue;
      if ([...wynik].some((n) => new RegExp(`\\b${n.replace(/\$/g, '\\$')}\\b`).test(b.tresc))) { wynik.add(b.nazwa); zmiana = true; }
    }
  }
  return wynik;
}

// Nazwy, które inne pliki importują z modułu imiennie.
function nazwyImportowane(plik, ktoImportuje) {
  const baza = path.posix.basename(plik);
  const wynik = new Set();
  for (const zalezny of ktoImportuje) {
    const tresc = readFileSync(path.join(KORZEN, zalezny), 'utf8');
    for (const m of tresc.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      if (path.posix.basename(m[2]) === baza) m[1].split(',').forEach((x) => wynik.add(x.trim().split(/\s+as\s+/)[0]));
    }
  }
  return wynik;
}

// Pliki, które importują z modułu choć jedną z podanych nazw.
function importujacyNazwy(plik, ktoImportuje, nazwy) {
  const baza = path.posix.basename(plik);
  return ktoImportuje.filter((zalezny) => {
    const tresc = readFileSync(path.join(KORZEN, zalezny), 'utf8');
    for (const m of tresc.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      if (path.posix.basename(m[2]) !== baza) continue;
      const importowane = m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]);
      if (importowane.some((n) => nazwy.has(n))) return true;
    }
    // import * as x / import domyślny – nie wiadomo, czego używa: liczymy jako zależny.
    return new RegExp(`import\\s+(?:\\*\\s+as\\s+\\w+|\\w+)\\s+from\\s*['"][^'"]*${baza.replace('.', '\\.')}['"]`).test(tresc);
  });
}

const rdzen = (plik) => path.posix.basename(plik).replace(/\.(test\.cjs|cjs|mjs|js|css|json|html)$/, '');

function testyDlaPliku(plik, testy, tresci) {
  const r = rdzen(plik);
  if (r.length < 3) return [];
  const sciezka = plik.replace(/^\.\//, '');
  return testy.filter((t) => {
    const nazwa = rdzen(t);
    if (nazwa === r || nazwa.startsWith(`${r}-`) || nazwa.endsWith(`-${r}`) || nazwa.includes(`-${r}-`)) return true;
    const tresc = tresci.get(t);
    return tresc.includes(sciezka) || tresc.includes(`/${r}.js`) || tresc.includes(`'${r}.js`) || tresc.includes(`/${r}.cjs`)
      || tresc.includes(`/${r}.mjs`) || tresc.includes(`/${r}.css`);
  });
}

function podziel(lista) {
  const ile = Math.max(1, Math.min(ILE_CZESCI, Math.ceil(lista.length / PLIKOW_NA_CZESC)));
  const czesci = Array.from({ length: ile }, () => []);
  lista.forEach((t, i) => czesci[i % ile].push(t));
  return czesci;
}

function wybierz(zmienione) {
  const testy = plikiTestow();
  const pelny = (powod) => ({ pelny: true, powod, testy, czesci: podziel(testy) });
  if (!zmienione) return pelny('brak porównania z bazą');

  const istotne = zmienione.filter((p) => !POMIJANE.some((w) => w.test(p)));
  if (!istotne.length) return { pelny: false, powod: 'tylko pliki bez testów (dokumentacja, desktop)', testy: [], czesci: [] };
  const wspolny = istotne.find((p) => PELNY.some((w) => w.test(p)));
  if (wspolny) return pelny(`wspólny plik: ${wspolny}`);

  const tresci = new Map(testy.map((t) => [t, readFileSync(path.join(KORZEN, t), 'utf8')]));
  const imp = importujacy();
  const wybrane = new Set(PODSTAWOWE.filter((t) => tresci.has(t)));
  const bezTestow = [];

  for (const plik of istotne) {
    if (/^tests\/[^/]+\.test\.cjs$/.test(plik)) {
      if (existsSync(path.join(KORZEN, plik))) wybrane.add(plik);
      continue;
    }
    if (/^tests\//.test(plik)) {
      // Atrapa albo dane testów: testy, które jej używają.
      const r = rdzen(plik);
      const uzywajace = testy.filter((t) => tresci.get(t).includes(r));
      if (!uzywajace.length) bezTestow.push(plik);
      uzywajace.forEach((t) => wybrane.add(t));
      continue;
    }
    if (TYLKO_PODSTAWOWE.some((w) => w.test(plik))) continue;
    if (/^interfejs\//.test(plik)) {
      // Nowy interfejs (React, budowany do js/react/): testy wysp i katalogu komponentów.
      INTERFEJS.filter((t) => tresci.has(t)).forEach((t) => wybrane.add(t));
      continue;
    }
    if (plik === 'index.html' || plik.endsWith('.css')) {
      const wlasne = plik.endsWith('.css') ? testyDlaPliku(plik, testy, tresci) : [];
      const znaczniki = znacznikiZmian(plik);
      // Znacznik obecny w wielu testach (np. ogólna klasa przycisku) niczego nie wskazuje – pomijamy go.
      const poZnacznikach = new Set();
      for (const z of znaczniki) {
        const trafione = testy.filter((t) => tresci.get(t).includes(z));
        if (trafione.length <= 15) trafione.forEach((t) => poZnacznikach.add(t));
      }
      if (!wlasne.length && !poZnacznikach.size) {
        bezTestow.push(plik);
        continue;
      }
      [...wlasne, ...poZnacznikach].forEach((t) => wybrane.add(t));
      continue;
    }
    let ktoImportuje = [...(imp.get(plik) || [])];
    if (ktoImportuje.length > WSPOLNY_OD) {
      // Wspólny moduł: tylko pliki, które importują zmienione funkcje. Bez nazw (np. zmiana poza funkcjami) – pełny.
      const nazwy = nazwyZmian(plik);
      if (!nazwy || !nazwy.size) return pelny(`wspólny moduł bez wskazanych funkcji: ${plik}`);
      // Rozwijamy tylko nazwy, których żaden plik nie importuje (funkcje pomocnicze modułu).
      const importowane = nazwyImportowane(plik, ktoImportuje);
      const pomocnicze = new Set([...nazwy].filter((n) => !importowane.has(n)));
      const rozwiniete = pomocnicze.size ? nazwyZEksportami(plik, pomocnicze) : new Set();
      ktoImportuje = importujacyNazwy(plik, ktoImportuje, new Set([...nazwy, ...rozwiniete]));
      testyDlaPliku(plik, testy, tresci).forEach((t) => wybrane.add(t));
      for (const zalezny of ktoImportuje) testyDlaPliku(zalezny, testy, tresci).forEach((t) => wybrane.add(t));
      continue;
    }
    // Własne testy modułu i testy modułów, które z niego korzystają bezpośrednio (także gdy własnych brak,
    // np. js/jpeg-cmyk.js sprawdzają testy js/pdf-wektorowy.js).
    const wlasne = testyDlaPliku(plik, testy, tresci);
    const zZaleznych = ktoImportuje.flatMap((zalezny) => testyDlaPliku(zalezny, testy, tresci));
    if (!wlasne.length && !zZaleznych.length) bezTestow.push(plik);
    [...wlasne, ...zZaleznych].forEach((t) => wybrane.add(t));
  }

  // Plik bez własnych testów sprawdza zestaw podstawowy, a całość – nocny pełny przebieg (docs/TESTY.md).
  const lista = testy.filter((t) => wybrane.has(t));
  if (lista.length > testy.length * 0.6) return pelny(`zmiana dotyka większości testów (${lista.length} z ${testy.length})`);
  const uwaga = bezTestow.length ? `; bez własnych testów (tylko podstawowe): ${bezTestow.slice(0, 5).join(', ')}${bezTestow.length > 5 ? ' …' : ''}` : '';
  return { pelny: false, powod: `testy punktowe: ${lista.length} z ${testy.length} plików${uwaga}`, testy: lista, czesci: podziel(lista) };
}

if (require.main === module) {
  const argv = process.argv.slice(2).filter((a) => a !== '--opis');
  const wynik = wybierz(zmienionePliki(argv));
  if (process.argv.includes('--opis')) {
    console.error(`${wynik.pelny ? 'PEŁNY ZESTAW' : 'PUNKTOWO'} – ${wynik.powod}`);
    if (!wynik.pelny) wynik.testy.forEach((t) => console.error(`  ${t}`));
  }
  process.stdout.write(JSON.stringify(wynik));
}

module.exports = { wybierz };
