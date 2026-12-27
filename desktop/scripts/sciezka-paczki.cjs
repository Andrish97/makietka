#!/usr/bin/env node
// Ścieżka pliku wykonywalnego spakowanej aplikacji (electron-builder --dir) na bieżącym systemie.
const fs = require('node:fs');
const path = require('node:path');
const { konfiguracjaKanalu } = require('../src/kanal.cjs');

function sciezkaPaczki(kanal = process.env.MAKIETKA_KANAL || 'test') {
  const k = konfiguracjaKanalu(kanal);
  const release = path.join(__dirname, '..', 'release');
  const katalogi = fs.existsSync(release) ? fs.readdirSync(release) : [];
  if (process.platform === 'darwin') {
    const d = katalogi.find((x) => x.startsWith('mac'));
    return d && path.join(release, d, `${k.nazwa}.app`, 'Contents', 'MacOS', k.nazwa);
  }
  const d = katalogi.find((x) => x.endsWith('-unpacked'));
  return d && path.join(release, d, process.platform === 'win32' ? `${k.plikWykonywalny}.exe` : k.plikWykonywalny);
}

if (require.main === module) {
  const p = sciezkaPaczki();
  if (!p || !fs.existsSync(p)) { console.error('Brak spakowanej aplikacji (npm run paczka -- --dir)'); process.exit(1); }
  console.log(p);
}

module.exports = { sciezkaPaczki };
