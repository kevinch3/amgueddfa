# Barcos: one page per ship (design)

Status: **approved by the maintainer (2026-12-29) from a mockup, with four changes**, all written into this document:
the voyage keeps its list and the ship sails along the route again (A); long details are folded (B); the writers a page
leans on are introduced (C); a ship without a 3D view does not say so (D). Replaces the page layout of
`2026-12-25-barcos-mimosa-design.md`; its honesty rules and the 3D scene stay. Decided before this document: one page per
ship; the dead of the Mimosa = voyage and first months; the Vesta model waits for its photograph.

## Why

`/barcos/` grew by addition. The same fact is in up to six places, there are two pickers that do not agree (nine ships,
five voyages), and «La vida a bordo del Mimosa» uses pictures nobody explains: a row of bars for people, bare numbers,
foods that look like buttons. The dead are one line in a block about daily life.

**A visitor should leave each crossing knowing five things:** how the ship looked, how people lived on board, how the
sea was, which families were on board, who died. The readers are descendants, older people in Chubut and schools, often on a phone.

## Goals

1. One address per ship, with the same five chapters in the same order, and then what is still unknown.
2. A fact is told once on a page.
3. No sign without its words beside it.
4. A ship we know little about looks honest, not broken.
5. Every text can be read without JavaScript.

## Non-goals

