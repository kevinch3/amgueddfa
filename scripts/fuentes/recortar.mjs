// Public captures cut from the private copies (guardar.mjs): the headline, date, author and the chosen lines of each
// page, without photos. Works offline.
//   node scripts/fuentes/recortar.mjs <private folder> <output folder> [--solo <slug>]
// Which lines: <private folder>/recortes.json, { "<slug>": { "fragmentos": ["…"], "titulo"?: "…" } }, written by hand
// after reading the page (they must support the fact, and never name a child). Two options for old pages: "lineas": true
// when the page parts its lines with <br> (each one is then cut by itself), and "oscuro": true when its text is light,
// made for a dark background. Writes <output>/<slug>.webp and
// src/data/fuentes-capturas.json.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const [dir, out, flag, only] = process.argv.slice(2);
if (!dir || !out) throw new Error('usage: recortar.mjs <private folder> <output folder> [--solo <slug>]');
const MANIFEST = new URL('../../src/data/fuentes-capturas.json', import.meta.url);
/** Where each site prints its date and author. */
const BYLINE = '.mvp-author-info-date time.post-date, .author-name, .nota__firmante, .mb-1.interior_noticia_fecha, .single-title ~ .posted-date, .posted-date, .author-meta, h1.entry-title ~ .entry-meta';

