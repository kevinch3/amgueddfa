# The 1902 plebiscite: how the line in the Andes was drawn (design)

Approved by the maintainer on 2026-12-29 from a mock-up. This text includes what changed while building it.

**Why.** Every 30 April Chubut remembers the plebiscite of 1902, and it is a provincial holiday. The museum has the press of
the time, but no page explains where the lines ran, what the law said or who decided. The sources of 1902 read so far tell of
a reception and a signed petition; no account of a vote has been found yet.

**Decided by the maintainer.** Address `/plebiscito-1902/`; signed «Amgueddfa»; the title keeps «plebiscito»; the second
paragraph of the opening is the approved wording; invitations to readers are generic; the whole text is human and humble,
and corrects nobody.

**Goals.**

1. "Before and after" understood in five seconds: two small maps side by side, with no controls.
2. A flat map in six steps (1881, 1885–1893, 1898, April 1902, November 1902, today): who asked for what, what was decided.
3. The law quoted briefly and linked: treaty of 1881, protocol of 1893, agreement of 1896, award of 1902.
4. 30 April as each witness told it, with whom they worked for. Hans Steffen, who tells of the petition, advised Chile and is
   known only through a teaching file by S. Caviglia: the text says both where it tells the scene. Contradictions stay
   visible (Scott and Holdich; Holdich in 1904 and in 1916).
5. The people who decided, by country, and the people of the valley.
6. What the press said, by country, with room to grow.

**Non-goals.** The whole Andean border; areas in km² (no primary source found); a verdict on which country was right;
translations. **Anti-goals.** Mocking a cherished date. A clean line where nobody knew the ground. Saying that the settlers'
wishes did not matter: the award does not mention them, and that is all the sources allow.

**Structure.** Opening · before and after · stepped map · the law · 30 April, witness by witness · what the settlers wanted ·
who else lived there · what the arbiter said and why · who made it possible · what came after · the press · what is missing.

## The map

Static SVG, complete without JavaScript (November 1902, with the six texts listed); the script only changes the step. The
award is the one accent colour; Argentina's claim is long dashes, Chile's is dots, the award is solid, each with a name on the
map and in the key, so nothing depends on colour. A stretch the sources do not fix is drawn lighter. Map text is at least
14 px at 360 px wide, buttons are 44 px, the step's text is a live region, nothing moves by itself.

| Line | Drawn from |
|---|---|
| Chile, 1898, and the watershed | General map of 1902, read by eye; the border (Natural Earth) where they coincide |
| Argentina, 1898 | General map of 1902, fitted to points with modern coordinates; the award's trace where the two coincide |
| Award, 1902 | Natural Earth border, within 3.5 km of the points the award names |
| Today | The same, with the 1966 stretch from its boundary points |

Argentina changed its line during the case: the page shows the 1898 proposal and says so. The settlement is marked at
Trevelin; the exact site of the school in 1902 is not verified.

**Licences.** The mock-up computed the watershed from HydroBASINS. Its agreement (HydroSHEDS licence, WWF) allows derived works
only for the receiver's own use, under terms as protective as its own, and WWF keeps the rights in them; that does not fit
coordinates in an open repository, nor the ODbL. So both lines are read from the map printed in London in 1902, which errs by
up to 8 km; the stretch that passes more than 5 km from the named points is marked `interpolado`. OpenStreetMap points make
the map file a derived database: it is published whole, under the ODbL, with the credit under the map and on `/creditos/`.
Natural Earth is public domain; Wikidata is CC0.

## Data and code

- `src/content/historia/plebiscito-1902.md`: the text, through the articles' renderer (`renderArticulo`), cut at its marks.
- `src/data/plebiscito-1902.json`: steps, people, press by country, what is missing, quotations to check.
- `src/data/plebiscito-1902-mapa.json`: lines, stretches, named points, base map; its own licence.
- `src/lib/plebiscito/index.ts` (types, `validar`), `dibujo.ts` (coordinates to paths), `src/components/plebiscito/`,
  `src/scripts/plebiscito.ts`. `MapaViaje.astro` is not reused: it sorts by latitude and smooths, and a border does neither.

**Adding foreign press**: one entry in `prensa` for an article read, or one in `falta` for one still to find. First candidates:
El Mercurio (26 Nov 1902), Sucesos (28 Nov 1902), El Diario Ilustrado, The Chilian Times, the London papers, La Nación (10 and
14 May, 6 June 1902).

The rules and their tests are in `docs/reglas.md`.
