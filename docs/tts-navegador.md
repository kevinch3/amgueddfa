# Lectura en voz alta («Escuchar»)

Los artículos (`/eisteddfod/articulos/…`), `/plebiscito-1902/`, los números y recortes de prensa (`/prensa/…`) y las páginas de los barcos pueden escucharse, en castellano y en galés. Diseño: `docs/superpowers/specs/2026-12-29-escuchar-voz-del-aparato-design.md`.

| Idioma | Voz | Descarga | Adónde va el texto |
|---|---|---|---|
| Castellano | la instalada en el aparato (Web Speech API) | ninguna | a ningún lado, salvo que se acepte una voz de internet |
| Galés | Bangor (`cy_GB-bu_tts`), o una buena voz galesa instalada | 77 MB, una vez | a ningún lado |

## Piezas

- **La cola** (`src/scripts/tts-motor.ts`, `Lector`): oraciones y estados, sin sonido ni página. Dice «leyendo» solo mientras suena; un hueco de más de 0,7 s se anuncia como «preparando». Si la voz no arranca, un reintento y después un error con salida. Pausar es callar y repetir la oración al reanudar: las voces de Android no saben detenerse a la mitad. Lo que informa una oración vieja se ignora.
- **La elección de la voz** (`src/lib/tts-sistema.ts`, pura): instalada antes que de internet; es-AR, resto de América, España; las robóticas (eSpeak, Eloquence) al final. Nunca una voz de otro idioma.
- **Las voces del aparato** (`src/scripts/tts-voz-sistema.ts`): esperan hasta 2 s la lista de voces, vigilan las que se quedan mudas o no avisan que terminaron (una que nunca avisó que empezó no cuenta como oída), y dejan 0,1 s entre cancelar y hablar (Safari). La primera oración se dice dentro del clic: iOS no permite otra cosa.
- **iPhone y iPad** (`src/scripts/tts-apple.ts`): en modo silencio, la voz del sistema queda muda y la página no se entera (visto en un iPhone, 29/12/2026). Mientras lee, suena a la vez un audio mudo con la sesión de audio en «playback», como un video. Por si no alcanza, la barra dice qué revisar. Si la lista de voces no llegó o viene vacía, se pide solo el idioma: el aparato pone su voz.
- **La voz galesa** (`src/scripts/tts-voz-piper.ts` y `src/workers/tts.worker.ts`): prepara las oraciones en el orden de lectura, de a una, hasta 8 por delante o 4 MB. `onnxruntime-web` (`1.21.0`, MIT) corre en un worker, en WASM SIMD y un hilo, porque GitHub Pages no da cabeceras COOP/COEP. Se reproduce en un solo `<audio>` a 0,85, que se desbloquea en el primer clic que el navegador acepte; si la página mezcla idiomas, ese clic desbloquea las dos voces. Si se salta de sección durante la descarga, la nueva se suma a la que está en curso.
- **Fonetización**: `@diffusionstudio/piper-wasm` (`1.0.0`, MIT; incluye `piper_phonemize` y `espeak-ng`, GPL-3.0). Su memoria es fija y no se libera: se rompe a las 62 oraciones de 200 letras, así que el worker empieza uno nuevo cada 40 (#452). `scripts/copy_tts_assets.mjs` copia sus archivos a `public/tts/` en `postinstall` y `build` (~15 MB).
- **Diccionarios** (`scripts/tts_datos.mjs`): el paquete trae los de todos los idiomas (18 MB) y se copian solo los que un texto en galés puede pedir (2,2 MB): `cy` y otros 14. No alcanza con el de la voz: una letra griega en medio de un texto se lee con el diccionario de su idioma, y si falta, el motor se rompe y no lee nada más. La lista sale de pasarle al motor todos los caracteres de los dos primeros planos de Unicode (`node scripts/tts_datos.mjs --alcance`); `tests-js/tts-datos.test.ts` comprueba que el recorte dice lo mismo que el paquete entero.
- **El texto** (`src/lib/tts-texto.ts`): títulos y párrafos, sin menús, formularios, tablas, figuras, botones, fuentes ni lo marcado `data-tts-ignore`, y sin los títulos que quedan sin nada debajo; normaliza la tipografía histórica y las abreviaturas, y divide en oraciones de hasta 130 letras: Chrome puede cortar una voz de internet a los 15 s, y la voz galesa llega a preparar la segunda mientras se oye un título corto.
- **Lo guardado** (`src/lib/tts-cache.ts`): el modelo se verifica con SHA-256 y queda en IndexedDB (`amgueddfa-tts`); se borra desde la página de privacidad. Las copias de voces que ya no se usan se borran solas.

## Voces que usan internet

Las voces «Google …» de Chrome y las «Online» de Edge envían el texto a su empresa. Solo se usan si no hay una buena voz instalada y la persona lo acepta en la barra, que nombra a la empresa. Si dice que no y no hay otra voz, la barra lo recuerda y ofrece cambiar la respuesta. Al preguntar, el foco va a la pregunta, nunca a un botón: una tecla repetida no puede contestar. La respuesta es el ajuste de lectura `internet` y se cambia en el menú «Aa» o en `/accesibilidad/`.

## La página entera

`ListenButton` con `pagina` va junto al título. Si nombra un texto (`target`), lee ese; si no, lee en orden todas las piezas que tienen su propio botón, así que qué se lee se decide una sola vez (en un número de prensa, `seOyen`). Un artículo de la prensa en dos idiomas es una sola pieza: la página lo lee una vez, en el idioma de la visita; el botón del artículo lee cada idioma entero, primero el de la visita, y «Siguiente» pasa al otro (`enOrden`, `src/lib/tts-texto.ts`). Una página nueva que deba leerse entera lleva `data-tts-todo` en su contenedor, el botón y `<ListenBar />`. Lo plegado se abre cuando se lee, y cada elemento avisa con el evento `tts:lee` (el mapa de `/plebiscito-1902/` lo usa para cambiar de paso).

## La barra

- **Controles**: Anterior, Pausar, Siguiente y Cerrar, con su nombre a la vista, de 44 px o más. La voz galesa solo se descarga con una segunda pulsación, que dice cuánto pesa.
- **Foco**: al abrir pasa al botón principal; al cerrar (o con Escape dentro de la barra) vuelve al botón de origen. Se usa `aria-disabled`, no `disabled`, para no perderlo.
- **Lector de pantalla**: la región viva dice las esperas y los problemas, y calla durante la lectura.
- **Nada queda tapado**: la página gana el alto de la barra (`--tts-alto`) en `scroll-padding-bottom` y al pie.

## La voz galesa

| Modelo | Hablante | Tamaño | SHA-256 | Licencia |
|---|---|---|---|---|
| `cy_GB-bu_tts` (`techiaith/cy_GB-bu_tts`) | `0` (`benyw-gogledd-pro`, galés del norte) | 77,1 MB | `13511d46f195733c36f5e443be34c0c0dcaf3f43c7e0f8ecd9a1808107e44ac9` | CC0-1.0 |

Solo se distribuyen `.onnx` y `.onnx.json`; nunca los `.ckpt` (Pickle). Para otra voz: una entrada en `VOCES_TTS` (`src/lib/tts-voces.ts`), sus archivos en `media.amgueddfa.org/tts/` y, si es otro idioma, `DE_LAS_VOCES` y `VOCES_ESPEAK` en `scripts/tts_datos.mjs` y volver a correr `--alcance` (también al cambiar de versión el paquete).

## Alojamiento en R2 y CORS

Los modelos se sirven desde `https://media.amgueddfa.org/tts/` (configurable con `PUBLIC_TTS_BASE` para pruebas locales):

1. En el bucket R2 `amgueddfa-media`, configurar una regla CORS que permita `GET` y `HEAD` desde `https://amgueddfa.org` (y `http://localhost:4321` en desarrollo).
2. Subir los artefactos verificados con:
   ```bash
   python3 -m scripts.tts_upload --upload
   ```
   (sin `--upload` ejecuta en modo `--dry-run`).

## Límites conocidos

- La calidad del castellano depende del aparato. Android puede listar un idioma cuya voz falta y leerlo en inglés: no hay forma de saberlo desde la página.
- Los navegadores dentro de aplicaciones de Android (Facebook, Instagram) no tienen voces: la barra pide abrir la página en el navegador.
- En algunos teléfonos la voz del sistema puede usar internet por su cuenta; el navegador no lo informa.
- Con la pantalla bloqueada la lectura puede detenerse.
- Los nombres galeses dentro de un texto en castellano, y la ortografía antigua de *Y Drafod*, se pronuncian de forma aproximada.
