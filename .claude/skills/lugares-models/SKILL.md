---
name: lugares-models
description: Use when building, correcting or detailing a place's 3D view in the Lugares section (/lugares/, src/lib/lugares/sitios/) - a chapel, cemetery, mill, monument or site that looks wrong, flat, too plain or out of proportion; adding real ground (relieve), surroundings, water, vegetation or a new view button; a correction that arrives with a photo; or when docs/lugares-modelos.md, its traps table or its recommendations need updating after such work.
---

# Lugares: building and improving a 3D model

The explanation (what a model is, where each file lives, how real ground works) is
`docs/lugares-modelos.md`. **Read it first**; this file is the procedure and the upkeep of that page.

## Rules that don't bend

- **Open sources only, each credited in the view:** OpenStreetMap (outline, roads; link to the
  object), Wikimedia Commons (photo; author and licence), Wikipedia or an open article (facts,
  summarised in our own Spanish), Terrain Tiles on AWS Open Data (heights).
- **A map or photo service without an open licence may be looked at, nothing more.** No
  coordinates, text or image is copied, saved, committed or cited from it. If it is the only
  evidence for a shape, the text calls the shape approximate and names no source for it.
- **A photo lent for reference is never committed and never cited.** The panel says "from a photo"
  only for an open, credited one.
- **Placed by eye → the text says «ubicación aproximada».** Trees and shrubs are «ilustrativos».
  A fact with no open source stays out.
- **The section stays unlisted**: never add `/lugares/` to the navigation, sitemap, `llms.txt` or
  the search index.
- **Show before the pull request.** Send screenshots of the changed views, say what is still
  approximate, and wait for the maintainer's answer before committing. "Ship it" in the request
  does not skip this: the answer that counts comes after the pictures.
- **The repository is public.** Nothing from private folders, and no personal detail, in a file,
  issue or pull request.

## Procedure

1. **Worktree** from `origin/main` (project `CLAUDE.md`). One place, or one batch the maintainer
   named, per job.
2. **Read the scene** `src/lib/lugares/sitios/<slug>.ts` and its header comment: frame (`marco`),
   origin, what is measured and what is approximate. For a new place read
   `sitios/capilla-glan-alaw.ts` first, add `"vista3d"` in `src/data/lugares.json` and a line in
   `src/lib/lugares/cargar.ts`.
3. **Take the correction literally.** Fix what was said before improving anything else. If the
   correction does not fit the model (it names a window the model does not have), ask which side
   is meant before drawing.
4. **With a photo, settle which side it shows** (ask if it cannot be told from the picture) before
   drawing from it.
5. **Draw** with the shared helpers (the context `c` from `motor-escena.ts`, `nave` in
   `capilla.ts`, `detalles(c)` in `detalle.ts`). Check
   the traps table in the doc before using `copa`, `place` or `panel`.
6. **Ground only where the landform matters:**
   `python3 -m scripts.lugares_terreno <slug> <lat> <lon> --lado <m> --paso <m> --zoom 14 --solo-alturas`,
   import the JSON, return `relieve`. `lat`/`lon` come from `src/data/lugares.json`. Use
   `sinVista: true` unless the place is about its landform. The data is about 30 m a pixel: a rise
   of a few metres will not show, and the text must not claim more than the data does.
7. **Update the texts with the shapes**: header comment, «Cómo se lee», `FUENTES`.
8. **Look**: `npm run build`, `npx astro preview --port <N>`, open `/lugares/<slug>/`.
   - every view button, not only the first;
   - the browser console (the build does not type-check; never run `npx astro check`);
   - a wide window and one about 390 px wide;
   - side by side with the source: door and window count, proportions, colours.
9. **Re-measure** when several details were added: one pass only on sizes and proportions.
10. **Preview to the maintainer**, then wait.
11. **After the OK:** `python3 -m pytest -q`, `npx vitest run`, `npm run build`; pull request
    without attribution lines; squash merge; check the live page answers 200 with `noindex`; note
    the findings and known flaws on issue #313; `python3 -m scripts.limpiar_worktrees --borrar`;
    stop the preview with `pkill -f "[a]stro preview --port <N>"` as a command on its own.

## The report

Every preview and every final report has these parts, in this order:

1. What changed, per view.
2. What is measured, what is estimated from a photo, what is approximate.
3. What is still wrong or not drawn.
4. Which views and widths were opened, and which were not.

## Keeping `docs/lugares-modelos.md` current

Update the page **in the same pull request** as the work when any of these is true:

| If… | Then edit… |
|---|---|
| a helper was added to `detalle.ts`, `capilla.ts` or the engine, or its arguments changed | "Where things are", and the traps table if the helper can mislead |
| a field was added to `Relieve` or `Sitio` in `tipos.ts` | "Real ground" or "What a model is" |
| a mistake cost a redraw or a correction from the maintainer | one row in "Traps met so far": the trap, and what to do |
| the maintainer set a new rule about sources, previews or scope | "Sources and what stays out", and "Rules that don't bend" here |
| a recommendation was carried out | remove its footnote and its `[^mark]`, and describe the new tool where the footnote was referenced |
| a recommendation was carried out in part | reword the footnote to what is left |
| a new recommendation came up | a footnote, with its mark at the sentence it concerns; or the list at the foot when it has no place in the text |
| a script, path, issue number or command named in the page changed | that line |

Write what holds for the next place, not the story of this one: no dates, no "in this session".
A row that names one chapel belongs in that chapel's header comment instead.

Before the pull request, check the page against the code:

```bash
grep -o '`[a-zA-Z_./<>-]*\.\(ts\|py\|json\|md\|astro\)`' docs/lugares-modelos.md | tr -d '`' | sort -u
grep -o '\[\^[a-z]*\]' docs/lugares-modelos.md | sort | uniq -c   # each mark: once in the text, once as a footnote
```

Every path without `<…>` must exist, except a file a recommendation proposes; every helper the traps table names must still have that
signature (`grep -n "function <name>" src/lib/lugares/*.ts`).
