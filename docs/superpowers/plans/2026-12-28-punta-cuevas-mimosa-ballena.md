# Punta Cuevas: the Mimosa at anchor, a sea that moves, a right whale — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** At Punta Cuevas the gulf moves gently and a right whale's tail appears now and then; the Mimosa at anchor, her boats and the distance line are built and tested but stay switched off until #475 gives the anchorage and the landing point.

**Architecture:** The sea's motion goes into the shared `mar.ts` (bay seas gain a swell, drifting strokes and a shoreline foam line). The whale is a new engine piece, `ballenas.ts`, a sibling of `aves.ts`, started by `motor-vista.ts` for any place that declares its water (`Sitio.mar`). The ship's hull and rig move out of `montar()` into `construirMimosa()`, shared by `/barcos/` and a new `fondeo.ts`, which Punta Cuevas calls only when `FONDEO_MIMOSA` is not `null`.

**Tech Stack:** TypeScript, three.js (ShaderMaterial, `TessellateModifier`), vitest, Playwright capture scripts (`scripts/lugares_capturas.mjs`, `scripts/barcos_captura.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-28-punta-cuevas-mimosa-ballena-design.md`

## Global Constraints

- It stays a drawing: ink and pale tints on paper (`docs/decisiones.md`, 2026-12-21).
- `prefers-reduced-motion`: no swell, no whale, no boats; the ship (once on) stands still. The engine's `quieto` already gates `animar` callers; every new mover must respect it.
- Nothing moves while the view is off screen or the tab is hidden (the engine already stops its loop: hook into it, never start your own `requestAnimationFrame`).
- `FONDEO_MIMOSA` stays `null` in this branch. While `null`, nothing of the ship reaches the scene: no ship, boats or distance line, no sea extension, the same camera limits and views as today.
- Whale: one at a time; first not before **25 s**; then every **90–240 s**; **6.5 s** from back to tail gone; footprint fades in **8 s**; blow first with probability **1/3**; at least **250 m** from the shore and **120 m** from the ship and boats; tail **5 m** across drawn **1.5×**; all black, smooth trailing edge, deep notch, no white.
- Sea: swell **10–15 cm**, periods **6–9 s** (the existing `AGUA_MANSA` sum already gives that; do not change it).
- Header comments say the whale and the boats are illustrative; the placeholder anchorage (≈800 m NW of the point) appears only in tests.
- No Claude attribution in commits or PRs (repo `CLAUDE.md`).
- Budget: run `node scripts/lugares_capturas.mjs` before and after; draws and start-up time of Punta Cuevas may not grow by more than 10%.

## Review Focus

1. **A view opened and left alone for a long time** (hours, a museum kiosk): the whale timer must not drift into overlapping whales or leak geometry. → test in Task 2: `mover` over 3 simulated hours never has more than one whale group child and reuses its meshes.
2. **The camera looking straight down or at the sky** (Planta, or a visitor orbiting overhead): no whale appears where it would read as a blot or never be seen. → test in Task 2: `elegirLugar` returns `null` when `seVe` rejects every point, and `puedeSalir` is false when the camera's forward vector has y < −0.85.
3. **A place with water but no spot 250 m from shore** (a future river place): no infinite loop, no whale. → test in Task 2: `elegirLugar` with a 100 m wide water strip returns `null` after its tries.
4. **Reduced motion switched on while the view is open**: the engine reads `quieto` once at start; that is the existing behaviour for birds and stays so (no test; note it in the PR).
5. **`/barcos/` after the ship code moves**: the ship must look exactly as before. → Task 4 compares `barcos_captura.mjs` pictures before and after, pixel by pixel.

---

### Task 1: Bay seas that move (`mar.ts`)

**Files:**
- Modify: `src/lib/lugares/mar.ts` (the `forma` branch: surface geometry, vertex shader, stroke drift; new `orilla` option)
- Modify: `src/lib/lugares/sitios/punta-cuevas.ts` (pass `orilla`)
- Test: `tests-js/lugares-mar.test.ts` (create)

**Interfaces:**
- Produces: `OpcionesMar.forma.orilla?: [number, number][]` — the waterline in scene x, z; when given, a white foam line is drawn along it at `forma.y + 0.03`, its opacity pulsing between 0.35 and 1 over about 7 s, with a phase that runs along the line.
- Produces: `mallaDeBahia(geo: THREE.BufferGeometry, lado: number): THREE.BufferGeometry` (exported from `mar.ts`) — the bay's shape tessellated so that no edge is longer than `lado` metres.

- [ ] **Step 1: Write the failing tests** in `tests-js/lugares-mar.test.ts`:
  - `mallaDeBahia` on a 400 × 400 m square `ShapeGeometry` with `lado = 12` → every triangle edge ≤ 12.01 m, and the summed triangle area equals 160,000 m² ± 1.
  - `mar({ olas: AGUA_MANSA, forma: { …square…, orilla: [[0,0],[100,0]] } }).grupo` contains one more child than the same call without `orilla`.
- [ ] **Step 2: Run** `npx vitest run tests-js/lugares-mar.test.ts` → FAIL (`mallaDeBahia` is not exported).
- [ ] **Step 3: Implement.** `mallaDeBahia` uses `TessellateModifier` from `three/examples/jsm/modifiers/TessellateModifier.js` (`maxEdgeLength = lado`, enough iterations to reach it; then `toNonIndexed` is fine). In the `forma` branch: surface geometry = `mallaDeBahia(forma.geo, 12)`; the vertex shader raises it by `ola(p.xz)` instead of the flat `forma.y` (k stays 0); strokes drift with `x + 1.2 * sin(0.25 * t + phase)` where `phase` comes from the stroke's own position; add the `orilla` line.
- [ ] **Step 4: Run** the test → PASS. Then `npx vitest run tests-js` → all pass.
- [ ] **Step 5: Pass the waterline** in `punta-cuevas.ts`: `orilla: costa.map(L)`.
- [ ] **Step 6: Look at it.** `node scripts/lugares_capturas.mjs /tmp/claude-1000/s/240321676685/scratchpad/cap-antes punta-cuevas` on `origin/main` (a second worktree, or before Step 3) and `…/cap-despues punta-cuevas` now, then `node scripts/lugares_capturas.mjs --comparar <a> <b>`. Expected: the same place; sea bands slightly irregular, a white line along the shore; draws +1, start-up within 10%.
- [ ] **Step 7: Commit** — `git commit -m "lugares: bay seas swell, their strokes drift, and foam breathes along the shore"`

### Task 2: The right whale (`ballenas.ts`)

**Files:**
- Create: `src/lib/lugares/ballenas.ts`
- Test: `tests-js/lugares-ballenas.test.ts` (create)

**Interfaces:**
- Produces, all exported from `ballenas.ts`:
  - `PRIMERA_BALLENA = 25`, `ESPERA_BALLENA: [number, number] = [90, 240]`, `DURA = 6.5`, `HUELLA = 8`, `LEJOS_ORILLA = 250`, `LEJOS_BARCO = 120`, `SOPLO = 1 / 3`, `ANCHO_COLA = 5`, `GRANDE = 1.5`.
  - `interface AguaDeBallenas { moja: (x: number, z: number) => boolean; orilla: (x: number, z: number) => number; y: number; evitar?: () => [number, number][]; caja: [[number, number], [number, number]] }` — wet test, metres to the shore, water level, points to keep 120 m from (the ship and boats, when on), and the x and z range to draw from.
  - `elegirLugar(r: () => number, agua: AguaDeBallenas, seVe: (x: number, z: number) => boolean, intentos = 60): [number, number] | null`
  - `puedeSalir(adelante: { y: number }): boolean` — false when the camera looks down steeper than y < −0.85.
  - `pose(u: number): { alza: number; giro: number; cola: number }` — u from 0 to 1 over `DURA`; `alza` is metres of the tail stock above the water (≤ 0 at u = 0 and u = 1, its peak near u = 0.42); `giro` the pitch in radians; `cola` 0..1, how far the tail is lifted.
  - `ballenas({ agua, semilla }: { agua: AguaDeBallenas; semilla?: number }): { grupo: THREE.Group; mover: (t: number, camara: THREE.PerspectiveCamera) => void }`

- [ ] **Step 1: Write the failing tests** in `tests-js/lugares-ballenas.test.ts` (a water fixture: the half-plane z < 0 is wet, `orilla = (x, z) => -z`, `caja = [[-2000, 2000], [-2000, 0]]`):
  - `elegirLugar` over 200 seeds: every result is wet, has `orilla ≥ 250`, and is ≥ 120 m from every `evitar()` point.
  - `elegirLugar` with `seVe = () => false` → `null`.
  - `elegirLugar` on a strip 100 m wide (wet only for −100 < z < 0) → `null`.
  - `puedeSalir({ y: -0.9 })` → false; `puedeSalir({ y: -0.3 })` → true.
  - `pose(0).alza <= 0`, `pose(1).alza <= 0`, `pose(0.42).alza > 0`, `pose(0.42).cola > 0.9`.
  - Timing: with a stub camera that always sees, calling `mover` every 0.5 s of simulated time for 3 hours: the first appearance is at t ≥ 25; gaps between appearance starts lie within [90 + 6.5, 240 + 6.5 + 8]; `grupo.children.length` never exceeds its value after the first appearance (meshes reused, nothing added per whale).
- [ ] **Step 2: Run** `npx vitest run tests-js/lugares-ballenas.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement `ballenas.ts`.** Header comment: species (southern right whale, *ballena franca austral*), why this tail (all black, smooth edge, deep notch; a humpback's is white and ragged), season in the gulf (June–December), illustrative and drawn 1.5×. Build once: the tail (an extruded flat shape about 5 m × 1.5 m, scaled by `GRANDE`, colour 0x2d3436, ink edge), the back (a low dark half-ellipsoid), the footprint (a pale flat ellipse, transparent, fading over `HUELLA`), the blow (two thin white cones in a V, about 5 m high, fading in 1.5 s). `mover` follows `aves.ts`: a seeded `rng`, a `sigue` time, one appearance at a time; each appearance picks a spot with `elegirLugar` where `seVe` projects the point with the camera's frustum, and skips (reschedules) if `puedeSalir` is false or no spot is found. Pieces are hidden, not removed, between appearances.
- [ ] **Step 4: Run** the test → PASS.
- [ ] **Step 5: Commit** — `git commit -m "lugares: a right whale's tail, now and then, on a place's water"`

### Task 3: Places declare their water; the engine starts the whale

**Files:**
- Modify: `src/lib/lugares/tipos.ts` (new `Sitio.mar`)
- Modify: `src/lib/lugares/motor-vista.ts:85` and `:239` (start and move the whale like `pajaros`)
- Modify: `src/lib/lugares/sitios/punta-cuevas.ts` (return `mar`)
- Test: `tests-js/lugares-ballenas.test.ts` (one more case)

**Interfaces:**
- Consumes: `AguaDeBallenas`, `ballenas()` from Task 2; `distanciaA(p, poly)` from `geo.ts`.
- Produces: `Sitio.mar?: AguaDeBallenas` with the doc comment «Water a whale may surface in (ballenas.ts): only places with open sea.»

- [ ] **Step 1: Write the failing test**: a helper exported from `punta-cuevas.ts`, `aguaPuntaCuevas(): AguaDeBallenas` (scene x, z, using the place's `MAR` polygon and `costa`): a point 600 m north-west of the tip is wet with `orilla > 500`; a point on the museum is not wet; a point 50 m off the beach has `orilla < 60`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: `aguaPuntaCuevas` (wet = the scene's existing `moja` test; `orilla` = `distanciaA` to the `costa` polyline in east/north metres; `y: 0.1`; `caja` = the `MAR` polygon's bounds in scene coordinates); `mar: aguaPuntaCuevas()` in the returned `Sitio`. In `motor-vista.ts`: `const cetaceo = sitio.mar && !quieto ? ballenas({ agua: sitio.mar }) : null`, add its group to the scene next to `pajaros`, and in the loop `cetaceo?.mover(s, camera)` inside the existing `if (!quieto)`.
- [ ] **Step 4: Run** `npx vitest run tests-js` → PASS.
- [ ] **Step 5: Look at it**: `npm run dev`, open `/lugares/punta-cuevas/`, wait about 30 s in Conjunto and in Frente: a tail rises far out, never on the rock shelf or on land; none in Planta. Then run the captures: no whale in any picture (they are taken well before 25 s).
- [ ] **Step 6: Commit** — `git commit -m "lugares: Punta Cuevas declares its water, and the engine lets a whale surface in it"`

### Task 4: The ship out of `montar()` (`construirMimosa`)

**Files:**
- Modify: `src/lib/barcos/mimosa.ts` (move hull, masts, sails, flags, boats and, optionally, deck, 'tween decks and hold into `construirMimosa`; `montar` calls it)
- Test: `tests-js/barcos.test.ts` (new cases)

**Interfaces:**
- Produces, exported from `mimosa.ts`:
  - `interface Mimosa { ship: THREE.Group; G: Record<(typeof GRUPOS)[number], THREE.Group>; estribor: THREE.Group; boteEstribor: THREE.Group; banderas: { o: THREE.Mesh; ondear: (t: number) => void }[]; eslora: number; manga: number }`
  - `construirMimosa(o: { velas: 'izadas' | 'aferradas'; interior: boolean; palida?: boolean }): Mimosa` — `izadas` and `interior: true` is exactly today's ship; `aferradas` draws each square sail as a thin furled roll on its yard (no headsails, spanker brailed to its gaff); `palida` mixes every fill colour 60% towards 0xe3e6e0 and sets ink lines to 70% opacity; each material keeps its true colour in `userData.color` so it can be restored.
  - `colorear(m: Mimosa, k: number): void` — k = 0 pale, 1 true colours (for the touched ship).

- [ ] **Step 1: Take the before pictures**: `node scripts/barcos_captura.mjs /tmp/claude-1000/s/240321676685/scratchpad/barco-antes barco velas abierto popa`.
- [ ] **Step 2: Write the failing tests** in `tests-js/barcos.test.ts`: `construirMimosa({ velas: 'izadas', interior: true })` has a bounding box 42.6 ± 0.5 m long between stem and stern (bowsprit excluded: measure `G.casco`); `aferradas` has fewer sail triangles than `izadas` (the group `G.velas`), and `interior: false` leaves `G.entrepuente` and `G.bodega` empty; `palida` then `colorear(m, 1)` restores every material's `userData.color`.
- [ ] **Step 3: Run** `npx vitest run tests-js/barcos.test.ts` → FAIL.
- [ ] **Step 4: Implement** as a pure move first (no behaviour change for `montar`), then add `aferradas`, `interior: false`, `palida` and `colorear`. `construirMimosa` needs no renderer. vitest runs in plain Node here (no jsdom, `vitest.config.ts`), so the flag textures, the only use of `document`, are made only when `typeof document !== 'undefined'`; in tests the flags are plain coloured planes.
- [ ] **Step 5: Run** the tests → PASS.
- [ ] **Step 6: Compare**: `node scripts/barcos_captura.mjs …/barco-despues barco velas abierto popa`, then compare each pair (e.g. `npx sharp`-free: `node -e` with `sharp` raw buffers, or `--comparar` logic copied): every pixel identical, or the whole difference under 0.1% from antialiasing. Do not regenerate `public/barcos/mimosa.webp`.
- [ ] **Step 7: Commit** — `git commit -m "barcos: the Mimosa's hull and rig in a function of their own, to be used at Punta Cuevas"`

### Task 5: The Mimosa at anchor, switched off (`fondeo.ts`)

**Files:**
- Create: `src/lib/lugares/fondeo.ts`
- Modify: `src/lib/lugares/sitios/punta-cuevas.ts` (the switch, and what it gates)
- Test: `tests-js/lugares-fondeo.test.ts` (create)

**Interfaces:**
- Consumes: `construirMimosa`, `colorear` (Task 4); `AguaDeBallenas.evitar` (Task 2).
- Produces:
  - In `punta-cuevas.ts`: `export const FONDEO_MIMOSA: { fondeo: [number, number]; desembarco: [number, number]; fuente: string } | null = null;` (east/north metres in the place's frame) with the comment: «Where the Mimosa anchored and where her boats came ashore, in 1865. Unknown: see #475. Set both, with their source, to show the ship, her boats and the distance; while null nothing of it is built.»
  - In `fondeo.ts`: `fondeo(o: { fondeo: [number, number]; desembarco: [number, number]; y: number; quieto: boolean }): { grupo: THREE.Group; mover: (t: number) => void; distancia: number; barco: Mimosa; evitar: () => [number, number][]; cubierta: { target: THREE.Vector3; pos: THREE.Vector3 } }` — coordinates already in scene x, z. Builds the ship (`aferradas`, `interior: false`, `palida`), bow towards the wind (from the south-west), swinging ±4° over 40 s; two boats on a curve from the ship's side to `desembarco` that bends so the bluff stays on the rowers' left, 90 s a crossing, one going in while the other comes back, with oars that dip and a white ring where a boat touches bottom; the measuring line with its label «≈ N m · lugar aproximado» (N rounded to 50 m); `cubierta` is the deck view: camera at the rail, 5 m over the water, looking at `desembarco`.
  - `pasoDelBote(u: number, a: [number, number], b: [number, number], izquierda: [number, number]): [number, number]` — the boat's point at u ∈ [0, 1], exported for the test.

- [ ] **Step 1: Write the failing tests** in `tests-js/lugares-fondeo.test.ts` with the placeholder point (800 m north-west of a test landing at the origin):
  - `fondeo(…).distancia` is 800 ± 1.
  - `pasoDelBote(0, a, b, l)` equals `a`, `pasoDelBote(1, …)` equals `b`, and the midpoint lies on the `izquierda` side of the straight line a→b.
  - With `quieto: true`, `mover(0)` and `mover(100)` leave the ship's rotation and the boats' positions unchanged.
  - The label's text is `«≈ 800 m · lugar aproximado»`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement `fondeo.ts`.** Header comment: the boats are illustrative; their count and the landing point are not known (#475).
- [ ] **Step 4: Wire the switch in `punta-cuevas.ts`**, all behind `if (FONDEO_MIMOSA)`: the sea polygon reaches about 1,300 m instead of 420 and fades into the sky; `limites`, `distancia` (max about 1,400) and `vistas.conjunto` change to frame ship and point; the measuring line is hidden in Frente (`animar` compares the camera with `vistas.frente`); a touchable `objeto` «El Mimosa, fondeado» whose `vuelo` is `cubierta` and whose panel is the board 4 text (kicker «Barco · reconstrucción», data: Llegó «golfo Nuevo, 28 de julio de 1865», Viaje «61 días desde Liverpool», Pasajeros «153», Distancia «unos N m (aproximada)»; the two paragraphs; link «Ver el barco por dentro →» to `/barcos/` through `url()`; source line plus `FONDEO_MIMOSA.fuente`); `colorear` to 1 while it is chosen, back to 0 after; the ship and boats go in `vivos`; `mar.evitar` returns the ship and the boats. While `null`: none of this runs.
- [ ] **Step 5: Run** `npx vitest run tests-js` → PASS. Then check the switch by hand, never committed: set `FONDEO_MIMOSA` to the test point locally, `npm run dev`, look at Conjunto, Frente, Planta and the deck view; set it back to `null`, and `git diff` shows no change to the constant.
- [ ] **Step 6: Commit** — `git commit -m "lugares: the Mimosa at anchor off Punta Cuevas, built and switched off until #475"`

### Task 6: Checks, notes, pull request

**Files:**
- Modify: `docs/lugares-modelos.md` (Punta Cuevas: its water, the whale, the switch)
- Modify: `tests-js/build.test.ts` only if a build assertion breaks for a reason that is not a bug

- [ ] **Step 1: Budget**: `node scripts/lugares_capturas.mjs …/cap-final` for all places, `--comparar` with a run on `origin/main`. Expected: only Punta Cuevas changes; its draws and start-up time within 10%; no console error.
- [ ] **Step 2: Thumbnails**: `node scripts/lugares_capturas.mjs …/cap-mini punta-cuevas --miniaturas`; check by eye there is no whale and no boat in `public/lugares/miniaturas/punta-cuevas.*`.
- [ ] **Step 3: Note** in `docs/lugares-modelos.md`: a place with open sea gives `mar`; the whale's rules; `FONDEO_MIMOSA` and #475.
- [ ] **Step 4: Checks before the push**: `python3 -m pytest -q`, `npx vitest run`, `npm run build` (symlink `media`, `.restricted`, `.env`, `node_modules` first, listed in `git rev-parse --git-path info/exclude`). All pass.
- [ ] **Step 5: Push and open the PR** (`gh pr create`), title «lugares: Punta Cuevas, a sea that moves and a right whale; the Mimosa at anchor built, off until #475», body: what goes live, what stays off and why, the budget numbers, Review Focus item 4. Squash merge only after the maintainer looks: `gh pr merge N --squash --subject "lugares: … (#N)"`.
