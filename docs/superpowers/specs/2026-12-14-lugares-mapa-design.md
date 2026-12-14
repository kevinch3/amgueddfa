# Lugares: every chapel and well-known place, on a map and in a list (2026-12-14)

## Why
Lugares started with two 3D views (Capilla Moriah, Cementerio de Tir Halen; design
`2026-12-14-lugares-design.md`). The maintainer wants it to hold **every Welsh chapel and the
well-known places of the Welsh circuit**, so that each has a place where congregations and
contributors can add data later. Visitors find them on a minimal map and in a list, with
basic filters. Lugares stays **unlisted** (shared by link) until there is data
(`docs/decisiones.md`, 2026-12-14).

## Goals
- `/lugares/` shows all places at once: **map and list side by side** (layout A, chosen by
  the maintainer). Below 820 px the list moves under the map.
- Filters above the list: **Todos · Capillas · Cementerios · Sitios · ★ Destacados**. One
  filter at a time, and it affects the map and the list together. Todos is the default.
- **Highlighted places** (★ destacado): a larger gold marker on the map with its name always
  shown, a ★ in the list, and its own filter. Every other place is a small outlined marker
  (● chapel, ■ cemetery, ◆ site) whose name shows on hover or focus.
- The map and the list are linked: hovering or focusing an item highlights it in the other.
  Choosing an item opens its card in the list column, with a link to its 3D view if it has
  one ("3D" tag).
- Each place without a 3D view gets a **card**, not a page of its own:
  - name, type, town or area, year built (when known), congregation (for chapels), a short
    description in our own words, sources;
  - "vista 3D pendiente";
  - an "Abrir en OpenStreetMap" link for directions.

