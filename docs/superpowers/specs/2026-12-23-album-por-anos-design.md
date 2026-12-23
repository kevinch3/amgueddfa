# The Eisteddfod section as an album of years

## Intent
`/eisteddfod/` shows one coverage grid per festival. The maintainer wants it organised by year,
with very few quick filters (one festival at a time; all by default), and clearer, standard
states: whether an eisteddfod took place, and what the archive holds. Many visitors are very
old: they look for *their* year and want to see what there is, not the state of the archive.

## Goals / non-goals / anti-goals
- Goal: find a year by looking, in large type, with nothing to learn first.
- Goal: «did it take place?» and «what is there?» are two answers, in words, the same everywhere.
- Non-goals: festival pages, edition pages and their addresses stay; no new facts are loaded.
- Anti-goals: signs, colour codes or a legend on the album; empty grey cards; saying that an
  eisteddfod took place without a source.

## Approaches
Mockups with real data were shown on 2026-12-23.
- **Album (chosen by the maintainer).** One card per year with its programa cover. Recognised by
  sight. Long, and 44 of 116 years have no image: both handled below.
- **By decade, then year.** Short screens, one more tap. Its decade jump is kept as a menu.
- **One year at a time.** Like turning pages, but no overview.
- **Large list.** The simplest; used for the decades with few images.
- Earlier rounds, rejected: a list with states, a year × festival table and four simpler
  tables (dots, words, two tones, no columns).

## Decided by the maintainer
- The section goes by year, not by festival. Default: all festivals.
- The album, with large type and no signs. This replaces the 2026-12-07 decision to keep the grid.

## Design (proposed; the calls below are Claude's)
**Album, `/eisteddfod/`.** Newest year first, grouped under decade headings.
- Two menus only: «¿Cuál querés ver?» (Todos, Chubut, Juventud, Mimosa, Trevelin, Otros) and
  «Ir a la época». The first is kept in the address (`?e=trevelin`), so Back and links work.
- A card is the image, the year in large type and the names of that year's festivals. The whole
  card is one link.
- A decade where at most half the years have an image is a large-type list, not cards (today:
  most decades before 1970). In a card decade, a year with no image says «¿Tenés una foto o un programa?».
- A year when the eisteddfod was not held says «Ese año no se hizo». Runs of years with nothing
  become one line, «De 1955 a 1964 no tenemos nada todavía», shown only with «Todos».
- Image: the existing `editionCover` rule, taking festivals in list order; else the first public
  document's thumbnail. Never a restricted item. The cover is shown whole, not cropped.
- Without JavaScript the full album still works; the script only filters and jumps.

**Year page, `/eisteddfod/<year>/`.** Only for years with two or more festivals (36 today; the
other 80 cards open the edition page directly, one tap less). With a festival chosen, a card
always opens that festival's edition. Each festival gets its cover, the two states as
sentences, the date and place when approved, and «Ver todo» to its edition page. Large
previous/next year buttons and «Volver a todos los años». In every language, in the sitemap.

**Standard states.** One pure function gives both, used by the album, the year page, the festival
timeline, the edition badge, the `.md` twins and the open data:

| Did it take place? | From |
|---|---|
| Se hizo | `editions.status`, else the approved fact |
| No se hizo | the same |
| Falta confirmar si se hizo | nobody has said; a printed programa is not proof (2026-12-04) |
| Todavía no se hizo | the date, or else the year, is in the future |

| What is there? | From |
|---|---|
| El programa completo | as today: a programa PDF, or an upload confirmed complete |
| Hay material | any public document, approved upload **or video** |
| Solo datos | approved facts only, or documents that cannot be shown yet (it says which) |
| Nada todavía | none of these |

Videos did not count until now: 10 editions had videos and read as if they had nothing
(Trevelin 2012 has 47). «Algo de material», «¿Se realizó?» and «Se realizó, sin documentos» go.
`ediciones.json` keeps `estado` and `realizada` unchanged and gains `material` and `videos`.

**Reading comfort.** Body text of at least 20 px and controls at least 56 px high on the album and
year pages, AA contrast or better, zoom to 200 % with nothing cut, visible focus, 360 px wide.

**Files.** 36 year pages in 7 languages add about 250 files. Recent builds are already near
or over the 20,000 warning (not a failure).

## After this
A list of the 62 past editions that have material but are not confirmed as held goes to the
maintainer to confirm; confirmed ones are loaded with their source. It does not block this work.

## Left to the builder
Component split, the route's place beside `[familia]` and `[...coleccion]/[year]`, removal of
`CoverageGrid`/`GridCell` and their live overlay once unused, exact wording in the other six
languages, and tests: the state function with explicit data, and the build over whatever the data is.
