import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITS, WARNINGS, biggestFolders, overBudget } from '../scripts/presupuesto.mjs';

const SCRIPT = join(__dirname, '..', 'scripts', 'presupuesto.mjs');

// docs/reglas.md, rule 6: the build fails when the built site passes its budget (#297).
describe('size budget', () => {
  it('names each total over its limit, and none at or under it', () => {
    const limits = { bytes: 1000, files: 10 };
    expect(overBudget({ bytes: 1000, files: 10 }, limits)).toEqual([]);
    expect(overBudget({ bytes: 999, files: 11 }, limits)).toEqual([{ what: 'files', total: 11, limit: 10 }]);
    expect(overBudget({ bytes: 1001, files: 12 }, limits)).toEqual([
      { what: 'bytes', total: 1001, limit: 1000 },
      { what: 'files', total: 12, limit: 10 },
    ]);
  });

  it("fails by default only past GitHub Pages' 1 GB, whatever the file count (maintainer, 2026-12-12)", () => {
    expect(LIMITS).toEqual({ bytes: 1_000_000_000 });
    expect(overBudget({ bytes: 1_000_000_000, files: 1_000_000 })).toEqual([]);
    expect(overBudget({ bytes: 1_000_000_001, files: 0 })).toEqual([{ what: 'bytes', total: 1_000_000_001, limit: 1_000_000_000 }]);
  });

  it("warns past 20,000 files (Cloudflare Pages' limit, the fallback host) and 700 MB", () => {
    expect(WARNINGS).toEqual({ bytes: 700 * 1024 * 1024, files: 20000 });
    expect(overBudget({ bytes: 0, files: 20000 }, WARNINGS)).toEqual([]);
    expect(overBudget({ bytes: 0, files: 20001 }, WARNINGS)).toEqual([{ what: 'files', total: 20001, limit: 20000 }]);
  });

  it('lists the five biggest folders by file count', () => {
    const parts = new Map([
      ['a', { bytes: 9000, files: 1 }],
      ['b', { bytes: 10, files: 70 }],
      ['c', { bytes: 10, files: 20 }],
      ['d', { bytes: 10, files: 60 }],
      ['e', { bytes: 10, files: 5 }],
      ['f', { bytes: 10, files: 40 }],
      ['g', { bytes: 10, files: 30 }],
    ]);
    expect(biggestFolders(parts).map(([name]) => name)).toEqual(['b', 'd', 'f', 'g', 'c']);
    expect(biggestFolders(parts, 2).map(([name]) => name)).toEqual(['b', 'd']);
  });

  describe('the command', () => {
    let dist: string;
    const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, dist, ...args], { encoding: 'utf8' });

    beforeAll(() => {
      dist = mkdtempSync(join(tmpdir(), 'presupuesto-'));
      mkdirSync(join(dist, 'grande'));
      for (let i = 0; i < 6; i++) writeFileSync(join(dist, 'grande', `${i}.html`), 'x');
      mkdirSync(join(dist, 'chica'));
      writeFileSync(join(dist, 'chica', 'a.html'), 'x');
      writeFileSync(join(dist, 'index.html'), 'x');
    });
    afterAll(() => rmSync(dist, { recursive: true, force: true }));

    it('within budget: prints the totals and exits 0', () => {
      const r = run();
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toMatch(/8 files {2}total/);
      expect(r.stderr).toBe('');
    });

    it('over budget: exits 1 and names the biggest folders', () => {
      const r = run('--files', '5');
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/8 files {2}total/);
      expect(r.stderr).toMatch(/over budget: 8 files \(limit 5\)/);
      expect(r.stderr).toMatch(/6 files {2}grande/);
      expect(r.stderr.indexOf('grande')).toBeLessThan(r.stderr.indexOf('chica'));
    });

    it('past a warning: exits 0, warns and names the biggest folders', () => {
      const r = run('--warn-files', '5');
      expect(r.status, r.stderr).toBe(0);
      expect(r.stderr).toMatch(/warning: 8 files \(warning at 5;/);
      expect(r.stderr).toMatch(/6 files {2}grande/);
      expect(r.stderr).not.toMatch(/over budget/);
    });

    it('over the size limit: exits 1 too', () => {
      const r = run('--bytes', '4');
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/over budget: 8 bytes \(limit 4\)/);
    });
  });
});
