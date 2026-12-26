# Lectura en voz alta local (TTS en navegador)

Los artículos editoriales (`/eisteddfod/articulos/…`) y los artículos de prensa (`/prensa/…`) en castellano y en galés pueden escucharse directamente en el navegador, sin enviar texto a servidores externos.

## Arquitectura

- **Motor de inferencia**: `onnxruntime-web` (`1.21.0`, licencia MIT), ejecutado en un Web Worker dedicado (`src/workers/tts.worker.ts`) usando exclusivamente el backend WASM SIMD en un hilo (`numThreads = 1`), compatible con GitHub Pages (sin cabeceras COOP/COEP) y sin requerir WebGPU.
- **Fonetización**: `@diffusionstudio/piper-wasm` (`1.0.0`, licencia MIT, que empaqueta `piper_phonemize` y `espeak-ng` bajo GPL-3.0). Los binarios WASM y `piper_phonemize.data` se copian a `public/tts/` en `postinstall` y `build` mediante `scripts/copy_tts_assets.mjs` (~16 MB en total).
- **Diccionarios** (`scripts/tts_datos.mjs`): el paquete trae los de todos los idiomas (18 MB) y se copian solo los que un texto en castellano o en galés puede pedir (2,3 MB): `es`, `cy` y otros 14. No alcanza con los dos de las voces: una letra griega o un «ł» en medio de un texto se leen con el diccionario de su idioma o con el inglés, y si falta, el motor se rompe y no lee nada más. La lista sale de pasarle al motor todos los caracteres de los dos primeros planos de Unicode, donde están las escrituras en uso (`node scripts/tts_datos.mjs --alcance`); `tests-js/tts-datos.test.ts` comprueba que el recorte dice lo mismo que el paquete entero.
- **Preprocesamiento de texto** (`src/lib/tts-texto.ts`): extrae títulos y párrafos omitiendo tarjetas incrustadas y metadatos, normaliza tipografía histórica (comillas, rayas, saltos de línea, abreviaturas) y divide el texto en oraciones cortas (≤ 200 caracteres) para síntesis progresiva con buffer anticipado de un fragmento.
- **Almacenamiento persistente** (`src/lib/tts-cache.ts`): descarga los modelos bajo demanda al pulsar el botón de escucha, verifica su SHA-256 mediante `crypto.subtle.digest` antes de guardarlos en IndexedDB (`amgueddfa-tts`). Se borran desde la página de privacidad.
- **Reproducción** (`src/scripts/tts-motor.ts`): genera WAV PCM de 16 bits a 22 050 Hz y los reproduce con `HTMLAudioElement` (`preservesPitch = true`, velocidad única de 0,85: `VELOCIDAD_TTS`), liberando cada `Blob` URL al terminar y exponiendo controles en `navigator.mediaSession`.

## Reproductor y accesibilidad

`ListenButton.astro` (junto a cada texto) abre `ListenBar.astro`, una barra mínima fija abajo; `src/scripts/tts-ui.ts` los une.

- **Controles**: reproducir/pausar y cerrar, de 44 px, con ícono y nombre accesible que cambia con el estado. La voz solo se descarga con una segunda pulsación, que dice cuánto pesa.
- **Foco**: al abrir pasa al botón de reproducir; al cerrar (✕ o Escape dentro de la barra) vuelve al botón «Escuchar» de origen. Mientras descarga se usa `aria-disabled`, no `disabled`, para no perder el foco.
- **Lector de pantalla**: solo se anuncian la descarga (cada 25 %), la preparación y los errores. Durante la lectura la región viva calla, para no hablar encima de la voz.
- **Nada queda tapado**: con la barra abierta la página gana su alto (`--tts-alto`) en `scroll-padding-bottom` y al pie. Respeta el tamaño de texto, el alto contraste, los colores forzados y el movimiento reducido.

## Modelos y licencias

Solo se distribuyen e infieren artefactos `.onnx` y `.onnx.json`. Los checkpoints de entrenamiento `.ckpt` (Pickle) quedan estrictamente excluidos.

| Idioma | Modelo | Hablante por defecto | Tamaño | SHA-256 | Licencia |
|---|---|---|---|---|---|
| `es` (Argentina) | `es_AR-daniela-high` (`rhasspy/piper-voices`) | único | 114,2 MB | `7ceb1fc0dab349418c5b54a639ae9ee595212d7c9ea422220d8419163d5cc985` | CC BY-SA 4.0 |
| `cy` (Galés) | `cy_GB-bu_tts` (`techiaith/cy_GB-bu_tts`) | `0` (`benyw-gogledd-pro`, galés del norte) | 77,1 MB | `13511d46f195733c36f5e443be34c0c0dcaf3f43c7e0f8ecd9a1808107e44ac9` | CC0-1.0 |

Para agregar un idioma o voz en el futuro, basta añadir una entrada en `VOCES_TTS` en `src/lib/tts-voces.ts` y subir su `.onnx` + `.onnx.json` a `media.amgueddfa.org/tts/`. Si es otro idioma, agregarlo también a `DE_LAS_VOCES` y `VOCES_ESPEAK` en `scripts/tts_datos.mjs` y volver a correr `--alcance` (también al cambiar de versión el paquete).

## Alojamiento en R2 y CORS

Los modelos se sirven desde `https://media.amgueddfa.org/tts/` (configurable con `PUBLIC_TTS_BASE` para pruebas locales):

1. En el bucket R2 `amgueddfa-media`, configurar una regla CORS que permita `GET` y `HEAD` desde `https://amgueddfa.org` (y `http://localhost:4321` en desarrollo).
2. Subir los artefactos verificados con:
   ```bash
   python3 -m scripts.tts_upload --upload
   ```
   (sin `--upload` ejecuta en modo `--dry-run`).

## Requisitos de navegador y limitaciones conocidas

- **Requisitos**: navegador moderno con soporte de WebAssembly SIMD, Web Workers, `crypto.subtle` e IndexedDB (Chromium/Chrome, Firefox, Safari 16.4+ en escritorio y móvil).
- **Memoria en móviles**: se mantiene una única sesión ONNX activa por vez (se libera con `session.release()` al cambiar de idioma). En dispositivos móviles con poca RAM, la primera inicialización del modelo `es_AR-daniela-high` (114 MB) puede tardar varios segundos.
- **Texto histórico**: la ortografía antigua o variantes tipográficas de *Y Drafod* (1916) y los nombres propios galeses dentro de artículos en castellano pueden pronunciarse de forma aproximada según las reglas de `espeak-ng`.
- **Lectura en curso**: cambiar de artículo o recargar la página detiene la síntesis; en modo prensa solo se habilita para artículos legibles (`transcrito` o `revisado`), excluyendo avisos clasificados (`tipo=aviso`).
