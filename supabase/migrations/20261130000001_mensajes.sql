-- Messages to the archive from people without an account (/contacto/ and the box on
-- each edition page). Most people who hold the memories will tell, not register: the
-- message lands here and an admin loads what it says, credited to its sender.
-- Private: only admins read it. Nothing here is ever published as is.

create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 2 and 80),
  -- How to answer them (an email, a phone, "soy la prima de…"). Optional.
  contacto text not null default '' check (char_length(contacto) <= 200),
  texto text not null check (char_length(texto) between 10 and 5000),
  -- The edition page it was sent from, when there was one. enviar_mensaje only keeps a
  -- collection that exists; no foreign key, so docs/renombre-rollback.sql still applies.
  coleccion text check (coleccion ~ '^[a-z][a-z0-9-]*$'),
  year integer check (year between 1865 and 2100),
  pagina text not null default '' check (char_length(pagina) <= 300),
  lang text not null default 'es' check (lang ~ '^[a-z]{2}$'),
  estado text not null default 'nuevo' check (estado in ('nuevo', 'hecho'))
);
create index mensajes_created_at on public.mensajes (created_at desc);

alter table public.mensajes enable row level security;
revoke all on public.mensajes from public, anon, authenticated;
grant select on public.mensajes to authenticated;
grant update (estado) on public.mensajes to authenticated;
create policy "mensajes: admins read" on public.mensajes
  for select to authenticated using (public.is_admin());
create policy "mensajes: admins mark" on public.mensajes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- The only way in. Anyone may call it; it never returns a row.
--   web: a field people never see. A robot that fills it gets a quiet "ok" and nothing is kept.
--   At most 200 messages a day in total: a flood stops there instead of filling the table.
create function public.enviar_mensaje(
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
  if col is null or year is null or year not between 1865 and 2100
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

revoke execute on function public.enviar_mensaje(text, text, text, text, text, text, integer, text) from public;
grant execute on function public.enviar_mensaje(text, text, text, text, text, text, integer, text) to anon, authenticated;
