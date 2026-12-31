/**
 * The order of «Cartas de la colonia» (src/scripts/cartas.ts, cartas-serie.ts), in a real browser and on small pages of
 * its own: two people, three letters. The scripts are bundled here, so no build of the site is needed. Skipped where
 * there is no Chrome.
 */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const SITIO = 'http://prueba.test';

const carta = (id: string, orden: number) =>
  `<li id="${id}" data-orden="${orden}" tabindex="-1"><p class="ct-leer"><a href="/recortes/${id}/#a2">Leer la carta</a></p></li>`;
const LISTA = `<div data-cartas>
<button type="button" data-ver="persona" aria-pressed="true">Por persona</button><button type="button" data-ver="ano" aria-pressed="false">Por año</button>
<ol data-por-ano></ol>
<section id="ana"><ol>${carta('ana-1870', 0)}${carta('ana-1890', 2)}</ol></section>
<section id="beto"><ol>${carta('beto-1880', 1)}</ol></section></div>`;
const CARTA = `<p class="np-serie"><a href="/cartas/#beto-1880">Cartas</a></p>
<nav class="np-pasos"><a href="/recortes/ana-1890/?l=cy">Carta siguiente</a></nav><a id="otro" href="/prensa/">Prensa</a>`;

async function script(entry: string): Promise<string> {
  const salida = await build({
    configFile: false, logLevel: 'silent', publicDir: false,
    build: { write: false, lib: { entry, formats: ['es'] }, rollupOptions: { output: { codeSplitting: false } } },
  });
  const [{ output }] = salida as unknown as { output: { code?: string }[] }[];
  return output[0].code!.replaceAll('</script', '<\\/script');
}
const pagina = (cuerpo: string, js: string) => `<!DOCTYPE html><html lang="es-AR"><meta charset="utf-8"><title>x</title>${cuerpo}<script type="module">${js}</script></html>`;

describe.skipIf(!existsSync(CHROME))('the order of the letters', () => {
  let navegador: Browser;
  let lista = '';
  let una = '';
  beforeAll(async () => {
    lista = pagina(LISTA, await script('src/scripts/cartas.ts'));
    una = pagina(CARTA, await script('src/scripts/cartas-serie.ts'));
    navegador = await chromium.launch({ executablePath: CHROME, headless: true });
  }, 60000);
  afterAll(() => navegador?.close());

  async function abrir(direccion: string): Promise<Page> {
    const p = await navegador.newPage();
    p.setDefaultTimeout(5000);
    await p.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: new URL(r.request().url()).pathname === '/cartas/' ? lista : una }));
    await p.goto(SITIO + direccion);
    return p;
  }
  const donde = (p: Page) => p.url().slice(SITIO.length);
  const pulsado = (p: Page) => p.locator('[aria-pressed="true"]').textContent();
  const porAno = (p: Page) => p.locator('[data-por-ano] > li').evaluateAll((els) => els.map((e) => e.id));
  const deAna = (p: Page) => p.locator('#ana li').evaluateAll((els) => els.map((e) => e.id));

  it('opens by person, and by year when the address says so', async () => {
    const p = await abrir('/cartas/');
    expect(await pulsado(p)).toBe('Por persona');
    expect(await porAno(p)).toEqual([]);
    await p.goto(`${SITIO}/cartas/?orden=ano`);
    expect(await pulsado(p)).toBe('Por año');
    expect(await porAno(p)).toEqual(['ana-1870', 'beto-1880', 'ana-1890']);
    await p.close();
  });

  it('writes the order in the address and in the links, and takes it away', async () => {
    const p = await abrir('/cartas/');
    const enlace = p.locator('#beto-1880 a');
    await p.click('[data-ver="ano"]');
    expect(donde(p)).toBe('/cartas/?orden=ano');
    expect(await enlace.getAttribute('href')).toBe('/recortes/beto-1880/?orden=ano#a2');
    await p.click('[data-ver="persona"]');
    expect(donde(p)).toBe('/cartas/');
    expect(await enlace.getAttribute('href')).toBe('/recortes/beto-1880/#a2');
    expect(await deAna(p)).toEqual(['ana-1870', 'ana-1890']);
    await p.close();
  });

  it('Back from a letter finds the order and the letter', async () => {
    const p = await abrir('/cartas/?orden=ano');
    await p.click('#beto-1880 a');
    await p.waitForURL('**/recortes/**');
    await p.goBack();
    expect(donde(p)).toBe('/cartas/?orden=ano#beto-1880');
    expect(await pulsado(p)).toBe('Por año');
    await p.close();
  });

  it("the letter's own link to the list keeps the order, also after the next letter", async () => {
    const p = await abrir('/cartas/?orden=ano');
    await p.click('#beto-1880 a');
    await p.waitForURL('**/recortes/beto-1880/**');
    await p.click('.np-pasos a');
    await p.waitForURL('**/recortes/ana-1890/**');
    expect(donde(p)).toBe('/recortes/ana-1890/?l=cy&orden=ano');
    expect(await p.getAttribute('#otro', 'href')).toBe('/prensa/');
    await p.click('.np-serie a');
    await p.waitForURL('**/cartas/**');
    expect(donde(p)).toBe('/cartas/?orden=ano#beto-1880');
    expect(await pulsado(p)).toBe('Por año');
    await p.close();
  });

  it('a letter opened from the list by person links to it as built', async () => {
    const p = await abrir('/recortes/beto-1880/');
    expect(await p.getAttribute('.np-serie a', 'href')).toBe('/cartas/#beto-1880');
    await p.close();
  });
});
