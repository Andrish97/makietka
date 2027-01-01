-- Przywitania i podpisy skrzynki panelu administratora jako listy do wyboru przy pisaniu (Andrzej 1.01.2027:
-- „podpisy i przywitania mają być jako lista do wyboru albo bez, w samej skrzynce przy tworzeniu wiadomości”).
-- Zastępuje pojedyncze pole poczta_ustawienia.podpis (kolumna zostaje dla zgodności, panel jej już nie edytuje).
-- Tylko service_role, jak reszta admin_*.

create table if not exists public.poczta_szablony (
  id         uuid primary key default gen_random_uuid(),
  rodzaj     text not null check (rodzaj in ('przywitanie', 'podpis')),
  tresc      text not null check (char_length(btrim(tresc)) between 1 and 2000),
  kolejnosc  integer not null default 0,
  utworzono  timestamptz not null default now(),
  zmieniono  timestamptz not null default now()
);
alter table public.poczta_szablony enable row level security;
create index if not exists poczta_szablony_rodzaj on public.poczta_szablony (rodzaj, kolejnosc);

-- Start: dotychczasowy podpis jako pierwszy podpis i dwa typowe przywitania.
insert into public.poczta_szablony (rodzaj, tresc, kolejnosc)
select 'podpis', u.podpis, 0 from public.poczta_ustawienia u
 where u.id = 1 and btrim(coalesce(u.podpis, '')) <> '' and not exists (select 1 from public.poczta_szablony where rodzaj = 'podpis');
insert into public.poczta_szablony (rodzaj, tresc, kolejnosc)
select 'przywitanie', x.t, x.k from (values ('Dzień dobry,', 0), ('Cześć,', 1)) as x(t, k)
 where not exists (select 1 from public.poczta_szablony where rodzaj = 'przywitanie');

create or replace function public.admin_poczta_szablony()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'rodzaj', s.rodzaj, 'tresc', s.tresc) order by s.rodzaj, s.kolejnosc, s.utworzono), '[]'::jsonb)
    from public.poczta_szablony s;
$$;

-- Zapis całej listy jednego rodzaju naraz (okno „Edytuj listę” w skrzynce): p_lista = ["tekst", ...] w kolejności.
create or replace function public.admin_poczta_szablony_zapisz(p_rodzaj text, p_lista jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_rodzaj not in ('przywitanie', 'podpis') then raise exception 'zly_rodzaj' using errcode = '22023'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 30 then raise exception 'zla_lista' using errcode = '22023'; end if;
  delete from public.poczta_szablony where rodzaj = p_rodzaj;
  insert into public.poczta_szablony (rodzaj, tresc, kolejnosc)
  select p_rodzaj, left(btrim(e.t), 2000), e.k - 1
    from jsonb_array_elements_text(p_lista) with ordinality as e(t, k)
   where btrim(e.t) <> '';
  return public.admin_poczta_szablony();
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_poczta_szablony()', 'admin_poczta_szablony_zapisz(text,jsonb)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
end $$;
