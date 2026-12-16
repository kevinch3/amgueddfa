// Migration 20261216000002_usuarios.sql: deactivating accounts (design 2026-12-16-admin-usuarios).
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type TestDb, type Who } from './harness';

let t: TestDb;
beforeEach(async () => {
  t = await makeDb();
});

const ban = (id: string, until = "now() + interval '100 years'") =>
  t.q('postgres', `update auth.users set banned_until = ${until} where id = $1`, [id]);
const memory = (who: Who, uid: string) =>
  t.q(who, `insert into public.contributions (user_id, type, coleccion, year, payload, status)
            values ($1, 'memory', 'chubut', 2024, '{"text":"Me acuerdo bien"}', 'pending')`, [uid]);
const send = (who: Who) =>
  t.q(who, 'select public.enviar_mensaje(nombre => $1, texto => $2, contacto => $3, pagina => $4, lang => $5, coleccion => $6, year => $7, web => $8)', [
    'Nain Jones', 'La silla de 1962 la ganó mi tío.', '', '', 'es', null, null, '',
  ]);
const active = async (who: Who) => (await t.q<{ a: boolean }>(who, 'select public.is_active() a'))[0].a;

describe('is_active and write checks', () => {
  it('is true for a fresh account, false while banned, true once the ban has passed', async () => {
    const u = await t.createUser();
    expect(await active(u)).toBe(true);
    await ban(u);
    expect(await active(u)).toBe(false);
    await ban(u, "now() - interval '1 minute'");
    expect(await active(u)).toBe(true);
  });

  it('a banned user cannot contribute, rename, set a place or upload', async () => {
    const u = await t.createUser();
    await ban(u);
    await expect(memory(u, u)).rejects.toThrow();
    await expect(t.q(u, `select public.set_display_name('Iolo')`)).rejects.toThrow(/inactive/);
    await expect(t.q(u, `select public.set_profile_place('AR', 'America/Argentina/Buenos_Aires')`)).rejects.toThrow(/inactive/);
    await expect(t.q(u, 'insert into storage.objects (bucket_id, name) values ($1, $2)', ['uploads', `${u}/scan.jpg`])).rejects.toThrow();
  });

  it('the same writes work for an active user', async () => {
    const u = await t.createUser();
    await memory(u, u);
    await t.q(u, `select public.set_display_name('Iolo')`);
    await t.q(u, 'insert into storage.objects (bucket_id, name) values ($1, $2)', ['uploads', `${u}/scan.jpg`]);
  });

  it('a banned admin is no admin', async () => {
    const a = await t.createAdmin();
    await ban(a);
    expect((await t.q<{ x: boolean }>(a, 'select public.is_admin() x'))[0].x).toBe(false);
    await expect(t.q(a, `select public.release_item('abc123abc123')`)).rejects.toThrow(/not_admin/);
  });

  it('the contact form stays open to visitors but not to a banned account', async () => {
    await send('anon');
    const u = await t.createUser();
    await send(u);
    await ban(u);
    await expect(send(u)).rejects.toThrow(/inactive/);
  });
});

