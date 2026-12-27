// Okienka aplikacji jako osobne okna systemu (decyzja: Ustawienia konta, Instrukcja, Kontakt i Polityka
// prywatności otwierają się w osobnym oknie z natywnym zamykaniem; reszta zostaje w oknie głównym jak w web).
// Okno ładuje tę samą aplikację z ?okno=<nazwa> – aplikacja pokazuje wtedy tylko to okienko (js/okno-osobne.js).

const OKNA = Object.freeze({
  konto: { szerokosc: 980, wysokosc: 760, minSzerokosc: 640, minWysokosc: 480, adres: '#/konto' },
  instrukcja: { szerokosc: 1180, wysokosc: 820, minSzerokosc: 640, minWysokosc: 480, adres: '#/instrukcja' },
  kontakt: { szerokosc: 620, wysokosc: 760, minSzerokosc: 480, minWysokosc: 520, adres: '#/kontakt' },
  prywatnosc: { szerokosc: 860, wysokosc: 820, minSzerokosc: 480, minWysokosc: 400, strona: 'prywatnosc.html' },
});

/** Adres w aplikacji dla okienka; adres ze strony (np. „#/konto/profil”) tylko z tego samego okienka. */
function adresOkna(zrodlo, nazwa, adres) {
  const o = Object.prototype.hasOwnProperty.call(OKNA, nazwa) ? OKNA[nazwa] : null;
  if (!o) return null;
  if (o.strona) return `${zrodlo}/${o.strona}`;
  const wlasny = typeof adres === 'string' && /^#\/[\w\-/]*$/.test(adres) && adres.length <= 200
    && (adres === o.adres || adres.startsWith(`${o.adres}/`) || (nazwa === 'instrukcja' && adres.startsWith('#/docs')));
  return `${zrodlo}/index.html?okno=${nazwa}${wlasny ? adres : o.adres}`;
}

/** Odnośnik do polityki prywatności (href="/prywatnosc" z target="_blank") – w programie osobne okno. */
function oknoZOdnosnika(zrodlo, url) {
  if (typeof url !== 'string' || !url.startsWith(`${zrodlo}/`)) return null;
  const sciezka = url.slice(zrodlo.length).split(/[?#]/)[0];
  if (/^\/(prywatnosc|privacy)(\.html)?$/.test(sciezka)) return 'prywatnosc';
  return null;
}

module.exports = { OKNA, adresOkna, oknoZOdnosnika };
