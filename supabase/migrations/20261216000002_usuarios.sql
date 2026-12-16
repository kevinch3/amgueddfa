-- Deactivating accounts (design docs/superpowers/specs/2026-12-16-admin-usuarios-design.md).
-- A deactivated account carries Supabase's own ban (auth.users.banned_until): it can't sign in or
-- renew a session, and every write below also checks is_active(), so a token still held is refused.

-- 1. Active = not banned now. A missing account is not active.
create function public.is_active(uid uuid default auth.uid()) returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce((select u.banned_until is null or u.banned_until <= now()
                     from auth.users u where u.id = uid), false)
$$;
revoke execute on function public.is_active(uuid) from public;
grant execute on function public.is_active(uuid) to anon, authenticated;

-- 2. A deactivated admin is no admin: every admin function and admin storage policy goes through this.
create or replace function public.is_admin() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
     and public.is_active()
$$;

-- 3. The user's own writes.
drop policy contributions_insert_own_pending on public.contributions;
create policy contributions_insert_own_pending on public.contributions
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and public.is_active());

drop policy uploads_insert_own_folder on storage.objects;
create policy uploads_insert_own_folder on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.uploads_last_day(auth.uid()) < 30
    and public.is_active()
  );

drop policy uploads_delete_own on storage.objects;
create policy uploads_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());

-- set_display_name and set_profile_place write the caller's own profile row; enviar_mensaje inserts a
-- message. Checked here, on the tables, so those functions keep their single definition.
create function public.refuse_inactive_own_profile() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if new.id = auth.uid() and not public.is_active(new.id) then
    raise exception 'inactive' using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger profiles_refuse_inactive_own
  before update on public.profiles
  for each row execute function public.refuse_inactive_own_profile();

-- The contact form stays open to visitors (anon); only a signed-in deactivated account is refused.
create function public.refuse_inactive_sender() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_active() then
    raise exception 'inactive' using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger mensajes_refuse_inactive
  before insert on public.mensajes
  for each row execute function public.refuse_inactive_sender();
