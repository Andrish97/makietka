-- Przerwa techniczna: administrator (panel admin.makietka.app, rola service_role) włącza ją z przewidywanym końcem
-- i opcjonalnym komunikatem, np. na czas przenosin danych. W tym czasie konto jest tylko do odczytu:
-- aplikacja pokazuje pasek z komunikatem i nie wysyła zmian (zostają na urządzeniu i idą na konto po przerwie),
-- a baza odrzuca zapisy treści użytkowników (projekty, strony, linki, współpraca, komentarze, obrazy od AI)
-- z kont i z łącznika AI. Logowanie, odczyt i zadania serwera (service_role, cron) działają dalej.
-- Pliki blokuje przekaźnik api.makietka.app (cloudflare/api-worker.js) na podstawie stan_przerwy().

create table if not exists public.przerwa_techniczna (
  id        boolean primary key default true check (id),
  wlaczona  boolean not null default false,
  od        timestamptz,
  koniec    timestamptz,
  tresc     text not null default '',
  zmieniono timestamptz not null default now()
);
insert into public.przerwa_techniczna (id) values (true) on conflict (id) do nothing;
alter table public.przerwa_techniczna enable row level security;
revoke all on table public.przerwa_techniczna from public, anon, authenticated;

create or replace function public.trwa_przerwa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.wlaczona from public.przerwa_techniczna p where p.id), false);
$$;
revoke all on function public.trwa_przerwa() from public;
grant execute on function public.trwa_przerwa() to anon, authenticated, service_role;

-- Stan dla aplikacji (także przed zalogowaniem) i dla przekaźnika plików.
create or replace function public.stan_przerwy()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object('wlaczona', p.wlaczona, 'od', p.od, 'koniec', p.koniec, 'tresc', p.tresc, 'teraz', now())
    from public.przerwa_techniczna p where p.id
  ), jsonb_build_object('wlaczona', false, 'teraz', now()));
$$;
revoke all on function public.stan_przerwy() from public;
grant execute on function public.stan_przerwy() to anon, authenticated, service_role;

-- Włączenie, zmiana czasu albo komunikatu (p_wlaczona = true) i zakończenie (false). Tylko panel administratora.
create or replace function public.admin_przerwa_ustaw(p_wlaczona boolean, p_koniec timestamptz default null, p_tresc text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_wlaczona and p_koniec is not null and p_koniec <= now() then
    raise exception 'Przewidywany koniec przerwy musi być w przyszłości.';
  end if;
  update public.przerwa_techniczna p set
    wlaczona = coalesce(p_wlaczona, false),
    od = case when not coalesce(p_wlaczona, false) then null when p.wlaczona then p.od else now() end,
    koniec = case when coalesce(p_wlaczona, false) then p_koniec end,
    tresc = case when coalesce(p_wlaczona, false) then left(btrim(coalesce(p_tresc, '')), 500) else '' end,
    zmieniono = now()
  where p.id;
  return public.stan_przerwy();
end $$;
revoke all on function public.admin_przerwa_ustaw(boolean, timestamptz, text) from public, anon, authenticated;
grant execute on function public.admin_przerwa_ustaw(boolean, timestamptz, text) to service_role;

-- Blokada zapisu: rola z tokenu (anon – łącznik AI i goście, authenticated – konta). Funkcje security definer
-- (zapisz_projekt, ai_zapisz…) nie omijają jej, bo auth.role() to rola wywołującego, nie właściciela funkcji.
create or replace function public.blokada_przerwy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Liczniki przy odczycie (użycie klucza AI, nieudane hasła linku, wysłany mail zaproszenia) nie są treścią:
  -- zmiana tylko tych kolumn przechodzi, żeby łącznik AI i linki z hasłem dalej działały w trybie odczytu.
  liczniki constant text[] := array['nieudane', 'blokada_do', 'ostatnie_uzycie', 'okno_od', 'okno_ile', 'mail_wyslany'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - liczniki) = (to_jsonb(old) - liczniki) then return new; end if;
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and public.trwa_przerwa() then
    raise exception using errcode = 'MKP01',
      message = 'przerwa_techniczna: Trwa przerwa techniczna – zapis na koncie jest chwilowo wstrzymany.';
  end if;
  return coalesce(new, old);
end $$;
revoke all on function public.blokada_przerwy() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'projekty', 'projekty_strony', 'udostepnienia', 'udostepnienia_pliki', 'dostepy_projektu',
    'obrazy_ai', 'obrazy_ai_czesci', 'wspolpracownicy', 'zaproszenia', 'komentarze', 'krotkie_linki', 'sejf_kluczy_ai'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists przerwa_techniczna on public.%I', t);
      execute format('create trigger przerwa_techniczna before insert or update or delete on public.%I for each row execute function public.blokada_przerwy()', t);
    end if;
  end loop;
end $$;
