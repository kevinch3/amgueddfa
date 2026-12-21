#!/usr/bin/env node
/**
 * Photographs every view of every Lugares place, at a wide and a narrow window, and counts what each costs
 * to draw. Fails on a console error or on a touchable thing nobody can touch.
 *
 *   node scripts/lugares_capturas.mjs <out-dir> [slug …]     take the pictures (all places by default)
 *   node scripts/lugares_capturas.mjs --comparar <a> <b>     compare two runs, picture by picture
 *   … --sombras                                              photograph with the «Sombras» box ticked
 *   … --miniaturas                                           also write each place's thumbnail and share image
 *                                                            (public/lugares/miniaturas/) from its Frente view
 *
 * It bundles the engine itself (no site build needed) and drives the system's Chrome on the real GPU.
 * Needs the dev dependency `playwright-core`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), req = createRequire(path.join(RAIZ, 'package.json'));
const ANCHOS = [[1200, 720], [390, 520]];

if (process.argv[2] === '--comparar') process.exit(await comparar(process.argv[3], process.argv[4]));
const miniaturas = process.argv.includes('--miniaturas'), conSombras = process.argv.includes('--sombras');
const [salida, ...pedidos] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!salida) { console.error('uso: node scripts/lugares_capturas.mjs <out-dir> [slug …]'); process.exit(2); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lugares-'));
await req('esbuild').build({ entryPoints: [path.join(RAIZ, 'scripts/lugares_capturas_entrada.ts')], bundle: true, format: 'iife', outfile: path.join(tmp, 'b.js'), loader: { '.json': 'json' }, logLevel: 'error' });
fs.writeFileSync(path.join(tmp, 'index.html'), `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#f3efe6}[data-stage]{position:fixed;inset:0}canvas{display:block;width:100%;height:100%}.o,[data-panel]{display:none}</style>
<div data-stage><div class="o" data-tip hidden></div><div class="o" data-vistas></div><button class="o" data-volver hidden></button><span class="o" data-toca></span></div><aside data-panel></aside><script src="b.js"></script>`);
const slugs = pedidos.length ? pedidos : [...fs.readFileSync(path.join(RAIZ, 'src/lib/lugares/cargar.ts'), 'utf8').matchAll(/^\s*'([a-z0-9-]+)': \(\) => import/gm)].map((m) => m[1]);

const { chromium } = req('playwright-core');
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const resumen = {}, fallas = [];
for (const slug of slugs) {
  for (const [w, h] of ANCHOS) {
    const pg = await nav.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    pg.on('pageerror', (e) => fallas.push(`${slug} ${w}: ${e.message}`));
    pg.on('console', (m) => { if (m.type() === 'error') fallas.push(`${slug} ${w}: ${m.text()}`); });
    await pg.goto(`file://${tmp}/index.html?lugar=${slug}${conSombras ? '&sombras=1' : ''}`);
    try { await pg.waitForFunction('window.__lugar', null, { timeout: 60000 }); } catch { fallas.push(`${slug} ${w}: no cargó`); await pg.close(); continue; }
    const { vistas, listo } = await pg.evaluate('({ vistas: __lugar.vistas, listo: __lugar.listo })');
    fs.mkdirSync(path.join(salida, slug), { recursive: true });
    const r = (resumen[slug] ??= { listo: Math.round(listo), vistas: {} });
    for (const v of vistas) {
      await pg.evaluate(`__lugar.ir(${JSON.stringify(v)})`);
      await pg.evaluate('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 120))))');
      await pg.locator('canvas').screenshot({ path: path.join(salida, slug, `${v}-${w}.png`) });
      if (w === ANCHOS[0][0]) r.vistas[v] = await pg.evaluate('__lugar.cuenta()');
    }
    for (const o of await pg.evaluate('__lugar.objetos()')) if (!o.hits) fallas.push(`${slug}: «${o.id}» no se puede tocar`);
    await pg.close();
  }
  const d = Object.values(resumen[slug]?.vistas ?? {}).map((c) => c.dibujos);
  console.log(slug.padEnd(30), `${Math.max(0, ...d)} dibujos`.padStart(13), `${resumen[slug]?.listo ?? '?'} ms`.padStart(9));
}
await nav.close();
if (miniaturas) { // the list shows the small one; a shared link shows the large one
  const sharp = req('sharp'), dir = path.join(RAIZ, 'public/lugares/miniaturas');
  fs.mkdirSync(dir, { recursive: true });
  for (const slug of slugs) {
    const foto = path.join(salida, slug, `frente-${ANCHOS[0][0]}.png`);
    if (!fs.existsSync(foto)) continue;
    await sharp(foto).resize(480, 288).webp({ quality: 78 }).toFile(path.join(dir, `${slug}.webp`));
    await sharp(foto).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(dir, `${slug}.jpg`));
  }
}
fs.writeFileSync(path.join(salida, 'resumen.json'), JSON.stringify(resumen, null, 1));
fs.rmSync(tmp, { recursive: true });
for (const f of [...new Set(fallas)]) console.error('FALLA', f);
process.exit(fallas.length ? 1 : 0);

/** Counts the pixels that differ between two runs. A picture fails when more than 0.1 % of it changed. */
async function comparar(a, b) {
  const sharp = req('sharp'), peores = []; let n = 0, mal = 0;
  for (const slug of fs.readdirSync(a).filter((d) => fs.statSync(path.join(a, d)).isDirectory())) for (const f of fs.readdirSync(path.join(a, slug))) {
    const pb = path.join(b, slug, f);
    if (!fs.existsSync(pb)) { console.error('FALTA', slug, f); mal++; continue; }
    const [x, y] = await Promise.all([path.join(a, slug, f), pb].map((p) => sharp(p).removeAlpha().raw().toBuffer()));
    let dif = 0;
    if (x.length !== y.length) dif = x.length / 3;
    else for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 36) dif++;
    const pct = (100 * dif) / (x.length / 3); n++;
    if (pct > 0) peores.push([pct, `${slug}/${f}`]);
    if (pct > 0.1) mal++;
  }
  peores.sort((p, q) => q[0] - p[0]);
  for (const [pct, f] of peores.slice(0, 25)) console.log(pct.toFixed(3).padStart(8) + ' %  ' + f);
  console.log(`${n} imágenes, ${peores.length} con algún píxel distinto, ${mal} por encima de 0,1 %`);
  return mal ? 1 : 0;
}
