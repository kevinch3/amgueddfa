// Copy only the browser runtime assets needed for local Piper TTS (WASM + espeak-ng data)
// into public/tts/. Models (.onnx / .onnx.json) live on R2 (media.amgueddfa.org/tts/) and are
// downloaded on demand by the browser.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recortar } from './tts_datos.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'tts');
const ortDist = join(root, 'node_modules', 'onnxruntime-web', 'dist');
const piperBuild = join(root, 'node_modules', '@diffusionstudio', 'piper-wasm', 'build');

export function copyTtsAssets() {
  if (!existsSync(ortDist) || !existsSync(piperBuild)) return false;
  mkdirSync(out, { recursive: true });
  for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
    copyFileSync(join(ortDist, f), join(out, f));
  }
  copyFileSync(join(piperBuild, 'piper_phonemize.wasm'), join(out, 'piper_phonemize.wasm'));
  // Only the dictionaries the site's voices can reach (18 MB → 2 MB).
  const { js, data } = recortar(readFileSync(join(piperBuild, 'piper_phonemize.js'), 'utf8'), readFileSync(join(piperBuild, 'piper_phonemize.data')));
  writeFileSync(join(out, 'piper_phonemize.data'), data);
  // Emscripten's factory as an ES module for the Web Worker, with the name of its own data (never an older copy's).
  const datos = js.match(/piper_phonemize\.data\?v=[0-9a-f]+/)[0];
  writeFileSync(join(out, 'piper_phonemize.mjs'), `${js}\nexport default createPiperPhonemize;\nexport const datos = '${datos}';\n`, 'utf8');
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!copyTtsAssets()) {
    console.error('copy_tts_assets: node_modules TTS packages not found');
    process.exitCode = 1;
  }
}
