# La prensa (Y Drafod) y los eisteddfodau del mundo: design

Approved by the maintainer on 2026-12-09. Extends `2026-11-27-reglas-de-datos-design.md` (section 9) and settles the press part of #30.


## Context

amgueddfa.org is widening from four Patagonian festivals to a museum of the Welsh abroad
(issue #30, roadmap #210). Two things are asked for now:

1. **Y Drafod 1913–1919 published and transcribed.** The whole run is held privately in
   `../.prensa/Y_Drafod/` (305 issues, 2,204 page images, 7,772 articles, 2.9 M words of
   National Library of Wales OCR). Only 14 Eisteddfod articles are on the site, filed as
   Chubut documents. The OCR is too noisy to stand as the text.
2. **Groundwork for Eisteddfodau from other countries** (Australia, USA, Canada, Wales…).
   Acquisition is a later task; code prework and tech debt are done now.

Maintainer's decisions (2026-12-09):
- Each issue shows **page images + text**, public, credited and linked to the Library.
- Browsing is **by year, with months inside**, like an edition year page.
- Transcription runs through **Claude on the subscription** (no API bill), after a
  **20-page pilot** that measures quality and pace.
- The **Morgan family collection** is coming, contents unknown: an intake step sorts each
  piece on arrival (Y Drafod issue / other title / not press).
- Eisteddfodau abroad: **one home block, a page per country**, each festival its own
  collection underneath.

Outcome: `/prensa/y-drafod/` live with every issue readable and searchable, text improving
issue by issue from "OCR" to "transcribed"; a second newspaper or a lender's paper copies
are a data change; a foreign festival is a data change.

## Design in short

**One record per issue, articles inside it.** 305 catalog records (`tipo: prensa`,
`fecha {year, month, day}`), each with its page run. Articles are sections of the issue's
text file, each with an anchor (`#a7`). No page per article: the site is at 17,808 of
20,000 files.

**Addresses** (grupo `prensa`, forma `numeros`):
```
/prensa/                       titles held (one today)
/prensa/y-drafod/              years × months grid, issue counts
/prensa/y-drafod/1913/         month sections, one card per issue (front page thumb, headlines)
/prensa/y-drafod/1913-11-28/   issue: page viewer + articles (deep page, built once)
```

**Text lives in files, not in Supabase.** `src/data/prensa/<coleccion>/<YYYY>/<fecha>.md`:
front matter (date, issue number, source, lender, page ids) and one `## headline {#aN}`
per article with `estado: ocr | transcrito | revisado`, `lang`, the Library's article URL
and optional `ediciones: [chubut/1913]`. The 100,000-character DB limit and the
list-shaped renderer do not fit newspapers; files also keep 18 MB of text out of live
queries. Visitor corrections use the existing report flow with the article's link.

**Published at once with the OCR, labelled.** Every article goes live as «texto
automático, sin revisar»; the transcription replaces it issue by issue. Nothing waits for
the full run.

**Search:** a third «Prensa» tab on `/buscar/`, copying the video-search pattern (one
JSON per year, Welsh-mutation matching as the maintainer's rule requires). Issue pages
stay out of Pagefind: saves ~305 files and keeps Spanish stemming off Welsh text.

**The 14 articles already on Chubut pages stay there** (winners and programa
transcriptions hang on them). Their issue's article section links to the edition, and the
Chubut item links to the issue page.
*Reversed 2026-12-11 (maintainer): the 14 copies left the archive; each stands in its edition
as a reference to its press page (`src/data/movidos.json`, docs/reglas.md «A press collection»).*

**Transcription = re-read from the image, OCR as a hint.** Faithful Welsh, original
spelling, names as printed, `[ilegible]`, notes block: the `programa-transcription`
conventions, prose mode. Works with no hint too (Morgan's paper copies).

## Approaches considered

- **A. One record per issue, text in files, year → month → issue pages (chosen).** About
  310 pages, fits the 20,000-file limit, a second title or a lender's copies are data.
- **B. One page and one record per article.** Best for linking and search results, but
  7,772 pages plus their twins break the file limit, and the catalog would grow fivefold.
- **C. Index only, linking to the National Library's viewer** (the 2026-11-27 plan). Small,
  but the maintainer wants the pages and a real transcription on the site, and it gives
  no home to paper copies from private lenders.
- **Text in Supabase `transcriptions`** was set aside: 100,000-character limit, a renderer
  made for lists, and 18 MB of text in live queries.
- **Transcription:** Claude on the subscription (chosen) over the paid API (fast, a few
  hundred dollars) and open models on KPC (free, weaker Welsh).

## Steps (one pull request each, each in its own worktree)

### 0. Record the design and the findings
- Save this design as `docs/superpowers/specs/2026-12-09-prensa-y-mundo-design.md`; update
  #30 and #210.
- Open issues for findings outside this work: `YEAR_MAX = 2026` rejects 2027 from
  1 January (`src/lib/contrib.ts:43`, fixed in step 1); `editionFromPath` regex wrong for
  `otros/<id>/` and hyphenated ids (`src/lib/timeline.ts:41`, fixed in step 1); stale
  tesseract note in `programa-transcription/SKILL.md`; file count 17,808 / 20,000.

### 1. Prework: collections that are not Patagonian festivals (no visible change)
- **Addresses per group:** `collectionPrefix`, `placed`, `EISTEDDFOD_SEGMENTS` in
  `src/lib/paths.ts:22-39` derive the prefix from the collection's `grupo`; `404.astro:14`
  moved-list limited to old ids.
- **Generic vs festival lists:** add `colecciones()` beside `festivals()`
  (`src/lib/catalog.ts:51`); fix the crash in `item/[id].md.ts:20` and the links/JSON-LD in
  `item/[id].astro:40,53-64,90,97`; `datos/documentos.json.ts:19`.
- **Types:** `CategorySlug`, `CATEGORY_ORDER` (`site.ts:4`), `CATEGORIES`
  (`contrib.ts:36`) read `tipos` from `colecciones.json`; the "all 6 categories" test
  (`tests-js/colecciones.test.ts:74-76`) applies to eisteddfod collections only.
- **Year bounds, one place:** `YEAR_MAX` = current year + 1; floor 1850 (matches the
  `contributions` check), optional per-collection `desde`; replace the literals in
  `contribuir.astro`, `admin.astro`, `admin.ts:900`, `webmcp.ts:32`; migration for the
  `mensajes` check; remove unused `YEAR_FLOOR`.
- **Place and language per collection:** new `pais`, `region`, `idiomas` fields in
  `colecciones.json`; `seo.ts:136-139` and `contentLang()` (`i18n.ts:145`) read them;
  `Transcripcion.astro` takes a `lang`.
- **Hyphenated ids:** `timeline.ts:41`, `tests-js/i18n.test.ts:87`.
- **Derived lists:** `BADGES` (`game.ts:16-27`), `webmcp.ts:33`,
  `preguntas_abiertas.py:24-29`, `backup/videos.py:51-56` read the collection list.
- **Stubs:** `redirect_stubs.mjs` skips collections opened after 2026-11-27 (they never
  had an old address).

### 2. Prework: country groups for Eisteddfodau abroad (hidden until populated)
- `familias` become entries in `colecciones.json` (`{id, clase: "pais" | "grupo", pais}`);
  `eisteddfod/otros/index.astro` becomes `eisteddfod/[familia]/index.astro`.
- Page `/eisteddfod/mundo/` listing country groups, and the home block «Eisteddfodau en el
  mundo» in `CoverageGrid.astro`; both render only when a country has a public record.
- `docs/reglas.md`: "adding a foreign festival" = entry + names in 7 languages + migration
  (row and badge), default `privado`.
- Left for the acquisition task (listed in the design, not done now): rewording the
  Patagonia-only texts (`es-AR.json:213,1059` and twins), the "abroad not archived" rule
  in the harvest skill and `tests/test_harvest_rules.py`.

### 3. Press data layer (collection stays `privado`)
- `colecciones.json`: `"prensa"` in `grupos`; entry `y-drafod` (`forma: numeros`,
  `tipos: ["prensa"]`, `idiomas: ["cy","es"]`, rights default `desconocido` via a Library
  entry in `src/data/fuentes.json`); names in 7 languages.
- Archive folder `../Prensa/Y_Drafod/<YYYY>/<fecha>_<n>/pNN.jpg` + `numero.json` per issue
  (date, number, source URL, lender, pages, article list). New `scripts/prensa/importar.py`
  builds it from `../.prensa/Y_Drafod/INDEX.tsv` and `articles.json`, and writes the 305
  text files with `estado: ocr`.
- `scripts/catalog/scan.py`: a `numeros` branch that reads `numero.json` (no 2,204
  SOURCES rows); `model.py` `Item`/`as_record` carry `month`, `day`; id = hash of the
  first page file, as today.
- `scripts/catalog/derive.py`: press pages at 2000 px (1200 px is unreadable for
  newspaper type).
- Tests: `tests/test_colecciones.py`, new `tests/test_prensa.py` (manifest → record,
  dates, supplements on the same date).

### 4. Press pages
- **Mockups first** (year page, issue page, as an artifact) for the maintainer's pick
  before building; `frontend-design` skill.
- Routes in `src/pages/prensa/`: hub, collection, year (month sections), issue (page
  viewer from `src/lib/documento.ts` + article sections with state label, Library link,
  edition links); `prensa/` added to `DEEP_PREFIXES` (`src/lib/pagina-unica.ts:16`).
- Each page type gets its `.md` twin, sitemap entry, `llms.txt` lines, JSON-LD
  (`Periodical` / `PublicationIssue` / `NewsArticle` in `src/lib/seo.ts`).
- Hub card per group (`src/pages/index.astro:23-29`) and header nav
  (`layouts/Base.astro:124-135`).
- Search: `datos/prensa-texto/<coleccion>-<year>.json` + «Prensa» tab, reusing
  `src/lib/video-search.ts` (`variants()`), `buscar-videos.ts`, `VideoSearch.astro`.
- Cross-links with the 14 Chubut items.
- All labels in 7 languages.

### 5. Launch (needs the maintainer's OK at each write)
- R2: upload ~2,204 page derivatives (about 1 GB); curl 200 on a sample before merge.
- Production migration: `colecciones` row `y-drafod` + badge.
- Flip `visibilidad_por_defecto` to `publico`; budget check (expected ≈ 18,600 files).

### 6. Transcription: pilot, then the run
- `scripts/prensa/transcribir.py`, on the pattern of `scripts/reconstruct/model.py`:
  page cut into column tiles → `claude -p` with a JSON schema (tiles + OCR hint in,
  article texts out) → reply cache by input hash in `../.prensa/_transcripcion/` →
  checker → text file updated to `estado: transcrito`. One job at a time, resumable,
  stops at the usage limit or 3 errors.
- Checker (`scripts/prensa/checker.py`): similarity to the OCR within bounds, no article
  added or dropped, share of words unknown to the lexicon (Welsh word list +
  `scripts/kpc/build_glossary.py` names and places) must fall, not rise.
- **Pilot, 20 pages** across years, article kinds and scan quality; each page twice,
  independently, plus a no-hint pass. Report: agreement between passes, unknown-word rate
  before/after, pages per session, projected weeks. Closed question to the maintainer:
  go / adjust / stop.
- Run order: issues with Eisteddfod or Gorsedd articles → news → family notices → lists →
  adverts last (repeated adverts transcribed once and reused).
- New skill `.claude/skills/prensa-transcription/` (rules, run, checks, how to resume).
- Eisteddfod fact candidates from the new text go through `asset-intake` later, as closed
  questions.

### 7. Intake for the Morgan collection
- Extend `asset-intake` + `paper-photos` with a press branch: clean with `clean.py`, then
  sort each piece:
  - **Y Drafod issue** → same collection, `numero.json` with `prestador`; credit and
    upload record under the family's profile; an issue the Library also has becomes a
    second copy of that issue.
  - **Another title** → new `prensa` collection (data only, default `privado`).
  - **Not press** → `../.museo/` held until #30, as today.
- Transcription uses the no-hint mode; article boundaries come from the model.

### 8. Index of Eisteddfodau abroad (desk research, no downloads)
- `docs/research/2026-12-eisteddfodau-del-mundo.md` + TSV: festival, country, years,
  where material is held online (Trove, Welsh Newspapers Online, Chronicling America…),
  rights, what a first acquisition would bring. Feeds the acquisition task.

## Working rules that apply
Worktree per step; no Claude attribution in commits or PRs; squash-merge with `--subject`;
production DB and R2 writes only after the maintainer's OK, dry-run first; build in the
worktree; closed questions only.

## Verification
- Every PR: `npm test`, `python3 -m pytest tests`, `npm run build` (prints size and file
  count per folder; must stay under 20,000 files / 700 MB).
- Step 1–2: built site identical to before apart from the fixes (diff of `dist/` file
  list; `tests-js/build.test.ts`); a 2027 tag is accepted.
- Step 3: `python3 scripts/build_catalog.py --no-upload` gives 305 `y-drafod` records with
  month and day; the 14 Chubut items unchanged.
- Step 4: in Chrome on the built site: year page shows months, issue page shows pages and
  articles, `#aN` links land on the article, «gadair» in the Prensa tab finds «cadair»,
  language swap reproduces every translated render (`paginas_unicas.mjs` passes).
- Step 5: `curl -I https://media.amgueddfa.org/media/<id>/p01.webp` → 200 for a sample of
  issues; live pages checked after deploy.
- Step 6: pilot report numbers; after each batch the checker's summary and a spot read of
  3 articles against the page image.
