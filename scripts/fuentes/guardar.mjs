// Private copies of the web pages the facts cite (#197): one MHTML and one full-page image per page, in a folder
// outside the repository. The public crop is cut from these copies (recortar.mjs), so a site is asked once.
//   node scripts/fuentes/guardar.mjs <private folder> [--solo <text in the URL> | --lista <file, one address per line>]
// --lista takes addresses the facts do not cite by themselves, or that are archives already (web.archive.org).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { citedPages, sourceSlug } from './paginas.mjs';

const [dir, flag, only] = process.argv.slice(2);
if (!dir) throw new Error('usage: guardar.mjs <private folder> [--solo <text>]');
const PAUSE = 11000; // between two requests to the same site (elchubut.com.ar asks for 10 s in its robots.txt)
const pages = flag === '--lista' ? fs.readFileSync(only, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean) : citedPages().filter((u) => flag !== '--solo' || u.includes(only));
const last = new Map();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, locale: 'es-AR' });
// Sites take turns, so the pause of one is spent on the others.
const queues = Object.values(Object.groupBy(pages, (u) => new URL(u).host));
const order = [];
for (let i = 0; queues.some((q) => q[i]); i++) for (const q of queues) if (q[i]) order.push(q[i]);
let ok = 0;
for (const url of order) {
  const out = path.join(dir, sourceSlug(url));
  if (fs.existsSync(path.join(out, 'pagina.mhtml'))) { ok++; continue; }
  const host = new URL(url).host;
  await new Promise((r) => setTimeout(r, Math.max(0, (last.get(host) ?? 0) + PAUSE - Date.now())));
  const page = await context.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const type = res?.headers()['content-type'] ?? '';
    if (!res?.ok() || !type.includes('html')) { console.log('SKIP', res?.status(), type, url); continue; }
    await page.waitForTimeout(4000);
    const cdp = await context.newCDPSession(page);
    const { data } = await cdp.send('Page.captureSnapshot', { format: 'mhtml' });
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, 'pagina.jpg'), type: 'jpeg', quality: 70, fullPage: true }).catch(() => {});
    fs.writeFileSync(path.join(out, 'pagina.json'), JSON.stringify({ url, final: page.url(), fecha: new Date().toISOString().slice(0, 10), titulo: await page.title() }, null, 1));
    fs.writeFileSync(path.join(out, 'pagina.mhtml'), data);
    ok++;
  } catch (e) {
    console.log('FAIL', String(e.message).split('\n')[0], url);
  } finally {
    last.set(host, Date.now());
    await page.close();
  }
}
await browser.close();
console.log(`${ok} of ${order.length} pages saved`);