describe('set_active / set_role / admin_users', () => {
  const owner = async () => {
    const id = await t.createAdmin();
    await t.q('postgres', 'update public.profiles set is_owner = true where id = $1', [id]);
    return id;
  };
  const named = (id: string, name: string) => t.q('postgres', 'update public.profiles set display_name = $2 where id = $1', [id, name]);
  const setActive = (who: Who, uid: string, on: boolean, reason: string | null = null) =>
    t.q(who, 'select public.set_active($1, $2, $3)', [uid, on, reason]);
  const setRole = (who: Who, uid: string, role: string) => t.q(who, 'select public.set_role($1, $2)', [uid, role]);
  const actions = (uid: string) =>
    t.q<{ action: string; reason: string | null; target_name: string | null; actor: string | null }>(
      'postgres', 'select action, reason, target_name, actor from public.admin_actions where target = $1 order by at, action', [uid]);
  const role = async (id: string) => (await t.q<{ role: string }>('postgres', 'select role from public.profiles where id = $1', [id]))[0].role;

  it('deactivating bans for about a century, ends sessions and records why', async () => {
    const a = await t.createAdmin();
    const u = await t.createUser();
    await named(u, 'Iolo');
    const [s] = await t.q<{ id: string }>('postgres', 'insert into auth.sessions (user_id) values ($1) returning id', [u]);
    await t.q('postgres', 'insert into auth.refresh_tokens (user_id, session_id) values ($1, $2)', [u, s.id]);
    await setActive(a, u, false, 'correo expuesto');
    const [b] = await t.q<{ ok: boolean }>('postgres', "select banned_until > now() + interval '99 years' ok from auth.users where id = $1", [u]);
    expect(b.ok).toBe(true);
    expect(await t.q('postgres', 'select 1 from auth.sessions where user_id = $1', [u])).toEqual([]);
    expect(await t.q('postgres', 'select 1 from auth.refresh_tokens where user_id = $1', [u])).toEqual([]);
    expect(await actions(u)).toEqual([{ action: 'deactivate', reason: 'correo expuesto', target_name: 'Iolo', actor: a }]);
  });

  it('reactivating lifts the ban and the account can write again', async () => {
    const a = await t.createAdmin();
    const u = await t.createUser();
    await setActive(a, u, false);
    await setActive(a, u, true);
    expect(await t.q('postgres', 'select banned_until from auth.users where id = $1', [u])).toEqual([{ banned_until: null }]);
    await memory(u, u);
    expect((await actions(u)).map((r) => r.action)).toEqual(['deactivate', 'reactivate']);
  });

  it('refuses self, the owner, admins unless the owner asks, non-admins and unknown ids', async () => {
    const o = await owner();
    const a = await t.createAdmin();
    const b = await t.createAdmin();
    const u = await t.createUser();
    await expect(setActive(a, a, false)).rejects.toThrow(/self/);
    await expect(setActive(a, o, false)).rejects.toThrow(/owner/);
    await expect(setActive(a, b, false)).rejects.toThrow(/not_owner/);
    await expect(setActive(u, a, false)).rejects.toThrow(/not_admin/);
    await expect(setActive(a, '00000000-0000-0000-0000-000000000000', false)).rejects.toThrow(/not_found/);
    await setActive(o, b, false);
    await setActive(a, u, false);
  });

  it('set_role: no self-demotion, only the owner demotes admins, promotions are open, all recorded once', async () => {
    const o = await owner();
    const a = await t.createAdmin();
    const b = await t.createAdmin();
    const u = await t.createUser();
    await expect(setRole(a, a, 'user')).rejects.toThrow(/self/);
    await expect(setRole(a, b, 'user')).rejects.toThrow(/not_owner/);
    await setRole(a, u, 'admin');
    await setRole(a, u, 'admin');
    expect((await actions(u)).map((r) => r.action)).toEqual(['promote']);
    await setRole(o, b, 'user');
    expect(await role(b)).toBe('user');
    expect((await actions(b)).map((r) => r.action)).toEqual(['demote']);
    await expect(setRole(b, u, 'user')).rejects.toThrow(/not_admin/);
  });

  it('admin_users lists state and the last action, without email, for admins only', async () => {
    const a = await t.createAdmin();
    await named(a, 'Kevin');
    const u = await t.createUser();
    await named(u, 'Iolo');
    await setActive(a, u, false, 'correo expuesto');
    await expect(t.q(u, `select * from public.admin_users('')`)).rejects.toThrow(/not_admin/);
    const rows = await t.q<Record<string, unknown>>(a, `select * from public.admin_users('Iol')`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: u, display_name: 'Iolo', role: 'user', active: false, is_owner: false,
      last_action: 'deactivate', last_actor: 'Kevin', last_reason: 'correo expuesto' });
    expect(Object.keys(rows[0])).not.toContain('email');
  });

  it('only the owner reactivates an admin', async () => {
    const o = await owner();
    const a = await t.createAdmin();
    const b = await t.createAdmin();
    await setActive(o, b, false, 'clave expuesta');
    await expect(setActive(a, b, true)).rejects.toThrow(/not_owner/);
    await setActive(o, b, true);
  });

  it('whether another account is active is for admins only', async () => {
    const a = await t.createAdmin();
    const u = await t.createUser();
    const v = await t.createUser();
    await ban(v);
    await expect(t.q('anon', 'select public.is_active($1) x', [v])).rejects.toThrow();
    expect(await t.q(u, 'select public.is_active($1) x', [v])).toEqual([{ x: null }]);
    expect(await t.q(a, 'select public.is_active($1) x', [v])).toEqual([{ x: false }]);
    expect(await t.q(u, 'select public.is_active() x')).toEqual([{ x: true }]);
  });

  it('keeps the record when the account is deleted later', async () => {
    const a = await t.createAdmin();
    const u = await t.createUser();
    await named(u, 'Iolo');
    await setActive(a, u, false, 'baneado');
    await t.q('postgres', 'delete from auth.users where id = $1', [u]);
    expect(await t.q('postgres', "select target, target_name from public.admin_actions where action = 'deactivate'")).toEqual([{ target: null, target_name: 'Iolo' }]);
  });
});
