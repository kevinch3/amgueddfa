# Barcos: how the Welsh crossed to Chubut (design)

Approved by the maintainer on 2026-12-25 from an interactive mock-up. First step: the Mimosa.

**Why.** The museum shows where the colony lived (Lugares) but not how people got there. The public is often elderly:
large type, few controls, words before icons.

**Goals.** One page, `/barcos/`, with a band of its own on the front page (not in the main menu, after a UX review):

1. The Mimosa in 3D. It turns; «Abrir el casco» takes the near side off and shows berths, tables, hold. Each part, chosen
   by touch or by a button, says what happened there.
2. Six ships drawn at one scale (Mimosa, Electric Spark, Hipparchus, Luzerne, Vesta, Orita), with days and people.
3. Three voyages step by step on a map (Mimosa, Electric Spark, Vesta).
4. Life on board the Mimosa: who went, where from, food, price.
5. What is still missing, and how to help.

**Non-goals.** 3D models of the other ships (the Vesta is next); passenger pages; translation of the texts (as Lugares,
#312). **Anti-goal.** A drawing that passes for a portrait of a ship nobody has a picture of.

**Approaches.** (a) The Lugares engine: its views, squares and ground do not fit a ship. (b) A model file made in a 3D
program: heavier, and nobody here could correct it. (c) A scene of its own in code, sharing `fundir.ts`: chosen.

**Honesty.** Hull sizes are the register's (139.9 × 25.5 × 15.6 ft); hull shape, sails and ensign follow the one known
painting. The dragon flies on the colony's own flag, blue and white, after its old drawing, not on today's white and green
flag of Wales; the note says that the exact flag the ship carried is not known. No deck plan is known, so the page says that the inside is a reconstruction. A ship without known sizes is a
dashed outline.

**Data.** `src/data/barcos.json` holds every text, with its source. A quotation keeps its Welsh original (`cy`) and the
press issue it comes from, and a test checks that the original is there word for word. Coastline: Natural Earth 1:110m
(public domain), `src/data/barcos-tierra.json`.

**Files.** `src/lib/barcos/index.ts` (data, checks, map geometry), `src/lib/barcos/mimosa.ts` (the scene),
`src/components/barcos/`, `src/pages/barcos/index.astro`, `tests-js/barcos.test.ts`.

**Without JavaScript or WebGL.** A picture of the ship, every part's text and every step, one after the other.
