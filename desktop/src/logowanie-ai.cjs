// Logowanie do dostawcy AI przez przekierowanie (OpenRouter, js/app/czat-ai-logowanie.js) w oknie programu.
// Strona dostawcy nie wchodzi do głównego okna (tam jest most): otwiera się w osobnym oknie bez mostu,
// w osobnej sesji w pamięci. Powrót na stronę kanału z ?code=… okno przechwytuje, zamyka się, a główne okno
// wczytuje aplikację z tym samym kodem – dalej jak w przeglądarce.

const DOSTAWCY = ['https://openrouter.ai/auth'];

/** Adres logowania dostawcy, który program otwiera w swoim oknie logowania. */
const adresLogowaniaAi = (adres) => typeof adres === 'string' && DOSTAWCY.some((d) => adres === d || adres.startsWith(`${d}?`));

/**
 * Adres aplikacji dla powrotu z logowania: strona kanału z parametrem code → app://makietka/index.html?code=….
 * Inne adresy – null.
 */
function powrotDoAplikacji(adres, strona, zrodlo) {
  let u;
  let s;
  try { u = new URL(adres); s = new URL(strona); } catch { return null; }
  if (u.origin !== s.origin || !u.searchParams.get('code')) return null;
  return `${zrodlo}/index.html?code=${encodeURIComponent(u.searchParams.get('code'))}`;
}

module.exports = { adresLogowaniaAi, powrotDoAplikacji };
