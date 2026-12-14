# Lugares: chapels and cemeteries as 3D views (2026-12-14)

## Why
The Welsh chapels of the lower Chubut valley and their cemeteries are part of the museum, but no
congregation has released its records yet. Lugares shows each place as a simple 3D view where a
visitor can explore the cemetery square by square and open a panel about each square (graves,
photos, history), the chapel and other features. Two places come first, chosen because they
differ: they show what the data model has to hold before any real data arrives.

## Shape
- `/lugares/` (hub) and `/lugares/<place>/`. **Unlisted**: noindex, outside the sitemap,
  llms.txt, site search and the navigation. Shared by link only until there is data
  (`docs/decisiones.md`, 2026-12-14).
- Look: a monochrome model with ink outlines. Colour appears only on the overlays (squares,
  selection) and on the flags.
- Navigation:
  - a limited orbit;
  - view buttons (a street-level view, the cemetery, a plan);
  - a glide to the chosen square or object;
  - a short opening glide (none with reduced motion).
- Row letters and column numbers show faintly only for the hovered or chosen square.
- Tombs are **samples** (seeded, the same on every visit), labelled as such, until real data
  arrives.
- Texts are Spanish, summarised in our own words and credited (Wikipedia CC BY-SA,
  OpenStreetMap ODbL, a USAL study). Features placed by eye are called approximate.

## Code
- `src/lib/lugares/geo.ts`: pure helpers, tested in `tests-js/lugares.test.ts`:
  - the local frame;
  - point in outline;
  - seeded random;
  - the squares of a cemetery.
- `src/lib/lugares/motor-escena.ts`: the scene and the building pieces.
- `src/lib/lugares/motor-vista.ts`: squares, sample tombs, panel and navigation (`montar`).
- `src/lib/lugares/sitios/<place>.ts`: one file per place (its model, views, grid and texts),
  typed by `src/lib/lugares/tipos.ts`.
- `src/lib/lugares/index.ts`: the list of places; `cargar.ts` loads each on the client.
- Three.js 0.170.0 is bundled, with no CDN.

## What the first two places taught the data model
Capilla Moriah (Trelew) and Cementerio de Tir Halen (28 de Julio):
1. **A chapel and a cemetery are separate places.** Moriah has both on one plot. Tir Halen has
   no chapel beside it; the nearest, Bethel (Tir Halen), is about 2.4 km away. The model needs a
   link between places, with distance and direction.
2. **Each cemetery has its own grid:**
   - square size (8 m against 12.5 m);
   - where row A starts and which way the columns run;
   - whether it follows the cemetery's own plan or a provisional grid drawn here.

   Squares are labelled per cemetery (maintainer, 2026-12-14).
3. **Zones where graves never go:** paths, fenced areas, buildings.
4. **Touchable objects are typed:** building, monument, sector, sign. Each has a name, facts,
   photos, sources and a camera position.
5. **"Unknown" is a value of its own.** Many fields at Tir Halen are honestly "a completar":
   the use of the small building, what the fenced square holds.
6. **The boundary type varies** (a wire fence at Moriah, a wall or fence at Tir Halen), and so
   do the names of the views.
7. **Real graves will need** a position and an orientation inside their square, a type
   (headstone, pillar, obelisk, railing), people, dates, epitaph text and language, and photos.

## Not yet
- Translating the view's labels into the site's other languages (needed before listing).
- Real data and photos: from congregations and contributors.
