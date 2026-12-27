#!/usr/bin/env node
// Budżet zasobów (rozmiar plików wczytywanych przez aplikację, gzip). Pilnuje, żeby pierwsze otwarcie
// (logowanie, lista projektów) i otwarcie edytora nie puchły po cichu: przekroczenie progu zatrzymuje testy.
//
//   node scripts/budzet-zasobow.cjs          wypisuje pomiary i progi
//
// Start: index.html, arkusze CSS z <link rel="stylesheet"> i wszystkie moduły ładowane od razu – statyczne
// importy js/aplikacja.js i <link rel="modulepreload">, razem z ich statycznymi importami.
// Edytor: to, co doczytuje js/app/edytor-start.js ponad start (osobna część, wczytywana w tle).
// Pojedynczy plik: największy moduł JS z obu części (bez słowników pisowni i czcionek – te mają własne zasady).
// Progi mają zapas ok. 15% nad stanem z 27.12.2026; podniesienie progu to świadoma decyzja w przeglądzie zmian.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const KORZEN = path.join(__dirname, '..');
// Stan 27.12.2026: start 584 kB, edytor 858 kB, największy plik 156 kB (js/jezyki/klucze/pl.js).
const BUDZET = { start: 670_000, edytor: 990_000, plik: 180_000 };

const gz = (plik) => zlib.gzipSync(fs.readFileSync(path.join(KORZEN, plik)), { level: 9 }).length;

// Statyczne importy modułu: import … from '…', import '…', export … from '…'. Komentarze i napisy z „import”
// w środku tekstu nie pasują, bo wzorzec wymaga początku instrukcji i ścieżki względnej.
const WZORZEC = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;
function importy(plik) {
  const kod = fs.readFileSync(path.join(KORZEN, plik), 'utf8');
  return [...kod.matchAll(WZORZEC)].map((m) => path.posix.normalize(path.posix.join(path.posix.dirname(plik), m[1])));
}
function graf(wejscia, pominiete = new Set()) {
  const widziane = new Set();
  const stos = [...wejscia];
  while (stos.length) {
    const p = stos.pop();
    if (widziane.has(p) || pominiete.has(p)) continue;
    if (!fs.existsSync(path.join(KORZEN, p))) throw new Error(`Brak pliku importu: ${p}`);
    widziane.add(p);
    stos.push(...importy(p));
  }
  return widziane;
}

function zmierz() {
  const html = fs.readFileSync(path.join(KORZEN, 'index.html'), 'utf8');
  const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const wejscia = [
    ...[...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]),
  ];
  const start = graf(wejscia);
  const edytor = graf(['js/app/edytor-start.js'], start);
  const suma = (lista) => [...lista].reduce((n, f) => n + gz(f), 0);
  const najwiekszy = [...start, ...edytor].map((f) => [f, gz(f)]).sort((a, b) => b[1] - a[1])[0];
  return {
    start: gz('index.html') + suma(css) + suma(start),
    edytor: suma(edytor),
    plik: najwiekszy[1],
    najwiekszyPlik: najwiekszy[0],
    pliki: { start: start.size, edytor: edytor.size, css: css.length },
  };
}

module.exports = { zmierz, BUDZET };

if (require.main === module) {
  const w = zmierz();
  let ok = true;
  for (const k of Object.keys(BUDZET)) {
    const zgoda = w[k] <= BUDZET[k];
    ok &&= zgoda;
    console.log(`${zgoda ? 'OK  ' : 'ZA DUŻO'} ${k}: ${(w[k] / 1000).toFixed(1)} kB gzip (próg ${(BUDZET[k] / 1000).toFixed(0)} kB)${k === 'plik' ? ` – ${w.najwiekszyPlik}` : ''}`);
  }
  console.log(`Plików: start ${w.pliki.start} modułów + ${w.pliki.css} CSS, edytor ${w.pliki.edytor} modułów`);
  process.exit(ok ? 0 : 1);
}
