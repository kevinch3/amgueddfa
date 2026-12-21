# Lugares: shared parts and scene joining (2026-12-21)

## Why
The 33 Lugares scenes share almost nothing. At least 22 place trees through different helpers, five
carry their own window function, and the station has its own benches and lamps. Almost every shape
is its own draw: 12 scenes passed 500 draws a frame, up to 1,429. The maintainer wants one catalogue
of parts (trees, poles, lettering, sculptures, benches, roof tiles, windows, doors) made once, drawn
with more detail, and reused in every scene, without losing readability or speed.

## Decisions (maintainer, 2026-12-21)
- **Look:** ink and pale tints by default; shadows are an opt-in checkbox.
- **The «drawing, not a survey» rule is relaxed:** a view may be richer than outlines on paper.
  Sources, credits and the rule that a fact with no open source stays out do not change.
- **Order:** the engine and the catalogue first, four example scenes, then each other scene when it
  is next touched.
- **Models:** parts stay code. The catalogue's interface leaves room for a model file when one
  sculpture needs it; none is added in this work.

## Approaches considered
| Approach | For | Against |
|---|---|---|
| Parts in code, built once and cached | readable in a diff, no new tool, every part in the prototype was made this way | organic shapes (a likeness) are out of reach |
| Model files made in a 3D tool | organic shapes | binary files nobody can review, no modelling tool set up, each file needs its own source and credit |
| **Both behind one interface (chosen)** | a scene asks for «a poplar» without knowing which kind it gets | none yet: files come only when a sculpture needs one |

## What the prototype measured
A throwaway prototype redrew Capilla Bethesda with shared parts. Frame time is the median of 240
frames at 390 × 520 px, double density, on a Radeon 760M; «slow» is the same with the CPU slowed
six times, to imitate a phone's processor (not its graphics chip).

| Capilla Bethesda | Draws | Triangles | ms a frame | ms, slow |
|---|---|---|---|---|
| Before | 132 | 744 | 1.2 | 2.0 |
| Before, joined by material | 11 | 844 | 0.9 | 1.3 |
| Shared parts, ink and tints | 26 | 13,816 | 1.2 | 1.6 |
| The same with shadows drawn once | 27 | 13,818 | 1.4 | 2.4 |
| The same with 300 more poplars | 30 | 213,016 | 1.6 | 2.5 |

Detail is cheap and draws are not: eighteen times the triangles cost nothing once the scene is
joined. Without a GPU (software drawing) detail and shadows are expensive: 39 and 61 ms a frame
against 15.

## Steps
1. **Joining** (`src/lib/lugares/fundir.ts`, called by `montar`): every scene, no visual change.
   With it, `scripts/lugares_capturas.mjs` photographs every view of every scene and compares runs.
2. **The catalogue** (`src/lib/lugares/piezas/`): vegetation, openings, walls and roofs, street
   furniture, lettering, a sculpture slot; repeated parts drawn as instances; the «Sombras»
   checkbox; a parts sheet page, unlisted; a draw and triangle budget per scene, tested.
3. **Four example scenes**, one pull request each: Capilla Bethesda, Estación Trelew, Cementerio de
   Tir Halen, Capilla Carmel. Sizes and openings stay as measured; illustrative additions are named
   in the header comment.
4. **Documentation**: `docs/lugares-modelos.md` and the `lugares-models` skill.

## Step 1 as built
- One mesh per fill material and per touchable thing (so picking and hover keep working), one set
  of strokes per line material. Left alone: what a scene moves on each frame (`Sitio.vivos`),
  see-through and hidden things, labels, instanced meshes, dashed lines, the paper plane.
- Draws, summed over the 33 scenes at each scene's heaviest view: 15,787 → 2,052. Start-up, summed:
  15.8 s → 17.6 s (joining costs 5 to 100 ms a scene).
- 288 pictures compared before and after: the only differences are hairline pixels where an ink
  line meets an edge, at most 0.15 % of one picture.

## Step 2 as built
- The catalogue is one file, `src/lib/lugares/piezas.ts`, not a folder split by kind: it is about 300 lines.
  Repeated parts are joined like everything else, not drawn as instances; that was not measured.
- Shadows (`sombras.ts`): lit shapes cast and take them, unlit ground takes them on a see-through skin.
  Drawn once. Known: on Salón San David no shadow shows, and what a scene moves casts none.
- No parts sheet page and no per-scene budget test yet.
- The example scenes are the six the maintainer named, not the four listed above.

## Not in this work
Model files and a modelling pipeline; converting the other 29 scenes; translating the labels
(#312); the data model (#313); type-checking the Lugares code.
