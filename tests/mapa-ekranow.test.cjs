// Mapa ekranów (docs/MAPA-EKRANOW.md) nie może rozjechać się z kodem: każdy ekran z index.html, każdy rodzaj
// adresu z trasa.odczytaj (js/app/kontekst.js), każda sekcja ustawień konta i zakładka panelu administratora.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const KORZEN = path.join(__dirname, '..');
const czytaj = (p) => fs.readFileSync(path.join(KORZEN, p), 'utf8');

test('mapa ekranów: ekrany, adresy, sekcje konta i zakładki panelu są w spisie', () => {
  const mapa = czytaj('docs/MAPA-EKRANOW.md');
  const html = czytaj('index.html');
  const braki = [];
  for (const [, id] of html.matchAll(/id="(ekran-[a-z-]+)"/g)) if (!mapa.includes(`#${id}`)) braki.push(`ekran #${id}`);
  // Rodzaje adresów: „rodzaj === 'konto'” w trasa.odczytaj.
  const kontekst = czytaj('js/app/kontekst.js');
  const odczytaj = kontekst.slice(kontekst.indexOf('odczytaj()'), kontekst.indexOf('ustaw(sciezka'));
  for (const [, r] of odczytaj.matchAll(/rodzaj === '([a-z-]+)'/g)) if (!mapa.includes(`#/${r}`)) braki.push(`adres #/${r}`);
  for (const [, typ] of odczytaj.matchAll(/typ === '([a-z]+)'/g)) if (!mapa.includes(`/${typ}`)) braki.push(`adres projektu /${typ}`);
  for (const [, s] of html.matchAll(/href="#\/konto\/([a-z]+)"/g)) if (!mapa.includes(`\`${s}\``)) braki.push(`sekcja konta ${s}`);
  for (const [, z] of html.matchAll(/data-admin="([a-z]+)"/g)) if (!mapa.includes(`\`${z}\``)) braki.push(`zakładka panelu ${z}`);
  assert.deepEqual(braki, [], 'dopisz do docs/MAPA-EKRANOW.md');
});
