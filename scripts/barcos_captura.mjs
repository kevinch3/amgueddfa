/**
 * The pictures of the ships' pages (public/barcos/): the still of each ship with a 3D model, which her page shows while the 3D
 * loads or without it (<id>.webp), and the share image of each ship with a page (<id>.jpg): the 3D view, or the silhouette on
 * paper. Run after changing a model (src/lib/barcos/mimosa.ts, vesta.ts, escena.ts) or silueta.ts, or adding a ship:
 *   node scripts/barcos_captura.mjs                             all of them
 *   node scripts/barcos_captura.mjs --siluetas                  only the silhouettes (no 3D)
 *   node scripts/barcos_captura.mjs --barco vesta               only the pictures of that ship
 *   node scripts/barcos_captura.mjs [--barco vesta] <out-dir> <view> …    only takes those 3D views (the Mimosa's by default), to look at them
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), soloSiluetas = args[0] === '--siluetas', uno = args[0] === '--barco' ? args[1] : undefined, [salida, ...vistas] = soloSiluetas ? [] : args.slice(uno ? 2 : 0);
if (args[0] === '--barco' && !uno) throw new Error('--barco: which one?');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'barcos-'));
await build({ stdin: { contents: "export { silueta, marcoDe } from './src/lib/barcos/silueta'; export { BARCOS, naves } from './src/lib/barcos'; export { MODELOS } from './src/lib/barcos/cruces';", resolveDir: RAIZ, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: path.join(tmp, 's.mjs') });
const { silueta, marcoDe, BARCOS, naves, MODELOS } = await import(path.join(tmp, 's.mjs'));
if (uno && !naves(BARCOS).some((b) => b.id === uno)) throw new Error(`${uno}: no ship with that id and a page`);
for (const m of Object.keys(MODELOS)) {
  await build({ stdin: { contents: `import { montar } from './src/lib/barcos/${m}'; window.escena = montar(document.querySelector('#e'), () => {});`, resolveDir: RAIZ, loader: 'ts' }, bundle: true, format: 'iife', outfile: path.join(tmp, `${m}.js`) });
  fs.writeFileSync(path.join(tmp, `${m}.html`), `<!doctype html><style>body{margin:0}#e{width:100vw;height:100vh}canvas{display:block;width:100%;height:100%}</style><div id="e"></div><script src="${m}.js"></script>`);
}
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const foto = async (m, vista, width, height) => {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => console.error(m, vista, e.message));
  await page.goto(`file://${path.join(tmp, `${m}.html`)}`);
  await page.evaluate((v) => window.escena.ir(v, true), vista);
  await page.waitForTimeout(700);
  const png = await page.screenshot();
  await page.close();
  return png;
};
if (vistas.length) {
  fs.mkdirSync(salida, { recursive: true });
  for (const v of vistas) await sharp(await foto(naves(BARCOS).find((b) => b.id === (uno ?? 'mimosa')).modelo, v, 1000, 800)).toFile(path.join(salida, `${v}.png`));
} else {
  const dir = path.join(RAIZ, 'public/barcos');
  fs.mkdirSync(dir, { recursive: true });
  const cuales = naves(BARCOS).filter((b) => !uno || b.id === uno);
  if (!soloSiluetas) for (const b of cuales.filter((x) => x.modelo)) {
    await sharp(await foto(b.modelo, 'barco', 1200, 960)).webp({ quality: 80 }).toFile(path.join(dir, `${b.id}.webp`));
    await sharp(await foto(b.modelo, 'barco', 1200, 630)).jpeg({ quality: 82 }).toFile(path.join(dir, `${b.id}.jpg`));
  }
  for (const b of cuales.filter((x) => !x.modelo)) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(`<!doctype html><style>body{margin:0;height:630px;display:grid;place-content:center;justify-items:center;gap:56px;background:#f3efe6;color:#22282b;font:600 64px Georgia,'URW Palladio L',serif}svg{width:1000px}</style>${silueta(b, marcoDe(b))}<div>${b.nombre}, ${b.anio}</div>`);
    await sharp(await page.screenshot()).jpeg({ quality: 82 }).toFile(path.join(dir, `${b.id}.jpg`));
    await page.close();
  }
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
