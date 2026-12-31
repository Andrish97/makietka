-- Narzędzia administratora do egzekwowania regulaminu (panel admin.makietka.app, tylko rola service_role):
-- wyszukanie konta, blokada i odblokowanie konta, wyłączenie linku do podglądu, usunięcie projektu,
-- oraz dane usługodawcy (imię i nazwisko albo firma, adres), które regulamin i polityka prywatności
-- wczytują z bazy, żeby administrator mógł je zmienić w panelu bez wdrożenia.
--
-- Blokada konta:
--   * auth.users.banned_until – logowanie i odświeżenie sesji odmawiają (błąd „user_banned”),
--   * sesje konta znikają (auth.sessions, kaskadowo tokeny odświeżania),
--   * aktywne klucze dostępu AI konta dostają „odwołany” – ich identyfikatory zapamiętujemy, żeby odblokowanie
--     przywróciło dokładnie te klucze (a nie te, które właściciel sam odebrał wcześniej),
--   * zapis treści z jeszcze ważnego tokenu (do godziny) odrzuca wyzwalacz blokada_konta (kod MKZ01),
--   * przekaźnik plików (cloudflare/api-worker.js) nie wydaje obrazów stron linków konta i odmawia zapisu plików
--     – sprawdza konto_zablokowane().
-- Odblokowanie cofa to wszystko poza sesjami (użytkownik loguje się od nowa).
--
-- Pliki (obrazy projektów, obrazy stron linków) usuwa panel przez przekaźnik plików (klucz serwisowy),
-- bo leżą w magazynie plików, nie w bazie. Funkcje niżej zwracają ścieżki do usunięcia.

-- ---------- Blokada konta ----------

create table if not exists public.konta_zablokowane (
  konto            uuid primary key references auth.users (id) on delete cascade,
  powod            text not null default '',
  od               timestamptz not null default now(),
  odwolane_klucze  uuid[] not null default '{}'
);
alter table public.konta_zablokowane enable row level security;
revoke all on table public.konta_zablokowane from public, anon, authenticated;

-- Dla przekaźnika plików (klucz publiczny) – mówi tylko tak/nie o podanym koncie.
create or replace function public.konto_zablokowane(p_konto uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.konta_zablokowane z where z.konto = p_konto);
$$;
revoke all on function public.konto_zablokowane(uuid) from public;
grant execute on function public.konto_zablokowane(uuid) to anon, authenticated, service_role;

-- Zapis z tokenu zablokowanego konta (sesja wygasa najpóźniej po godzinie) – odmowa.
create or replace function public.blokada_konta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  liczniki constant text[] := array['nieudane', 'blokada_do', 'ostatnie_uzycie', 'okno_od', 'okno_ile', 'mail_wyslany'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - liczniki) = (to_jsonb(old) - liczniki) then return new; end if;
  if coalesce(auth.role(), '') = 'authenticated' and auth.uid() is not null
     and exists (select 1 from public.konta_zablokowane z where z.konto = auth.uid()) then
    raise exception using errcode = 'MKZ01',
      message = 'konto_zablokowane: To konto jest zablokowane. Napisz na kontakt@makietka.app.';
  end if;
  return coalesce(new, old);
end $$;
revoke all on function public.blokada_konta() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'projekty', 'projekty_strony', 'udostepnienia', 'udostepnienia_pliki', 'dostepy_projektu',
    'obrazy_ai', 'obrazy_ai_czesci', 'wspolpracownicy', 'zaproszenia', 'komentarze', 'krotkie_linki', 'sejf_kluczy_ai'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists blokada_konta on public.%I', t);
      execute format('create trigger blokada_konta before insert or update or delete on public.%I for each row execute function public.blokada_konta()', t);
    end if;
  end loop;
end $$;

-- ---------- Wyszukiwanie i szczegóły konta ----------

