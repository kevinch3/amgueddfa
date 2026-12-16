# Demote and deactivate accounts — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** «Quitar admin», «Desactivar» and «Reactivar» in the admin panel's Usuarios tab, with a ban that stops sign-in and every write at once, an action record, and the owner rules.

**Architecture:** One migration adds `is_active()`, folds it into `is_admin()` and the user write paths, records actions in `admin_actions`, and adds `set_active()` / `admin_users()` and the new `set_role()` rules. The panel calls them through `src/lib/admin.ts`; a write refused for an inactive account signs that tab out.

**Tech Stack:** Supabase Postgres (RLS, security-definer plpgsql), Astro + TypeScript, vitest (PGlite harness in `supabase/tests/`, unit tests in `tests-js/`).

**Spec:** `docs/superpowers/specs/2026-12-16-admin-usuarios-design.md` (the owner flag and `set_role`'s owner guard already exist: `supabase/migrations/20261216000001_propietario.sql`).

## Global Constraints

- One new migration: `supabase/migrations/20261216000002_usuarios.sql`. Never edit an applied migration.
- Ban value: `now() + interval '100 years'` (never `infinity`).
- Error codes (raise with `errcode = 'P0001'`): `self`, `last_admin`, `owner`, `not_owner`, `not_found`, `inactive`, `not_admin`, `invalid_role`.
- `admin_actions.action` ∈ `promote`, `demote`, `deactivate`, `reactivate`; `reason` ≤ 500 chars.
- `enviar_mensaje` stays callable by `anon`; it refuses only a signed-in inactive account.
- Every new UI text in all 7 files of `src/i18n/` (es-AR first; the others translated).
- No browser `confirm()`/`alert()`: confirmations are inline in the card.
- No email is ever returned to the browser.
- Repo rules (`CLAUDE.md`): no Claude attribution in commits; checks before push: `python3 -m pytest -q`, `npx vitest run`, `npm run build`.

## Review Focus

1. A deactivated admin with a still-valid token calls an admin RPC: refused (`not_admin`), and the panel signs the tab out → test in Task 1 (`is_admin()` false) and Task 4 (sign-out helper).
2. Two admins demote each other at the same time and leave zero admins → advisory lock; test in Task 2 that the second of two sequential demotions of the last two admins fails with `last_admin`.
3. An anonymous visitor sends a contact message after this migration → still works; test in Task 1.
4. Reactivating restores everything: sign-in ban cleared and writes allowed again → test in Task 2.
5. An account deleted later from the CLI keeps its action record (target set null, `target_name` kept) → test in Task 2.

---

### Task 1: `is_active()` and the write checks

**Files:**
- Modify: `supabase/tests/stub.sql` (auth stub)
- Create: `supabase/migrations/20261216000002_usuarios.sql` (first part)
- Test: `supabase/tests/usuarios.test.ts`

**Interfaces:**
- Produces: `public.is_active(uid uuid default auth.uid()) returns boolean` (security definer, stable, granted to `authenticated` and `anon`); `public.is_admin()` = admin role **and** `is_active()`.

- [ ] **Step 1: Extend the auth stub** — `auth.users` gets `banned_until timestamptz`; add `auth.sessions (id uuid pk default gen_random_uuid(), user_id uuid references auth.users on delete cascade)` and `auth.refresh_tokens (id bigserial pk, user_id text, session_id uuid references auth.sessions on delete cascade)` (Supabase stores `refresh_tokens.user_id` as text). Run `npx vitest run supabase/tests` → all 81 still pass.

- [ ] **Step 2: Write the failing tests** in `usuarios.test.ts` (`describe('is_active and write checks')`), with a helper `ban(id)` = `update auth.users set banned_until = now() + interval '100 years' where id = $1` as postgres:
  - `is_active` true for a fresh user, false after `ban`, true again when `banned_until` is in the past;
  - banned user: insert own pending contribution rejects; `set_display_name('X')` rejects `/inactive/`; `set_profile_place('AR', 'America/Argentina/Buenos_Aires')` rejects `/inactive/`; storage insert into bucket `uploads` under their folder rejects;
  - banned admin: `select public.is_admin()` returns false; `release_item('abc123abc123')` rejects `/not_admin/`;
  - `enviar_mensaje` as `anon` still succeeds; as a banned signed-in user rejects `/inactive/` (copy the `send` helper from `mensajes.test.ts`).

- [ ] **Step 3: Run** `npx vitest run supabase/tests/usuarios.test.ts` → FAIL.

- [ ] **Step 4: Implement in the migration:** `is_active`; `create or replace` `is_admin()`; re-create policies `contributions_insert_own_pending`, `uploads_insert_own_folder`, `uploads_delete_own` from their **latest** definitions (grep `supabase/migrations/` for the last one of each) with `and public.is_active()` added; `create or replace` `set_display_name`, `set_profile_place`, `enviar_mensaje` from their latest definitions with the `inactive` check (for `enviar_mensaje`: only when `auth.uid() is not null`). Keep every existing grant.

- [ ] **Step 5: Run** `npx vitest run supabase/tests` → all pass.

- [ ] **Step 6: Commit** — `git commit -m "usuarios: a banned account can't write or act as admin"`.

### Task 2: `admin_actions`, `set_active`, `set_role`, `admin_users`

**Files:**
- Modify: `supabase/migrations/20261216000002_usuarios.sql` (second part)
- Test: `supabase/tests/usuarios.test.ts`

**Interfaces:**
- Consumes: `is_active`, `is_admin`, `is_owner` column (from 20261216000001).
- Produces:
  - table `public.admin_actions (id uuid pk default gen_random_uuid(), actor uuid references profiles on delete set null, target uuid references profiles on delete set null, target_name text, action text not null check (…), reason text check (char_length(reason) <= 500), at timestamptz not null default now())`; RLS on, admins `select`, no other grants;
  - `public.is_owner() returns boolean` (current user is owner and active);
  - `public.set_active(uid uuid, active boolean, reason text default null) returns void` (granted to `authenticated`);
  - `public.set_role(uid uuid, role text) returns void` (same signature, new rules);
  - `public.admin_users(q text default '') returns table (id uuid, display_name text, role text, points int, is_owner boolean, active boolean, last_action text, last_actor text, last_at timestamptz, last_reason text)` — admins only, ordered by display_name, limit 25 when `q` is non-blank else 200, `ilike` on display_name with `\ % _` escaped.

- [ ] **Step 1: Write the failing tests** (`describe('set_active / set_role / admin_users')`), using `createAdmin`, `createUser` and an owner made with `update public.profiles set is_owner = true` as postgres:
  - `set_active(u, false, 'correo expuesto')` by an admin: `banned_until` > now() + 99 years; the user's `auth.sessions` and `auth.refresh_tokens` rows are gone; one `admin_actions` row `{action:'deactivate', reason:'correo expuesto', target_name}`;
  - `set_active(u, true)` clears `banned_until`; the user can insert a contribution again; row `reactivate`;
  - refusals: self → `/self/`; owner as target → `/owner/`; non-owner admin on another admin → `/not_owner/`; owner on an admin → ok; non-admin caller → `/not_admin/`; unknown id → `/not_found/`; deactivating the last active admin (owner absent, two admins, one already banned) → `/last_admin/`;
  - `set_role`: self-demote → `/self/`; non-owner admin demoting an admin → `/not_owner/`; owner demotes an admin → ok and row `demote`; any admin promotes a user → ok and row `promote`; same role again → no new row; with admins A (owner) and B only, the owner demoting B succeeds and then B can't demote anyone (`not_admin`);
  - `admin_users`: non-admin → `/not_admin/`; returns `active=false` and `last_action='deactivate'`, `last_actor` = actor's display name, `last_reason`; has no `email` key;
  - deleting the target from `auth.users` keeps its `admin_actions` row with `target` null and `target_name` kept.

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement.** `set_role` and `set_active` take `pg_advisory_xact_lock(hashtext('admin_roles'))` before any check; "last active admin" = no other profile with `role='admin'` and `is_active(id)`. `set_active(false)` writes the ban, then `delete from auth.refresh_tokens where user_id = uid::text` and `delete from auth.sessions where user_id = uid`. Keep the owner guard of 20261216000001 in `set_role`. Revoke `set_active`, `admin_users`, `is_owner` from `public, anon`; grant to `authenticated`.

- [ ] **Step 4: Run** `npx vitest run supabase/tests` → all pass.

- [ ] **Step 5: Commit** — `git commit -m "usuarios: deactivate, reactivate and demote, recorded"`.

### Task 3: Admin lib wrappers

**Files:**
- Modify: `src/lib/admin.ts` (`UserRow`, `searchUsers`, `mapRpcError`, new wrappers, `creditOptions`)
- Test: `tests-js/admin.test.ts`

**Interfaces:**
- Consumes: `admin_users`, `set_active`, `set_role` (Task 2).
- Produces:
  - `type UserRow = { id: string; display_name: string | null; role: 'user' | 'admin'; points: number; is_owner: boolean; active: boolean; last_action: 'promote' | 'demote' | 'deactivate' | 'reactivate' | null; last_actor: string | null; last_at: string | null; last_reason: string | null }`;
  - `searchUsers(q)` → `client.rpc('admin_users', { q })` with the same timeout and empty default;
  - `demoteAdmin(uid: string, client?): Promise<Result>` → `set_role(uid,'user')`;
  - `setActive(uid: string, active: boolean, reason: string | null, client?): Promise<Result>` → `set_active` (reason trimmed, empty → null, > 500 → `{ok:false,key:'admin.error.motivo_largo'}` without calling);
  - `mapRpcError` adds keys `admin.error.propia` (`self`), `admin.error.ultimo_admin` (`last_admin`), `admin.error.propietario` (`owner`), `admin.error.no_propietario` (`not_owner`), `admin.error.desactivada` (`inactive`);
  - `creditOptions` skips users with `active === false`.

- [ ] **Step 1: Failing tests** with a fake client (pattern already in `tests-js/admin.test.ts`): each new error message maps to its key; `setActive` sends `{uid, active, reason}` and maps errors; a 501-char reason returns `admin.error.motivo_largo` and makes no call; `searchUsers` calls `admin_users`; `creditOptions` drops an inactive user.
- [ ] **Step 2: Run** `npx vitest run tests-js/admin.test.ts` → FAIL.
- [ ] **Step 3: Implement** the signatures above.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `git commit -m "usuarios: admin lib for demote and deactivate"`.

### Task 4: Sign a deactivated tab out

**Files:**
- Modify: `src/lib/auth.ts` (new function), `src/scripts/admin.ts` (`run()`), `src/lib/contrib.ts` (`submit` and the fact path that returns `contrib.error.sesion`), `src/pages/ingresar.astro` (message)
- Test: `tests-js/auth.test.ts` (or the existing auth test file)

**Interfaces:**
- Produces: `salirSiDesactivada(r: Result, client?, loc?): Promise<Result>` in `src/lib/auth.ts` — when `r` failed with `admin.error.no_admin`, `admin.error.desactivada` or `contrib.error.sesion`, it calls `rpc('is_active')`; if that returns `false`, it runs `signOut()` and sends the browser to the sign-in page with `?desactivada=1`; otherwise returns `r` unchanged.

- [ ] **Step 1: Failing tests:** returns `r` untouched for an ok result and for other keys (no rpc call); calls `is_active` and signs out + navigates when it returns false; returns `r` when `is_active` is true or the rpc fails (offline never signs out).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**, then wire it: `run()` in `src/scripts/admin.ts` passes its result through it; `submit()` in `src/lib/contrib.ts` (and the facts submit) does the same before returning. `ingresar.astro` shows `auth.desactivada` («Esta cuenta está desactivada. Si creés que es un error, escribí a info@amgueddfa.org.») in its existing message box when `desactivada=1` is in the URL, and strips the parameter like it strips `code`.
- [ ] **Step 4: Run** `npx vitest run tests-js` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "usuarios: a deactivated account is signed out on its next write"`.

### Task 5: The Usuarios cards

**Files:**
- Modify: `src/scripts/admin.ts` (`renderUsers`), `src/lib/admin.ts` (pure helper), `src/i18n/*.json` (7 files), admin CSS only if a class is missing
- Test: `tests-js/admin.test.ts`

**Interfaces:**
- Consumes: `UserRow`, `demoteAdmin`, `setActive`, `makeAdmin` (Task 3).
- Produces: `userActions(u: UserRow, me: { id: string; is_owner: boolean }): Array<'hacer_admin' | 'quitar_admin' | 'desactivar' | 'reactivar'>` in `src/lib/admin.ts`.

- [ ] **Step 1: Failing tests for `userActions`:** own card → `[]`; owner's card (viewed by anyone else) → `[]`; active user → `['hacer_admin','desactivar']`; inactive user → `['hacer_admin','reactivar']`; admin viewed by owner → `['quitar_admin','desactivar']`; admin viewed by a non-owner admin → `[]`; inactive admin viewed by owner → `['quitar_admin','reactivar']`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `userActions`; then `renderUsers` draws, per card: badges `admin.es_admin`, `admin.propietario`, `admin.desactivada`; a muted line from `last_*` (`admin.ultima_accion`, e.g. «Desactivada por {actor} el {fecha}: {motivo}»); one button per action. «Desactivar» opens an inline box (reason `<textarea maxlength="500">`, «Confirmar desactivación», «Cancelar»); «Quitar admin» opens an inline yes/no; «Hacer admin» and «Reactivar» act at once. After success, re-render the list. New keys (es-AR wording; translate in the other 6): `admin.quitar_admin` «Quitar admin», `admin.desactivar` «Desactivar», `admin.reactivar` «Reactivar», `admin.confirmar_desactivar` «Confirmar desactivación», `admin.confirmar_quitar` «¿Quitar los permisos de admin?», `admin.motivo_desactivar` «Motivo (opcional, solo lo ven quienes administran)», `admin.propietario` «Propietario», `admin.desactivada` «Desactivada», `admin.ultima_accion.{promote,demote,deactivate,reactivate}`, the five `admin.error.*` keys of Task 3, `auth.desactivada` (Task 4).
- [ ] **Step 4: Run** `npx vitest run` (includes the i18n key-parity test) and `npm run build` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "usuarios: demote, deactivate and reactivate in the Usuarios tab"`.

### Task 6: Ship

- [ ] **Step 1:** `python3 -m pytest -q`, `npx vitest run`, `npm run build` → all green.
- [ ] **Step 2:** Push the branch, open the PR (body: what, the production step, tests).
- [ ] **Step 3: Production, with the maintainer's OK:** `supabase db push --dry-run` (from a `python3 -I` script that masks the password) must list exactly `20261216000002_usuarios.sql`; then `--yes`. Read-only check: `is_active`, `set_active`, `admin_users` exist and `authenticated` may execute them.
- [ ] **Step 4:** Merge (`gh pr merge N --squash --subject "usuarios: … (#N)"`), wait for the deploy.
- [ ] **Step 5: Live check** with a throwaway account created for it through the admin API: deactivate it from the panel; its sessions are gone and `banned_until` is set; reactivate; delete the account.
