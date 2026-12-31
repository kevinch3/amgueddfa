/**
 * The marks on an issue opened from a search (src/scripts/marcas.ts), in a real browser and on a small page of its
 * own: the script is bundled here, so no build of the site is needed. Skipped where there is no Chrome.
 */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const SITIO = 'http://prueba.test/numero/';

const articulo = (n: number, titulo: string, ...parrafos: string[]) =>
  `<article id="a${n}" class="np-articulo"><h3><span lang="es">${titulo}</span></h3><p class="np-meta">Página 1</p>${parrafos.map((p) => `<p lang="es">${p}</p>`).join('')}</article>`;
const RELLENO = Array.from({ length: 40 }, () => 'Un renglón de relleno.');
const PAGINA = (js: string) => `<!DOCTYPE html><html lang="es-AR"><meta charset="utf-8"><title>x</title>
<style>.np-marcas{position:sticky;top:0} p{min-height:3em}</style>
<a data-idioma="cy" href="/cy/numero/?q=x">Cymraeg</a><a id="ir3" href="#a3">3</a><a id="ir2" href="#a2">2</a>
<div class="np-texto">${articulo(1, 'Uno', 'El presidente.', ...RELLENO, 'Vino la <em>gen</em>te, mucha GENTE.')}${articulo(2, 'Dos', 'Otra gente.')}${articulo(3, 'Tres', 'Nada más.', ...RELLENO)}</div>
<script type="module">${js.replaceAll('</script', '<\\/script')}</script></html>`;

describe.skipIf(!existsSync(CHROME))('the marks on the page', () => {
  let navegador: Browser;
  let html = '';
  beforeAll(async () => {
    const salida = await build({
      configFile: false, logLevel: 'silent', publicDir: false,
      build: { write: false, lib: { entry: 'src/scripts/marcas.ts', formats: ['es'] }, rollupOptions: { output: { codeSplitting: false } } },
    });
    const [{ output }] = salida as unknown as { output: { code?: string }[] }[];
    html = PAGINA(output[0].code!);
    navegador = await chromium.launch({ executablePath: CHROME, headless: true });
  }, 60000);
  afterAll(() => navegador?.close());

  async function abrir(direccion: string): Promise<Page> {
    const p = await navegador.newPage({ viewport: { width: 390, height: 700 } });
    p.setDefaultTimeout(5000);
    await p.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(SITIO + direccion);
    await p.waitForFunction(() => document.querySelector('.np-marcas p')?.textContent);
    return p;
  }
  const ver = (p: Page) => p.evaluate(() => ({
    marcas: [...document.querySelectorAll('mark')].map((m) => `${m.closest('article')!.id}:${m.textContent}`),
    aviso: document.querySelector('.np-marcas p')?.textContent ?? null,
    en: document.querySelector('.np-marcas')?.closest('article')?.id ?? null,
    direccion: location.search + location.hash,
  }));

  it('marks the word as typed, says so, and goes to it', async () => {
    const p = await abrir('?q=gente#a1');
    expect(await ver(p)).toEqual({ marcas: ['a1:gen', 'a1:te', 'a1:GENTE'], aviso: 'Marcamos «gente» en este artículo.', en: 'a1', direccion: '?q=gente#a1' });
    const { top, bottom } = await p.evaluate(() => document.querySelector('mark')!.getBoundingClientRect().toJSON());
    expect(top).toBeGreaterThan(await p.evaluate(() => document.querySelector('.np-marcas')!.getBoundingClientRect().bottom));
    expect(bottom).toBeLessThan(700);
    await p.close();
  });

  it('«Quitar las marcas» leaves the text as it was, and no word in any address', async () => {
    const p = await abrir('?q=gente#a1');
    await p.click('.np-marcas button');
    expect(await ver(p)).toEqual({ marcas: [], aviso: null, en: null, direccion: '#a1' });
    expect(await p.innerHTML('#a1 p:last-child')).toBe('Vino la <em>gen</em>te, mucha GENTE.');
    expect(await p.getAttribute('[data-idioma]', 'href')).toBe('/cy/numero/');
    await p.close();
  });

  it('a word that is not there, HTML included, is said as plain text', async () => {
    const p = await abrir(`?q=${encodeURIComponent('<img src=x onerror=window.mal=1>')}#a3`);
    expect(await ver(p)).toMatchObject({ marcas: [], aviso: 'No encontramos «<img src=x onerror=window.mal=1>» en este texto.', en: 'a3' });
    expect(await p.evaluate(() => [document.querySelectorAll('img').length, 'mal' in window])).toEqual([0, false]);
    await p.close();
  });

  it('another article of the issue: the marks go there, or the word leaves the address; Back brings them', async () => {
    const p = await abrir('?q=gente#a1');
    await p.click('#ir2');
    await p.waitForFunction(() => document.querySelector('#a2 mark'));
    expect(await ver(p)).toMatchObject({ marcas: ['a2:gente'], en: 'a2', direccion: '?q=gente#a2' });
    await p.click('#ir3');
    await p.waitForFunction(() => !document.querySelector('mark'));
    expect(await ver(p)).toEqual({ marcas: [], aviso: null, en: null, direccion: '#a3' });
    await p.goBack();
    await p.waitForFunction(() => document.querySelector('#a2 mark'));
    expect(await ver(p)).toMatchObject({ marcas: ['a2:gente'], direccion: '?q=gente#a2' });
    await p.close();
  });

  it('with large text only the button follows the reader', async () => {
    const p = await abrir('?q=gente#a1');
    expect(await p.evaluate(() => document.querySelector('.np-suelta'))).toBeNull();
    await p.addStyleTag({ content: '.np-marcas { font-size: 90px }' });
    await p.waitForSelector('.np-suelta');
    await p.close();
  });
});