-- Po adresie e-mail, nazwie użytkownika albo identyfikatorze (części). Pusty tekst – ostatnio założone.
create or replace function public.admin_konta_szukaj(p_tekst text default '', p_limit integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(w order by w->>'utworzono' desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', u.id, 'email', u.email, 'nazwa', p.nazwa, 'utworzono', u.created_at, 'logowanie', u.last_sign_in_at,
      'zablokowane', z.konto is not null, 'powod', z.powod, 'zablokowane_od', z.od,
      'projekty', (select count(*) from public.projekty pr where pr.owner_id = u.id),
      'linki', (select count(*) from public.krotkie_linki k where k.konto = u.id)
    ) as w
    from auth.users u
    left join public.profile p on p.id = u.id
    left join public.konta_zablokowane z on z.konto = u.id
    where coalesce(btrim(p_tekst), '') = ''
       or u.email ilike '%' || btrim(p_tekst) || '%'
       or p.nazwa ilike '%' || btrim(p_tekst) || '%'
       or u.id::text ilike btrim(p_tekst) || '%'
    order by u.created_at desc
    limit greatest(1, least(coalesce(p_limit, 30), 100))
  ) s;
$$;

-- Konto z projektami i linkami do podglądu (także linkami do cudzych projektów nie – tylko jego własne).
create or replace function public.admin_konto(p_konto uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id, 'email', u.email, 'nazwa', p.nazwa, 'utworzono', u.created_at, 'logowanie', u.last_sign_in_at,
    'zablokowane', z.konto is not null, 'powod', z.powod, 'zablokowane_od', z.od,
    'projekty', coalesce((
      select jsonb_agg(jsonb_build_object('id', pr.id, 'nazwa', pr.nazwa, 'zmieniono', pr.zmieniono) order by pr.zmieniono desc)
      from public.projekty pr where pr.owner_id = u.id), '[]'::jsonb),
    'linki', coalesce((
      select jsonb_agg(jsonb_build_object(
               'projekt', k.projekt, 'projekt_nazwa', pr.nazwa, 'kod', k.kod_linku, 'krotki', k.kod, 'utworzono', k.utworzono,
               'chroniony', ud.kod is not null, 'haslo', ud.haslo_skrot is not null, 'wazny_do', ud.wazny_do)
             order by k.utworzono desc)
      from public.krotkie_linki k
      left join public.projekty pr on pr.id = k.projekt
      left join public.udostepnienia ud on ud.owner_id = k.konto and ud.projekt_id = k.projekt and ud.kod = k.kod_linku
      where k.konto = u.id), '[]'::jsonb)
  )
  from auth.users u
  left join public.profile p on p.id = u.id
  left join public.konta_zablokowane z on z.konto = u.id
  where u.id = p_konto;
$$;

-- ---------- Blokada i odblokowanie ----------

