# Admin user actions: demote and deactivate — design

Date: 2026-12-16 · Status: draft, not yet approved. The owner account (goal 6, the `is_owner` flag and
the `set_role` owner guard) shipped on its own in #360; the rest is on hold.

## Why

The admin panel's **Usuarios** tab can only promote («Hacer admin»). The maintainer needs to
manage accounts too:

- **Demote** an admin back to a normal user (for example, an admin account that was never used).
- **Deactivate** an account as a **security switch**: when an account is compromised (its email
  or Google login exposed) or a person must be banned. It must cut the account off **at once**
  and be reversible.

## Goals

1. An admin can demote another admin, and promote again (exists).
2. An admin can deactivate and reactivate any other account, with an optional reason.
3. A deactivated account can't sign in, can't renew a session, and **can't write anything even
   with a session token it still holds** (tokens live up to `jwt_expiry` = 3600 s).
4. Every promote, demote, deactivate and reactivate is recorded: who did it, to whom, when, why.
5. Nobody can lock the panel: an admin can't demote or deactivate **themselves**, and the **last
   active admin** can't be demoted or deactivated.
6. **One owner account** (the maintainer's) that no other admin can demote or deactivate, and only
   the owner may demote or deactivate an admin, so a compromised admin can't take over the panel
   (maintainer's decision, 2026-12-16).

## Non-goals

- Deleting accounts or their data from the panel (stays a CLI job, with the maintainer's OK).
- Hiding or undoing a deactivated person's contributions: approved ones stay public, pending ones
  stay in the queue for an admin to reject one by one. Points and badges are untouched.
- Notifying the person (no email; the site has no mail sender).
- Timed bans ("deactivate for 7 days"): on/off only.

## Anti-goals (a failure even if it "works")

- Any path where the last admin, or the acting admin, loses access.
- A deactivated account still able to write during the up-to-1-hour life of its token.
- A deactivated person's name or status leaking to the public (the state is admin-only).

## Approaches considered

1. **Database functions + a write check (chosen by the maintainer).** An admin-only SQL function
   sets Supabase's own ban (`auth.users.banned_until`), ends the account's sessions and records the
   action; the write rules also check "not banned", so a token already issued is refused at once.
   One migration, UI, tests; no new infrastructure.
2. Supabase Edge Function calling the official admin ban API: same sign-in effect, but adds a
   server-side piece to deploy (the site has none today) and still needs the write check.
3. A "blocked" flag on the profile checked by the write rules only: stops writes but not sign-in
   (a blocked admin could still read admin pages). Too weak for a compromised account.

## Design

### Database (one migration, `supabase/migrations/2026121600000x_usuarios.sql`)

- **Owner:** `profiles.is_owner boolean not null default false`, with a unique partial index
  (`where is_owner`) so there is at most one. Set only by migration: this one marks the maintainer's
  admin account (`347c144e-6c6e-4d6a-9bf9-14505a624a9d`, already public in
  `.claude/skills/app-data-update/db.py`); no function changes it. `public.is_owner()` (security
  definer) = current user is the owner and active. The owner keeps `role = 'admin'`.
- **`public.is_active(uid uuid default auth.uid()) returns boolean`** — security definer, stable:
  true when `auth.users.banned_until` is null or in the past. A missing user is not active.
- **`public.is_admin()`** becomes `role = 'admin' and is_active()`. Because every admin function and
  the admin storage policies (`media_admin_*`, `restricted_admin_*`, `uploads_delete_admin`) go
  through `is_admin()`, a deactivated admin loses all of them in the same statement.
- **User writes add `and public.is_active()`**:
  - policy `contributions_insert_own_pending`;
  - storage policies `uploads_insert_own_folder` and `uploads_delete_own`;
  - functions `set_display_name`, `set_profile_place` (raise `inactive`);
  - `enviar_mensaje` is also the public contact form (granted to `anon`): refuse only when
    `auth.uid()` is set and that account is inactive. Anonymous messages keep working.
  The builder re-checks the live list of security-definer functions and write policies at build
  time (`pg_proc.prosecdef`, `pg_policy`) so none is missed; on 2026-12-16 the non-admin,
  user-callable ones were exactly those three plus `uploads_last_day` (read-only).
- **`public.admin_actions`** table: `id uuid pk`, `actor uuid → profiles on delete set null`,
  `target uuid → profiles on delete set null`, `target_name text` (display name at the time, so the
  record survives a later CLI deletion of the account), `action text check in ('promote','demote',
  'deactivate','reactivate')`, `reason text` (≤ 500), `at timestamptz default now()`.
  RLS on; admins select; no direct insert/update/delete (only the functions write it).
- **`public.set_role(uid, role)`** keeps its signature and adds: refuse `uid = auth.uid()` when
  demoting (`self`); refuse when the target is the owner (`owner`); demoting an admin requires the
  caller to be the owner (`not_owner`; promoting stays open to every admin); refuse demoting the last active admin (`last_admin`); no-op when the role is
  unchanged; insert an `admin_actions` row.
- **`public.set_active(uid uuid, active boolean, reason text default null)`** — new, admin-only:
  - refuse `uid = auth.uid()` (`self`), the owner as target (`owner`), an admin as target unless the
    caller is the owner (`not_owner`), and deactivating the last active admin (`last_admin`);
  - deactivate: `banned_until = now() + interval '100 years'` (what Supabase's own ban API writes;
    not `infinity`, which the Go auth server may fail to read), then delete the account's rows in `auth.sessions`
    and `auth.refresh_tokens` so no session can be renewed;
  - reactivate: `banned_until = null`;
  - insert an `admin_actions` row; `not_found` for an unknown id.
  - Serialise the last-admin checks of `set_role` and `set_active` with one advisory lock, so two
    admins can't demote each other at the same instant.
- **`public.admin_users(q text)`** — new, admin-only, security definer: what the Usuarios tab shows,
  `id, display_name, role, points, active, last_action` (the latest `admin_actions` row for that
  user: action, actor name, date, reason). Replaces the direct `profiles` select in `searchUsers`
  (same search and limits: 25 when searching, 200 when listing all). No email is returned.

### Admin panel (Usuarios tab)

Each card keeps name, points and the «admin» badge, and gains:

- an «desactivada» badge when not active, and a muted line with the last action
  («Desactivada por Kevin Roberts el 16/12/2026: motivo…»);
- an «propietario» badge on the owner's card, which never shows actions;
- buttons, never on the acting admin's own card; «Quitar admin» and «Desactivar» on an admin's card
  only when the viewer is the owner:
  - «Hacer admin» (exists) / «Quitar admin» on admins;
  - «Desactivar» / «Reactivar».
- **Desactivar** opens an inline confirmation inside the card (no browser dialog): an optional
  reason field (≤ 500) and «Confirmar desactivación» / «Cancelar». «Quitar admin» asks the same
  inline yes/no without a reason. Reactivar and Hacer admin act at once.
- Errors `self`, `last_admin`, `owner`, `not_owner`, `not_found`, `inactive` get their own messages.
- `admin_users` also returns `is_owner`.
- All new texts in the 7 language files (`src/i18n/*.json`).

```
┌──────────────────────────────────────────────┐
│ Magali Roberts  [admin]                       │
│ 0 puntos                                      │
│ [Quitar admin]  [Desactivar]                  │
└──────────────────────────────────────────────┘
┌──────────────────────────────────────────────┐
│ Kevin  [desactivada]                          │
│ 0 puntos · Desactivada por Kevin Roberts,     │
│ 16/12/2026: «correo expuesto»                 │
│ [Hacer admin]  [Reactivar]                    │
└──────────────────────────────────────────────┘
```

### What a deactivated person sees

Sign-in and session renewal are refused by Supabase. The site has no sign-out-on-error today
(`signOut` runs only from «Salir»), so this feature adds it: a write that fails with `inactive` or
`not_admin` because the account is inactive signs the tab out and shows «Esta cuenta está
desactivada» on the sign-in page. In `src/lib/auth.ts` / the shared write-error path. No new page.

## Tests (required)

- **Database (`supabase/tests/`, PGlite harness)**; the auth stub (`stub.sql`) gains
  `banned_until` on `auth.users` and minimal `auth.sessions` / `auth.refresh_tokens` if missing:
  - deactivated user: can't insert a contribution, upload (policy check), send a message, rename;
  - deactivated admin: `is_admin()` false, admin functions raise `not_admin`;
  - `set_active`: self refused; last active admin refused; sessions and refresh tokens deleted;
    reactivate restores writes; non-admin caller refused; action rows written with reason;
  - `set_role`: self-demote refused; last admin refused; owner can't be demoted; a non-owner admin
    can't demote an admin but can promote; promote/demote recorded;
  - owner: a non-owner admin can't deactivate the owner or another admin, but can deactivate a user;
    the owner can deactivate an admin; at most one owner (index);
  - `admin_users`: non-admin refused; returns `active` and the last action; no email column.
- **Unit (vitest)**: the `src/lib/admin.ts` wrappers (`demote`, `setActive`, `searchUsers` mapping)
  and the card logic (which buttons on own card, admin card, deactivated card).
- `npm run build`, `npm test`, `pytest` green.

## Rollout

Migration pushed to production with the maintainer's OK (CLAUDE.md procedure: `supabase db push`
from a `python3 -I` script, `--yes`). Then the PR merge deploys the panel. Check after deploy:
deactivate a throwaway test account created for it, confirm its next request fails and that it
can't sign in, reactivate, delete it.

## Left to the builder

File and function names inside the panel script, styles (reuse `admin-card`, `badge`,
`btn-quiet`), exact wording of texts in each language, the advisory-lock key, test file layout.

## Calls made by the assistant (for the maintainer to check)

- Deactivation leaves contributions, points and badges untouched; pending items stay in the queue.
- Reason is optional, admin-only, ≤ 500 chars.
- The acting admin sees no actions on their own card.
- Ban set from SQL as now() + 100 years, rather than the HTTP admin API, so the whole action is one
  database transaction. Production grants checked 2026-12-16 (read-only): `postgres` has UPDATE on
  `auth.users` (incl. `banned_until`) and DELETE on `auth.sessions` and `auth.refresh_tokens`.
- `enviar_mensaje` stays open to anonymous senders.
- The audit row keeps the target's name and survives account deletion.
- A write refused for an inactive account signs that tab out.
- The «Cargar datos» credit dropdown, which also uses `searchUsers`, lists only active accounts.
