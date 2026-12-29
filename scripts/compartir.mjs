/**
 * The pictures a page is shared with when it has none of its own (public/compartir/, 1200 × 630): one per section, made of
 * the museum's own public papers and drawings. No title on them, so one picture serves the seven languages.
 * Which page takes which: src/lib/compartir.ts. Needs `media/`. Run after changing a card:
 *   node scripts/compartir.mjs [name …]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'src/data/catalog.json'), 'utf8'));
const items = catalogo.items ?? catalogo;
const jpeg = async (s) => `data:image/jpeg;base64,${(await s.jpeg({ quality: 90 }).toBuffer()).toString('base64')}`;
/** The first page of a public document, from its top. */
const papel = async (id) => {
  const i = items.find((x) => x.id === id);
  if (!i || i.restricted || i.hidden) throw new Error(`${id}: not a public document`);
  return jpeg(sharp(path.join(RAIZ, 'media', id, 'p01.webp')).resize(660, 900, { fit: 'cover', position: 'top' }));
};
const lugar = (id) => jpeg(sharp(path.join(RAIZ, 'public/lugares/miniaturas', `${id}.jpg`)));
const hojas = (srcs) => srcs.map((s, k) => {
  const d = k - (srcs.length - 1) / 2;
  return `<img class="hoja" src="${s}" style="left:${600 + d * 300 - 165}px;top:${88 + Math.abs(d) * 18}px;transform:rotate(${d * 4}deg);z-index:${9 - Math.abs(d)}">`;
}).join('');
const casa = '<svg viewBox="0 0 36 36" width="118"><path d="M2 18 18 4l16 14z" fill="#8c3f2b"/><path d="M5 18h26v16H5z" fill="#c4694c"/><path d="M15 34V24h6v10z" fill="#5b2f22"/><path d="M5 23h9M22 23h9M5 28h9M22 28h9" stroke="#8c3f2b"/></svg>';
const persona = '<svg viewBox="0 0 20 44" width="56"><g fill="#2c4a4c"><circle cx="10" cy="7" r="5.5"/><path d="M3 42V22a7 7 0 0 1 14 0v20z"/></g></svg>';

const TARJETAS = {
  museo: async () => `<img class="fondo" src="${await lugar('capilla-moriah')}">`,
  eisteddfod: async () => hojas(await Promise.all(['8349af79af40', 'c5d639366751', '88833f04f52d'].map(papel))),
  prensa: async () => hojas(await Promise.all(['2b3064093aea', 'a9ae5954a6c0', '9fa9b121d590'].map(papel))),
  cartas: async () => hojas(await Promise.all(['edc02ee4a8c6', '1b126cfe2d53', '5f287599cc4f'].map(papel))),
  'colonia-1882': async () => `<div class="ano">1882</div><div class="fila" style="top:300px">${casa.repeat(7)}</div><div class="fila" style="top:430px">${persona.repeat(13)}</div>`,
  lugares: async () => `<div class="cuadros">${(await Promise.all(['capilla-bethel-trevelin', 'molino-nant-fach', 'punta-cuevas', 'capilla-seion-bryn-gwyn'].map(lugar))).map((s) => `<img src="${s}">`).join('')}</div>`,
};

const silla = fs.readFileSync(path.join(RAIZ, 'public/favicon.svg'), 'utf8');
const pagina = (dentro) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:#f3efe6;color:#22282b}
.toldo{position:absolute;z-index:20;inset:0 0 auto;border-top:9px solid #566b6a}
.toldo i{display:block;height:50px;background:radial-gradient(circle at 20px 27px,#7f9493 20px,transparent 20.5px) 0 0/40px 50px repeat-x,linear-gradient(#7f9493 27px,transparent 27px)}
.hoja{position:absolute;width:330px;height:450px;object-fit:cover;object-position:top;border:1px solid #b9b19f;box-shadow:0 6px 18px #0003;background:#fff}
.fondo{position:absolute;inset:0;width:1200px;height:630px;object-fit:cover}
.cuadros{position:absolute;inset:0 0 88px;display:grid;grid-template:1fr 1fr/1fr 1fr;gap:4px}.cuadros img{width:100%;height:100%;object-fit:cover;min-height:0}
.ano{position:absolute;top:80px;width:100%;text-align:center;font:700 190px/1.1 'Palatino Linotype','URW Palladio L',P052,Georgia,serif}
.fila{position:absolute;width:100%;display:flex;justify-content:center;align-items:end;gap:18px}
.marca{position:absolute;z-index:20;inset:auto 0 0;height:88px;background:#fdfcf8;border-top:1px solid #d5cdbb;display:flex;align-items:center;justify-content:center;gap:18px;font:600 44px/1 'Palatino Linotype','URW Palladio L',P052,Georgia,serif}
.marca svg{height:58px;width:46px}
</style>${dentro}<div class="toldo"><i></i></div><div class="marca">${silla}Amgueddfa</div>`;

const pedidas = process.argv.slice(2);
const dir = path.join(RAIZ, 'public/compartir');
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true });
for (const [nombre, hacer] of Object.entries(TARJETAS)) {
  if (pedidas.length && !pedidas.includes(nombre)) continue;
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(pagina(await hacer()), { waitUntil: 'load' });
  await sharp(await page.screenshot()).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(dir, `${nombre}.jpg`));
  await page.close();
}
await browser.close();
