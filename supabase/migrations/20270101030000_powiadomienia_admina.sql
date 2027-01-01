-- Powiadomienia push panelu administratora (admin.makietka.app, repo serwera makietka/panel).
--
-- Panel nie ma konta w Makietce (wejście tylko przez Cloudflare Access, zapytania z kluczem serwisowym), więc
-- jego urządzenia i zdarzenia leżą w osobnych tabelach, bez związku z auth.users. Wszystkie funkcje tylko dla
-- service_role (jak reszta admin_*). Wysyła ta sama Funkcja Edge powiadomienia (te same klucze VAPID), w tym samym
-- przebiegu co powiadomienia kont (Cron Workera co minutę).
--
-- Rodzaje (przełączniki w panelu → Powiadomienia, osobno na każdym urządzeniu):
--   skrzynka – nowa wiadomość albo zgłoszenie z formularza w skrzynce kontakt@ (bez spamu),
--   serwer   – nieudana nocna kopia produkcji (zgłasza stack/backup.sh w repo serwera).
-- szczegoly: czy powiadomienie pokazuje nadawcę i temat (domyślnie nie – ekran blokady widzą inni).

create table if not exists public.admin_push_urzadzenia (
  id          uuid primary key default gen_random_uuid(),
  endpoint    text not null unique check (char_length(endpoint) between 20 and 1000),
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_-]{16,32}$'),
  nazwa       text check (char_length(nazwa) <= 60),
  rodzaje     text[] not null default '{skrzynka,serwer}' check (rodzaje <@ array['skrzynka', 'serwer']::text[]),
  szczegoly   boolean not null default false,
  utworzono   timestamptz not null default now(),
  zmieniono   timestamptz not null default now(),
  ostatnio_ok timestamptz,
  bledy       integer not null default 0
);
alter table public.admin_push_urzadzenia enable row level security;

create table if not exists public.admin_push_kolejka (
  id          bigint generated always as identity primary key,
  zdarzenie   text not null check (zdarzenie ~ '^[a-z_]{2,30}$'),
  rodzaj      text not null check (rodzaj in ('skrzynka', 'serwer', 'test')),
  dane        jsonb not null default '{}' check (pg_column_size(dane) <= 2000),
  utworzono   timestamptz not null default now(),
  pobrano     timestamptz,
  proby       integer not null default 0,
  wyslano     timestamptz,
  dostarczono integer not null default 0,
  nieudane    integer not null default 0,
  blad        text check (char_length(blad) <= 200)
);
create index if not exists admin_push_kolejka_czeka on public.admin_push_kolejka (id) where wyslano is null;
alter table public.admin_push_kolejka enable row level security;

revoke all on table public.admin_push_urzadzenia, public.admin_push_kolejka from public, anon, authenticated;

-- ---------- Zdarzenia ----------

-- Zdarzenie dla panelu – tylko gdy jakieś urządzenie chce tego rodzaju (test: tylko podane urządzenie).
create or replace function public.admin_push_zdarzenie(p_zdarzenie text, p_dane jsonb default '{}')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rodzaj text := case
    when p_zdarzenie = 'poczta' then 'skrzynka'
    when p_zdarzenie = 'test' then 'test'
    else 'serwer' end;
  v_id bigint;
begin
  if v_rodzaj = 'test' then
    if not exists (select 1 from public.admin_push_urzadzenia d where d.endpoint = p_dane->>'endpoint') then return null; end if;
  elsif not exists (select 1 from public.admin_push_urzadzenia d where v_rodzaj = any (d.rodzaje)) then
    return null;
  end if;
  insert into public.admin_push_kolejka (zdarzenie, rodzaj, dane)
    values (p_zdarzenie, v_rodzaj, coalesce(p_dane, '{}'))
    returning id into v_id;
  return v_id;
end;
$$;

-- Nowa wiadomość przychodząca (poczta przychodząca i formularz kontaktowy) → panel. Spam pomijany.
create or replace function public._admin_push_poczta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_watek record;
begin
  if new.kierunek <> 'przychodzaca' or new.spam then return null; end if;
  select t.folder, t.zgloszenie into v_watek from public.poczta_watki t where t.id = new.watek;
  if v_watek.folder in ('spam', 'kosz') then return null; end if;
  perform public.admin_push_zdarzenie('poczta', jsonb_build_object(
    'watek', new.watek,
    'od', left(coalesce(nullif(trim(new.od_nazwa), ''), new.od_email, ''), 60),
    'temat', left(coalesce(new.temat, ''), 80),
    'zgloszenie', v_watek.zgloszenie is not null));
  return null;
exception when others then
  -- powiadomienie nigdy nie blokuje przyjęcia poczty
  raise warning '_admin_push_poczta: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists admin_push_poczta on public.poczta_wiadomosci;
create trigger admin_push_poczta after insert on public.poczta_wiadomosci
  for each row execute function public._admin_push_poczta();

-- ---------- Panel: urządzenia ----------

