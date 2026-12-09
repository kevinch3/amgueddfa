-- Year bounds in one place (#257): the contact box accepted editions from 1865, while
-- contributions accept 1850 (collections outside Patagonia start earlier). Same floor now.
alter table public.mensajes drop constraint if exists mensajes_year_check;
alter table public.mensajes add constraint mensajes_year_check check (year between 1850 and 2100);

create or replace function public.enviar_mensaje(
  nombre text,
  texto text,
  contacto text default '',
  pagina text default '',
  lang text default 'es',
  coleccion text default null,
  year integer default null,
  web text default ''
) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  n text := btrim(coalesce(nombre, ''));
  x text := btrim(coalesce(texto, ''));
  c text := btrim(coalesce(contacto, ''));
  p text := left(btrim(coalesce(pagina, '')), 300);
  l text := case when coalesce(lang, '') ~ '^[a-z]{2}$' then lang else 'es' end;
  col text := nullif(btrim(coalesce(coleccion, '')), '');
begin
  if btrim(coalesce(web, '')) <> '' then
    return;
  end if;
  if char_length(n) not between 2 and 80 or char_length(x) not between 10 and 5000
     or char_length(c) > 200 then
    raise exception 'invalid' using errcode = 'P0001';
  end if;
  -- An edition is the pair; anything else is dropped rather than refused.
  if col is null or year is null or year not between 1850 and 2100
     or not exists (select 1 from public.colecciones k where k.id = col) then
    col := null;
    year := null;
  end if;
  if (select count(*) from public.mensajes m where m.created_at > now() - interval '1 day') >= 200 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  insert into public.mensajes (nombre, contacto, texto, coleccion, year, pagina, lang)
  values (n, c, x, col, year, p, l);
end
$$;
