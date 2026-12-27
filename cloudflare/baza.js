// Zapytania Workera do bazy. Na własnym serwerze (ORIGIN_KEY ustawiony) bramka wpuszcza tylko z kluczem źródła,
// a w miejsce klucza publicznego chmury (sb_publishable_…) baza serwera oczekuje swojego klucza anon (ANON_JWT).
// Bez tych zmiennych (baza w chmurze) zapytania idą bez zmian.
export function naglowkiBazy(env, naglowki) {
  const h = new Headers(naglowki);
  h.delete('x-origin-key');
  if (env?.ORIGIN_KEY) h.set('x-origin-key', env.ORIGIN_KEY);
  const anon = env?.ANON_JWT;
  if (anon) {
    if ((h.get('apikey') || '').startsWith('sb_publishable_')) h.set('apikey', anon);
    if (/^Bearer\s+sb_publishable_\S+$/i.test(h.get('authorization') || '')) h.set('authorization', `Bearer ${anon}`);
  }
  return h;
}

// Klucz w adresie (Realtime: ?apikey=…) – ta sama zamiana co w nagłówkach.
export function adresBazy(env, adres) {
  if (!env?.ANON_JWT) return adres;
  const u = new URL(adres);
  if ((u.searchParams.get('apikey') || '').startsWith('sb_publishable_')) u.searchParams.set('apikey', env.ANON_JWT);
  return u.toString();
}

export function doBazy(env, adres, init = {}) {
  if (!env?.ORIGIN_KEY && !env?.ANON_JWT) return fetch(adres, init);
  if (adres instanceof Request) {
    const { redirect, ...reszta } = init;
    const r = new Request(adres, reszta);
    return fetch(new Request(adresBazy(env, r.url), new Request(r, { headers: naglowkiBazy(env, r.headers) })), redirect ? { redirect } : undefined);
  }
  return fetch(adres, { ...init, headers: naglowkiBazy(env, init.headers) });
}
