/**
 * The Mimosa's still picture: what /barcos/ shows while the 3D loads, or without it (public/barcos/mimosa.webp), and its
 * share image (mimosa.jpg). Run after changing src/lib/barcos/mimosa.ts:
 *   node scripts/barcos_captura.mjs [out-dir vista …]     with views, only takes those pictures, to look at them
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [salida, ...vistas] = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'barcos-'));
await build({ stdin: { contents: "import { montar } from './src/lib/barcos/mimosa'; window.escena = montar(document.querySelector('#e'), () => {});", resolveDir: RAIZ, loader: 'ts' }, bundle: true, format: 'iife', outfile: path.join(tmp, 'b.js') });
fs.writeFileSync(path.join(tmp, 'i.html'), '<!doctype html><style>body{margin:0}#e{width:100vw;height:100vh}canvas{display:block;width:100%;height:100%}</style><div id="e"></div><script src="b.js"></script>');
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const foto = async (vista, width, height) => {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => console.error(vista, e.message));
  await page.goto(`file://${path.join(tmp, 'i.html')}`);
  await page.evaluate((v) => window.escena.ir(v, true), vista);
  await page.waitForTimeout(700);
  const png = await page.screenshot();
  await page.close();
  return png;
};
if (vistas.length) {
  fs.mkdirSync(salida, { recursive: true });
  for (const v of vistas) await sharp(await foto(v, 1000, 800)).toFile(path.join(salida, `${v}.png`));
} else {
  const dir = path.join(RAIZ, 'public/barcos');
  fs.mkdirSync(dir, { recursive: true });
  await sharp(await foto('barco', 1200, 960)).webp({ quality: 80 }).toFile(path.join(dir, 'mimosa.webp'));
  await sharp(await foto('barco', 1200, 630)).jpeg({ quality: 82 }).toFile(path.join(dir, 'mimosa.jpg'));
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