## Non-goals
- New 3D views (they come one at a time, later).
- A street-level map or zoom beyond a small fixed zoom of the valley (see map below).
- Listing the section, translating it (#312), the full data model (#313), contributions.

## Anti-goals
- No map service or tiles from another company. Nothing loads that the cookies and privacy
  pages would have to cover.
- No coordinates or text copied from Google Maps (licence). Positions come from
  OpenStreetMap (ODbL, credited) or Wikidata/Wikipedia; text is our own summary, credited.
- A place is never shown more precisely than its source supports. A position estimated by
  hand says "ubicación aproximada" on its card.

## Approaches
1. **A map drawn by the site (chosen).** The river, the coast and town names are traced from
   OpenStreetMap once, simplified, and stored in the repo. The page draws them as an SVG line
   drawing in the museum's style, with one marker per place from a data file. Light, fast,
   same look as the 3D views, no third party. You can't zoom to street level; the OSM link
   covers directions.
2. A standard web map (Leaflet/MapLibre with muted tiles). It has real streets and zoom, but
   tiles come from another company on every visit (privacy and cookies pages), it is heavier,
   and the look is hard to match. Rejected.
3. A 3D landscape map with the Lugares engine. A lot of work for little gain on a page meant
   for finding places. Rejected.

## The map
- **Main frame: the lower Chubut valley**, from Boca Toma/28 de Julio in the west to Rawson and
  the coast in the east. The north edge leaves room above the valley for the inset boxes.
- **Two inset boxes for places outside the frame**, each with its markers and names:
  - **Puerto Madryn ↑ 60 km**, top right;
  - **Cordillera ← 400 km** (Trevelin, Esquel), top left;
  - **Meseta ← 180 km** (Valle de los Mártires), beside the Cordillera box.

  They behave like the main map (hover, focus, choose, filter).
- **Base layers:** the river (thin line on a pale valley band), the coastline, and town names
  in small caps. Nothing else: no roads, no grid.
- **Geometry and size:** a simple equirectangular projection (x ∝ lon·cos(lat), y ∝ −lat),
  computed at build time.
- **Clusters:** Gaiman and Dolavon each have several places within a few hundred metres. In
  the main frame, overlapping markers are spread slightly around their centre, by a fixed
  offset per place stored in the data file. The list always shows every place.
- **Accessibility:** every marker is a focusable link or button with its name, and the list
  is the full alternative to the map. Filters are buttons with `aria-pressed`.
- **No JavaScript:** the map and the full list still render, because the SVG and the list
  are static HTML. Filters, hover links and cards need scripts.
- **Credit line under the map:** "Mapa: © colaboradores de OpenStreetMap (ODbL)".

## Data
One file, `src/data/lugares.json`; `src/lib/lugares/index.ts` reads it instead of its
current hard-coded list. Each place:

| field | notes |
|---|---|
| `slug` | URL-safe id; also the 3D page address when it has one |
| `nombre`, `donde` | name; town or rural area |
| `tipo` | `capilla` \| `cementerio` \| `sitio` |
| `destacado` | boolean |
| `lat`, `lon`, `precision` | position; `precision`: `osm` (from an OSM object), `wikidata`, or `aproximada` |
| `fuente_posicion` | e.g. OSM way/node id |
| `zona` | `valle` \| `madryn` \| `cordillera` \| `meseta` (which frame draws it) |
| `desplazamiento` | optional `[dx, dy]` in map pixels, for clusters |
| `anio`, `congregacion` | when known (chapels) |
| `resumen` | one or two sentences, our own Spanish |
| `fuentes` | list of `{texto, url}` |
| `vista3d` | slug of the 3D page that shows this place, or absent (Moriah's chapel and cemetery share one) |
| `relacionado` | optional list of slugs (chapel ↔ its cemetery) |

The base geometry (river, coast, town points) is a small generated file,
`src/data/lugares-base.json`. A script (`scripts/lugares_base.py`) fetches it from the OSM API
and simplifies it. The JSON is committed, so the build never calls OSM.

## The first list (checked 2026-12-14; the maintainer reviews it before merge)
A place whose position can't be taken from an open map goes in **approximate**, and its card
says "ubicación aproximada" (maintainer, 2026-12-14). Positions are rounded to about 100 m.
Positions found by hand were checked against Bing aerial imagery, which OpenStreetMap allows for
tracing. No coordinate is taken from Google Maps.

**Chapels, lower valley (16)**

| Place | Year | Position |
|---|---|---|
| Seion (Bryn Gwyn) | 1870 | OSM n2531700112 |
| Moriah (Trelew) ★ 3D | 1880 | OSM w459834387 |
| Capilla Vieja / Bethel Vieja (Gaiman) ★ | 1880 | OSM n2557843183 |
| Berwyn (Rawson) | 1881 | OSM n4758901421 |
| Glan Alaw | 1887 | OSM n13205494001 |
| Tabernacl (Trelew) | 1889 | OSM w767477975 |
| Nazareth (Drofa Dulog) | 1891 | OSM w459835048 |
| Ebenezer (near Dolavon) | 1894 | approximate: provincial cultural map (plus code M778+22), on route 7 about 5 km from Dolavon; two buildings seen in the imagery |
| Bethlehem (Treorky) | 1896 | OSM n5944326685 |
| Bryn Crwn | 1900 | OSM n2531703636 |
| Bethel (Tir Halen, 28 de Julio) | 1901 | approximate: a chapel building in a tree-lined plot seen in the imagery, about 2.4 km NW of the cemetery |
| Bethesda | 1904 | OSM n6017575985 (mapped as "Bethetsa") |
| Salem (La Angostura) | 1912 | OSM n2531698047 |
| Bethel Nueva (Gaiman) | 1913 | OSM n2523742865 |
| San David (Maesteg) | 1917 | OSM w442750463 |
| Carmel (Dolavon) | 1925 | approximate: provincial cultural map (plus code M7VV+M7), in town beside the canal |

**Chapels, Cordillera:**
- Bethel (Trevelin, 1897) ★: OSM w1194044943.
- Seion (Esquel, 1904–1915): OSM w838259365.

The earlier "Salem, Esquel" was wrong: Esquel's Welsh chapel is Seion. A "Capilla Salem" near
Esquel appears in a search, but without a source for its position or history; it stays out
until one turns up.

**Cemeteries:**
- Moriah: OSM w459834498, 3D. A separate entry linked to the chapel.
- Tir Halen: OSM w442751481, 3D.
- Gaiman: OSM w125111283.
- Dolavon: OSM w260225082.
- Trevelin: OSM w190943497.

**Sites:**
- Punta Cuevas (Puerto Madryn, the 1865 landing; Museo del Desembarco) ★: OSM n3202808367.
- Monumento a los Colonos Galeses (Puerto Madryn): OSM n4110055084.
- Primera Casa (Gaiman) ★: OSM n2524662176.
- Gorsedd stone circle (Gaiman): OSM n3893337648.
- Railway tunnel (Gaiman): OSM w945058529.
- Museo Histórico Regional, old station (Gaiman): OSM n2557858598.
- Mill and water wheels of Dolavon ★: one entry. Position from the mill, OSM n7891738673; the card
  mentions the wheels along the canal.
- Valle de los Mártires (Dyffryn y Merthyron) ★: Wikipedia's coordinates (−43.737, −67.311),
  about 180 km west of Trelew. Drawn in a third inset box, "Meseta ← 180 km".
- Molino Nant Fach (Trevelin) ★: OSM n4079321498.
- Museo Regional Molino Andes (Trevelin): OSM n11593674656.
- Tumba de Malacara (Trevelin) ★: OSM n1684103937.

That makes 34 places: 18 chapels, 5 cemeteries and 11 sites. Moriah is two of them, a chapel
and a cemetery. Every entry still needs its facts and summary written from an open source.

## The 3D pages
- They stay at `/lugares/<slug>/`.
- Their breadcrumb links back to the hub.
- The hub's card for a place with a 3D view has a "Ver en 3D" button.
- `src/lib/lugares/cargar.ts` keeps its per-place loaders. Only places with `vista3d: true`
  have one, and a test checks the two agree.

## Unlisted, as before
- The hub stays noindex, outside the sitemap, llms.txt, site search and the navigation. No
  new pages are added (cards live on the hub).
- The build test from #314 keeps checking this.
- The place texts are Spanish and marked `lang="es"`.

## Tests
- **Unit:**
  - the projection and the inset placement;
  - the data file's shape: every place has a valid `tipo`, `zona` and coordinates inside its
    zone's frame, and slugs are unique;
  - `vista3d` agrees with `cargar.ts`;
  - every `fuentes` entry has a URL.
- **Build:**
  - the hub lists every place in the data file;
  - each marker has an accessible name;
  - still noindex and outside the sitemap.
- **Browser**, checked by hand in Chrome as for #314 (no new test dependency; *builder's call*), desktop and narrow:
  - filters, hover links and cards work;
  - the inset boxes don't cover markers.

## Left to the builder
- `[lugar].astro` builds pages only for the slugs named in `vista3d`.
- Cards are in the static HTML (hidden until chosen), so the list works without JavaScript.
- Exact visual sizes, label placement and cluster offsets.
- How the script simplifies the river and coast.
- Wording of the cards, within "our own words, credited".
