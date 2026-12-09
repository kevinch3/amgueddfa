---
name: paper-photos
description: Use when the maintainer sends phone photos of paper documents (programas, newspaper pages, letters, mimeographed booklets) to add to the archive, often from a contributor such as Meirion Griffiths, or asks to straighten, brighten, crop or trim archive images, or when several photos of one document must read as one run of pages.
---

# Phone photos of paper: from the chat to a published document

The maintainer photographs paper copies (often lent by a contributor) and pastes the photos in the chat.
This skill turns them into clean archive images, files them, credits the right person, and publishes them
as documents whose pages flip sideways. Extraction of facts and the transcription format belong to
`asset-intake` and `programa-transcription`; open them for those steps.

## 1. Sort the photos (no compute)

- Group by document: same booklet, same date, same newspaper issue = one document. A front page and an
  inner page of the same issue are ONE document (pages 1 and 3 of Diario Esquel 1983).
- Name the edition from the printed date, not from the maintainer's note when they disagree (a letter
  dated 8 March 1979 is 1979 even if the note says 1973); say so in the reply.
- Note pages that are missing (a list that stops at competition 9): they become `[falta …]` lines.
- A festival with no collection yet (Dolavon in 2026-12) needs `colecciones.json`, the 7 language files,
  a migration and a closed question to the maintainer first (PR #225 is the pattern).

## 2. Clean every photo (the maintainer's rule, 2026-12-04)

Cut to the page, turn upright, straighten, brighten. **Do not keep the raw photo**: only the cleaned
image is filed.

```bash
python3 -I .claude/skills/paper-photos/clean.py jobs.json <scratchpad>/out
```

`clean.py`'s docstring lists the job fields (`crop`, `strips`, `turn`, `trim`, `win`, `deskew`, `blank`).
Find the boxes by looking at the photo; then look at every output before filing (a contact sheet of
6 per image is enough) and fix crops that cut text.

| Page | Settings |
|---|---|
| Typed or mimeographed sheet | `crop` to the paper, defaults |
| Booklet spread photographed sideways | `turn: 90`, `trim: true` |
| Newspaper page with photographs | `win` 150 (smaller windows wash out the photos), `deskew: false` |
| Newspaper page with other news | `strips` for the masthead and our article, or `blank` the rest |
| A page that mixes the list with a full poem | two jobs from one photo: the list half and the poem half |

## 3. File and decide what is public

- Path: `../<Festival folder>/<year>/<Programa|Programa_del_dia|Prensa|Otros>/<name>.jpg`; one row per
  image in `../SOURCES.tsv` (`path, source_url, retrieved, mime, notes, rights, caption`). The notes say
  who lent the copy and that the image was cleaned and the original not kept.
- Rights line for a lent copy: `© sus autores o propietarios; copia facilitada por <persona>, <institución>`;
  for a newspaper: `© <Diario>, <año>; copia facilitada por …`.
- **Restricted** (`data/restricted_extra.txt`, before any build): pages printing recitation, song or
  translation texts in full by authors who may be in copyright. Cover, rules, committee, competition
  lists and press stay public.
- Photos of children or teenagers: always admin-only (id in `data/restricted_extra.txt`, rule of
  2026-12-05); no question needed. Exceptions: the flower dance and the ceremony's flower girls, and
  historic photos (more than about 50 years old).
- Children's names: a closed question (#29). The maintainer chose to publish the 1983 press
  winners in full; decide each time.

**A whole issue of a newspaper** (or loose pages of one the site holds as a press collection) is not
filed as a document of an edition: after cleaning, it goes to its press collection with
`python3 -m scripts.prensa.recibir` (skill `asset-intake`, «A lender's collection of papers»). A single
clipping about an Eisteddfod stays here, under its edition's `Prensa/` folder.

## 4. One document, one run of pages

All images of a document share ONE transcription file whose front matter lists them in reading order
(`items: <first> <second> …`, named after the first). That grouping is also what makes the item page
show every public page with sideways navigation (`src/lib/documento.ts`, `tests-js/documento.test.ts`).
An image left out of `items` shows alone. When a new page joins an existing document:
rename the file to the new first id, list both, then move the database row
(`update public.transcriptions set id = …, items = …, text = …`) since `seed_transcriptions.mjs` never
updates an existing row.

## 5. Credit the person who supplied the papers

Facts and documents from someone's papers are **theirs**, not the admin's: run `app-data-update`'s
`facts` with `"contributor": <their profile id>` (find it with
`query "select id, display_name from profiles where display_name ilike '%griffith%'"`), and name them in
every fuente. If they have no account, stop and ask. Facts once loaded under the admin by mistake are
moved with an `update contributions set user_id = …` plus the points on both `profiles` and
`award_badges` (2026-12-04, Meirion Griffiths).

The documents count too. Uploaded through `/contribuir` they become the lender's uploads; filed directly
in the archive (this skill's path), record one approved upload per document in the lender's name so the
points and badges follow, without a second copy of the file: insert a `pending` row (`type 'upload'`,
`item_id` = the document's first item, `payload {tipo, description, archivo: true}`, no `storage_path`,
so `sync_uploads` skips it) and approve it with `approve_contribution(id, <fills a gap?>)` (50 points
and, for a programa, the program-hunter badge when the edition had nothing; 20 otherwise). The row shows
on the edition page as the lender's contribution, with the description and no image.

## 6. Publish (production writes: the maintainer's OK first)

1. Worktree; `build_catalog --only <id> --no-upload` per image, then a full `--no-upload` run.
2. `npm run build`, `npm test`, `pytest`; check the edition page shows the transcription and that no
   restricted text appears in `dist/`.
3. Commit, PR. After the OK: `rclone sync media/<id> r2:amgueddfa-media/media/<id>` for public images
   (curl 200), `python3 -m scripts.push_restricted`, `seed_transcriptions.mjs`, facts, merge, wait for
   the deploy and check the live pages.
4. Replaced images: `rclone purge` the old public ids and delete their local `media/`, `.restricted/`
   folders; move any transcription and fact fuentes that pointed at them.
