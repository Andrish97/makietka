#!/usr/bin/env node
// Pliki aplikacji do paczki programu: te same co strona (lista z scripts/buduj-strone.sh, jedno źródło),
// skopiowane do desktop/web, oraz kanał w desktop/kanal.json.
// Użycie: node scripts/przygotuj.cjs [test|stabilny]  (domyślnie MAKIETKA_KANAL albo test)
const fs = require('node:fs');
const path = require('node:path');
const { konfiguracjaKanalu } = require('../src/kanal.cjs');

const DESKTOP = path.join(__dirname, '..');
const KORZEN = path.join(DESKTOP, '..');
const CEL = path.join(DESKTOP, 'web');

/** Pliki i katalogi strony z polecenia „cp -r … "$CEL/"” w scripts/buduj-strone.sh. */
function plikiStrony(skrypt = fs.readFileSync(path.join(KORZEN, 'scripts', 'buduj-strone.sh'), 'utf8')) {
  const linia = skrypt.split('\n').find((l) => /^cp -r .+ "\$CEL\/"$/.test(l.trim()));
  if (!linia) throw new Error('Brak listy plików strony w scripts/buduj-strone.sh');
  return linia.trim().replace(/^cp -r /, '').replace(/ "\$CEL\/"$/, '').split(/\s+/);
}

function przygotuj(kanal = process.env.MAKIETKA_KANAL || 'test') {
  const k = konfiguracjaKanalu(kanal);
  fs.rmSync(CEL, { recursive: true, force: true });
  fs.mkdirSync(CEL, { recursive: true });
  // Nowy interfejs (React) budowany do js/react/ – jak w scripts/buduj-strone.sh, przed kopiowaniem js/.
  require('node:child_process').execFileSync('bash', [path.join(KORZEN, 'scripts', 'buduj-interfejs.sh')], { stdio: 'inherit' });
  for (const p of plikiStrony()) fs.cpSync(path.join(KORZEN, p), path.join(CEL, p), { recursive: true });
  let wersja = 'lokalna';
  try { wersja = require('node:child_process').execSync('git rev-parse --short=12 HEAD', { cwd: KORZEN }).toString().trim(); } catch { /* bez gita */ }
  fs.writeFileSync(path.join(DESKTOP, 'kanal.json'), `${JSON.stringify({ kanal: k.kanal, kod: wersja }, null, 2)}\n`);
  return { kanal: k.kanal, wersja };
}

if (require.main === module) {
  const w = przygotuj(process.argv[2]);
  console.log(`Paczka aplikacji: kanał ${w.kanal}, kod ${w.wersja} → desktop/web`);
}

module.exports = { plikiStrony, przygotuj };
