# Artículos: historical articles

## Intent
Meirion Griffiths asked for articles written today about the history of the eisteddfod and the experiences around it. They are historical pieces in their own right, not anécdotas. A Recuerdo (`contributions.type='memory'`) does not fit: it is 10–5000 characters of plain text tied to one edition, with no title, images or links.

In his WhatsApp audio (2026-12-06) Meirion said:
- He wants context that cuts across all the eisteddfodau, written for readers everywhere (Welsh people in Australia, curious outsiders).
- He wants an entry to "more information" that leads to a text that puts the repository in order. It should be "not an endless paper".
- His own article covers the 1930s to 1965: the loss of the language, about 15 years with no eisteddfod (only small chapel ones), opinions from BBC documentaries of '55 and '57, Colegio Camwy closing, and the community losing its institutions.

## Goals
- Long-form articles with a title, an author and a summary. An article can cite archive documents, videos (at a moment) and outside sources.
- An article can be tied to a period of years and/or to specific editions. It is listed on every year page it touches, including years with no eisteddfod.
- Translations are optional, and the original language is canonical.

## Non-goals
- No public submission, no in-site editor and no Supabase. A few known authors send their text, and an admin adds it as a file.
- **The front grid (`CoverageGrid`) is not changed.** The user rejected three mockups (a ribbon on the cells, a context strip, a dot per year).
- No comments on articles, no points or badges.

## Anti-goals
- An article must never cite a document that is missing or restricted. That must be caught before deploy, not discovered by readers.
- Articles must not show a child or teenager in a photo.
- A draft must never reach production.

## Approaches considered
- **A. Markdown files with shortcodes (chosen).** Simple files, reuse of existing styles and the player, broken ids fail the build, and the `.md` twins are easy to produce.
- **B. MDX components.** More layout freedom, but the files look like code and the twins and translation get harder.
- **C. Google Docs as the source.** Authors could edit on their own, but the build would depend on an outside service and lose formatting.
- **Blogger** was rejected first. It cannot cite catalog items or videos by id, and it would lose the museum look, the 7 languages, the `.md` twins, llms.txt and the sitemap.

## Design (as decided)
**Files**
- One article is `src/content/articulos/<slug>.md`.
- A translation is `src/content/articulos/<slug>.<lang>.md` with `traducidoDe: <lang of original>`.
- The content collection `articulos` (`src/content.config.ts`, glob loader) validates the header.

**Header fields**

| Field | Type | Rule |
|---|---|---|
| `title` | string | required |
| `autor` | string | required |
| `autorBio` | string | optional |
| `fecha` | date | when written |
| `lang` | `es`, `cy` or `en` | default `es` |
| `resumen` | string | required, at most 300 characters |
| `portada` | `{src, alt}` | optional, `src` under `/articulos/<slug>/` |
| `periodo` | `{desde, hasta}` | integers, `desde` ≤ `hasta` |
| `ediciones` | list of `{coleccion, year}` | at least one of `periodo` or `ediciones` |
| `tags` | string[] | optional |
| `borrador` | bool | default false |
| `traducidoDe` | `es`, `cy` or `en` | translations only |

**Shortcodes**
- On a line of their own, these become cards:
  - `[[item:<12hex>]]` is a document card. The id must be a public catalog item.
  - `[[video:<ytid>]]` or `[[video:<ytid>@m:ss]]` / `@h:mm:ss` is a video card that opens the site player at that second. The id must be in the video list.
  - `[[fuente:<url> | <descripción>]]` is a citation card for outside material, which is never embedded.
- Inline, `[[edicion:<coleccion>/<year>]]` becomes a link to that year page. The colección and year must exist.
- Any invalid shortcode **fails the build**, naming the file and the line.

**Pages** (under the Eisteddfod collection: `/eisteddfod/articulos/…`)
- `articulos/` is the index, newest first. Each card shows title, author, date, period and summary. Translations are not listed separately.
- `articulos/<slug>/` is the article.
  - It reuses the hanging sign (`cartel`) and shows the kicker "Artículo · Período X–Y", the author, the date and the reading time.
  - The summary is shown as a lead. The body follows.
  - It ends with an "Ediciones de este período en el archivo" chip list, the "También en:" translations, and the rights line "© <autor>, publicado con permiso".
  - It includes a single `VideoPlayer`.
  - Under `/<lang>/…`, the page shows the translation when one exists, with a "Traducido del …" note.
- `articulos/<slug>.md` is the Markdown twin. Shortcodes become plain links.
- Each year page (`[...coleccion]/[year].astro`) gets the section "Artículos sobre este período" right after the cover, before "Datos de la edición". It shows only when some article's `periodo` covers that year or its `ediciones` include it.
- A nav item "Artículos" is added. The index and articles go in the sitemap. llms.txt mentions them.
- Drafts are built only when `PUBLIC_BORRADORES=1`.

**Look:** as in the approved author mockups (`~/Escritorio/Artículos - propuesta 1/2.png`):
- document and video cards are horizontal, with the thumbnail on the left;
- outside sources have a dashed border;
- the year-page card has a terracotta left border.

**Images:** stored in `public/articulos/<slug>/`, a few per article, and no minors.

**Author guide:** `docs/articulos.md` covers the fields, the shortcodes, a length of about 1,500–3,000 words, the summary and the image rules.

## Builder's calls (Claude, not decided by the user)
- **URL:** `/eisteddfod/articulos/` rather than `/articulos/`. Articles belong to the Eisteddfod collection, and `url()` adds the prefix.
- **Markdown renderer:** the article body is rendered with `marked` (a new pinned dependency). Shortcodes are taken out before Markdown parsing, which keeps autolinking from mangling `fuente` URLs, and are put back afterwards. Links are built per page, so they follow the page's language. Astro's own markdown pipeline (satteri in Astro 7) is not used for the body.
- **Video player:** the article's video cards reuse the year page's card markup inside a `[data-videos]` wrapper. `reproductor.ts` reads an optional `data-start` on the card.
- **Reading time:** words ÷ 200, rounded up.
- **Sample article:** a sample built from Meirion's audio ships as `borrador: true`.

## Left to the builder
The exact CSS (it should match the mockups and existing tokens), the slug style (kebab-case Spanish), and the position of the nav item (after "Buscar").
