/**
 * The page images of a PDF (src/lib/derive.ts) with the real pdf.js in a real browser: a stub cannot tell when a new
 * version of the library drops a function. Skipped where there is no Chrome.
 */
import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const SITIO = 'http://prueba.test/';

/** A PDF of `n` empty pages, one taller than wide and the next on its side. */
function pdf(n: number): string {
  const objetos = [
    '<</Type/Catalog/Pages 2 0 R>>',
    `<</Type/Pages/Count ${n}/Kids[${Array.from({ length: n }, (_, i) => `${i + 3} 0 R`).join(' ')}]>>`,
    ...Array.from({ length: n }, (_, i) => `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${i % 2 ? '842 595' : '595 842'}]>>`),
  ];
  let texto = '%PDF-1.4\n';
  const lugares = objetos.map((o, i) => {
    const lugar = texto.length;
    texto += `${i + 1} 0 obj${o}endobj\n`;
    return `${String(lugar).padStart(10, '0')} 00000 n \n`;
  });
  return `${texto}xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${lugares.join('')}trailer<</Size ${objetos.length + 1}/Root 1 0 R>>\nstartxref\n${texto.length}\n%%EOF`;
}

describe.skipIf(!existsSync(CHROME))('the page images of a PDF, in the browser', () => {
  let navegador: Browser;
  const archivos = new Map<string, string>();
  beforeAll(async () => {
    const salida = await build({
      configFile: false, logLevel: 'silent', publicDir: false, base: '/',
      build: { write: false, lib: { entry: 'src/lib/derive.ts', formats: ['es'], fileName: 'derive' }, assetsInlineLimit: 0 },
    });
    for (const { output } of [salida].flat() as unknown as { output: { fileName: string; code?: string; source?: string | Uint8Array }[] }[])
      for (const f of output) archivos.set(`/${f.fileName}`, f.code ?? Buffer.from(f.source ?? '').toString());
    navegador = await chromium.launch({ executablePath: CHROME, headless: true });
  }, 60000);
  afterAll(() => navegador?.close());

  it('makes one webp per page and a thumbnail, and closes the document without failing', async () => {
    const p = await navegador.newPage();
    await p.route('**/*', (r) => {
      const ruta = new URL(r.request().url()).pathname;
      const js = archivos.get(ruta);
      return r.fulfill(js === undefined ? { contentType: 'text/html', body: '<!DOCTYPE html><title>x</title>' } : { contentType: 'text/javascript', body: js });
    });
    await p.goto(SITIO);
    const entrada = [...archivos.keys()].find((f) => /^\/derive\.m?js$/.test(f))!;
    // As text: vitest rewrites the import() of a function, and the browser does not know its version.
    const hecho = await p.evaluate<{ paginas: string[]; miniatura: string }>(`(async () => {
      const { makePages } = await import(${JSON.stringify(entrada)});
      const r = await makePages(new Blob([${JSON.stringify(pdf(2))}]), 'application/pdf');
      const medir = async (b) => { const i = await createImageBitmap(b); return b.type + ' ' + i.width + 'x' + i.height; };
      return { paginas: await Promise.all(r.pages.map(medir)), miniatura: await medir(r.thumb) };
    })()`);
    expect(hecho.paginas).toEqual(['image/webp 848x1200', 'image/webp 1200x848']);
    expect(hecho.miniatura).toMatch(/^image\/webp \d+x320$/);
  }, 60000);
});
