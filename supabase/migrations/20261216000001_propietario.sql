-- One owner account that no admin can demote, not even itself (maintainer's decision, 2026-12-16).
-- Only migrations set the flag: profiles take no direct writes, and no function changes it.

alter table public.profiles add column is_owner boolean not null default false;
create unique index profiles_one_owner on public.profiles (is_owner) where is_owner;

-- The maintainer's admin account (its id is already public in .claude/skills/app-data-update/db.py).
update public.profiles set is_owner = true where id = '347c144e-6c6e-4d6a-9bf9-14505a624a9d';

create or replace function public.set_role(uid uuid, role text) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
  if set_role.role not in ('user', 'admin') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;
  if set_role.role <> 'admin' and exists (select 1 from public.profiles p where p.id = set_role.uid and p.is_owner) then
    raise exception 'owner' using errcode = 'P0001';
  end if;
  update public.profiles p set role = set_role.role where p.id = set_role.uid;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
end
$$;
