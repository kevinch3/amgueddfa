# Punta Cuevas: the Mimosa at anchor, a sea that moves, a right whale (design)

Asked by the maintainer on 2026-12-28, from a visual proposal on a design canvas (five boards: Conjunto, Planta, eye
level, treatments, sea and whale). The maintainer chose the proposal's picks, then asked that the ship stay **switched
off** until the anchoring distance is known, without removing it. Finding that distance is the first priority: #475.

## Why

Punta Cuevas is where the 1865 settlers came ashore, but the view shows only the land. A visitor should see how far out
the ship stopped and how the people came in: in boats, rowed to the beach by the caves. The sea and an occasional
whale make the gulf feel alive, as the birds already do (#463). The southern right whale is the Golfo Nuevo's whale, and
it is in the gulf from June to December, so a July landing fell in its season.

## Goals

1. **The Mimosa at anchor** (built, off until #475): the `/barcos/` ship, drawn pale, sails furled on the yards, anchor
   cable from the bow, the colony's flag at the stern, swinging slowly on her cable (±4°, about 40 s).
2. **The boats**: two ship's boats on a loop between the ship and the beach of bahía Galeses by the caves, one going in
   and one coming back, rowers as dots, oars that dip; 90 s a crossing (faster than life, and the panel says so). A white
   ring where a boat touches bottom.
3. **The distance**: a measuring line on the water, ship to point, «≈ N m · lugar aproximado». Shown in Conjunto and
   Planta, faded out in Frente.
4. **«El Mimosa, fondeado»**, a thing to touch: its panel (texts already on `/barcos/`, plus what is not known, plus a
   link to `/barcos/`); its `vuelo` puts the camera on her deck at the rail, about 5 m over the water, looking at the
   point. Touched, she gains her full colours while the panel is open.
5. **The sea moves**: the gulf in this scene rises and falls gently (10–15 cm, periods of 6–9 s, the present
   `AGUA_MANSA`), the ink strokes drift, and a white foam line breathes along the waterline and the rock shelf.
6. **A right whale, now and then**: one at a time; the first not before 25 s, then every 90–240 s; 6.5 s from the back
   breaking the water to the tail sliding down, then a pale «footprint» that fades in 8 s; a V-shaped blow first, one
   time in three. The tail is all black, smooth-edged, deeply notched, with no white underneath. About 5 m across, drawn
   1.5× larger, as the birds are.

## Non-goals

- A whale in `/barcos/` or other places (the module allows it later; the `/barcos/` voyage notes do mention a whale near
  the equator).
- A «1865» switch that hides what was built later. The place stays drawn as it is today.
- The Vesta or any other ship at Punta Cuevas.

## Anti-goals

- A ship placed at an invented spot and shown as fact. Until #475 has a sourced answer, she is not shown at all.
- A humpback's tail (white, ragged) passing for a right whale's.
- Motion for someone who asked for less: with `prefers-reduced-motion`, no swell, no whale, no boats; the ship (once on)
  stands still at anchor.
- A dark, photo-real ship that pulls the eye away from the place.

## Constraints

- It stays a drawing: ink and pale tints (`docs/decisiones.md`, 2026-12-21). The whale's and the boats' header comments
  say they are illustrative.
- Nothing moves while the view is off screen or the tab is hidden (the engine already stops `animar`).
- Budget: draws, triangles and start-up time measured before and after with `scripts/lugares_capturas.mjs`. A mid-range
  phone must stay smooth.
- Thumbnails and share images: no whale and no boats in them.

## Approaches

**The ship.** (a) Copy the hull and rig code into the place: two copies drift apart. (b) Load a model file: heavier, and
nobody here could correct it (already ruled out for `/barcos/`). (c) **Chosen**: lift the hull and rig out of
`montar()` in `src/lib/barcos/mimosa.ts` into a function that returns a group (`construirMimosa({ velas: 'izadas' |
'aferradas', tinta })`), used by `/barcos/` and Punta Cuevas alike. `/barcos/` must look exactly as before.

**Off until known.** (a) Comment the code out: it stops being type-checked and tested, and rots. (b) **Chosen**: one
constant in the scene, `FONDEO_MIMOSA: { fondeo: EN; desembarco: EN } | null = null`, with a comment pointing at
#475: where she anchored and where the boats came ashore, both unknown (the first search, 2026-12-28, found the anchorage
only in words, «the farthest corner of the bay», «the south-western corner», and one account puts the landing near a
pond behind the town's later railway station, not by the caves). While it is `null`, nothing of
the ship, the boats, the distance line or the bigger sea and camera limits is built. A unit test builds the ship's
part with a test point, so the code stays working. Switching on = setting the point and adding its source.

**The whale.** (a) Inside `punta-cuevas.ts`: simplest, but not reusable. (b) **Chosen**: a sibling of `aves.ts`,
`src/lib/lugares/ballenas.ts`, called by the engine (`motor-vista.ts`) as the birds are, when the place declares its
water: `Sitio.mar?: { moja: (x, z) => boolean; orilla: (x, z) => number }` (wet or not, and distance to the shore).
Timing and choice of spot are pure functions, tested; the drawing is a few meshes moved in `mover(t)`.

**The sea's motion.** (a) Raise the bay's flat shape as it is: it has too few vertices to swell. (b) **Chosen**: in
`mar.ts`, give a `forma` sea a dense grid clipped to its shape near the centre (the far water can stay flat, where the
swell would not be seen), and add the shoreline foam as a band that pulses in the same shader.

## Decided

- The boats' landing point is a parameter too, not fixed at the caves: no source found names the caves as where the
  boats came ashore (#475, first search).

- Anchoring placeholder, for the code and the tests only: about 800 m north-west of the point (proposal, option B).
  It is never shown while `FONDEO_MIMOSA` is `null`.
- Ship treatment: pale (board 4, option B); full colour while her panel is open.
- The ship's `vuelo` is the deck view; Lugares keeps its three views.
- Once on: sea out to about 1.2 km fading into the sky, the Conjunto camera pulled back to frame ship and point, zoom-out
  limit from 620 m to about 1,400 m.

## Left to the builder

- The whale's exact geometry and the boats' path curve (keeping the bluff on the rowers' left, into the shelter of the
  bay), within the look of the proposal.
- Whether the foam pulse lives in `mar.ts` or in the scene.
- The camera numbers once on, checked by eye in the three views.