- New voyages (step 3) and the Vesta in 3D (step 4). This step moves and trims; it adds no facts.
- Translation: the section stays Spanish, like Lugares (#312).
- A page per passenger, or a place in the main menu (`docs/decisiones.md`, 2026-12-25).
- Splitting `mimosa.ts` into a kit: that belongs with the second model.

**Anti-goals.** A headline number of dead. A silhouette that passes for a portrait. An empty chapter that is silently missing.

## Routes

| Route | What it is |
|---|---|
| `/barcos/` | The hub: choose a ship |
| `/barcos/mimosa/`, `/barcos/electric-spark/`, `/barcos/hipparchus/`, `/barcos/luzerne/`, `/barcos/vesta/` | A ship: `[barco].astro` with `getStaticPaths` over the ships that have a `viaje` |
| `/barcos/pasajeros/` | Unchanged: the Mimosa's full list with each life |
| `/barcos/pasajeros-1874-1875/` | Unchanged: both newspaper lists, with search |

Fixed anchors on every ship page: `#barco`, `#vida`, `#mar`, `#familias`, `#murieron`, `#falta`. Cards and steps have
anchors too (`#cocina`, `#paso-7`).

Each ship has its own title, description and share image: `mimosa.jpg` for the Mimosa; for the others, their
silhouette on paper, made by the capture script. A ship's `id` may not be `pasajeros` or `pasajeros-1874-1875`
(checked by `validar`).

## The hub

1. Title and one sentence that says what the visitor will find in each ship.
2. **Los viajes que mejor conocemos**: the five ships with a page, by year. Name and year, one line (kind, length, route,
   days, people), a line that says what the page has, and the silhouette. The Mimosa also has its picture. The whole row is the link.
3. **¿Buscás a alguien de tu familia?**: the two lists of names.
4. **Otros barcos, de los que sabemos poco**: short cards without a page (Maskelyne, Archimedes, Olbers, Leibnitz,
   Galileo, Gulf of Trinidad, Orita). What is missing for each is on its card.

Every silhouette is drawn at one scale and one width, said once in words. That replaces the separate same-scale figure.

## The ship page

Title («Mimosa, 1865»), one sentence, and the **chapter bar**: six links in words, always visible while scrolling. On a
phone it is two rows of three (92 px), with nothing hidden behind a menu. It stops being sticky on a very low screen (a
phone lying down) and when the visitor has chosen text at 150 % or more. At the end: all the ships, the previous, the next.

### 1. Cómo era el barco (`#barco`)
The 3D view, or the silhouette with «No es un retrato» and what is known (kind, length, year), without a word about a view
that is not there: a missing photograph or plan is said once, in `#falta`; measures; «Qué es seguro y qué no» in four words: *medido,
visto, contado, supuesto*. Then the cards about the ship itself: sails, flag, boats, the ship that did not come.

**The part buttons are links to the cards**, between the view and its caption. With 3D on, a touch turns the ship to that part and a short
line names it with a link «Leer»; the page does not jump to the text, and only brings the view back if it was mostly out of sight. Without JavaScript they are plain links. The card
text exists once.

### 2. Cómo vivían a bordo (`#vida`)
Cards: where they slept, what they ate (*Lo que les prometieron* / *Lo que contaron*), worship and the equator party,
captain and doctor, the fare, the hold.

### 3. Cómo fue el mar (`#mar`)
A map with **numbered points, and the same numbers in the list of steps**. Steps too close to tell apart share a label
(«10 a 12»). Every step is on the page. **The ship sails to the step being read**: by scrolling to it, by touching it, or
with Anterior / Siguiente under the map, and a line says in words which step it is. The page is never scrolled for the
visitor. On a wide screen the map stays beside the list. On a phone it stays above it and never covers the text: the ship
waits, and when the map comes back into view it sails to the furthest step read (going back up does not lower it) or to the one chosen, or with «Ver en el mapa» in each step. With reduced motion it jumps.
Without JavaScript the map has its numbered points and the full line, and the list is complete. Weather and events only. Where the sources disagree, the step tells what they
share and the versions are under a fold.

### 4. Las familias (`#familias`)
How many, and under a fold why the counts differ; children; trades; where they lived before, as a list in words; births; a
search box; under one fold the names by surname, the largest first; a button to the full list. A search opens the folds
where it finds someone.

### 5. Los que murieron (`#murieron`)
A plain list on paper: name, age, place, what is known. No icons and no totals. The Mimosa has «En el viaje» (5),
«En Liverpool, antes de salir» (1, who never boarded) and «En los primeros meses en tierra» (8). An unknown name is said. **The names are never folded.**

### 6. Qué falta saber (`#falta`)
This ship's gaps that no chapter has said already, and «Escribinos».

**Sources** fold under each card («Fuentes»), each on its own line, so the text reads clean and links are easy to touch.

### What is folded

The Mimosa's page was 27 phone screens long. Each chapter shows the essentials and folds the rest in a native `<details>`,
closed: a card shows its title and one sentence; «Qué es seguro y qué no», the counts, the origins, the names by surname,
what the sources tell differently, and the sources. It opens without JavaScript, and the search engine and the browser's
own search still find the text. A link to an anchor inside a fold opens it: the anchor is inside the `<details>`, which
newer browsers open by themselves, and the script opens it in the others.

### Who tells it

A page that uses Susan Wilkinson's book says so once near the top, in the ship's `presentacion` (the passengers page has its own, in `barcos-pasajeros.json`: it takes less from her).
Each chapter names her, Abraham Matthews and Elvey MacDonald in full the first time (`EN_PLENO`, checked by `validar`), and
the 1919 account is explained once.

## Where every block goes

| Today on `/barcos/` | Goes to |
|---|---|
| Lead with three links | Lead without links. The two lists of names get a hub section; the 1882 report is dropped here (it already links to Barcos) |
| 3D view, zoom, «Abrir el casco» | Mimosa `#barco` |
| Card «El Mimosa»: measures, three masts, Aberdeen 1853 | `#barco` |
| — *Salió, Llegó, 61 días* | `#mar` (first and last steps, and its first sentence) |
| — *153 al salir* | `#familias` |
| — «lo adaptaron para este viaje» | «Dónde dormían» |
| — Halton Castle and its note | Card «El barco que no llegó» |
| «Las velas», «El dragón rojo» | `#barco`, unchanged |
| «Los botes» | The colony's lifeboat stays in `#barco`; no pier and the race to be first go to steps 11 and 12. The quotation is dropped: the step says the same |
| «La cubierta» | `#vida`; the whale and flying fish go to the equator step, which loses the shaving |
| «La cocina», «Qué comían» | One card. The first-lunch sentence goes: the quotation says it |
| «Donde dormían» | `#vida`. Beds, tables and benches are told by the quotation only |
| — «No se conoce ningún plano» | «Qué es seguro y qué no» and `#falta` |
| «El capitán y el médico» | `#vida`; the storm and the undeclared goods go to step 2 |
| «La bodega» | `#vida` |
| Fleet strip | Hub rows and cards |
| «Hubo más barcos» | Hub cards |
| Voyage picker | Dropped: each ship has its page |
| Voyage steps | Each ship's `#mar`. A birth, death or food in a step moves to its chapter |
| Voyage note (Wilkinson's sources; the unread log) | First sentence of `#mar`; `#falta` |
| Figures of 162 people | Dropped, with `repartidos()` |
| Counts in one paragraph | Two sentences and a fold with one line per count |
| Origin bars | List in words. Wilkinson's other figures are dropped from the page: they are a list of the same people counted by someone else |
| Food pills | One sentence |
| «Cuánto costaba» | Card, its text moved from the template to the data |
| Births; deaths | `#familias`; `#murieron` |
| Global «Qué falta saber» | Each ship's `#falta`, or its hub card |

## Data

`src/data/barcos.json` is keyed by ship; the two people files stay.

Before (short):

```json
{ "partes": [ { "id": "cocina" } ],
  "flota":  [ { "id": "mimosa", "largo": 42.6, "gente": "153 personas" } ],
  "viajes": [ { "id": "mimosa", "pasos": [] } ],
  "abordo": { "cuenta": "…", "comida": [], "fuentes": {} },
  "falta":  [ [ "Mimosa", "un plano…" ] ] }
```

After (short; the types are in `src/lib/barcos/index.ts`):

```json
{ "indice": { "resumen": "…" },
  "barcos": [ {
    "id": "mimosa", "nombre": "Mimosa", "anio": 1865, "tipo": "velero", "largo": 42.6, "dibujo": "velero", "modelo": "mimosa",
    "ruta": "Liverpool a Golfo Nuevo", "tiempo": "61 días", "gente": "153 personas", "resumen": "…", "presentacion": [], "fuentes": [],
    "barco":    { "parrafos": [], "pie": "…", "seguridad": [["Medido", "…"]], "fichas": [ { "id": "velas", "parte": "velas", "boton": "Velas", "resumen": "…", "parrafos": [] } ], "fuentes": [] },
    "vida":     { "fichas": [ { "id": "cocina", "parte": "cocina", "titulo": "Qué comían" } ] },
    "viaje":    { "intro": "…", "por": [], "fuentes": [], "pasos": [ { "lat": 0, "lon": -29, "cuando": "28 de junio", "titulo": "Cruzan el ecuador", "parrafos": [] } ] },
    "familias": { "lista": "pasajeros", "parrafos": ["…{nombres}…"], "cuentas": {}, "fuentes": [] },
    "murieron": { "parrafos": [], "grupos": [ { "titulo": "En el viaje", "lugares": ["mar"] } ], "fuentes": [] },
    "falta":    [ "…" ] } ] }
```

- `viaje` present means the ship has a page. A hub card has the first block and an optional `falta`.
- Kind, length and people may be missing on a hub card (Leibnitz, Galileo, Gulf of Trinidad): it then has no silhouette.
- `vida`, `familias` and `murieron` may hold `falta: { titulo, texto }`, shown as «Todavía no lo sabemos».
- `familias.lista`: `pasajeros` (the Mimosa's file) or the id of a list in `barcos-listas.json`.
- A ship without a list of people may have `murieron.personas[]` and `familias.nacieron[]`: `quien` (the name, or who it was),
  `detalle?` and `texto`; the sources are the chapter's.
- A person of the Mimosa stays typed once, in `barcos-pasajeros.json`. One move: David Williams's last walk goes from
  `vida` to `murio.causa`, so the chapter tells it. One repeated sentence goes: Elizabeth Solomon's burial is written twice.
- All prose now in the page (`MAS`, the fare, the drawing notes) goes into the JSON, as `docs/reglas.md` asks.

`validar` adds: ids unique and none reserved; `lista`, `modelo` and `parte` exist; a part belongs to that ship's model; every
death has a source; a chapter has content or says what is missing. Steps must still run north to south:
a declared exception waits for the first voyage that needs it (step 3).

## Ships with little to tell

All six headings stay, so the bar is the same everywhere. A chapter with something tells it and then says what is not
known; one with nothing says «Todavía no lo sabemos» and what would answer it (a letter, a log, a list).

| Ship | barco | vida | mar | familias | murieron |
|---|---|---|---|---|---|
| Electric Spark | dashed outline | not known | 5 steps | the people named in the 1889 letter | two women, names unknown; the possible identification keeps its «pudo ser» |
| Hipparchus | silhouette | food, Sundays | 8 steps | 54 names | not known |
| Luzerne | dashed outline | water and food ran short | 5 steps | one birth | nobody, says the captain's letter |
| Vesta | silhouette until step 4 | concert, Sunday school, sermons, dogs | 10 steps | births; no list on the site | two babies named, one child unnamed |

## Old links

- `/barcos/` stays, so every published link works. Its old heading ids (`#flota-t`, `#viajes-t`, `#abordo-t`, `#falta-t`)
  had no link in the repository; they open the hub at the top.
- No entry in `src/data/movidos.json`: that file is for documents that left the archive.
- «El Mimosa, en 3D» in `lugares.json` (`ver_tambien.ruta`) and the link in `punta-cuevas.ts` point to `barcos/mimosa`. The
  front page's band points to the hub.
- `sitemap.xml.ts` takes the ships from the data; `llms.txt.ts` lists each ship page.

## Accessibility

Text of 18 px or more except captions and source lines (16 px); targets of 44 px, links inside a sentence excepted; heading
levels h1, h2 for a chapter, h3 for a card or step; no `aria-live` on lists, only on the search count and the 3D line; the
3D canvas gets a label, and its buttons do all that dragging does; map labels scale so they stay near 14 px at 360 px; high
contrast through the site's tokens, with the map's sea as a token; no sideways scroll at 200 % text.

## Tests to change

- `tests-js/barcos.test.ts`: fixtures in the new shape; `repartidos` goes; new cases for each `validar` rule above, a
  chapter without content or `falta`, an unnamed death, and the shared map labels.
- `tests-js/build.test.ts`: the Barcos case runs per route: six anchors, one h1, every step and card of that ship, its
  own share image, no unfilled `{blank}`, nothing `hidden`. The hub lists every ship once, links each page and both lists of
  names. The passengers' «linked from Barcos» case looks at the hub and the Mimosa page.
- A build case for goal 2: no sentence of a ship's data appears twice in its page. It cannot catch the same fact in other
  words; that is read by hand, and `docs/reglas.md` says so.
- `docs/reglas.md` (Barcos) and `docs/decisiones.md` change in the same PR.

## Approaches considered

| Approach | For | Against |
|---|---|---|
| One page that switches ships with buttons | One file | No link per ship, everything in a row without JavaScript, 3D loaded for all |
| One page per theme across ships | Compares ships | A descendant looks for one crossing; facts repeat more |
| **One page per ship (chosen)** | A link, title and image each; same order everywhere | More pages, some thin |

## Calls made in the design

1. **A list of steps as well as Anterior / Siguiente** (change A). The numbers tie map and text, and it works without
   JavaScript. Cost: more to scroll on a phone.
2. **Part texts are no longer beside the 3D.** They live in the chapters, so nothing is told twice. Cost: one more touch to read.
3. **Sources fold.** They were always open.
4. **Electric Spark, Luzerne and Vesta get a page now**, even with chapters that say «Todavía no lo sabemos».
5. **The baby who died in Liverpool before sailing** has a group of its own.
6. **The surnames are all in one fold**, the largest first.
7. **Steps no longer mention the births and the death of that day**: they are told once, with the name, in their chapter.
8. **No separate same-scale figure**: the hub's silhouettes already share one scale.
9. **«Los que murieron» gives the causes** the log noted, some of them hard to read, as the passenger page does today.
10. **The Mimosa page is long** (about 19,900 px at 360 px wide in the mockup, 14,400 px built, once folded).
