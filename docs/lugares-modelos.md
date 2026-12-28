# Lugares: how the 3D models are built and improved

The Lugares section (`/lugares/`) shows each chapel, cemetery and well-known site of the Welsh
circuit as a small 3D view. This page says how a model is made, how one is improved, and what
the work has taught so far. Why the section exists and what it must not become are in the two
designs: `docs/superpowers/specs/2026-12-14-lugares-design.md` and
`docs/superpowers/specs/2026-12-14-lugares-mapa-design.md`. The procedure to follow while working
is the skill `.claude/skills/lugares-models/`; this page is the explanation behind it.

The footnote marks point to the recommendations at the foot of the page.

## What a model is

A model is a drawing, not a survey. It is built in code from simple shapes with ink outlines on a
paper-coloured ground, so that nobody takes it for a photograph. Three things follow:

- **Every shape has a source, or says it has none.** Outlines and roads come from OpenStreetMap,
  heights of the ground from open elevation data, the look of a front from a credited open photo.
  Whatever is placed by eye, estimated or illustrative is said in the scene's header comment and in
  the pull request. The panels a visitor reads carry the history and the sources, without notes on
  how the drawing was made (`docs/decisiones.md`, 2026-12-16).
- **A fact with no open source stays out.** No guessed dates, congregations or dimensions.
- **Each place is its own file.** One engine, one data list, one scene file per place.

## Where things are

