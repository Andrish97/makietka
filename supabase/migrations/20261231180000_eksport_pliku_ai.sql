-- Silnik eksportów, krok 4: łącznik AI zleca plik w każdym formacie ze spisu okna „Eksport”, który da się zrobić
-- bez okna (js/eksport-plik.js: IDML, Scribus, Word z układem, SVG stron, Word z tekstem, EPUB, obrazy stron,
-- specyfikacja dla drukarni). Nowy rodzaj zlecenia 'plik' z ustawienia.format; robi go otwarta aplikacja
-- (js/app/eksport-ai.js), serwer (serwer_przyjmij_eksporty) nadal bierze tylko PDF i PNG.
-- Powrót: nowa migracja z poprzednią listą rodzajów (po usunięciu zleceń 'plik') i poprzednim ciałem funkcji.

alter table public.zlecenia_eksportu drop constraint if exists zlecenia_eksportu_rodzaj_check;
alter table public.zlecenia_eksportu add constraint zlecenia_eksportu_rodzaj_check
  check (rodzaj in ('pdf', 'png', 'plik', 'link', 'obraz', 'kadry', 'dymki', 'biblioteka'));

create or replace function public.ai_zlec_eksport_bez_zakresu(p_klucz text, p_rodzaj text, p_ustawienia jsonb default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb := public.ai_sprawdz_klucz(p_klucz, false);
  v_konto uuid;
  v_z public.zlecenia_eksportu;
begin
  if d ? 'blad' then return d; end if;
  v_konto := (d->>'owner_id')::uuid;
  if coalesce(p_rodzaj, '') not in ('pdf', 'png', 'plik') then
    return jsonb_build_object('blad', 'Rodzaj pliku: pdf, png albo plik.');
  end if;
  if p_ustawienia is not null and jsonb_typeof(p_ustawienia) <> 'object' then
    return jsonb_build_object('blad', 'Ustawienia eksportu to obiekt JSON.');
  end if;
  if p_rodzaj = 'plik' and coalesce(p_ustawienia->>'format', '') not in
      ('idml', 'scribus', 'docx-uklad', 'svg-strony', 'tekst-docx', 'tekst-epub', 'obrazy-stron', 'specyfikacja') then
    return jsonb_build_object('blad', 'Nieznany format pliku.');
  end if;
  if pg_column_size(coalesce(p_ustawienia, '{}'::jsonb)) > 4000 then
    return jsonb_build_object('blad', 'Za długie ustawienia eksportu.');
  end if;
  if (select count(*) from public.zlecenia_eksportu z where z.wlasciciel = v_konto and z.stan in ('czeka', 'w_toku') and z.wygasa > now()) >= 5 then
    return jsonb_build_object('blad', 'W kolejce czeka już 5 eksportów – poczekaj, aż aplikacja je zrobi (narzędzie stan_eksportu).');
  end if;
  if (select count(*) from public.zlecenia_eksportu z where z.wlasciciel = v_konto and z.rodzaj in ('pdf', 'png', 'plik') and z.utworzono > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('blad', 'Za dużo eksportów w ciągu godziny – spróbuj później.');
  end if;
  insert into public.zlecenia_eksportu (wlasciciel, projekt_id, rodzaj, ustawienia, podpis)
    values (v_konto, (d->>'projekt_id')::uuid, p_rodzaj, coalesce(p_ustawienia, '{}'::jsonb), left(coalesce(nullif(btrim(d->>'opis'), ''), 'AI'), 120))
    returning * into v_z;
  return public._eksport_json(v_z);
end;
$$;
revoke all on function public.ai_zlec_eksport_bez_zakresu(text, text, jsonb) from public, anon, authenticated;
