// Protokół app://makietka/ – pliki aplikacji z paczki programu (bez serwera i bez service workera).
const { extname, join, normalize, relative, sep, isAbsolute } = require('node:path');

const ZRODLO = 'app://makietka';

const TYPY = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.icc': 'application/vnd.iccprofile',
  '.wasm': 'application/wasm',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Ścieżka pliku dla adresu app://makietka/... albo null.
 * Odrzuca inne protokoły i hosty, wyjście poza katalog aplikacji i znak NUL.
 */
function sciezkaPliku(katalog, adres) {
  let url;
  try { url = new URL(adres); } catch { return null; }
  if (url.protocol !== 'app:' || url.host !== 'makietka') return null;
  let sciezka;
  try { sciezka = decodeURIComponent(url.pathname); } catch { return null; }
  // Ukośnik wsteczny to na Windows separator ścieżki – w adresie aplikacji nie ma po co go dopuszczać.
  if (sciezka.includes('\0') || sciezka.includes('\\')) return null;
  const plik = normalize(join(katalog, sciezka === '/' ? 'index.html' : sciezka));
  const wzgledna = relative(katalog, plik);
  if (wzgledna === '' || isAbsolute(wzgledna) || wzgledna.split(sep).includes('..')) return null;
  return plik;
}

const typPliku = (plik) => TYPY[extname(plik).toLowerCase()] || 'application/octet-stream';

/** Adres, który okno może otworzyć u siebie (reszta idzie do przeglądarki systemowej albo jest blokowana). */
const adresAplikacji = (adres) => typeof adres === 'string' && (adres.startsWith(`${ZRODLO}/`) || adres.startsWith(`blob:${ZRODLO}/`));

module.exports = { ZRODLO, sciezkaPliku, typPliku, adresAplikacji };
