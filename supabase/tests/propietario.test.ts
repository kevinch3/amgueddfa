// Migration 20261216000001_propietario.sql: one owner account no other admin can demote.
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type TestDb } from './harness';

const MAINTAINER = '347c144e-6c6e-4d6a-9bf9-14505a624a9d';
let t: TestDb;
beforeEach(async () => {
  t = await makeDb();
});

const role = async (id: string) =>
  (await t.q<{ role: string }>('postgres', 'select role from public.profiles where id = $1', [id]))[0].role;
const makeOwner = (id: string) => t.q('postgres', 'update public.profiles set is_owner = true where id = $1', [id]);

describe('owner', () => {
  it("no admin can demote the owner, not even the owner", async () => {
    const owner = await t.createAdmin();
    const other = await t.createAdmin();
    await makeOwner(owner);
    await expect(t.q(other, `select public.set_role($1, 'user')`, [owner])).rejects.toThrow(/owner/);
    await expect(t.q(owner, `select public.set_role($1, 'user')`, [owner])).rejects.toThrow(/owner/);
    expect(await role(owner)).toBe('admin');
  });

  it('other roles still change as before', async () => {
    const owner = await t.createAdmin();
    const other = await t.createAdmin();
    const u = await t.createUser();
    await makeOwner(owner);
    await t.q(other, `select public.set_role($1, 'admin')`, [u]);
    expect(await role(u)).toBe('admin');
    await t.q(owner, `select public.set_role($1, 'user')`, [u]);
    expect(await role(u)).toBe('user');
    await expect(t.q(u, `select public.set_role($1, 'admin')`, [u])).rejects.toThrow(/not_admin/);
  });

  it('there is at most one owner, and users cannot read or set the flag', async () => {
    const a = await t.createAdmin();
    const b = await t.createAdmin();
    await makeOwner(a);
    await expect(makeOwner(b)).rejects.toThrow();
    await expect(t.q(b, 'update public.profiles set is_owner = true where id = $1', [b])).rejects.toThrow();
    expect(await t.q('anon', 'select * from public.public_profiles')).not.toContainEqual(expect.objectContaining({ is_owner: true }));
  });

  it("the migration marks the maintainer's account as owner", async () => {
    const t0 = await makeDb({ before: '20261216000001_propietario.sql' });
    await t0.q('postgres', `insert into auth.users (id, email) values ($1, 'm@example.org')`, [MAINTAINER]);
    await t0.q('postgres', `update public.profiles set role = 'admin' where id = $1`, [MAINTAINER]);
    await t0.migrateRest();
    expect(await t0.q('postgres', 'select id from public.profiles where is_owner')).toEqual([{ id: MAINTAINER }]);
  });
});
