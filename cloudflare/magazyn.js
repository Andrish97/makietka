// Magazyn plików na serwerze (Supabase Storage, zasobnik „pliki”) z tym samym interfejsem co binding R2 PLIKI.
// Włączany zmienną MAGAZYN=serwer; reszta Workera nie zmienia się. Klucze R2 mogą mieć litery spoza ASCII,
// a Storage przyjmuje ograniczony zestaw znaków, więc znak spoza [A-Za-z0-9/_.-] zapisujemy jako +HH (bajty UTF-8).
import { doBazy } from './baza.js';

const ZASOBNIK = 'pliki';
const BEZPIECZNY = /[A-Za-z0-9/_.-]/;

export function kodujKlucz(klucz) {
  let w = '';
  for (const znak of String(klucz)) {
    if (BEZPIECZNY.test(znak)) w += znak;
    else for (const b of new TextEncoder().encode(znak)) w += '+' + b.toString(16).toUpperCase().padStart(2, '0');
  }
  return w;
}

export function dekodujKlucz(klucz) {
  return String(klucz).replace(/(?:\+[0-9A-F]{2})+/g, (s) => new TextDecoder().decode(new Uint8Array(s.slice(1).split('+').map((h) => parseInt(h, 16)))));
}

const sciezka = (klucz) => kodujKlucz(klucz).split('/').map(encodeURIComponent).join('/');

function zakres(r) {
  if (!r) return null;
  if (r.suffix != null) return `bytes=-${r.suffix}`;
  const od = r.offset ?? 0;
  return r.length != null ? `bytes=${od}-${od + r.length - 1}` : `bytes=${od}-`;
}

function obiekt(klucz, odp, body) {
  const cr = /bytes (\d+)-(\d+)\/(\d+)/.exec(odp.headers.get('content-range') || '');
  const rozmiar = cr ? Number(cr[3]) : Number(odp.headers.get('content-length') || 0);
  const typ = odp.headers.get('content-type') || undefined;
  const cache = odp.headers.get('cache-control') || undefined;
  const etag = (odp.headers.get('etag') || '').replace(/^W\//, '').replace(/"/g, '');
  const zmiana = odp.headers.get('last-modified');
  return {
    key: klucz,
    size: rozmiar,
    etag,
    httpEtag: `"${etag}"`,
    uploaded: zmiana ? new Date(zmiana) : new Date(),
    httpMetadata: { contentType: typ, cacheControl: cache },
    range: cr ? { offset: Number(cr[1]), length: Number(cr[2]) - Number(cr[1]) + 1 } : undefined,
    writeHttpMetadata(h) { if (typ) h.set('content-type', typ); if (cache) h.set('cache-control', cache); },
    body,
    arrayBuffer: () => (body ? new Response(body).arrayBuffer() : Promise.resolve(new ArrayBuffer(0))),
    text: () => (body ? new Response(body).text() : Promise.resolve('')),
    json: () => (body ? new Response(body).json() : Promise.resolve(null)),
  };
}

export function magazynSerwera(env) {
  const baza = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const klucz = env.SUPABASE_SERVICE_ROLE_KEY;
  const naglowki = (x = {}) => ({ apikey: klucz, authorization: `Bearer ${klucz}`, ...x });
  const adres = (k) => `${baza}/storage/v1/object/authenticated/${ZASOBNIK}/${sciezka(k)}`;
  const brak = (s) => s === 404 || s === 400;

  async function pobierz(k, metoda, opcje = {}) {
    const h = naglowki();
    const r = zakres(opcje.range);
    if (r) h.range = r;
    const odp = await doBazy(env, adres(k), { method: metoda, headers: h });
    if (brak(odp.status)) { await odp.body?.cancel(); return null; }
    if (!odp.ok) { await odp.body?.cancel(); throw new Error(`magazyn ${metoda} ${odp.status}`); }
    return obiekt(k, odp, metoda === 'GET' ? odp.body : null);
  }

  return {
    get: (k, opcje) => pobierz(k, 'GET', opcje),
    head: (k) => pobierz(k, 'HEAD'),
    async put(k, wartosc, opcje = {}) {
      const m = opcje.httpMetadata || {};
      const h = naglowki({ 'x-upsert': 'true', 'content-type': m.contentType || 'application/octet-stream' });
      if (m.cacheControl) h['cache-control'] = m.cacheControl;
      const tresc = typeof wartosc === 'string' ? new TextEncoder().encode(wartosc) : wartosc;
      const odp = await doBazy(env, `${baza}/storage/v1/object/${ZASOBNIK}/${sciezka(k)}`, { method: 'POST', headers: h, body: tresc });
      if (!odp.ok) throw new Error(`magazyn put ${odp.status}: ${(await odp.text()).slice(0, 200)}`);
      await odp.body?.cancel();
      const rozmiar = tresc?.byteLength ?? (await this.head(k))?.size ?? 0;
      return { key: k, size: rozmiar, uploaded: new Date(), httpMetadata: m };
    },
    async delete(klucze) {
      const lista = (Array.isArray(klucze) ? klucze : [klucze]).map(kodujKlucz);
      for (let i = 0; i < lista.length; i += 1000) {
        const odp = await doBazy(env, `${baza}/storage/v1/object/${ZASOBNIK}`, {
          method: 'DELETE', headers: naglowki({ 'content-type': 'application/json' }), body: JSON.stringify({ prefixes: lista.slice(i, i + 1000) }),
        });
        if (!odp.ok && !brak(odp.status)) throw new Error(`magazyn delete ${odp.status}`);
        await odp.body?.cancel();
      }
    },
    async list(opcje = {}) {
      const limit = Math.min(Number(opcje.limit) || 1000, 1000);
      const odp = await doBazy(env, `${baza}/rest/v1/rpc/magazyn_lista`, {
        method: 'POST', headers: naglowki({ 'content-type': 'application/json' }),
        body: JSON.stringify({ p_prefiks: kodujKlucz(opcje.prefix || ''), p_po: opcje.cursor || '', p_limit: limit }),
      });
      if (!odp.ok) throw new Error(`magazyn list ${odp.status}`);
      const wiersze = await odp.json();
      const objects = wiersze.map((w) => ({
        key: dekodujKlucz(w.klucz), size: Number(w.rozmiar) || 0, uploaded: new Date(w.czas), etag: w.etag || '', httpEtag: `"${w.etag || ''}"`,
        httpMetadata: { contentType: w.typ || undefined, cacheControl: w.cache || undefined },
      }));
      const truncated = wiersze.length === limit;
      return { objects, truncated, cursor: truncated ? wiersze[wiersze.length - 1].klucz : undefined, delimitedPrefixes: [] };
    },
  };
}

// env z PLIKI wskazującym magazyn serwera (MAGAZYN=serwer); bez tej zmiennej env bez zmian (R2).
export function zMagazynem(env) {
  if (!env || env.MAGAZYN !== 'serwer' || env.__magazyn) return env;
  const e = Object.create(env);
  Object.defineProperty(e, 'PLIKI', { value: magazynSerwera(env) });
  Object.defineProperty(e, '__magazyn', { value: true });
  return e;
}
