// Trims the read-aloud engine's data (docs/tts-navegador.md). The package ships the espeak-ng
// dictionaries of every language (18 MB); the site speaks Spanish and Welsh (src/lib/tts-voces.ts).
// Only dictionaries no text can reach are dropped: a foreign letter inside a Spanish or Welsh text is
// read with its own language's dictionary, or by its English name, and espeak does not survive a
// missing one: every sentence after it fails. `--alcance` finds the list again, after a new version
// of the package or a new voice:
//
//   node scripts/tts_datos.mjs --alcance [espeak voice …]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PIPER = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@diffusionstudio', 'piper-wasm', 'build');

/** Dictionaries kept: the languages of the voices, then those a foreign letter or symbol calls for. */
export const DE_LAS_VOCES = ['es', 'cy'];
export const DE_OTRAS_LETRAS = ['en', 'el', 'hy', 'ka', 'ko', 'hi', 'bn', 'pa', 'gu', 'ta', 'te', 'kn', 'ml', 'si'];
export const DICCIONARIOS = [...DE_LAS_VOCES, ...DE_OTRAS_LETRAS];
/** The espeak voices the two models may ask for (Daniela's config names one of the Spanish ones). */
export const VOCES_ESPEAK = ['es', 'es-419', 'cy'];

const LISTA = /loadPackage\((\{"files":\[.*?\],"remote_package_size":\d+\})\)/;
const NOMBRE = 'REMOTE_PACKAGE_BASE="piper_phonemize.data"';
const idiomaDe = (filename) => filename.match(/^\/espeak-ng-data\/([a-z]+)_dict$/)?.[1] ?? null;

/** The packed files as the loader lists them: { filename, start, end }. */
export function lista(js) {
  const m = js.match(LISTA);
  if (!m) throw new Error('tts_datos: the file list was not found; the package changed its loader');
  return JSON.parse(m[1]).files;
}

/**
 * The loader and its data file without the dictionaries left out of `keep`; every other file stays, byte
 * for byte. The loader asks for its data as `piper_phonemize.data?v=<hash>`, so a browser never pairs the
 * new list with an older copy of the data it had stored.
 */
export function recortar(js, data, keep = DICCIONARIOS) {
  const files = lista(js);
  if (files.at(-1).end !== data.length) throw new Error('tts_datos: the file list and the data do not match');
  const here = new Set(files.map((f) => idiomaDe(f.filename)));
  const missing = keep.filter((l) => !here.has(l));
  if (missing.length) throw new Error(`tts_datos: no dictionary for ${missing.join(', ')}`);
  if (js.split(NOMBRE).length !== 2) throw new Error('tts_datos: the data file name was not found; the package changed its loader');
  const parts = [];
  const out = [];
  let at = 0;
  for (const f of files) {
    const l = idiomaDe(f.filename);
    if (l && !keep.includes(l)) continue;
    const bytes = data.subarray(f.start, f.end);
    parts.push(bytes);
    out.push({ ...f, start: at, end: at + bytes.length });
    at += bytes.length;
  }
  const trimmed = Buffer.concat(parts);
  const v = createHash('sha256').update(trimmed).digest('hex').slice(0, 10);
  const loader = js
    .replace(LISTA, () => `loadPackage(${JSON.stringify({ files: out, remote_package_size: at })})`)
    .replace(NOMBRE, `REMOTE_PACKAGE_BASE="piper_phonemize.data?v=${v}"`);
  return { js: loader, data: trimmed };
}

export const original = () => ({ js: readFileSync(join(PIPER, 'piper_phonemize.js'), 'utf8'), data: readFileSync(join(PIPER, 'piper_phonemize.data')) });

/**
 * What the engine says for each text, in a new copy of it (its memory fills up after some dozens of calls).
 * Returns the printed lines and the dictionaries it opened.
 */
export async function fonemas({ js, data }, voz, textos) {
  const abiertos = new Set();
  const code = js.replace('function ___syscall_openat(dirfd,path,flags,varargs){', '$&moduleArg.abre(UTF8ToString(path));');
  if (code === js) throw new Error('tts_datos: the open call was not found; the package changed its loader');
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', '__filename', '__dirname', code)(mod, mod.exports, createRequire(import.meta.url), join(PIPER, 'x.js'), PIPER);
  const lineas = [];
  const m = await mod.exports({
    wasmBinary: readFileSync(join(PIPER, 'piper_phonemize.wasm')),
    getPreloadedPackage: () => data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    print: (l) => lineas.push(l),
    printErr: (l) => lineas.push(`error: ${l}`),
    abre: (p) => {
      const l = idiomaDe(p);
      if (l) abiertos.add(l);
    },
  });
  m.callMain(['-l', voz, '--input', JSON.stringify(textos.map((text) => ({ text }))), '--espeak_data', '/espeak-ng-data']);
  return { lineas, abiertos };
}

/** Every character of the scripts' planes, `n` to a line, apart or joined in words. */
export function todasLasLetras(n = 16, sep = ' ') {
  const chars = [];
  for (let c = 0x21; c < 0x20000; c++) if (c < 0xd800 || c >= 0xf900) chars.push(String.fromCodePoint(c));
  const out = [];
  for (let i = 0; i < chars.length; i += n) out.push(chars.slice(i, i + n).join(sep));
  return out;
}

/** The dictionaries a voice opens, over every character there is. */
export async function alcance(paquete, voz, textos, lote = 64) {
  const out = new Set();
  for (let i = 0; i < textos.length; i += lote) for (const l of (await fonemas(paquete, voz, textos.slice(i, i + lote))).abiertos) out.add(l);
  return [...out].sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] !== '--alcance') {
    console.error('usage: node scripts/tts_datos.mjs --alcance [espeak voice …]');
    process.exit(1);
  }
  const voces = process.argv.length > 3 ? process.argv.slice(3) : VOCES_ESPEAK;
  const textos = [...todasLasLetras(), ...todasLasLetras(4, '').map((w) => `${w} a${w} ${w}9`)];
  for (const voz of voces) {
    const l = await alcance(original(), voz, textos);
    const falta = l.filter((x) => !DICCIONARIOS.includes(x));
    console.log(`${voz}: ${l.join(' ')}${falta.length ? `; NOT KEPT: ${falta.join(' ')}` : ''}`);
    if (falta.length) process.exitCode = 1;
  }
}
