---
name: prensa-transcription
description: Use when transcribing issues of a press collection (Y Drafod or a lender's newspapers) from their page images, when asked to run, resume or report the press transcription, when an article on /prensa/ still shows «texto automático» or reads wrong, or when a new title or paper copy needs its text.
---

# Press transcription

Each page of an issue is re-read from its image by Claude (Sonnet 5.5, `claude -p` on the
maintainer's subscription) and the result replaces the library's machine text, article by
article, in the issue's text file (`src/data/prensa/<coleccion>/<YYYY>/<numero>.md`).

1. The page is cut into six overlapping tiles shown at full size (`scripts/prensa/tiles.py`).
2. The model gets the tiles and, when the issue has one, the machine text as a hint of which
   articles are there (`scripts/prensa/transcripcion_prompt.md`).
3. **Code decides what is written** (`scripts/prensa/checker.py`): an article that passes
   becomes `estado=transcrito`; one that does not stays as it was and is reported.

Design: `docs/superpowers/specs/2026-12-09-prensa-y-mundo-design.md`. Pilot and its numbers:
`docs/research/2026-12-prensa-transcripcion-piloto.md`.

## Rules that don't bend

- **The image decides.** What is printed, letter by letter: the spelling of the time, names
  as printed, `[ilegible]` where it cannot be read. Never complete a name, a number or a
  word from context, from the machine text or from memory. That is the reading; a title with
  `texto_corregido` (El Regional) then gets the correction pass, `python3 -m scripts.prensa.corregir
  el-regional <issue>…`, once per issue, before its batch is published. A page with many `[ilegible]`
  is looked at first: its crop may have cut the text (1946-08-31).
- **Never loosen the checker** to make an article pass. A held article is the intended
  outcome; it goes to another pass (`--model`, or after a prompt change) or to a person.
- **`revisado` is a person's word.** The run only ever writes `transcrito`. An article a
  person marked `revisado` is not touched again.
- **One job at a time**, like every model run here. At the usage limit the run sleeps until
  the reset the error names (plus 5 min) and reads on; other errors stop it at three in a
  row. Started again, it resumes where it left: replies are kept in
  `../.prensa/_transcripcion/` by the hash of what was asked.
- **A worn «y» is written «y»** (maintainer, 2026-12-10). The Y Drafod type wears so «y» prints
  like «v» («vn», «hvd»); the reading copies it. After every batch write, `scripts/prensa/y_gastada.py`
  turns a lowercase «v» word into its «y» spelling in Welsh transcribed articles when the readings
  print that spelling 10× as often; names, foreign words and Bible «v. 13» stay. Never fix it in the
  prompt: a prompt change re-asks every stored page.
- **Usage needs the maintainer's OK above 50 pages.** Show the count first
  (`--pendientes --max N --dry-run` asks; plan the batch from the list instead).
- **No `--bare`, no API key, no batch API**: bare mode refuses the subscription.
- **El Regional** is read with Sonnet 5.6 at low effort (`--model claude-sonnet-5-6 --effort low`; maintainer,
  2026-12-22: on ten pages it kept more printed spellings than 5.5 at medium and misread fewer names) and with its own rules
  (`transcripcion_prompt.el-regional.md`; a title without such a file uses the common ones). Its store is
  `../.prensa/El_Regional`; it has no machine text, so `--sin-pista`, and `--guardadas` writes the newest reading kept.
- **After a batch, link what belongs elsewhere in the museum** (maintainer, 2026-12-22): an article about an Eisteddfod to its
  edition with `python3 -m scripts.prensa.enlazar <title> <issue> <article> <festival>/<year>`; facts for the database are
  shown to the maintainer first (skill `app-data-update`).
- **Translations of an issue already read** go in with `python3 -m scripts.prensa.traducciones` (docs/reglas.md, «A press
  article in two languages»): one paragraph per paragraph, never by hand, and never touching the original.
- **Golfo Nuevo** (1914-1915) is read and corrected the same way, from `../.prensa/Golfo_Nuevo`.
- **A paper whose pages we do not hold** (Y Drych, in «Recortes»): file each article as `numero.json` and
  `original.txt` (the machine reading) in `../.prensa/Recortes/<YYYY>/<fecha>_<diario>/` and run
  `python3 -m scripts.prensa.corregir_ocr`. It repairs and translates every one that waits, holds the ones
  too damaged, and marks both texts as unreviewed. Read the headlines and three articles, then build the catalog.
- **A new title** also needs its row in `src/data/prensa-epocas.json` (when it came out, its marks): the press timelines
  (`src/components/LineaPrensa.astro`) draw the issues held by themselves, but not the years that are missing.
- A lender's paper copy has no machine text: `--sin-pista`. Its replies are never written
  by the run; the intake step (skill `asset-intake`) turns them into the issue's text file.

## Run

```bash
python3 -m scripts.prensa.importar                 # once per worktree until launch: the text files are not in git yet
python3 -m scripts.prensa.transcribir --numero 1913-11-28 --dry-run     # ask and check, write nothing
python3 -m scripts.prensa.transcribir --numero 1913-11-28               # write what passes
python3 -m scripts.prensa.transcribir --pendientes --max 50             # next pages in run order
```

**The long run and its batches.** The full run reads without writing, in the background, one job:
`nohup python3 -m scripts.prensa.transcribir --pendientes --dry-run > ../.prensa/_transcripcion/run-N.log &`
(from a worktree whose text files equal main's). It sleeps through the usage limit by itself
and reads on at the reset; start it again only if the process is gone (other errors, a reboot). A batch is then written from the store, asking nothing, in a fresh worktree from main:
`python3 -m scripts.prensa.transcribir --pendientes --guardadas --completos` (whole issues only: the site shows no machine text, so a half-written issue would lose pages), checked as below, one PR. The maintainer agreed (2026-12-09) that batches merge without asking when tests and build pass.

Run order (`checker.orden`): issues whose headlines name an Eisteddfod or the Gorsedd
first, then by date. Each line of output is a page: how many articles passed, the seconds
it took, and the reason for each one held.

## After a batch

- **A page photographed twice** (a spread, then its right half on its own) keeps its text once, on
  the more complete photo: delete the other page's articles before publishing and leave its image.
1. Read the held articles' reasons. `length …` or `only … like the machine text` on an
   advertising block usually means the machine text was noise; open the page and decide.
2. Spot-read three articles against their page image (`media/<id>/pNN.webp` or the store's
   jpg): names, numbers and dates first.
3. `python3 -m pytest tests/test_prensa.py tests/test_prensa_transcripcion.py`, then the
   usual build and tests; the text files are data, one PR per batch.

## The checker, in words

An article passes when the transcription is the same article better spelled: between 0.6
and 1.5 times the machine text's length, at least 0.45 like it word for word in order, no
more unknown words than before (the lexicon is every word printed in four or more issues
of the corpus), and few `[ilegible]` marks. Articles under 25 words only need text.

Noisy machine text (under 75% known words: advertising blocks read as symbols) is judged
against its known words instead (maintainer, 2026-12-11): the reading's length between 0.6×
its known words and 1.5× all its tokens, and at least 0.45 of its known words printed in the
reading in order. Wrong pairings never covered more than 0.27; right ones mostly 0.5–0.9.

**Held articles, second look:** `python3 -m scripts.prensa.transcribir --pendientes --retenidos`
judges each held article again against the newest reading kept for its page (writing a page's
other articles changes its question, not its image), asking nothing. What still fails needs a
fresh reading (`--model`) or a person. The
bounds are constants at the top of `checker.py`, set with the pilot.
