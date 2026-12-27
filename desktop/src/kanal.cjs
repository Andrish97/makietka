// Kanały aplikacji na komputer: Test (staging) i stabilny. Instalują się obok siebie i mają osobne dane.
// Kanał zapisuje scripts/przygotuj.cjs w kanal.json (paczka), a przy uruchomieniu z kodu – zmienna MAKIETKA_KANAL.

const KANALY = {
  test: {
    kanal: 'test',
    nazwa: 'Makietka Test',
    appId: 'app.makietka.desktop.test',
    plikWykonywalny: 'makietka-test',
    strona: 'https://test.makietka.app/',
  },
  stabilny: {
    kanal: 'stabilny',
    nazwa: 'Makietka',
    appId: 'app.makietka.desktop',
    plikWykonywalny: 'makietka',
    strona: 'https://makietka.app/',
  },
};

function konfiguracjaKanalu(nazwa) {
  const k = KANALY[nazwa || 'test'];
  if (!k) throw new Error(`Nieznany kanał: ${nazwa}`);
  return k;
}

module.exports = { KANALY, konfiguracjaKanalu };
