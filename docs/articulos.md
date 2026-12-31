# Artículos: guía para autores

Los artículos son textos escritos hoy sobre la historia de los eisteddfodau y quienes los vivieron. No son recuerdos (esos van en cada edición): son textos largos, con título, autor y resumen, que pueden citar documentos y videos del archivo.

Cada artículo es un archivo `src/content/articulos/<slug>.md`, donde `<slug>` es el título en minúsculas con guiones (`los-anos-sin-eisteddfod`). Se publica al aprobar el PR que lo agrega. Se ve en `/eisteddfod/articulos/<slug>/`, en las páginas de cada año que toca y en el índice de artículos.

## Extensión

Entre 1.500 y 3.000 palabras, más o menos. Que se pueda leer de una sentada: "no un paper interminable". Usá subtítulos (`## …`) para ordenarlo.

## El encabezado

El archivo empieza con un encabezado entre dos líneas `---`:

```yaml
---
title: "Los años sin eisteddfod (1935–1965)"
autor: "Meirion Griffiths"
autorBio: "Investigador de la historia galesa del valle."   # opcional
fecha: 2026-12-07            # cuándo se escribió
lang: es                     # es, cy o en: el idioma en que está escrito
resumen: "Una o dos líneas que cuentan de qué trata."
portada:                     # opcional
  src: /articulos/los-anos-sin-eisteddfod/portada.webp
  alt: "Descripción de la imagen"
periodo:                     # los años que trata
  desde: 1935
  hasta: 1965
ediciones:                   # o, además, ediciones puntuales
  - { coleccion: chubut, year: 1954 }
tags: [idioma, capillas]     # opcional
borrador: false              # true: no se publica
---
```

| Campo | Obligatorio | Regla |
|---|---|---|
| `title` | sí | |
| `autor` | sí | |
| `autorBio` | no | una línea |
| `fecha` | sí | `AAAA-MM-DD` |
| `lang` | no | `es` (por defecto), `cy` o `en` |
| `resumen` | sí | hasta 300 caracteres; se usa en las tarjetas y en buscadores |
| `portada` | no | imagen en `public/articulos/<slug>/`; `pie` (opcional) la explica debajo, y `enlace` lleva a su ficha. Si la foto es de otro año que el artículo, el `pie` lo dice |
| `periodo` | uno de los dos | `desde` ≤ `hasta`; el artículo aparece en cada año del rango, de todas las colecciones, aunque ese año no haya habido eisteddfod |
| `ediciones` | uno de los dos | cada una debe existir en el archivo |
| `tags` | no | |
| `borrador` | no | `true` lo deja fuera del sitio publicado |

## Citar el archivo

Cuatro marcas convierten una cita en una tarjeta. Las tres primeras van **solas en su línea**:

```text
[[item:36bbb549b129]]
[[video:vlwe6KnhK7g@12:30]]
[[fuente:https://www.bbc.co.uk/… | Documental de la BBC (1957), testimonios de vecinos]]

Esto pasó en la [[edicion:chubut/1954]], dentro de una oración.
```

- **`item`**: un documento del archivo. El id son los 12 caracteres de su dirección (`/eisteddfod/item/36bbb549b129/`). Tiene que ser público.
- **`video`**: un video del archivo, por su id de YouTube. Con `@m:ss` o `@h:mm:ss` se abre en ese momento, en el reproductor del sitio.
- **`fuente`**: material que no está en el archivo (un documental, un libro, una nota). Se muestra como cita con enlace; nunca se inserta.
- **`edicion`**: un enlace a la página de esa edición, dentro del texto.

Si una cita está mal (un id que no existe, un documento restringido, un tiempo inválido), el sitio **no se publica** y el error dice el archivo y la línea. Así nadie encuentra un enlace roto.

Un libro o un diario en papel no tiene dirección: `[[fuente:Autor, «Título», págs. 65 y 66]]`, sin `|`.

## Datos y ganadores de una edición

Un artículo que cuenta una edición (una **crónica**, que puede ser corta: 200 palabras alcanzan) escribe sus datos una sola vez, en el encabezado:

```yaml
datos:
  - coleccion: chubut
    year: 1904
    fuente: "Autor, «Libro», págs. 65 y 66"
    hechos:
      - { campo: start_date, valor: "1904-12-23" }
      - { campo: venue, valor: "Lugar, Ciudad" }
      - { campo: other, etiqueta: "Presidieron", valor: "…" }
    ganadores:
      - grupo: "Canto"
        premios:
          - { premio: "Soprano", ganador: "…" }
```

`campo` es `start_date`, `end_date`, `venue`, `ganador_silla`, `ganador_corona` u `other` (con su `etiqueta`). En el texto, `[[datos:chubut/1904]]` y `[[ganadores:chubut/1904]]`, solas en su línea, muestran las tarjetas.

- **Los ganadores** aparecen también en la página de la edición en cuanto el artículo se publica.
- **Los hechos** se cargan aparte, a nombre de quien los aportó: `node scripts/articulo_hechos.mjs <slug> <uuid>` arma el lote y el skill `app-data-update` lo carga, con el visto bueno del responsable.
- Si después se corrige un hecho en la edición, la tarjeta muestra la corrección. El texto del artículo se corrige a mano.

## Imágenes

Van en `public/articulos/<slug>/`, pocas y buenas. Se insertan con Markdown: `![Descripción](/articulos/<slug>/foto.webp)`. **Nunca una foto donde aparezca un menor de edad.**

## Traducciones

Son opcionales. El original manda. Una traducción es otro archivo junto al original, con el idioma en el nombre y `traducidoDe`:

```text
src/content/articulos/los-anos-sin-eisteddfod.md      (original, lang: es)
src/content/articulos/los-anos-sin-eisteddfod.en.md   (lang: en, traducidoDe: es)
```

Quien lee el sitio en inglés ve la traducción, con la nota "Traducido del español". En los demás idiomas se ve el original.

## Ver un borrador antes de publicar

```bash
PUBLIC_BORRADORES=1 npm run build && npx astro preview
```

## Derechos

Cada artículo cierra con "© <autor>, publicado con permiso." Pedile al autor su conformidad antes de publicar.