| What | Where |
|---|---|
| The list of places (name, position, summary, sources, `vista3d`) | `src/data/lugares.json`, checked by `validar` in `src/lib/lugares/index.ts` |
| The engine: scene, materials and the basic helpers every scene gets as `c` (`outlined`, `opening`, `place`, `plaque`, `casita`, `arbol`, `senda`, `rotulo`, `objeto`, `FUENTES`) | `src/lib/lugares/motor-escena.ts` (`crearContexto`) |
| The engine: camera, view buttons, panel, touch | `src/lib/lugares/motor-vista.ts` |
| **The parts catalogue**, from `piezas(c)`: trees (`alamo`, `copa`, `sauce`, `pino`, `mata`, `pasto`), openings (`ventana`, `puerta`), brick skins (`piel`), roofs (`techo`), roads (`camino`), `banco`, `farol`, `poste` and `tendido`, `letrero`, `busto`; `Taller` builds a new part, `poner` and `enCara` place one | `src/lib/lugares/piezas.ts` |
| The engine: shadows, behind the «Sombras» box | `src/lib/lugares/sombras.ts` |
| The engine: joining a built scene by material, so hundreds of shapes cost a few dozen draws | `src/lib/lugares/fundir.ts` |
| Types (`Sitio`, `Objeto`, `Cementerio`, `Relieve`) and the three views' names (`VISTAS`) | `src/lib/lugares/tipos.ts` |
| Pure geometry (`marco`, `sur`, `desdeArriba`, `inside`, `cuadros`, `alturaEn`…) | `src/lib/lugares/geo.ts` |
| A chapel's body: walls, plinth, gable roof (`nave`) | `src/lib/lugares/capilla.ts` |
| The flag of Wales (`dibujarGales`), shared by every scene that flies it | `src/lib/lugares/bandera-gales.ts` |
| Detail helpers, from `detalles(c)`: ground patches, tree crowns, shrubs, wall courses, fences, signs, panels, water flow | `src/lib/lugares/detalle.ts` |
| The sun (`Sitio.sol`: azimuth and height; left out, the hour that best lights the Frente view) and its geometry | `src/lib/lugares/sol.ts` |
| Water: the swell as numbers, shared by what floats on it, and its drawing (open sea with wake and foam, or a bay) | `src/lib/lugares/olas.ts`, `src/lib/lugares/mar.ts` |
| Grass, shrubs and trees around a place (`Sitio.ambiente`), and the native birds of its zone | `src/lib/lugares/entorno.ts`, `src/lib/lugares/aves.ts` |
| Real ground under a place (`asentar`) | `src/lib/lugares/relieve.ts` |
| One scene per place | `src/lib/lugares/sitios/<slug>.ts` |
| Height grids (and a place's own OSM extract) | `src/lib/lugares/terrenos/<slug>.json` |
| The loader, one line per scene | `src/lib/lugares/cargar.ts` |
| The page | `src/pages/lugares/[lugar].astro` |
| Fetch scripts, run by hand | `scripts/lugares_terreno.py`, `scripts/lugares_base.py` |
| Pictures of every view of every place, and what each costs to draw | `scripts/lugares_capturas.mjs` |
| Each place's thumbnail (the list, the front page) and share image, made from its Frente view | `public/lugares/miniaturas/<slug>.webp` and `.jpg` |
| Tests | `tests-js/lugares*.test.ts`, `tests-js/dibujo-3d.test.ts` (every scene, and the Mimosa: no stroke in the air, no two faces in one plane), `tests/test_lugares_*.py`, and the Lugares block of `tests-js/build.test.ts` |

A scene file exports one function, `construir(c)`, which adds shapes to `c.world` and returns a
`Sitio`: the view buttons, the opening glide, the camera limits, the panel's opening text and,
when the place stands on real ground, a `relieve`. Once the scene is built the engine joins it by
material (`fundir.ts`): a scene that turns or moves something in `animar` lists those groups in
`vivos`, or they stop moving. `sitios/capilla-glan-alaw.ts` is the shortest
complete example; read it before writing a new one.

## Sun, water, plants and birds

Every place has a sun, plants and birds since 2026-12-27 (#463); all of it is setting, not a record of the place.

- **Sun.** `sol: solEn(day, hour)` or `{ azimut, altura }` in the `Sitio`; there is no control for the visitor. North is
  known from `eje` (or `relieve.eje`), so a place turned with `marco` must give it. Shadows follow.
- **Plants.** `ambiente: { zona }`, with `zona` valle, costa, estepa or cordillera. A mask of everything the scene has built
  keeps them off buildings, roads and graves, and nothing tall grows between the first two views and the place. `pueblo` for a
  small patch in a town, `alrededor` for a cemetery (only outside its wall), `radio`, `arboles`, `centro` to tune. A road
  drawn by hand is told with `c.sendas.push`; a scene with ground of its own gives `altura` and `suelos` (Punta Cuevas).
- **Birds.** One flock every 20 to 60 seconds, of the species GBIF records in that zone (counts in `aves.ts`). A new species
  needs records there first.
- **Water that moves.** A bay drawn with `mar({ forma })` swells on a 12 m grid of its own (`mallaDeBahia`), its strokes sway,
  and `forma.orilla` (the coastline, in scene metres) adds a band of foam that breathes along the shore (Punta Cuevas, 2026-12-28).
- **A whale.** A place with open sea gives `mar: { moja, orilla, y, caja, evitar? }` in the `Sitio`, and now and then a southern
  right whale shows its back, lifts its black tail broadside to the camera and dives, leaving a pale footprint (`ballenas.ts`):
  the first after 25 s, then every 90 to 240 s, only where the camera looks, at least 30 m from shore and 120 m from what
  `evitar` names. 30 m because the views see almost no water further out; right whales do come that close at Puerto Madryn.
- **The Mimosa at anchor.** `fondeo.ts` anchors the ship (pale, sails furled, built by `construirMimosa` in
  `src/lib/barcos/mimosa.ts`), rows two boats to the beach and back and draws the distance, with a deck view and a panel.
  It is switched off: `FONDEO_MIMOSA` in `sitios/punta-cuevas.ts` is `null` until #475 says where she anchored and where
  the boats landed, with a source. Never set it to a guess.
- **Less motion.** With `prefers-reduced-motion` the grass is still, the water is one moment of itself and no bird flies,
  no whale surfaces and no boat rows. The pictures of `lugares_capturas.mjs` are taken so, which is why no bird, whale or
  boat is in a thumbnail.

## Building a new model

1. **The place first.** It must be in `src/data/lugares.json` with a position and its source
   (`precision`: `osm`, `wikidata` or `aproximada`). Add `"vista3d": "<slug>"` there and one line
   in `cargar.ts`; a test fails if either is missing.
2. **Collect open sources.**
   - OpenStreetMap for the building outline, roads, paths, water, fences
     (`https://api.openstreetmap.org/api/0.6/map.json?bbox=…`; ODbL, credited with a link to the
     object).[^scripts]
   - Wikimedia Commons for what the building looks like (credited by author and licence).
   - Wikipedia or another open text for dates and measures (summarised in our own Spanish).
3. **Choose the local frame.** `marco(eje, offset)` turns metres East/North of the place's origin
   into the scene's x and z. Pick `eje` so the building's long side lies along x: then the helpers
   (`nave`, `place`, `hiladas`) work without rotations. Write the frame and the origin in the
   file's header comment.
4. **Block out the building** with `nave` (chapels) or extruded outlines, at its real size. When
   the size is unknown, measure it from the OSM outline; when only a photo exists, estimate from
   door height (about 2 m) and say so.
5. **Draw with the catalogue first** (`piezas.ts`): a tree, a window, a door, a roof or a bench is
   the same part in every place. A part a place needs and the catalogue lacks is built with
   `Taller` in the scene, and moved to the catalogue the second time it is needed.
   **Add what makes it recognisable**, and stop there: the door, the right number of windows, the
   roof colour, a porch, a chimney, the sign. Then the nearest surroundings: the road, the fence,
   the path, a few trees.
6. **Ground**, only where the landform is part of the place (a hill, a river bank, a cutting):
   see "Real ground" below.
7. **Views.** Every place has the same three, in the same order, and opens on the first:
   `frente` (at eye level, the side a visitor would photograph), `conjunto` (from above and to one
   side, the whole place with what surrounds it) and `planta` (`desdeArriba`). The engine names the
   buttons; a scene only gives the cameras. Leave `conjunto` out and the engine frames it from the
   other two (`conjuntoDe` in `geo.ts`); give it when the place is more than one building, or when
   its landform is part of it and the view must be wide enough to show it. A detail (a sculpture,
   a wheel, a platform) gets no view of its own: it is an `objeto` with a `vuelo`, reached by
   touching it. Set `limites` and `distancia` so the camera cannot leave the scene.
8. **Texts.** `inicio` (the panel at rest) and one `objeto` per thing that can be touched, each
   with its `ficha`. Every panel ends with its sources (`FUENTES`). No mock data: no
   empty photo boxes, sample tombs or bracketed placeholder text (removed 2026-12-17). The
   header comment says what is measured, what is from a photo and what is approximate. A cemetery
   also keeps its «Cómo se lee» steps: they explain the squares.
9. **Look at it** (next section), then show the maintainer before opening a pull request.

## Looking at a model

The tests cannot tell whether a chapel looks like the chapel. Someone has to look.

```bash
npm run build                      # does not type-check: see the note below
npx astro preview --port <N>       # a port no other worktree is using; then open /lugares/<slug>/
```

- Open **every view button**, not only the first. A change to a wall often breaks the plan view
  or a side nobody was looking at.
- Check the browser console: a scene that throws shows an empty stage.
- Check a narrow window (about 390 px wide) as well as a wide one.
- Compare with the source photo side by side: door and window count, roof shape, proportions
  (width to eave height to ridge height), colours.
- Stop the preview server when done: `pkill -f "[a]stro preview --port <N>"`, as a command on
  its own.

`node scripts/lugares_capturas.mjs <folder> [slug …]` does the mechanical part for every place at
once: it opens each view at 1200 and 390 px in Chrome, fails on a console error or on a touchable
thing with nothing to touch, saves the pictures and writes the draws, triangles and start-up time
to `resumen.json`. Before a change to the engine or to a shared helper, run it on `origin/main` and
again on the change, then `node scripts/lugares_capturas.mjs --comparar <before> <after>` lists
every picture that differs. With `--miniaturas` it also rewrites the thumbnail and the share image of
each place it photographs, from its Frente view: run it for a place whenever its Frente changes, and
for a new place (a build test fails if one is missing). It does not replace looking: it cannot tell whether a chapel looks
like the chapel.

The build does not type-check and `npx astro check` hangs here, so a wrong helper argument shows
up only as a wrong picture or a console error.[^tipos]

## Improving an existing model

Most work is improvement, and most improvements start from a correction by someone who knows the
place. What has worked:

- **Take the correction literally and fix that first.** "The small door is on the ground" means
  remove the steps, not redesign the side.
- **Find out which side the source shows** before drawing from it. A photo taken from the back,
  read as the front, cost a whole redraw once.
- **Measure, do not estimate.** Sizes judged by eye come out wrong, and one bad yardstick shrinks
  or swells the whole building (a parked car in front of a wall reads too big). Every building
  drawn from a photo gets the proportion check of the skill before it is shown: a pixel grid over
  the photo, the scale at each column from two level lines, one stated yardstick, a cross-check
  between parts that must be equal, and a table of every opening in the scene's header comment.
  `sitios/salon-san-david.ts` is the worked example.
- **One place per preview.** Show the changed views, say what is still approximate, wait for an
  answer, then go on.
- **Write down what is still wrong.** Known flaws go in the pull request and on issue #313, not
  only in the conversation.[^fallas]
- **Move a helper to `detalle.ts` the second time it is needed**, and use the shared one in both
  places.[^ayudas]

## Real ground

`python3 -m scripts.lugares_terreno <slug> <lat> <lon> --lado <m> --paso <m> --zoom 14 --solo-alturas`
writes `src/lib/lugares/terrenos/<slug>.json`: a square grid of heights from Terrain Tiles on AWS
Open Data. The file is committed; the build never calls the service. The scene imports it and
returns `relieve: { datos, eje, lado, … }`; `asentar` then drapes the scene's groups on the ground,
flattening a pad under each building.

- **Size.** For a building on its ground, `--lado` about 1000 and `--paso` 10 to 30; for a
  landscape, `--lado` 3000 or more with `--paso` 30. The grid must reach the corners of the block
  the scene draws (`relieve.lado`) after the frame's turn.
- **Resolution.** `--zoom 14` reads tiles of about 7 m a pixel (the default, 13, about 14 m), but
  the data under the tiles is about 30 m a pixel whatever the zoom. A rise of a couple of metres over a chapel yard
  will not show; a hill, a river terrace or a mountain front will. Say so in the text when the
  ground looks gentler than it is on site.
- There is no view of the ground alone. A place whose landform matters frames its `conjunto` wide
  enough to show it; in any place on real ground the visitor can zoom out to the whole block.
- `nieve: <m>` pales the block above that height over the place: a hint, described as
  illustrative.
- `fijos` lists groups the scene has already set at their own heights. `curvas` sets the contour
  step; `d`, `centro` and `margen` are for a scene whose origin is off the grid's centre or whose
  pads need a wider blend (`tipos.ts` describes each).
- Returning `relieve` is enough: the engine calls `asentar` itself.
- A place whose ground must be cut or heaped (a tunnel, a quarry) builds its own ground mesh, as
  `sitios/tunel-gaiman.ts` does.

## Sources and what stays out

- **Credited in the view:** OpenStreetMap (ODbL), Wikimedia Commons photos (author and licence),
  Wikipedia (CC BY-SA, summarised), Terrain Tiles on AWS Open Data, and any open article a fact
  comes from.
- **Looked at, never used as data:** a photo or map service without an open licence may help
  understand a shape. Nothing is copied, saved or cited from it: no coordinates, no text, no
  image.
- **Photos lent for reference** (the maintainer's or anyone's) are never committed and never
  cited; the text says "from a photo" only when the photo is an open, credited one.
- **Signs and marks:** a sign's words are drawn as an open, credited photo shows them. An
  organisation's logo is not copied; at most a traditional element (the dragon, the three rays of
  the Gorsedd) stands in for it, or the space stays plain.
- **The section stays unlisted** (`docs/decisiones.md`, 2026-12-14): `noindex`, outside the
  sitemap, `llms.txt`, the site search and the navigation. `tests-js/build.test.ts` checks it,
  and that test runs only locally: run it before a push.

## Traps met so far

| Trap | What to do |
|---|---|
| `copa(g, x, z, k, color, alto)`: `alto` is the crown's height **ratio** (default 0.85), not metres; the size is `k` | Scale trees with `k` |
| `place(grupo, obj, cara, u, y)`: on a `+x` face `u` runs towards `−z`, on a `−z` face towards `−x` | Check each face in the view after placing |
| `panel(g, cara, u, …)`: `u` is the world coordinate along the wall, not an offset from its centre | — |
| White or pale strokes on pale water or paper do not show | Use a muted colour a step darker than the ground |
| A stroke or patch at the same height as the surface under it flickers or disappears | Lift it a few centimetres, or build it in short pieces that follow the ground |
| Outlined spheres for trees look like lollipops at close range | Small, muted, without edge lines |
| A stroke set in front of what it belongs to «so that it shows» (the king post of the Trelew gables, 32 cm out), or along a straight line or a circle when the surface is curved or flat-sided (the Mimosa's reef points, the cairn at Punta Cuevas). A line is one pixel wide at any distance, so from the front it looks right and from any other side it is a black scratch in the air | Take the points from the surface itself (the function that draws the sail) plus 1–3 cm; a timber is a thin box, not a line. `tests-js/dibujo-3d.test.ts` finds what nothing holds |
| A coping, a band, a plinth or a roof sheet that ends exactly level with the wall it covers (`caja(…, 7.6, 7.8)` over a wall 7.8 high): two colours in one plane, a comb of stripes that crawls as the view turns | What covers stands out on **every** side, its top and back too, by 1–2 cm at least. The same test finds it |
| A hollow shape (tunnel, monument opening) drawn as a tube inside a solid reads as a tube | Model the inside surface only, seen from inside, and keep the outside solid |
| A size taken from an object in front of the wall (a car, a person), or one scale used for a whole front seen at an angle | Do the proportion check: per-column scale, a yardstick on the wall itself |
| The same flag drawn again in each scene | `flagTex(dibujarGales, 600, 360)` from `bandera-gales.ts` |
| A view button whose camera sits behind a pole, a tree or the ground | Open every view after moving anything |
| A repeated ornament (eave fretwork, a picket fence) drawn stroke by stroke: thousands of lines, and it still reads as a zigzag | Draw one repeat on a canvas with the cut-outs left transparent, and lay it as a strip with `alphaTest` and a repeating texture (`tira` in `sitios/museo-regional-gaiman.ts`); keep the board's true width and drop |
| No door or other known size on the measured wall | Count brick courses: state the course height taken (7.5 cm there) and cross-check against a second view |
| A sign on posts (`cartel`) reads mirrored from the main view | It is two-sided with one texture: turn it half a turn (`rot + π`) so its front faces the view |
| The scene's world x and z are not East and South unless `eje` is 0 | Go through `marco` for anything taken from a map |
| A lawn, a pavement or water that should take a shadow is lit (`MeshLambertMaterial`), or a wall is unlit | Unlit shapes only take shadows, lit ones cast and take them: ground is unlit (`D.plano`, `MeshBasicMaterial`), anything standing is lit |
| A wheel or a flag that `animar` moves stands still | List its group in the `Sitio`'s `vivos`: the engine joins everything else by material |
| A see-through or hidden shape is expected to be joined, or a joined one to be found by name later | `fundir` leaves see-through, hidden, dashed and instanced things alone, and replaces the rest: keep no reference to a still shape for later use |
| A touchable `objeto` given a group in `hits` | The engine's picking is not recursive: give `mallas(group)`, after anything that joins the group's shapes |
| A paled or faded shape made see-through to look lighter: hundreds of draws, because `fundir` leaves see-through things alone | Lighten the colour instead (`colorear` in `mimosa.ts`) |

## After a merge

Once the maintainer has seen the preview, a tested pull request is squash-merged (merging a
tested code PR needs no further question: `docs/decisiones.md`). Then:
the deploy runs on the push to `main`; check that the live page answers 200 and still carries
`noindex`; add a note of what was found to issue #313; run
`python3 -m scripts.limpiar_worktrees --borrar`.

---

## Recommendations

[^tipos]: **Type-check the Lugares code.** Neither the build nor the tests check types, and
    `astro check` cannot be run here. A `tsc --noEmit` limited to `src/lib/lugares/`, run by a
    vitest test or an npm script, would catch a wrong helper argument (the `copa` mistake) before
    anyone opens a browser. Worth trying first, because it is the cheapest of these.

[^scripts]: **Commit the fetch helpers.** The OpenStreetMap extract (bounding box → local frame)
    and the Commons photo lookup have been rewritten as throwaway scripts in each working session.
    A `scripts/lugares_osm.py` beside `lugares_terreno.py`, with a test, would make every outline
    reproducible and would record how each `terrenos/*-entorno.json` was made.

[^fallas]: **Keep each model's state with the model.** What is measured, what is estimated and
    what is known to be wrong now lives partly in header comments, partly in panel texts and
    partly in issue comments. A short fixed block at the top of each scene file (sources, measures
    and their origin, known flaws) would make a later improvement start from the facts, and could
    be read by a later tool.

[^ayudas]: **Share the window and door builders.** Five scenes already carry their own `ventana`
    function with five signatures, and others their own door (sash windows, shutters, glazed doors). Moving them into `detalle.ts` with one
    signature would shorten the scenes and make a look agreed for one chapel available to all.
    The same goes for the conifer and poplar shapes.

Other recommendations, without a place in the text above:

- **Rename or wrap the helpers that have misled.** `copa`'s `alto` could become `proporcion`, and
  `place` could take a named side; a trap removed is better than a trap documented.
- **Set a size budget for a scene.** The tunnel's ground has a vertex every 2.5 m, and the two
  largest scenes are four to five times the usual length. A stated limit (triangles, file length)
  and a split into parts beyond it would keep phones in mind.
- **Ask for the photo's direction with the photo.** Most redraws came from not knowing which side
  a picture showed. One question at the start ("which side is this, and where were you
  standing?") costs less than a wrong front.
- **Decide what "done" means for a place** before the section is listed: for example, outline from
  OSM, front from a credited photo, measures stated, all views opened at two widths. Until then,
  each place is as finished as its last correction.
- **Before listing the section:** translate the view's labels (#312) and settle the data model
  with the congregations (#313). Neither is model work, but both gate it.
