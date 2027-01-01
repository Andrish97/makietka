-- Rysowanie komiksu w tle (Batch API Gemini): lista zleceń konta na serwerze, zapisywana zaraz po wysłaniu paczki,
-- niezależna od zapisu projektu i „Cofnij” (Andrzej 1.01.2027: „obrazek się nie straci?”). Obrazy nadal odbiera
-- otwarta aplikacja – klucz Gemini zostaje w przeglądarce: NIE trafia do tej tabeli ani do funkcji (dane z kluczem
-- w rodzaju „AIza…” są odrzucane). Każdy widzi i zmienia tylko swoje zlecenia; zlecenie znika po odebraniu obrazów,
-- a stare (ponad 14 dni – Google i tak kasuje wyniki) sprząta się przy odczycie listy.
-- Powrót: drop function public.w_tle_dodaj(uuid, text, text, jsonb), public.w_tle_lista(uuid),
-- public.w_tle_zmien(text, jsonb), public.w_tle_usun(text), public._w_tle_dane_ok(jsonb); drop table public.zlecenia_w_tle;
-- Sprawdzone 1.01.2027 na PostgreSQL 16 (atrapa auth): tylko właściciel widzi/zmienia, dane z kluczem odrzucone, powrót działa.

create table if not exists public.zlecenia_w_tle (
  id          uuid primary key default gen_random_uuid(),
  wlasciciel  uuid not null references auth.users (id) on delete cascade,
  projekt_id  uuid not null references public.projekty (id) on delete cascade,
  nazwa       text not null check (nazwa ~ '^batches/[A-Za-z0-9_.-]{1,200}$'),
  model       text not null check (char_length(model) between 1 and 80),
  dane        jsonb not null,
  utworzono   timestamptz not null default now(),
  zmieniono   timestamptz not null default now(),
  unique (wlasciciel, nazwa)
);
create index if not exists zlecenia_w_tle_projekt on public.zlecenia_w_tle (wlasciciel, projekt_id);
alter table public.zlecenia_w_tle enable row level security;
revoke all on table public.zlecenia_w_tle from public, anon, authenticated;
-- tylko przez funkcje niżej (security definer, zawsze z auth.uid())

create or replace function public._w_tle_dane_ok(p_dane jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_dane is not null and jsonb_typeof(p_dane) = 'object' and pg_column_size(p_dane) <= 300000
    and p_dane::text !~ 'AIza[0-9A-Za-z_-]{20,}';
$$;

create or replace function public.w_tle_dodaj(p_projekt uuid, p_nazwa text, p_model text, p_dane jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_konto uuid := auth.uid();
begin
  if v_konto is null then raise exception 'Zaloguj się.'; end if;
  if coalesce(public.rola_w_projekcie(p_projekt), '') not in ('wlasciciel', 'edycja') then raise exception 'Brak dostępu do projektu.'; end if;
  if not public._w_tle_dane_ok(p_dane) then raise exception 'Nieprawidłowe dane zlecenia.'; end if;
  if (select count(*) from public.zlecenia_w_tle z where z.wlasciciel = v_konto) >= 500 then raise exception 'Za dużo czekających zleceń.'; end if;
  insert into public.zlecenia_w_tle (wlasciciel, projekt_id, nazwa, model, dane)
    values (v_konto, p_projekt, p_nazwa, p_model, p_dane)
    on conflict (wlasciciel, nazwa) do update set dane = excluded.dane, zmieniono = now();
  return true;
end;
$$;

create or replace function public.w_tle_lista(p_projekt uuid)
returns setof jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_konto uuid := auth.uid();
begin
  if v_konto is null then return; end if;
  delete from public.zlecenia_w_tle z where z.wlasciciel = v_konto and z.utworzono < now() - interval '14 days';
  return query select jsonb_build_object('nazwa', z.nazwa, 'model', z.model, 'dane', z.dane, 'utworzono', z.utworzono)
    from public.zlecenia_w_tle z where z.wlasciciel = v_konto and z.projekt_id = p_projekt order by z.utworzono;
end;
$$;

create or replace function public.w_tle_zmien(p_nazwa text, p_dane jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public._w_tle_dane_ok(p_dane) then raise exception 'Nieprawidłowe dane zlecenia.'; end if;
  update public.zlecenia_w_tle z set dane = p_dane, zmieniono = now() where z.wlasciciel = auth.uid() and z.nazwa = p_nazwa;
  return found;
end;
$$;

create or replace function public.w_tle_usun(p_nazwa text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.zlecenia_w_tle z where z.wlasciciel = auth.uid() and z.nazwa = p_nazwa;
  return found;
end;
$$;

revoke all on function public._w_tle_dane_ok(jsonb) from public, anon, authenticated;
revoke all on function public.w_tle_dodaj(uuid, text, text, jsonb), public.w_tle_lista(uuid), public.w_tle_zmien(text, jsonb), public.w_tle_usun(text) from public, anon;
grant execute on function public.w_tle_dodaj(uuid, text, text, jsonb), public.w_tle_lista(uuid), public.w_tle_zmien(text, jsonb), public.w_tle_usun(text) to authenticated;
