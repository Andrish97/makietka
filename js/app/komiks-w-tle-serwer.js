// Lista zleceń rysowania w tle na serwerze (migracja 20270101010000_zlecenia_w_tle.sql; Andrzej 1.01.2027): kopia
// czekających zleceń niezależna od zapisu projektu, „Cofnij” i przeglądarki. Tylko opis zlecenia (nazwa paczki u Google,
// kadry, opis rysunku) – klucz Gemini nigdy tu nie trafia (serwer i tak odrzuca dane z kluczem). Widzi ją tylko
// właściciel zlecenia. Bez konta (projekt lokalny) albo bez sieci – cicho nic: zostaje projekt i kopia w przeglądarce.

import * as chmura from '../chmura.js';
import { zKontem } from './kontekst.js';

const rpc = async (nazwa, args) => {
  const sb = await chmura.supabase();
  const { data, error } = await sb.rpc(nazwa, args);
  if (error) throw error;
  return data;
};
const bezpiecznie = async (f, domyslnie = null) => { try { return await f(); } catch { return domyslnie; } };

// Zlecenie w takiej postaci, w jakiej leży w projekcie (komiks_ai.w_tle[]).
export const dodajNaSerwer = (p, z) => (zKontem(p) ? bezpiecznie(() => rpc('w_tle_dodaj', { p_projekt: p.id, p_nazwa: z.nazwa, p_model: z.model, p_dane: z }), false) : false);
export const zmienNaSerwerze = (p, z) => (zKontem(p) ? bezpiecznie(() => rpc('w_tle_zmien', { p_nazwa: z.nazwa, p_dane: z }), false) : false);
export const usunZSerwera = (p, nazwa) => (zKontem(p) ? bezpiecznie(() => rpc('w_tle_usun', { p_nazwa: nazwa }), false) : false);
// null = nie wiadomo (bez konta, błąd sieci) – wtedy nic nie porządkujemy.
export async function listaZSerwera(p) {
  if (!zKontem(p) || !p?.id) return null;
  const d = await bezpiecznie(() => rpc('w_tle_lista', { p_projekt: p.id }));
  return Array.isArray(d) ? d.map((x) => x?.dane).filter((z) => z?.nazwa && Array.isArray(z.pozycje)) : null;
}
