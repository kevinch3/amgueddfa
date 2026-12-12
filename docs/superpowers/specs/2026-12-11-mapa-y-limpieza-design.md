# Project map, decisions file and cleanup — design (2026-12-11)

## Why

In four weeks the project reached 431 commits, 16 designs, 10 skills, about 60 memory notes
and 81 worktrees. Most of a session's effort now goes to two questions: *where is it?* and
*was this already decided?* The standing rules live in five kinds of places: memory notes
that exist only on the maintainer's laptop, `docs/reglas.md`, skills, designs and issue
bodies. Several memory notes have grown into work logs (the longest is 23 KB). Pending
decisions are spread over a dozen notes and issues. Merged worktrees (72 of 81, 23 GB) and
branches (164 of 197 local, 206 on GitHub) pile up because nothing removes them.

The maintainer picked two of the proposed set-ups for now: **the map with a decisions file**,
and **the cleanup**.

## Goals

- Any session — the main checkout, any worktree, a subagent — learns where things are and the
  standing rules from files Claude Code loads by itself, without opening memory notes.
- "Has this been decided?" and "may I do this without asking?" are one lookup each.
- Merged worktrees and branches stop piling up.

## Non-goals

- The "waiting on you" list and the session status script (proposed, not picked this time).
- Changing any data rule in `docs/reglas.md`, or rewriting skills.
- The hosting decision against the 20,000-file budget (#260, #297).

## Anti-goals (a failure even if it works)

- Anything private reaches the public repository: names or contents of the private folders
  beside the repo, machine details, lenders, held material, people named in private sources.
- The map becomes another log. Each `CLAUDE.md` has a size cap and holds pointers, not
  procedures a skill already holds.
- Anything with work on it is deleted: uncommitted changes, commits after the merge, a
  worktree a running job is using, a branch with no merged PR.

## Approaches

- **A. Two layers** — *picked by the maintainer, 2026-12-11.* A public `CLAUDE.md` and
  `docs/decisiones.md` in the repo; a private `CLAUDE.md` in the parent folder
  (`eisteddfod_programas/`), outside any repository. Claude Code reads `CLAUDE.md` from the
  working folder and from every folder above it, so the private file loads for the main
  checkout and for every `amgueddfa-wt-*` worktree, which all sit in that parent folder.
  Cost: two files to keep in step.
- **B. Private only**: one file in the parent folder. Cannot leak, but has no history, is
  invisible to cloud sessions, and tends to grow like memory did.
- **C. Everything in the repo, scrubbed**: ruled out. The private-folder index cannot be
  public at all, and one slip publishes it.

## Design

### 1. Public `CLAUDE.md` (repo root, at most ~150 lines, English)

- **What this is**, in two lines, and where it runs (GitHub Pages, Supabase, R2: public facts
  the README already states).
- **Repo map**: one line per top folder and per key data file (`src/data/*`, `data/`,
  `scripts/*`, `supabase/`, `docs/*`, `.claude/skills`, `.claude/workflows`).
- **Working rules**, each one line, taken from the memory notes that hold them today:
  - one worktree per job, `../amgueddfa-wt-<topic>` from `origin/main`; never switch branches
    in the main checkout or in a worktree a job is using;
  - PR, then `gh pr merge --squash --subject "<area>: … (#N)"`, with N read from the PR's
    URL; no "wip" commits;
  - no Claude attribution lines in commits or PRs;
  - tests never depend on real data; the build test runs locally (CI skips it);
  - **new:** after merging a PR, run the cleanup script. It sweeps the *other* merged
    worktrees; the one the session is standing in is removed by a later sweep (test 4 below);
  - a bug or an improvement found along the way is never dropped: issue, or a comment on the
    covering issue.
- **Where rules live**: `docs/reglas.md` (data), `docs/decisiones.md` (decisions and
  permissions), `docs/superpowers/specs/` (designs), and one line per skill saying when to
  use it.

### 2. `docs/decisiones.md` (public)

**Part 1 — Permissions.** One table, two kinds of row: *without asking* and *always ask*.
Columns: action · rule · since · source (issue, PR or design). Seeded from memory notes and
issue comments; only rules still in force. Examples of what it settles:

- *Always ask:* any write or migration in the production database; uploads to the media
  bucket; model spend above the threshold already in use; messages to people or
  organisations; deleting anything not covered by a *without asking* row; deleting remote
  branches on GitHub.
- *Without asking:* merging whole-issue press transcription batches; filing a photo of a
  child or teenager as admin-only; running `scripts/limpiar_worktrees.py --borrar` for
  worktrees and local branches, after the first approved run (maintainer, 2026-12-12);
  creating and deleting Colab runtimes.

**Part 2 — Decisions.** One row each, newest first: date · decision · scope · link. Only
decisions still in force, plus superseded ones struck through with a pointer to what
replaced them (for example, 2026-11-14 "commit straight to `main`" was replaced by worktree +
PR + squash merge). A decision that names a private source or a lender goes in the private
file only.

### 3. Private `CLAUDE.md` (parent folder, at most ~150 lines, not in any repository)

- **Private folder index**: one row per private folder and per archive file beside the repo
  (`INDEX.md`, `SOURCES.tsv`, `VIDEOS.tsv`, `Videos/`, the festival folders): what it holds,
  where it came from, how sensitive it is, and whether it is backed up, and where.
- **Machines and services**, as pointers: laptop limits, the GPU machine (one job at a time),
  the backup disk, the media bucket, the database project, Colab and Kaggle.
- **Private decisions**: lenders, held material, people.

### 4. Memory after the move

- Durable project rules move to the files above. The memory note is then deleted, or cut to
  a pointer.
- Memory keeps what is about the maintainer rather than the repository: how they like to be
  asked (closed questions), how to report (outcome, not mechanism), and similar.
- Work-log notes: still-true public state moves to its issue, decisions to
  `docs/decisiones.md`, locations to a `CLAUDE.md`; the note goes.
- **Private** still-true state (leads not yet loaded, plans and filing choices that name
  people, lenders or held material, routes already tried in a search) moves to
  a `NOTAS.md` inside the matching private folder. The private index points to it. Nothing
  is dropped, nothing reaches a public issue, and the private `CLAUDE.md` stays an index.
  *(Builder check; designer's call.)*
- Notes about finished or lifted things are deleted after checking (for example the
  2026-11-23 deadline, lifted the same day).
- `MEMORY.md` ends under ~25 lines. The older memory folder for the parent folder is folded
  into the private `CLAUDE.md`.
- The maintainer sees the list of notes to delete before they go.

### 5. Cleanup

**a. `scripts/limpiar_worktrees.py`.** It only lists by default; `--borrar` acts. A worktree
is removed only when **all** of these hold:

1. its branch has a merged PR (`gh`);
2. the branch head equals the PR's head at merge (nothing was committed afterwards);
3. `git status --porcelain` is empty;
4. no running process has its working folder inside the worktree;
5. nothing in it (outside `node_modules`) changed in the last 24 hours. A parallel session
   may still be working there even when no process sits in the folder: its shell returns to
   the main checkout between commands. The first dry run found two merged, clean worktrees
   touched the same day;
6. it holds no ignored file worth keeping. `git worktree remove` deletes ignored content
   without warning, and some worktrees hold real copies: `media/` (1.1 GB each), the
   restricted-files folder, a real `.env`, `.superpowers/` notes. Only build output
   (`dist/`, caches) and symlinks (`node_modules`) may go. Anything else blocks removal and
   is listed with the reason. *(Builder check; designer's call.)*

The same test, minus 3 to 6, removes the local branch. Remote branches are deleted only
with `--remotas`, which needs the maintainer's OK each time. After (b), GitHub deletes
merged branches by itself, so `--remotas` is meant for the one-time backlog. The script
never touches the main checkout.

**Who may run it** (maintainer, 2026-12-12): after the first approved run, any session may
run `--borrar` without asking; it removes worktrees and local branches only. It lists worktrees that fail a test
with the reason, so the maintainer can decide on each.

**b.** Switch on GitHub's "delete branch after merge" setting (`deleteBranchOnMerge`), so
remote branches stop piling up.

**c. First run.** A dry run, its table shown to the maintainer, then `--borrar` after their
OK. The worktrees that fail a test are listed with their last commit and date. Each gets one
of three answers: keep; remove the folder but keep the branch; delete both. This way a
"drop" never quietly loses commits. *(Designer's call.)* On the first dry run (2026-12-11): 69 pass, 2 merged ones were
touched that day, 9 have no PR, and 1 merged one has an uncommitted change.

**d. Issues.** #45 and #139: check each item against today's state, comment with it, then
close or rewrite. #2–#15 (12 small admin bugs from 2026-11-14): check each against the
current code; close the fixed or obsolete ones with a comment; the rest stay open.

## Findings to file

- The private folders beside the repo have no documented backup: `docs/backup.md` covers
  videos and media only. This gets a public issue in generic words. The private file gets
  the details, and it is covered by the same fix.
- About 25 public files already name some private folders, because scripts need the paths
  to run. `docs/backup.md` gives the backup disk's mount path and a path on the GPU
  machine. Scope here is *add nothing new*: the new public files name no private folder,
  and existing files are not touched (the non-goals rule out rewriting skills). One public
  issue in generic words records it. *(Builder check; designer's call.)*
- The memory note "merge as you go" (commit straight to `main`) contradicts today's practice
  (worktree + PR). It is resolved as a superseded row in `docs/decisiones.md`.

## Left to the builder

The exact wording, table layout and order of the steps; which memory note's content goes to
which file; how the script reads PR state (`gh pr list --state merged --json headRefName,headRefOid`).
