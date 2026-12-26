// Size budget of the built site (docs/reglas.md, rule 6). The last step of `npm run build`:
//   node scripts/presupuesto.mjs [dist] [--files N] [--bytes N] [--warn-files N] [--warn-bytes N]
// prints size and file count per top-level folder. It exits 1 when a total passes LIMITS
// (or the limits given), naming the folders with the most files, so the build (and the
// deploy) fails at the cause rather than at the host's upload. Past WARNINGS it only warns.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

/** The host's real limit: GitHub Pages serves at most 1 GB, and counts no files. */
export const LIMITS = { bytes: 1_000_000_000 };
/**
 * Warnings only (maintainer, 2026-12-12): 700 MB leaves room to see a problem coming, and
 * Cloudflare Pages takes at most 20,000 files, so staying under it keeps that host open as a
 * fallback. The old addresses take about 7,200 files (5,515 forwarding pages and 1,667 copies of .md and .json
 * files, 13 MB in all, counted 2026-12-26); they are dropped after 2027-06.
 */
// 2026-11-27: 149 MB and 13,321 files once deep pages were built once (345 MB and 30,470 before).
// 2026-12-26: 455 MB and 21,060 files, before what repeats on thousands of pages was stored once (docs/reglas.md, rule 6).
// In the MB printed here (1024 × 1024 bytes); `du` says more, it counts whole disk blocks.
export const WARNINGS = { bytes: 700 * 1024 * 1024, files: 20000 };

function walk(dir) {
  let bytes = 0;
  let files = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      const sub = walk(p);
      bytes += sub.bytes;
      files += sub.files;
    } else {
      bytes += st.size;
      files += 1;
    }
  }
  return { bytes, files };
}

/** Totals and per top-level folder (files at the root grouped as "."). */
export function measure(dist) {
  const parts = new Map();
  for (const name of readdirSync(dist)) {
    const p = join(dist, name);
    const m = statSync(p).isDirectory() ? walk(p) : { bytes: statSync(p).size, files: 1 };
    const key = statSync(p).isDirectory() ? name : '.';
    const prev = parts.get(key) ?? { bytes: 0, files: 0 };
    parts.set(key, { bytes: prev.bytes + m.bytes, files: prev.files + m.files });
  }
  const total = [...parts.values()].reduce((a, b) => ({ bytes: a.bytes + b.bytes, files: a.files + b.files }), { bytes: 0, files: 0 });
  return { total, parts };
}

/** Each total over its limit, as { what, total, limit }; empty when within budget. A limit left out is not checked. */
export function overBudget(total, limits = LIMITS) {
  return ['bytes', 'files'].filter((k) => limits[k] !== undefined && total[k] > limits[k]).map((k) => ({ what: k, total: total[k], limit: limits[k] }));
}

/** The top-level folders with the most files, biggest first. */
export function biggestFolders(parts, n = 5) {
  return [...parts].sort((a, b) => b[1].files - a[1].files).slice(0, n);
}

const mb = (b) => (b / 1024 / 1024).toFixed(1).padStart(7);
const line = ([name, m]) => `${mb(m.bytes)} MB ${String(m.files).padStart(7)} files  ${name}`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const opt = { type: 'string' };
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { files: opt, bytes: opt, 'warn-files': opt, 'warn-bytes': opt } });
  const dist = positionals[0] ?? fileURLToPath(new URL('../dist', import.meta.url));
  const limits = { ...LIMITS };
  const warnings = { ...WARNINGS };
  for (const [flag, into, k] of [['files', limits, 'files'], ['bytes', limits, 'bytes'], ['warn-files', warnings, 'files'], ['warn-bytes', warnings, 'bytes']]) {
    if (values[flag] === undefined) continue;
    into[k] = Number(values[flag]);
    if (!Number.isFinite(into[k])) throw new Error(`presupuesto: --${flag} takes a number, not ${JSON.stringify(values[flag])}`);
  }
  const shown = (l) => [l.bytes !== undefined && `${Math.round(l.bytes / 1024 / 1024)} MB`, l.files !== undefined && `${l.files} files`].filter(Boolean).join(', ');
  const { total, parts } = measure(dist);
  for (const part of [...parts].sort((a, b) => b[1].bytes - a[1].bytes)) console.log(line(part));
  console.log(`${line(['total', total])} (limit ${shown(limits)}; warnings ${shown(warnings)})`);
  // Rights codes of the public documents (lib/derechos.ts), and how many rely on their collection's default.
  const docs = join(dist, 'eisteddfod', 'datos', 'documentos.json');
  if (existsSync(docs)) {
    const count = {};
    for (const d of JSON.parse(readFileSync(docs, 'utf8')).documentos) {
      const k = `${d.licencia}${d.licencia_origen === 'coleccion' ? ' (collection default)' : ''}`;
      count[k] = (count[k] ?? 0) + 1;
    }
    console.log('rights: ' + Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', '));
  }
  const over = overBudget(total, limits);
  const near = over.length ? [] : overBudget(total, warnings);
  for (const o of over) console.error(`presupuesto: over budget: ${o.total} ${o.what} (limit ${o.limit})`);
  for (const o of near) console.error(`presupuesto: warning: ${o.total} ${o.what} (warning at ${o.limit}; docs/reglas.md, rule 6)`);
  if (over.length || near.length) {
    console.error('presupuesto: the folders with the most files:');
    for (const part of biggestFolders(parts)) console.error(line(part));
  }
  if (over.length) process.exitCode = 1;
}
