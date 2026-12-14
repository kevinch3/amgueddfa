# Lugares map and list: implementation plan (stage 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/lugares/` shows all 34 places of the Welsh circuit on a minimal SVG map with a
filterable list beside it, and each place has a card or a link to its 3D view.

**Architecture:** One data file, `src/data/lugares.json`, typed and checked in
`src/lib/lugares/index.ts`. A one-off Python script fetches the river, coast and town points
from OpenStreetMap into `src/data/lugares-base.json`. A pure projection module turns lon/lat
into SVG coordinates for the main frame and three inset boxes. The hub renders the SVG, the
list and the cards as static HTML. A small client script handles the filters, the links
between map and list, and the open card.

**Tech Stack:** Astro 7, TypeScript, vitest; Python 3 (stdlib only) with pytest for the
script; no new npm dependency.

**Spec:** `docs/superpowers/specs/2026-12-14-lugares-mapa-design.md`

## Global Constraints

- Lugares stays unlisted: `noindex`, no canonical, no `data-pagefind-body`, not in
  `sitemap.xml`, `llms.txt`, the home page or the navigation. The existing build test at
  `tests-js/build.test.ts:599` must keep passing for every page.
- No third-party map tiles or scripts. The build never calls OSM; the base JSON is committed.
- No coordinates or text from Google Maps. Positions come from OSM (credit "© colaboradores
  de OpenStreetMap (ODbL)"), Wikipedia/Wikidata, or are `aproximada`.
- An `aproximada` place's card says "ubicación aproximada".
- Place texts are Spanish, inside an element with `lang="es"`.
- Interface strings outside `lang="es"` are not added; the hub keeps all its text inside
  `<article lang="es">`.
- Positions rounded to 4 decimals for OSM, 3 for `aproximada`.
- Colours only from the site's CSS variables; highlight gold for ★ is `var(--highlight)`.
- Repo workflow: commits without attribution; PR, then squash merge after the maintainer's
  OK on the list.

## Review Focus

- **No JavaScript:** the map, the whole list and every card's text must still be in the HTML,
  and readable. Test: the build test checks every place name and every card appear in
  `lugares/index.html`.
- **Keyboard use:** every marker reachable by Tab, with an accessible name; Enter opens the
  card. Test: the build test checks each marker is an `<a>` with an `aria-label`.
- **Overlapping markers in Gaiman and Dolavon:** markers closer than 10 px after projection
  must have a `desplazamiento`. Test: the vitest test over the real data checks no two
  `valle` markers end up closer than 10 px.
- **A place outside its frame:** a coordinate outside its zone's box would be drawn off the
  map. Test: `validar` rejects it (Task 1), and the data test runs `validar` on the real file.
- **Narrow screens (≤820 px):** the list goes under the map, and the inset boxes must not
  cover markers. Checked by hand in Chrome (Task 6).

---

### Task 1: Place type, frames and validation

**Files:**
- Modify: `src/lib/lugares/index.ts` (replace the hard-coded list)
- Create: `src/lib/lugares/mapa.ts`
- Test: `tests-js/lugares-mapa.test.ts`

**Interfaces:**
- Produces, in `index.ts`:
  - `type Tipo = 'capilla' | 'cementerio' | 'sitio'`;
  - `type Zona = 'valle' | 'madryn' | 'cordillera' | 'meseta'`;
  - `interface Fuente { texto: string; url: string }`;
  - `interface Lugar`, with the spec's fields: `slug, nombre, donde, tipo, destacado, lat,
    lon, precision: 'osm'|'wikidata'|'aproximada', fuente_posicion, zona,
    desplazamiento?: [number, number], anio?: number, congregacion?: string, resumen,
    fuentes: Fuente[], vista3d?: string, relacionado?: string[]`;
  - `validar(lugares: Lugar[]): string[]`, which returns problems (empty = valid);
  - `LUGARES: Lugar[]`, read from `src/data/lugares.json`, with an error thrown at import if
    `validar` returns anything;
  - `VISTAS: string[]`, the distinct `vista3d` slugs.
- Produces, in `mapa.ts`:
  - `MARCOS: Record<Zona, { lon0: number; lon1: number; lat0: number; lat1: number; x: number;
    y: number; ancho: number }>`. Each zone has a lon/lat box and where its box sits in the
    SVG. The valle box is the whole drawing; the others are inset boxes.
  - `proyectar(zona: Zona, lon: number, lat: number): [number, number]`: equirectangular,
    with x scaled by cos(mid-latitude) so that distances keep their ratio.
  - `ANCHO = 640` and `ALTO`, the SVG viewBox size.

Starting values (taken from the brainstorm mockup):
- valle: lon −65.97…−65.00, lat −43.08…−43.43.
- madryn inset: lon −65.06…−64.97, lat −42.74…−42.80, top right.
- cordillera inset: lon −71.60…−71.25, lat −42.88…−43.22, top left.
- meseta inset: centred on −67.311, −43.737, beside the cordillera box.

- [ ] **Step 1: Write the failing tests**

```ts
describe('proyectar', () => {
  it('puts the frame corners at the frame edges', () => {
    const m = MARCOS.valle;
    expect(proyectar('valle', m.lon0, m.lat0)).toEqual([m.x, m.y]);
    const [x] = proyectar('valle', m.lon1, m.lat0);
    expect(x).toBeCloseTo(m.x + m.ancho, 6);
  });
  it('keeps distance ratios (x shrinks by cos lat)', () => {
    const [x1, y1] = proyectar('valle', -65.5, -43.2), [x2] = proyectar('valle', -65.4, -43.2);
    const [, y3] = proyectar('valle', -65.5, -43.3);
    expect((x2 - x1) / (y3 - y1)).toBeCloseTo(Math.cos((43.255 * Math.PI) / 180), 2);
  });
  it('never overlaps two inset boxes', () => { /* box rectangles of madryn, cordillera, meseta pairwise disjoint */ });
});

describe('validar', () => {
  const ok: Lugar = { slug: 'a', nombre: 'A', donde: 'Gaiman', tipo: 'capilla', destacado: false,
    lat: -43.29, lon: -65.49, precision: 'osm', fuente_posicion: 'n1', zona: 'valle',
    resumen: 'x', fuentes: [{ texto: 'OSM', url: 'https://www.openstreetmap.org/node/1' }] };
  it('accepts a valid place', () => expect(validar([ok])).toEqual([]));
  it('rejects duplicate slugs', () => expect(validar([ok, ok]).join()).toMatch(/slug/));
  it('rejects a position outside its zone', () => expect(validar([{ ...ok, zona: 'madryn' }]).join()).toMatch(/fuera/));
  it('rejects a bad tipo, a source without URL, a relacionado to an unknown slug', () => { /* one expect each */ });
});
```

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run tests-js/lugares-mapa.test.ts`.
  Expected: FAIL (`proyectar`/`validar` not exported).
- [ ] **Step 3: Implement `mapa.ts` and the `index.ts` types and `validar`.** For now, keep
  `lugares.json` holding only the two existing places, in the new shape (Moriah's chapel and
  cemetery entries both with `vista3d: 'capilla-moriah'`; Tir Halen with
  `vista3d: 'cementerio-tir-halen'`).
- [ ] **Step 4: Run the tests and see them pass**, plus `npx vitest run tests-js/lugares.test.ts`.
- [ ] **Step 5: Commit** "lugares: place data file, frames and validation".

### Task 2: Base map from OpenStreetMap

**Files:**
- Create: `scripts/lugares_base.py`, `src/data/lugares-base.json`
- Test: `tests/test_lugares_base.py`

**Interfaces:**
- Produces: `src/data/lugares-base.json` =
  `{ "rio": [[lon,lat],…], "costa": [[[lon,lat],…],…], "pueblos": [{"nombre","lon","lat","zona"}], "fuente": "© colaboradores de OpenStreetMap (ODbL)", "fecha": "YYYY-MM-DD" }`.
  - `rio`: the río Chubut from Boca Toma to the mouth, plus its reach in the meseta inset.
  - `costa`: the coastline inside the valle and madryn boxes.
- Python functions: `simplificar(puntos: list[tuple[float,float]], tolerancia: float) -> list`
  (Douglas–Peucker) and `unir_tramos(tramos: list[list]) -> list` (joins OSM ways that share
  an end node into one line).

- [ ] **Step 1: Write the failing tests** for `simplificar` (a straight 5-point line → its 2
  ends; a right angle keeps its corner) and `unir_tramos` (`[[a,b],[c,b]]` →
  `[a,b,c]`, with the second way reversed).
- [ ] **Step 2: Run** `python3 -m pytest tests/test_lugares_base.py -q`. Expected: FAIL.
- [ ] **Step 3: Implement.** The script queries Overpass (`overpass-api.de`) with stdlib
  `urllib`, a generic User-Agent `amgueddfa-lugares`, small bounding boxes and one retry after
  a 30 s wait. Queries:
  - river: `waterway=river` named "Río Chubut", in the valle and meseta boxes;
  - coast: `natural=coastline`;
  - towns: `place~town|village`, for Puerto Madryn, Trelew, Rawson, Gaiman, Dolavon,
    28 de Julio, Trevelin, Esquel, Las Plumas.

  Simplify at a tolerance of about 1 px at the frame's scale. Round to 4 decimals.
- [ ] **Step 4: Run the tests and see them pass**, then run
  `python3 -m scripts.lugares_base` once. Check the JSON is under 30 KB.
- [ ] **Step 5: Commit** the script, the test and the JSON.

### Task 3: The 34 places

**Files:**
- Modify: `src/data/lugares.json`
- Test: `tests-js/lugares-datos.test.ts`, which loops over whatever the data is.

**Interfaces:** consumes `validar`, `proyectar`, `VISTAS` (Task 1); `CARGAR` (existing
`src/lib/lugares/cargar.ts`).

- [ ] **Step 1: Write the data test.**
  - `validar(LUGARES)` is `[]`.
  - Every `VISTAS` slug has a `CARGAR` entry, and the other way round.
  - No two `valle` markers are closer than 10 px after `proyectar` plus `desplazamiento`.
  - Every `aproximada` place has a `fuentes` entry explaining it.
  - `relacionado` is symmetric.
- [ ] **Step 2: Fill in the 34 entries from the spec's list.**
  - Positions: from the OSM ids given there. Read each with
    `https://www.openstreetmap.org/api/0.6/<type>/<id>` (way: the centre of its nodes).
    Approximate ones use the spec's values.
  - Facts (year, congregation): from es.wikipedia's "Anexo:Capillas galesas en el valle
    inferior del río Chubut" or the place's own article.
  - `resumen`: 1–2 sentences in our own Spanish.
  - `fuentes`: every source used, with its URL. The OSM object always goes in.
  - Highlighted (★): Moriah (chapel), Capilla Vieja, Bethel Trevelin, Punta Cuevas,
    Primera Casa, mill and water wheels of Dolavon, Valle de los Mártires, Molino Nant Fach,
    Tumba de Malacara.
  - A fact with no open source is left out of the entry, never guessed.
- [ ] **Step 3: Run** `npx vitest run tests-js/lugares-datos.test.ts tests-js/lugares-mapa.test.ts`.
  Add a `desplazamiento` until the spacing test passes.
- [ ] **Step 4: Commit** "lugares: the 34 places of the Welsh circuit".

### Task 4: The hub: map, list, filters and cards

**Files:**
- Create: `src/components/lugares/MapaLugares.astro`, `src/lib/lugares/hub.ts` (the client script)
- Modify: `src/pages/lugares/index.astro`
- Test: `tests-js/build.test.ts` (new test next to line 599)

**Interfaces:**
- Consumes `LUGARES`, `MARCOS`, `proyectar`, `ANCHO`, `ALTO` and `lugares-base.json`.
- Markup contract, shared by the page and `hub.ts`:
  - each marker is `<a class="lm" href="#l-<slug>" data-slug data-tipo data-destacado aria-label="<nombre>, <donde>">`;
  - each list row is `<li id="l-<slug>" data-slug data-tipo data-destacado>`, holding a
    button `[data-abrir]` and the card `<div class="lugar-ficha" hidden>`;
  - the filters are `<button data-filtro="todos|capilla|cementerio|sitio|destacado" aria-pressed>`.
- `hub.ts` exports `filtrar(items: {tipo: string; destacado: boolean}[], filtro: string): boolean[]`,
  a pure function unit-tested in `tests-js/lugares-mapa.test.ts`. The DOM wiring calls it.

What is drawn:
- **Marker shapes and sizes:** ● chapel, ■ cemetery, ◆ site. Small and outlined, or larger
  and filled `var(--highlight)` with the name always shown when highlighted.
- **Base layers:** the river on a pale valley band, the coast, and town names in small caps.
- **Insets:** the three boxes, each titled ("Puerto Madryn ↑ 60 km", "Cordillera ← 400 km",
  "Meseta ← 180 km").
- **Credit line** under the map.
- **Layout:** two columns, list on the right; one column at ≤820 px.

Each card holds:
- tipo · donde · año, and the congregation;
- the `resumen`;
- "ubicación aproximada" when it applies;
- "Ver en 3D" → `url('lugares/<vista3d>')`, or "vista 3D pendiente";
- "Abrir en OpenStreetMap" → `https://www.openstreetmap.org/?mlat=<lat>&mlon=<lon>#map=17/<lat>/<lon>`;
- the source links.

- [ ] **Step 1: Write the failing tests.**
  - Build test "Lugares hub lists every place":
    - for each place in `LUGARES`, `lugares/index.html` has `id="l-<slug>"` and a marker
      `href="#l-<slug>"` with an `aria-label`;
    - the OSM credit is present;
    - an `aproximada` place's row contains "ubicación aproximada".
  - Unit test for `filtrar`: 'todos' shows all; 'capilla' only chapels; 'destacado' only
    highlighted.
- [ ] **Step 2: Run** `npx vitest run tests-js/lugares-mapa.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the component, the page and `hub.ts`.**
  - Hovering or focusing a marker sets `.activo` on its row, and the other way round.
  - Choosing a row, or a marker via its hash, opens that card and closes the others, and
    scrolls the row into view.
  - A filter hides the markers and rows it excludes (`hidden` on rows, a CSS class on markers).
- [ ] **Step 4: Run** `npm run build` and `npx vitest run tests-js/build.test.ts -t Lugares`.
  Expected: PASS, including the unlisted test.
- [ ] **Step 5: Commit.**

### Task 5: 3D pages driven by `vista3d`

**Files:**
- Modify: `src/pages/lugares/[lugar].astro`, `tests-js/build.test.ts:599`

**Interfaces:** `getStaticPaths` builds one page per `VISTAS` slug.
- Name and `donde`: taken from the first place whose `vista3d` is that slug and whose `slug`
  equals it (Moriah: the chapel entry).
- Description: from that place's `resumen`.

- [ ] **Step 1:** Change the unlisted test to loop over `['lugares/', ...VISTAS.map(s => `lugares/${s}/`)]`.
- [ ] **Step 2:** Change `getStaticPaths`. The breadcrumb links back to `url('lugares')`
  (unchanged).
- [ ] **Step 3: Run** `npm run build`, then
  `npx vitest run tests-js/build.test.ts tests-js/lugares*.test.ts`. Expected: PASS.
- [ ] **Step 4: Commit.**

### Task 6: Check, then the PR with the list for review

- [ ] **Step 1:** Run the full checks: `python3 -m pytest -q`, `npx vitest run`, `npm run build`.
  All must pass.
- [ ] **Step 2: Check in Chrome on `npm run preview`**, at 1400×850 and 780×820:
  - every filter;
  - hovering a marker lights its row;
  - Tab reaches markers and Enter opens the card;
  - "Ver en 3D" opens Moriah and Tir Halen;
  - the inset boxes don't cover markers;
  - nothing breaks with JavaScript off (list and cards readable).
- [ ] **Step 3:** Push the branch and run `gh pr create`. The PR body is a table of all 34
  places: name, tipo, ★, position source, summary.
- [ ] **Step 4:** Tell the maintainer the PR is waiting for their OK on the list, and don't
  merge before it. Stage 2 (3D views) starts on its own branches meanwhile.
