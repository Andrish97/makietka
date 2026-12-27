// Pliki projektu (.makietka) otwierane z systemu: podwójne kliknięcie, „Otwórz za pomocą”, przeciągnięcie na
// ikonę programu, menu Plik. Proces główny zbiera ścieżki, a okno odbiera je, kiedy jest gotowe.
const { readFile, stat } = require('node:fs/promises');
const { basename, extname, resolve } = require('node:path');

const ROZSZERZENIA = new Set(['.makietka', '.seriodruk']);
// Plik projektu z oryginałami zdjęć bywa duży, ale nie wczytujemy do pamięci czegoś, co projektem być nie może.
const NAJWIEKSZY = 2 * 1024 ** 3;

/** Ścieżki plików projektu spośród argumentów uruchomienia (Windows, Linux; drugie uruchomienie). */
function plikiZArgumentow(argv, katalogRoboczy = process.cwd()) {
  return argv
    .filter((a) => typeof a === 'string' && !a.startsWith('-') && ROZSZERZENIA.has(extname(a).toLowerCase()))
    .map((a) => resolve(katalogRoboczy, a));
}

async function wczytajPlikProjektu(sciezka) {
  const s = await stat(sciezka);
  if (!s.isFile()) throw new Error('To nie jest plik');
  if (s.size > NAJWIEKSZY) throw new Error('Plik jest za duży');
  return { nazwa: basename(sciezka), dane: new Uint8Array(await readFile(sciezka)) };
}

module.exports = { ROZSZERZENIA, plikiZArgumentow, wczytajPlikProjektu };