const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const cuts = Object.entries(JSON.parse(fs.readFileSync(path.join(dir, 'recortes.json'), 'utf8'))).filter(([s]) => flag !== '--solo' || s === only);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, offline: true });
let bad = 0;
for (const [slug, cut] of cuts) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, slug, 'pagina.json'), 'utf8'));
  const page = await context.newPage();
  await page.goto(`file://${path.resolve(dir, slug, 'pagina.mhtml')}`, { waitUntil: 'load' });
  const res = await page.evaluate(({ cut, BYLINE }) => {
    const clean = (s) => s.replace(/\s+/g, ' ').trim();
    if (cut.lineas) for (const br of document.querySelectorAll('br')) {
      const line = document.createElement('span');
      const inline = (n) => n && n.nodeName !== 'BR' && (n.nodeType !== 1 || (getComputedStyle(n).display.startsWith('inline') && !n.querySelector('br')));
      while (inline(br.previousSibling)) line.prepend(br.previousSibling);
      if (clean(line.textContent)) br.before(line); else line.remove();
      const run = [];
      for (let n = br.nextSibling; inline(n); n = n.nextSibling) run.push(n);
      if ((run.at(-1) ?? br).nextSibling?.nodeName === 'BR' || !run.length) continue; // that <br> closes its own line
      const last = document.createElement('span');
      br.after(last);
      last.append(...run);
    }
    const all = [...document.querySelectorAll('body *')].filter((e) => !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(e.tagName));
    const smallest = (text) => {
      const has = all.filter((e) => clean(e.textContent).includes(clean(text)) && e.getClientRects().length);
      return has.find((e) => ![...e.children].some((c) => has.includes(c)));
    };
    // A blog's own name is an h1 too, so the entry's title goes first.
    const title = cut.titulo ? smallest(cut.titulo) : [...document.querySelectorAll('h1.entry-title'), ...document.querySelectorAll('h1')].find((e) => clean(e.innerText).length > 15) ?? [...document.querySelectorAll('h2')].find((e) => clean(e.innerText).length > 15);
    const keep = new Set(title ? [title] : []);
    const top = title?.getBoundingClientRect().top ?? 0;
    for (const e of document.querySelectorAll(BYLINE)) if (Math.abs(e.getBoundingClientRect().top - top) < 1500) keep.add(e);
    const missing = [];
    const groups = new Map();
    for (const f of cut.fragmentos) {
      const e = smallest(f);
      if (e) groups.set(e, [...(groups.get(e) ?? []), f]);
      else missing.push(f);
    }
    // A long paragraph is cut to the chosen lines; […] marks what was left out.
    for (const [e, list] of groups) {
      const full = clean(e.textContent);
      list.sort((a, b) => full.indexOf(clean(a)) - full.indexOf(clean(b)));
      let text = '';
      let end = 0;
      for (const f of list.map(clean)) {
        const at = full.indexOf(f);
        text += (full.slice(end, at).trim() ? `${text ? ' ' : ''}[…] ` : text ? ' ' : '') + f;
        end = at + f.length;
      }
      if (full.slice(end).trim()) text += ' […]';
      e.textContent = text;
      e.style.setProperty('text-align', 'left', 'important');
      keep.add(e);
    }
    const kept = [...keep];
    if (cut.titulo && title) { // a catalogue card: its name is printed white on a coloured band
      title.textContent = clean(title.textContent);
      title.style.setProperty('color', '#222', 'important');
    }
    if (cut.oscuro) for (const e of kept) e.style.setProperty('color', '#222', 'important');
    // Text of the page that sits beside a kept line, in the same block.
    for (const e of all) if (e.isConnected && kept.some((k) => e !== k && e.contains(k))) for (const n of [...e.childNodes]) if (n.nodeType === 3 && n.textContent.trim()) n.remove();
    for (const e of all) {
      if (!e.isConnected) continue;
      const photo = ['IMG', 'PICTURE', 'VIDEO', 'IFRAME', 'SVG', 'svg', 'FIGURE', 'CANVAS'].includes(e.tagName);
      if (photo || !kept.some((k) => k === e || k.contains(e) || e.contains(k))) { e.style.setProperty('display', 'none', 'important'); continue; }
      for (const [k, v] of [['background-image', 'none'], ['min-height', '0'], ['position', 'static'], ['float', 'none'], ['max-height', 'none'], ['visibility', 'visible'], ['opacity', '1'], ['transform', 'none']]) e.style.setProperty(k, v, 'important');
      if (kept.some((k) => e !== k && e.contains(k))) for (const [k, v] of [['margin', '0'], ['padding', '0'], ['width', 'auto'], ['height', 'auto'], ['display', 'block'], ['border', '0'], ['background', '#fff'], ['overflow', 'visible']]) e.style.setProperty(k, v, 'important');
      if (kept.includes(e)) { e.style.setProperty('display', 'block', 'important'); e.style.setProperty('margin', '0 0 12px', 'important'); if (e !== title) e.style.setProperty('line-height', '1.5', 'important'); e.style.setProperty('width', 'auto', 'important'); }
    }
    document.head.append(Object.assign(document.createElement('style'), { textContent: '*::before,*::after{display:none!important}' }));
    document.documentElement.style.cssText += ';background:#fff!important;height:auto!important;min-height:0!important';
    document.body.style.cssText += ';background:#fff!important;height:auto!important;min-height:0!important;padding:18px 18px 6px!important;margin:0!important;width:420px!important;box-sizing:border-box!important';
    // Without a doctype the body always fills the window: there the last kept line says where the page ends.
    const h = document.compatMode === 'BackCompat' ? Math.max(...kept.map((e) => e.getBoundingClientRect().bottom)) + 18 : document.body.getBoundingClientRect().height;
    return { missing, titulo: clean(title?.innerText ?? ''), h: Math.ceil(h) };
  }, { cut, BYLINE });
  if (res.missing.length || !res.titulo || res.h < 60 || res.h > 2500) { bad++; console.log('CHECK', slug, res, meta.url); }
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 420, height: Math.min(res.h, 2500) }, fullPage: true });
  await sharp(png).webp({ quality: 82 }).toFile(path.join(out, `${slug}.webp`));
  manifest[slug] = { fecha: meta.fecha, titulo: res.titulo, texto: cut.fragmentos.join(' […] '), w: 420, h: Math.min(res.h, 2500) };
  await page.close();
}
await browser.close();
fs.writeFileSync(MANIFEST, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
console.log(`${cuts.length} captures, ${bad} to check`);
