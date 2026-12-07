---
name: revisar-bloqueos
description: Use when deciding whether archive items should be public or admin-only (solo_ficha) on amgueddfa.org, when new items are filed and need a visibility call, when the maintainer asks for a pass over restricted/blocked items ("bloqueados", "restringidos", false positives, raise the publication rate), or when an item page shows the "todavía no lo mostramos" notice and someone asks why.
---

# Revisar bloqueos: one pass that decides public vs. admin-only

The archive holds back too much more often than too little. Every hold needs a rule from the
table below that fits **this** item. If no rule fits, the item is public. The maintainer has said
it twice: "when rights are unclear, publish", and "a page of a printed programa is published like
the rest of the programa".

## The rules (maintainer's decisions; newest wins)

| Item | Decision |
|---|---|
| Printed programa, programa del día, bases, reglamento, cover — **every page**, including pages with the full set texts, poems, hymns and song sheets | **Public.** Old printed matter of a society or association, credited, taken down on request. |
| A photo showing a child or a teenager who could be a minor (unclear age counts) | **Admin-only**, id in `data/restricted_extra.txt`. |
| ↳ the flower dance, flower girls, the girl with the crown cushion, children and teenage attendants in the Sillón / Corona / Medalla de Plata / Gorsedd ceremonies and the Juventud chairing | Public (the core ritual). |
| ↳ historic photos, more than about 50 years old | Public, even with children. |
| Personal data: registration sheets, contact lists, internal forms | Admin-only, always. |
| Results lists (`Resultados/` folders, restricted by the scanner) | Admin-only until the maintainer rules on them (pending, see below). |
| A photo shared in a Facebook group by a private person | Admin-only until that person gives permission; then the best-of only. |
| Recent press photos with a known author (a media outlet's Facebook page counts); pages of a book still in copyright | Admin-only until permission. Offer to crop out a historic photo from a book page. |
| A doubtful year or date | **Never a reason.** Publish with both years in the caption ("1997 o 1998"). |
| Duplicates, weaker copies, several takes of one moment | Publish up to **3 takes of the same moment**, the best ones; hold the rest. A true copy (same frame) is held only if the better copy is public; if every copy is held, publish the best one. |
| Rights unclear, author unknown, author data missing | Public (credit "© sus autores o propietarios"). |
| An undated photo | The age-based exceptions (50 years, and the pending 18- and 25-year rules) cannot apply, so the base rule decides: a child in it = admin-only; a Facebook share = wait for permission. An undated photo with adults only and no permission question is public. |
| A text whose author died less than 70 years ago, as a standalone item (not a programa page) | Dated: `publico_desde` = 1 Jan of death year + 71 in `data/visibilidad.json`. |

Waiting for the maintainer, never apply without a yes: the 18-year rule (children photos and
Juventud/Mimosa results lists open 18 years after the festival), the Chubut/Trevelin results lists
whose winners are already transcribed, Facebook photos more than 25 years old, and a weekly rebuild
job. Put matching items in the report as "pendiente de regla", not in the release: every children
hold whose festival was 18 or more years ago, every results list, every FB photo over 25 years old.

Open question with no rule yet (the maintainer doesn't know; keep held and list it): press
clippings, or modern photos of old objects (an embroidery, a chair), shared by someone who doesn't
own them.

## Wording rules for a released item

- The rights line says who shared it, never that permission was given:
  `© sus autores o propietarios; compartida por <Nombre> en el grupo de Facebook «…»`.
  Permission records stay private in the archive's `.facebook/permisos_facebook.md`.
- Replace a note that said "restringida: …" in the archive's `SOURCES.tsv` (notes column) with
  "publicada por decisión del mantenedor (<fecha>)"; a rights column that said "uso restringido
  hasta obtener permiso" becomes "se retira a pedido".

## The pass

1. Build or refresh the catalog first if data changed, then list what is held:
   `python3 scripts/bloqueos.py > /tmp/bloqueos.tsv` (add `--no-hash` for speed). Columns include
   the `motivo` (the comment header above the id in `restricted_extra.txt`), `edad` (years since the
   event) and `copia_publica` (nearest public image; distance ≤ 12 = a public copy exists).
   A larger distance proves nothing: re-scans, crops and re-edits of the same photo hash 30–100
   apart, so a "duplicate" hold always needs the side-by-side look of step 4.
2. For each item, find the rule above that fits **the item itself**, not its group header. A header
   like "set texts" or "children rule" is a hypothesis: open the file.
3. **Look at every held photo.** Make a contact sheet per group (PIL, ~300 px tiles, id under each)
   and read it. Typical false positives: presenters, juries, adults-only choirs, an empty stage,
   audience shots of adults, ceremony frames whose only children are the flower girls, photos more
   than ~50 years old.
4. For "duplicate" holds, check the public copy really exists (`copia_publica`, or compare side by
   side; a crop or a second take hashes far apart). Two takes of the same moment are not copies.
5. Write the proposal to the archive's `.revision/<fecha>-bloqueos.tsv`: `id, decisión
   (publicar | sigue | pendiente de regla | fecha), regla, nota`. Report the counts and the
   ambiguous ones (with a contact sheet) to the maintainer. A rule from the table settles an item;
   only the ambiguous ones and "pendiente de regla" need a question.

## Releasing

Work in a worktree `../amgueddfa-wt-<name>` with symlinks to `../amgueddfa/` for `.env`,
`.restricted`, `media`, `node_modules`.

1. Delete the ids from `data/restricted_extra.txt`, then delete any comment header left with no
   ids under it.
2. Fix the archive's `SOURCES.tsv` wording (see above).
3. If a released page belongs to a programa whose transcription is in `src/data/transcripciones/`
   (or `ganadores/`), add its id to that file's `items:` line, file id first, then the other pages
   in reading order (filename order). Otherwise the item page's page run leaves it out. These files
   are exported from the `transcriptions` table, so PATCH the row's `items` too (service key,
   `rest/v1/transcriptions?id=eq.<id>`), or the next scheduled export undoes the change. Tests that
   count a document's pages (`documento.test.ts`, `build.test.ts`) need the new count.
4. Any fact `fuente` that pointed elsewhere because the item was restricted may now cite it; any
   fact that cites a still-restricted item must not (the year page's Markdown twin would leak it).
5. `python3 scripts/build_catalog.py --no-upload` — check that the `solo_ficha` count dropped by
   exactly the number released.
6. `npx vitest run; echo $?` and `python3 -m pytest tests -q`. Tests that name a released id as
   "restricted" must pick one dynamically instead (`allItems().find((i) => !isPublic(i) …)`).
   `Cannot find package 'marked'` or similar = stale shared `node_modules`: run `npm ci` in
   `../amgueddfa`.
7. Upload only the released items' media, before the deploy:
   `rclone copy media/<id> r2:amgueddfa-media/media/<id> --checksum --header-upload "Cache-Control: public, max-age=86400"`.
8. Commit as the maintainer, with no AI attribution lines, PR titled `datos: …` in English,
   body = the decision and the counts. The maintainer merges unless they asked you to.

Taking an item down is the reverse: add the id, `build_catalog --only <id>` (purges it from R2).
The Cloudflare edge cache keeps it up to a day.

## Common mistakes

- Holding a whole group because of its header (e.g. all pages of a programa, all photos of a set).
- Holding both copies of a pair because the year is uncertain.
- Writing "con permiso de …" in a public rights line.
- Treating "author data missing" as a reason to hold.
- Releasing a pending-rule item because it "looks fine": it goes in the report, not the PR.
- Releasing a programa page without adding it to its transcription's `items:` (and the DB row).
- Trusting a large `copia_publica` distance as "not a duplicate".
