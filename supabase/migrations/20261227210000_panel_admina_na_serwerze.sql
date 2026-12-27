-- Panel administratora przechodzi na admin.makietka.app (serwer, Cloudflare Access z logowaniem GitHub).
-- Serwer woła bazę kluczem serwisowym, więc uprawnienia administratora ma tylko rola service_role.
-- Funkcje admin_* znikają z publicznego API (anon, authenticated), konta przestają być administratorami.
create or replace function public.czy_administrator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.role(), '') = 'service_role';
$$;
revoke all on function public.czy_administrator() from public;
grant execute on function public.czy_administrator() to anon, authenticated, service_role;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'admin\_%' or p.proname = 'rozmiary_tabel')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

delete from public.administratorzy;