create or replace function public.admin_zablokuj_konto(p_konto uuid, p_powod text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_klucze uuid[];
begin
  if not exists (select 1 from auth.users where id = p_konto) then raise exception 'Nie ma takiego konta.'; end if;
  if exists (select 1 from public.konta_zablokowane where konto = p_konto) then
    update public.konta_zablokowane set powod = left(btrim(coalesce(p_powod, '')), 2000) where konto = p_konto;
    return public.admin_konto(p_konto);
  end if;
  -- Aktywne klucze AI konta (także jednodniowe „Czat w Makietce” i połączenia z logowaniem).
  with o as (
    update public.dostepy_projektu d set odwolany = now()
     where d.owner_id = p_konto and d.odwolany is null and d.wazny_do > now()
    returning d.id
  ) select coalesce(array_agg(id), '{}') into v_klucze from o;
  insert into public.konta_zablokowane (konto, powod, odwolane_klucze)
  values (p_konto, left(btrim(coalesce(p_powod, '')), 2000), v_klucze);
  update auth.users set banned_until = 'infinity'::timestamptz where id = p_konto;
  delete from auth.sessions where user_id = p_konto;
  return public.admin_konto(p_konto);
end $$;

create or replace function public.admin_odblokuj_konto(p_konto uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_klucze uuid[];
begin
  delete from public.konta_zablokowane where konto = p_konto returning odwolane_klucze into v_klucze;
  if v_klucze is not null and cardinality(v_klucze) > 0 then
    update public.dostepy_projektu set odwolany = null where id = any(v_klucze) and owner_id = p_konto;
  end if;
  update auth.users set banned_until = null where id = p_konto;
  return public.admin_konto(p_konto);
end $$;

-- ---------- Linki do podglądu i projekty ----------

-- Wyłącza link: znika krótki kod i ochrona (pliki chronione kaskadowo). Zwraca folder obrazów stron linku
-- w magazynie („<konto>/<projekt>/<kod>”), który panel usuwa przez przekaźnik plików (także „<kod>.<sekret>”).
create or replace function public.admin_wylacz_link(p_projekt uuid, p_kod_linku text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_konto uuid;
begin
  select k.konto into v_konto from public.krotkie_linki k where k.projekt = p_projekt and k.kod_linku = p_kod_linku;
  if v_konto is null then
    select u.owner_id into v_konto from public.udostepnienia u where u.projekt_id = p_projekt and u.kod = p_kod_linku;
  end if;
  if v_konto is null then
    select pr.owner_id into v_konto from public.projekty pr where pr.id = p_projekt;
  end if;
  if v_konto is null then raise exception 'Nie ma takiego linku.'; end if;
  delete from public.krotkie_linki where projekt = p_projekt and kod_linku = p_kod_linku;
  delete from public.udostepnienia where projekt_id = p_projekt and kod = p_kod_linku;
  return jsonb_build_object('konto', v_konto, 'folder', v_konto::text || '/' || p_projekt::text || '/' || p_kod_linku);
end $$;

-- Usuwa projekt (linki i dostępy znikają jak przy usunięciu przez właściciela). Zwraca foldery plików projektu
-- („<właściciel>/<projekt>/”) w magazynie: obrazy projektu i obrazy stron jego linków – usuwa je panel.
create or replace function public.admin_usun_projekt(p_projekt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wlasciciel uuid;
  v_nazwa text;
begin
  select owner_id, nazwa into v_wlasciciel, v_nazwa from public.projekty where id = p_projekt;
  if v_wlasciciel is null then raise exception 'Nie ma takiego projektu.'; end if;
  delete from public.krotkie_linki where projekt = p_projekt;
  delete from public.projekty where id = p_projekt;
  return jsonb_build_object('wlasciciel', v_wlasciciel, 'nazwa', v_nazwa, 'folder', v_wlasciciel::text || '/' || p_projekt::text || '/');
end $$;

-- ---------- Dane usługodawcy (regulamin, polityka prywatności) ----------

create table if not exists public.dane_uslugodawcy (
  id         boolean primary key default true check (id),
  nazwa      text not null default '',
  adres      text not null default '',
  zmieniono  timestamptz not null default now()
);
insert into public.dane_uslugodawcy (id) values (true) on conflict (id) do nothing;
alter table public.dane_uslugodawcy enable row level security;
revoke all on table public.dane_uslugodawcy from public, anon, authenticated;

-- Publiczne: strony regulamin.html, terms.html, prywatnosc.html i privacy.html wstawiają je w tekst.
create or replace function public.uslugodawca()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select jsonb_build_object('nazwa', d.nazwa, 'adres', d.adres, 'zmieniono', d.zmieniono)
                     from public.dane_uslugodawcy d where d.id), jsonb_build_object('nazwa', '', 'adres', ''));
$$;
revoke all on function public.uslugodawca() from public;
grant execute on function public.uslugodawca() to anon, authenticated, service_role;

create or replace function public.admin_uslugodawca_ustaw(p_nazwa text, p_adres text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.dane_uslugodawcy set
    nazwa = left(btrim(coalesce(p_nazwa, '')), 200),
    adres = left(btrim(coalesce(p_adres, '')), 500),
    zmieniono = now()
  where id;
  return public.uslugodawca();
end $$;

-- Funkcje admin_* tylko dla panelu (rola service_role), jak w migracji 20261227210000.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'admin_konta_szukaj', 'admin_konto', 'admin_zablokuj_konto', 'admin_odblokuj_konto',
      'admin_wylacz_link', 'admin_usun_projekt', 'admin_uslugodawca_ustaw')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