create or replace function public.admin_push_zapisz_urzadzenie(p_endpoint text, p_p256dh text, p_auth text,
  p_rodzaje text[] default null, p_szczegoly boolean default false, p_nazwa text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rodzaje text[] := coalesce(p_rodzaje, '{skrzynka,serwer}');
begin
  if not public.push_adres_dozwolony(p_endpoint) then
    raise exception 'Ta przeglądarka podała nieznaną usługę powiadomień';
  end if;
  if not v_rodzaje <@ array['skrzynka', 'serwer']::text[] then raise exception 'Nieznany rodzaj powiadomień'; end if;
  insert into public.admin_push_urzadzenia (endpoint, p256dh, auth, rodzaje, szczegoly, nazwa, zmieniono)
    values (p_endpoint, p_p256dh, p_auth, v_rodzaje, coalesce(p_szczegoly, false), left(nullif(trim(p_nazwa), ''), 60), clock_timestamp())
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, rodzaje = excluded.rodzaje,
    szczegoly = excluded.szczegoly, nazwa = coalesce(excluded.nazwa, public.admin_push_urzadzenia.nazwa),
    zmieniono = clock_timestamp(), bledy = 0;
  -- najwyżej 10 urządzeń: najstarsze odpadają
  delete from public.admin_push_urzadzenia where id in (
    select id from public.admin_push_urzadzenia order by zmieniono desc offset 10);
  return public.admin_push_urzadzenie(p_endpoint);
end;
$$;

create or replace function public.admin_push_usun_urzadzenie(p_endpoint text default null, p_id uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.admin_push_urzadzenia where endpoint = p_endpoint or id = p_id;
$$;

-- { wlaczone, rodzaje, szczegoly } tego urządzenia i lista wszystkich urządzeń panelu (bez adresów i kluczy).
create or replace function public.admin_push_urzadzenie(p_endpoint text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
      (select jsonb_build_object('wlaczone', true, 'rodzaje', to_jsonb(d.rodzaje), 'szczegoly', d.szczegoly)
         from public.admin_push_urzadzenia d where d.endpoint = p_endpoint),
      jsonb_build_object('wlaczone', false, 'rodzaje', '[]'::jsonb, 'szczegoly', false))
    || jsonb_build_object('urzadzenia', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'nazwa', d.nazwa, 'rodzaje', to_jsonb(d.rodzaje),
               'ostatnio_ok', d.ostatnio_ok, 'utworzono', d.utworzono, 'to', d.endpoint = p_endpoint) order by d.utworzono)
        from public.admin_push_urzadzenia d), '[]'::jsonb))
$$;

-- Próbne powiadomienie na to urządzenie (panel zaraz prosi funkcję o przebieg kolejki).
create or replace function public.admin_push_test(p_endpoint text)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select public.admin_push_zdarzenie('test', jsonb_build_object('endpoint', p_endpoint));
$$;

-- ---------- Wysyłka (Funkcja Edge powiadomienia) ----------

create or replace function public.admin_push_kolejka_pobierz(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wynik jsonb;
begin
  delete from public.admin_push_kolejka where utworzono < now() - interval '14 days';
  with wziete as (
    update public.admin_push_kolejka k set pobrano = now(), proby = k.proby + 1
     where k.id in (
       select id from public.admin_push_kolejka
        where wyslano is null and proby < 5 and utworzono > now() - interval '1 day'
          and (pobrano is null or pobrano < now() - interval '2 minutes')
        order by id limit greatest(1, least(coalesce(p_limit, 50), 200))
        for update skip locked)
    returning k.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', w.id, 'zdarzenie', w.zdarzenie, 'rodzaj', w.rodzaj, 'dane', w.dane - 'endpoint', 'utworzono', w.utworzono,
           'urzadzenia', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh,
                                                                        'auth', d.auth, 'szczegoly', d.szczegoly))
                                     from public.admin_push_urzadzenia d
                                    where case when w.rodzaj = 'test' then d.endpoint = w.dane->>'endpoint'
                                               else w.rodzaj = any (d.rodzaje) end), '[]'::jsonb)
         ) order by w.id), '[]'::jsonb)
    into v_wynik from wziete w;
  return v_wynik;
end;
$$;

create or replace function public.admin_push_kolejka_wynik(p_id bigint, p_urzadzenia jsonb, p_blad text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  u jsonb;
begin
  for u in select * from jsonb_array_elements(coalesce(p_urzadzenia, '[]'::jsonb)) loop
    if (u->>'zniklo')::boolean then
      delete from public.admin_push_urzadzenia where id = (u->>'id')::uuid;
    elsif (u->>'ok')::boolean then
      update public.admin_push_urzadzenia set ostatnio_ok = now(), bledy = 0 where id = (u->>'id')::uuid;
    else
      update public.admin_push_urzadzenia set bledy = bledy + 1 where id = (u->>'id')::uuid;
      delete from public.admin_push_urzadzenia where id = (u->>'id')::uuid and bledy >= 5;
    end if;
  end loop;
  update public.admin_push_kolejka set wyslano = now(),
    dostarczono = (select count(*) from jsonb_array_elements(coalesce(p_urzadzenia, '[]'::jsonb)) x where (x->>'ok')::boolean),
    nieudane = (select count(*) from jsonb_array_elements(coalesce(p_urzadzenia, '[]'::jsonb)) x where not coalesce((x->>'ok')::boolean, false)),
    blad = left(p_blad, 200)
   where id = p_id;
end;
$$;

-- ---------- Uprawnienia: tylko service_role ----------
do $$
declare f text;
begin
  foreach f in array array[
    'admin_push_zdarzenie(text,jsonb)', '_admin_push_poczta()',
    'admin_push_zapisz_urzadzenie(text,text,text,text[],boolean,text)', 'admin_push_usun_urzadzenie(text,uuid)',
    'admin_push_urzadzenie(text)', 'admin_push_test(text)',
    'admin_push_kolejka_pobierz(integer)', 'admin_push_kolejka_wynik(bigint,jsonb,text)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.admin_push_urzadzenia, public.admin_push_kolejka to service_role;
  end if;
end $$;
