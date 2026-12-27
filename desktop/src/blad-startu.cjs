// Okno błędu startu: własne małe okno zamiast systemowego okienka, gdy programu nie da się uruchomić
// (np. brak plików aplikacji w paczce). Strona bez skryptów; przyciski to odnośniki #ponow i #zamknij,
// które proces główny czyta z nawigacji.
const TEKSTY = {
  pl: { tytul: 'Nie można uruchomić Makietki', tresc: 'Program nie może wczytać swoich plików. Zainstaluj go ponownie albo spróbuj jeszcze raz.', szczegoly: 'Szczegóły', ponow: 'Spróbuj ponownie', zamknij: 'Zamknij' },
  en: { tytul: 'Makietka can’t start', tresc: 'The app can’t load its files. Reinstall it or try again.', szczegoly: 'Details', ponow: 'Try again', zamknij: 'Close' },
  uk: { tytul: 'Не вдається запустити Makietka', tresc: 'Програма не може завантажити свої файли. Перевстановіть її або спробуйте ще раз.', szczegoly: 'Подробиці', ponow: 'Спробувати ще раз', zamknij: 'Закрити' },
};

const jezykStartu = (locale) => {
  const l = String(locale || '').toLowerCase().slice(0, 2);
  return l === 'pl' || l === 'uk' ? l : 'en';
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function stronaBledu(jezyk, szczegol) {
  const t = TEKSTY[jezyk] || TEKSTY.pl;
  return `<!DOCTYPE html><html lang="${jezyk}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Makietka</title><style>
:root{color-scheme:light dark;--tlo:#f4f3ef;--karta:#fff;--tekst:#1d1d1b;--szary:#6b6a66;--linia:#e2e0d8;--akcent:#1d1d1b}
@media (prefers-color-scheme:dark){:root{--tlo:#1b1b1a;--karta:#262624;--tekst:#f1f0ec;--szary:#a9a7a0;--linia:#3a3936;--akcent:#f1f0ec}}
body{margin:0;font:14px/1.5 system-ui,sans-serif;background:var(--tlo);color:var(--tekst);display:flex;min-height:100vh;align-items:center;justify-content:center}
main{background:var(--karta);border:1px solid var(--linia);border-radius:12px;padding:24px 28px;max-width:420px}
h1{font-size:17px;margin:0 0 8px}p{margin:0 0 14px;color:var(--szary)}
details{margin:0 0 18px;color:var(--szary);font-size:12px}pre{white-space:pre-wrap;word-break:break-word}
nav{display:flex;gap:8px;justify-content:flex-end}
a{padding:7px 14px;border-radius:8px;border:1px solid var(--linia);color:var(--tekst);text-decoration:none}
a.glowny{background:var(--akcent);color:var(--karta);border-color:var(--akcent)}
</style></head><body><main><h1>${esc(t.tytul)}</h1><p>${esc(t.tresc)}</p>
<details><summary>${esc(t.szczegoly)}</summary><pre>${esc(szczegol)}</pre></details>
<nav><a href="#zamknij">${esc(t.zamknij)}</a><a class="glowny" href="#ponow">${esc(t.ponow)}</a></nav></main></body></html>`;
}

module.exports = { TEKSTY, jezykStartu, stronaBledu };
