-- Deactivating accounts (design docs/superpowers/specs/2026-12-16-admin-usuarios-design.md).
-- A deactivated account carries Supabase's own ban (auth.users.banned_until): it can't sign in or
-- renew a session, and every write below also checks is_active(), so a token still held is refused.

-- 1. Active = not banned now. A missing account is not active. Whether *another* account is active
-- is for admins only (null for anyone else): a deactivation is never shown to the public.
create function public.is_active(uid uuid default auth.uid()) returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is not null and uid is distinct from auth.uid() and not public.is_admin() then null
    else coalesce((select u.banned_until is null or u.banned_until <= now()
                     from auth.users u where u.id = uid), false)
  end
$$;
revoke execute on function public.is_active(uuid) from public, anon;
grant execute on function public.is_active(uuid) to authenticated;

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

-- 4. What admins did to accounts. Kept when an account is later deleted (target set null, name kept).
create table public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  actor uuid references public.profiles on delete set null,
  target uuid references public.profiles on delete set null,
  target_name text,
  action text not null check (action in ('promote', 'demote', 'deactivate', 'reactivate')),
  reason text check (reason is null or char_length(reason) <= 500),
  at timestamptz not null default now()
);
alter table public.admin_actions enable row level security;
revoke all on public.admin_actions from anon, authenticated;
grant select on public.admin_actions to authenticated;
create policy admin_actions_admin_select on public.admin_actions
  for select to authenticated using (public.is_admin());

create function public.is_owner() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_owner) and public.is_active()
$$;

-- The checks every role or state change shares. Raises; returns the target's display name.
create function public.check_account_action(uid uuid, touches_admin_rights boolean) returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  t public.profiles;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
  -- One at a time, so the last-admin check below can't race another admin's change.
  perform pg_advisory_xact_lock(hashtext('admin_roles'));
  select * into t from public.profiles where id = uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if t.is_owner then
    raise exception 'owner' using errcode = 'P0001';
  end if;
  if uid = auth.uid() then
    raise exception 'self' using errcode = 'P0001';
  end if;
  if t.role = 'admin' and touches_admin_rights then
    if not public.is_owner() then
      raise exception 'not_owner' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.profiles p
                    where p.role = 'admin' and p.id <> uid and public.is_active(p.id)) then
      raise exception 'last_admin' using errcode = 'P0001';
    end if;
  end if;
  return t.display_name;
end
$$;
revoke execute on function public.check_account_action(uuid, boolean) from public, anon, authenticated;

-- 5. Deactivate (ban, end sessions) or reactivate an account.
create function public.set_active(uid uuid, active boolean, reason text default null) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  name text;
  why text := nullif(btrim(coalesce(set_active.reason, '')), '');
begin
  -- Both ways touch admin rights: only the owner deactivates or reactivates an admin.
  name := public.check_account_action(uid, true);
  if set_active.active then
    update auth.users set banned_until = null where id = uid;
  else
    update auth.users set banned_until = now() + interval '100 years' where id = uid;
    delete from auth.refresh_tokens where user_id = uid::text;
    delete from auth.sessions where user_id = uid;
  end if;
  insert into public.admin_actions (actor, target, target_name, action, reason)
    values (auth.uid(), uid, name, case when set_active.active then 'reactivate' else 'deactivate' end, why);
end
$$;
revoke execute on function public.set_active(uuid, boolean, text) from public, anon;
grant execute on function public.set_active(uuid, boolean, text) to authenticated;

-- 6. Roles: promotion open to every admin; demotion only by the owner, never of the owner or oneself.
create or replace function public.set_role(uid uuid, role text) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  name text;
  current text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
  if set_role.role not in ('user', 'admin') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;
  select p.role into current from public.profiles p where p.id = uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if current = set_role.role then
    return;
  end if;
  name := public.check_account_action(uid, set_role.role = 'user');
  update public.profiles p set role = set_role.role where p.id = uid;
  insert into public.admin_actions (actor, target, target_name, action)
    values (auth.uid(), uid, name, case when set_role.role = 'admin' then 'promote' else 'demote' end);
end
$$;

-- 7. The Usuarios tab: accounts with their state and last action. No email leaves the database.
create function public.admin_users(q text default '')
returns table (id uuid, display_name text, role text, points integer, is_owner boolean, active boolean,
               last_action text, last_actor text, last_at timestamptz, last_reason text)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  term text := btrim(coalesce(q, ''));
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
  return query
    select p.id, p.display_name, p.role, p.points, p.is_owner, public.is_active(p.id),
           la.action, actor.display_name, la.at, la.reason
      from public.profiles p
      left join lateral (select a.action, a.actor, a.at, a.reason from public.admin_actions a
                          where a.target = p.id order by a.at desc limit 1) la on true
      left join public.profiles actor on actor.id = la.actor
     where term = '' or p.display_name ilike '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%'
     order by p.display_name nulls last
     limit case when term = '' then 200 else 25 end;
end
$$;
revoke execute on function public.admin_users(text) from public, anon;
grant execute on function public.admin_users(text) to authenticated;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;
