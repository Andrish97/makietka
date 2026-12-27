// Marka, domena i adresy – jedno miejsce do zmiany (decyzja #88: Seriodruk → Makietka, makietka.app).
// Teksty w plikach statycznych (index.html, instrukcja, dokumenty, łącznik AI) zmienia skrypt
// scripts/marka.cjs – jego listę reguł trzeba poprawić razem z tym plikiem.
//
// Celowo NIE zmieniamy nazw w bazie (tabele, funkcje, magazyn plików, prefiks kluczy sdk_), nazw
// narzędzi łącznika MCP ani wewnętrznych identyfikatorów, których użytkownik nie widzi
// (window.seriodruk, klucze pamięci przeglądarki seriodruk…, format „seriodruk” w pliku projektu).

export const NAZWA = 'Makietka';
export const DOMENA = 'makietka.app';
export const ADRES_APLIKACJI = 'https://makietka.app/';
export const NADAWCA = 'no-reply@makietka.app';

// Baza: aplikacja i łącznik AI mogą iść przez przekaźnik Cloudflare Worker (cloudflare/api-worker.js) pod
// api.makietka.app. Przełącz na true DOPIERO, gdy https://api.makietka.app/ odpowiada („Makietka – API”):
// wtedy aplikacja łączy się z bazą przez przekaźnik (jednorazowe wylogowanie – inny adres sesji),
// a okno „Dostęp dla AI” pokazuje krótki adres łącznika …/mcp/<klucz>. Przy false – wprost do Supabase.
export const PRZEZ_WORKER = true;
export const ADRES_SUPABASE = 'https://pganajmivwtstapnwsgv.supabase.co';
// Aplikacja na komputer (desktop/) podaje swój kanał w moście: „test” łączy się ze stagingiem, „stabilny” – z produkcją.
export const KANAL_DESKTOP = (typeof window !== 'undefined' && window.makietkaDesktop?.kanal) || null;
// Staging (test.makietka.app i kanał Test aplikacji na komputer) łączy się z osobnym przekaźnikiem i bazą testową na serwerze.
export const NA_STAGINGU = (typeof location !== 'undefined' && location.hostname === 'test.makietka.app') || KANAL_DESKTOP === 'test';
// Panel administratora (admin.makietka.app, serwer za Cloudflare Access): baza przez /api tego samego adresu,
// serwer dokłada klucz serwisowy; bez logowania kontem Makietki.
export const NA_ADMINIE = typeof location !== 'undefined' && location.hostname === 'admin.makietka.app';
export const ADRES_API = NA_ADMINIE ? 'https://admin.makietka.app/api' : PRZEZ_WORKER ? (NA_STAGINGU ? 'https://api-test.makietka.app' : 'https://api.makietka.app') : ADRES_SUPABASE;
// Adres strony dla linków, które ktoś otworzy w przeglądarce (zaproszenia, podgląd, powrót z e-maila). W przeglądarce
// to bieżąca strona; w aplikacji na komputer (adres app://makietka/) – strona kanału.
export const ADRES_STRONY = NA_STAGINGU ? 'https://test.makietka.app/' : ADRES_APLIKACJI;
export const zrodloStrony = () => (KANAL_DESKTOP ? ADRES_STRONY.replace(/\/$/, '') : location.origin);
export const adresStrony = () => (KANAL_DESKTOP ? ADRES_STRONY : `${location.origin}${location.pathname}`);
// Adres zdalnego łącznika MCP (bez klucza): Worker skraca /functions/v1/mcp do /mcp.
export const ADRES_LACZNIKA = PRZEZ_WORKER ? `${ADRES_API}/mcp` : `${ADRES_API}/functions/v1/mcp`;

// Plik projektu: rozszerzenie .makietka; wczytywanie rozpoznaje plik po treści, nie po rozszerzeniu.
export const ROZSZERZENIE = '.makietka';
export const TYP_MIME = 'application/vnd.seriodruk+zip';
export const FORMAT_PLIKU = 'seriodruk';
