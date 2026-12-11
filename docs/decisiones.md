# Decisions and permissions

What the maintainer has decided, and what may be done without asking. **Check here before
asking a question**: if the answer is below, act on it. Add a row when a new decision is
made (newest first); strike through a decision that was replaced and point to what
replaced it. Decisions that name a private source, a lender or held material are kept in
the private map outside this repository. Data rules with tests live in `docs/reglas.md`.

## Permissions

| Action | Rule | Since | Source |
|---|---|---|---|
| Merge a tested code or docs PR (a push to `main` deploys) | without asking | 2026-11-14 | "merge as you go" |
| Merge a whole-issue press transcription batch | without asking | 2026-12-09 | press plan, #286 |
| Run the export workflow (`gh workflow run export.yml`) | without asking | 2026-11-14 | static pages need it |
| File a photo of a child or teenager as admin-only | without asking | 2026-12-05 | `docs/reglas.md` rule 5 |
| `python3 -m scripts.limpiar_worktrees --borrar` (worktrees and local branches), after the first approved run | without asking | 2026-12-12 | design 2026-12-11 §5 |
| Create, reuse and delete Colab T4 runtimes | without asking | 2026-11-24 | PR #154 |
| Publish new archive material or release held material (the merge and the R2 upload of its media) | always ask, in one closed question | 2026-12-01 | PR #218 |
| Upload a collection launch to R2 | always ask | 2026-12-09 | #30 |
| Connect to the production database (even read-only); apply a migration; write a row | always ask; dry run first | 2026-11-23 | — |
| A model run over 50 windows (video reconstruction, re-asks) | always ask, with the dry-run count | 2026-11-23 | #139 |
| Upload private audio or files to Colab or Kaggle | always ask | 2026-11-24 | #152 |
| Send a message to a person or an organisation | always ask | 2026-11-30 | #214 |
| Load names mined from speech or programas into role fields | always ask (closed questions) | 2026-11-26 | see 2026-11-26 below |
| Stop a service on another machine, or the local Supabase stack | always ask | 2026-11-24 | — |
| Delete remote branches (`limpiar_worktrees --remotas`) | always ask | 2026-12-12 | design 2026-12-11 §5 |
| Delete anything else | always ask | 2026-12-12 | design 2026-12-11 |

## Decisions

| Date | Decision | Scope | Source |
|---|---|---|---|
| 2026-12-12 | Two-layer project map: `CLAUDE.md` and this file in the repo; a private map outside it | workflow | design 2026-12-11 |
| 2026-12-11 | Press clippings leave the Eisteddfod section for one press title, «Recortes» (not one title per paper), each keeping its visibility; the 14 Y Drafod pages filed under Chubut move to Y Drafod. Replaces 2026-12-09 "the 14 stay in Chubut" | press | PR #296 |
| 2026-12-11 | An edit to `src/data/transcripciones` also needs the same change in the production `transcriptions` row, or the export restores the old text | data | PR #296 |
| 2026-12-07 | Every page of a printed historical programa is public, set texts, poems, hymns and song sheets included | visibility | PR #252 |
| 2026-12-07 | A doubtful year never blocks publishing; the caption says «1997 o 1998» | visibility | PR #252 |
| 2026-12-07 | A duplicate is held back only if the better copy is public | visibility | PR #252 |
| 2026-12-07 | A public rights line never says «publicada con permiso de X»; it says «compartida por X en …»; permission records stay private | rights | PR #252 |
| 2026-12-07 | A media outlet's Facebook page counts as press with a known author: its photos need permission | rights | PR #252 |
| 2026-12-07 | Clippings, or modern photos of old objects, shared by someone who does not own them: held until decided | visibility | open |
| 2026-12-07 | Photo sets: only a curated best-of goes online, at most 3 takes of one moment | photos | PR #239 |
| 2026-12-07 | The children's-photo exception also covers the Medalla de Plata and the Juventud chairing attendants | visibility | `docs/reglas.md` rule 5 |
| 2026-12-05 | Photos of children or teenagers are admin-only; exception: the flower dance and the flower girls of the Sillón, Corona and Gorsedd ceremonies. Choirs, youth dance groups and soloists stay admin-only | visibility | `docs/reglas.md` rule 5 |
| 2026-12-04 | Facts and documents from someone's papers are credited to that person's profile (points, badges), not the admin's; no account → ask | contributions | `paper-photos` skill |
| 2026-12-01 | Search Console "not indexed" reasons are all intended (old stubs, `/xx/item/` 404s after #208); look again only for a new reason | SEO | — |
| 2026-11-27 | Data rules before any new collection: one collection list, one visibility level, one rights code, one vocabulary, deep pages built once | data | `docs/reglas.md`, #210 |
| 2026-11-27 | Unidentified photos before 1946 and documents before 1900 are public domain | rights | #206 |
| 2026-11-27 | Site name «Amgueddfa»; the archive home keeps «Amgueddfa Eisteddfod y Wladfa»; the logo goes to the archive home | site | PR #200 |
| 2026-11-27 | Real captures of source pages: on hold ("not now") | site | #197 |
| 2026-11-26 | *Presidir* a session (honoured guest) ≠ *presentadores/conductores* (hosts) ≠ ceremony conductor; the `presentadores` field is for hosts only; ceremony conductors get no block yet | data | — |
| 2026-11-23 | Some pieces will never get lyrics: document each gap (piece, videos, reason). Public-domain texts come only from a cited source, checked against the audio, never from memory | video text | `video-lyrics` skill |
| 2026-11-23 | ~~No Claude processing after 15:00 CET~~ — lifted 23:35 the same day; the 50-window rule above stays | usage | #139 |
| 2026-11-21 | No "sin habla" state: videos with no speech stay without text | video text | — |
| 2026-11-20 | Welsh video text comes from Bangor's techiaith Whisper model (blind A/B: 53 better vs 22) | video text | #55 |
| 2026-11-20 | Video search: per-edition files; every word, anywhere inside a word, Welsh initial mutations included | search | PR #51 |
| 2026-11-20 | Video markers: high-confidence only, published automatically and labelled «automático» | video | — |
| 2026-11-19 | ~~Commit straight to `main`~~ (2026-11-14) — replaced by one worktree per job, PR and squash merge | workflow | `CLAUDE.md` |
| 2026-11-19 | Every document gets a transcription; several images of one resource get one transcription listing them all | transcription | `programa-transcription` skill |
| 2026-11-16 | Welsh and Chinese translations shipped after self-review (no native review) | i18n | — |
| 2026-11-16 | The W3C accessibility logo is left off on purpose | site | — |
