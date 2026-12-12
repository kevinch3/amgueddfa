# Project map, decisions file and cleanup — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sessions learn where things are, what was decided and what they may do without
asking from two auto-loaded `CLAUDE.md` files and `docs/decisiones.md`. A safe script
keeps merged worktrees and branches from piling up.

**Architecture:** A public layer in the repo (`CLAUDE.md`, `docs/decisiones.md`, a
guard test). A private layer in the parent folder (`../CLAUDE.md`, plus a `NOTAS.md` per
private folder), outside any repository. A Python CLI, `scripts/limpiar_worktrees.py`:
pure functions decide, and a thin shell around `git` and `gh` acts.

**Tech Stack:** Python 3 (stdlib only), pytest, `git`, `gh`.

**Spec:** `docs/superpowers/specs/2026-12-11-mapa-y-limpieza-design.md`

## Global Constraints

- Nothing private in a public file: no `../.<folder>` path, no `/home/`, `/mnt/` or
  `*.local` host, no lender or private-source person names. (Spec, anti-goals.)
- Each `CLAUDE.md` is at most 150 lines, and holds pointers, not procedures a skill already
  holds.
- Commits and PRs carry no Claude attribution lines. Squash-merge with
  `gh pr merge --squash --subject "<area>: … (#N)"`, with N read from the PR URL.
- Work happens in `../amgueddfa-wt-mapa` (branch `docs/mapa-y-limpieza`). Never switch
  branches in the main checkout, and leave its untracked files alone.
- Always ask before: any deletion the script does not cover, deleting remote branches,
  memory-note deletions (show the list first), GitHub comments that close issues in bulk.
- Tests never depend on real data. The guard test reads only the two public map files.

## Review Focus

1. **A worktree whose folder was deleted by hand.** Git lists it with a `prunable` line.
   The script must report "folder missing" and run `git worktree prune` with `--borrar`,
   not crash. → Task 1, `test_parse_marks_prunable`, `test_review_reports_missing_folder`.
2. **`gh` fails** (no network, logged out). An empty PR list must not be read as "nothing
   merged" and go on. The script stops before acting, with exit code 1. → Task 1,
   `test_fetch_prs_stops_on_gh_failure`.
3. **A reused branch name.** An old merged PR exists, then new commits arrive on the same
   name. The head no longer matches any merged head, so the worktree is kept. → Task 1,
   `test_verdict_keeps_commits_after_merge`, `test_merged_heads_groups_reused_names`.
4. **Branch names with slashes and paths with spaces** (`videos/letras-fin`,
   `/x/Mis Docs/wt`). → Task 1, the fixture in `test_parse_worktrees`.
5. **A real `node_modules` or `.venv`** (an install, not a symlink) is reproducible and may
   go. A real `media/`, `.restricted/`, `.env` or `.superpowers/` blocks removal. →
   Task 1, `test_keepers`.

---

### Task 1: `scripts/limpiar_worktrees.py`

**Files:**
- Create: `scripts/limpiar_worktrees.py`
- Test: `tests/test_limpiar_worktrees.py`

**Interfaces:**
- Produces (Task 3 runs it; Task 2 documents it):
  - `python3 -m scripts.limpiar_worktrees` lists only, as a table (removable rows first,
    then kept rows with their reason).
  - `--borrar` removes the worktrees and local branches that pass.
  - `--remotas` adds remote branches (merged PR, remote head in the merged heads). With
    `--borrar` it also deletes them (`git push origin --delete <b>`).
  - Exit codes: 0 on success, 1 when `gh` or `git` fails before acting.
- Python API:

```python
@dataclass(frozen=True)
class Worktree:
    path: Path
    head: str
    branch: str | None      # None when detached ("refs/heads/" stripped)
    prunable: bool = False

@dataclass(frozen=True)
class Probe:
    dirty: int              # lines of `git status --porcelain`
    in_use: bool            # a process's cwd is inside the worktree
    recent: bool            # anything outside node_modules changed in the last 24 h
    kept: list[str]         # ignored entries worth keeping

def parse_worktrees(porcelain: str) -> list[Worktree]
def fetch_prs(run=subprocess.run) -> list[dict]   # gh pr list --state all --limit 2000 --json headRefName,headRefOid,state
def merged_heads(prs: list[dict]) -> dict[str, set[str]]
def open_branches(prs: list[dict]) -> set[str]
def keepers(status_ignored: str, root: Path) -> list[str]
def changed_since(root: Path, since: float) -> bool
def processes_inside(root: Path, proc: Path = Path("/proc")) -> bool
def verdict(wt: Worktree, merged: dict[str, set[str]], opened: set[str], probe: Probe) -> str | None
def branch_verdict(branch: str, head: str, merged: dict[str, set[str]], opened: set[str]) -> str | None
def review(worktrees: list[Worktree], merged, opened, probe: Callable[[Worktree], Probe]) -> list[tuple[Worktree, str | None]]
```

Reason strings (joined with `"; "` when several apply): `"folder missing"`,
`"detached HEAD"`, `"no merged PR"`, `"open PR"`, `"commits after merge"`,
`"uncommitted changes (N)"`, `"in use"`, `"changed in the last 24 h"`,
`"keeps: media/, .env"`. `None` means removable.

- [ ] **Step 1: Write the failing tests** in `tests/test_limpiar_worktrees.py`:

```python
PORCELAIN = """worktree /x/main
HEAD aaa
branch refs/heads/main

worktree /x/Mis Docs/wt-a
HEAD bbb
branch refs/heads/videos/letras-fin

worktree /x/wt-b
HEAD ccc
detached

worktree /x/wt-gone
HEAD ddd
branch refs/heads/datos/x
prunable gitdir file points to non-existent location
"""

def test_parse_worktrees():
    wts = parse_worktrees(PORCELAIN)
    assert [w.path for w in wts] == [Path("/x/main"), Path("/x/Mis Docs/wt-a"), Path("/x/wt-b"), Path("/x/wt-gone")]
    assert wts[1].branch == "videos/letras-fin" and wts[1].head == "bbb"
    assert wts[2].branch is None

def test_parse_marks_prunable():
    assert parse_worktrees(PORCELAIN)[3].prunable is True

def test_merged_heads_groups_reused_names():
    prs = [{"headRefName": "a", "headRefOid": "1", "state": "MERGED"},
           {"headRefName": "a", "headRefOid": "2", "state": "MERGED"},
           {"headRefName": "b", "headRefOid": "3", "state": "OPEN"}]
    assert merged_heads(prs) == {"a": {"1", "2"}}
    assert open_branches(prs) == {"b"}

CLEAN = Probe(dirty=0, in_use=False, recent=False, kept=[])
WT = Worktree(Path("/x/wt-a"), "bbb", "videos/letras-fin")

def test_verdict_removable_when_every_test_passes():
    assert verdict(WT, {"videos/letras-fin": {"bbb"}}, set(), CLEAN) is None

@pytest.mark.parametrize("merged,opened,probe,reason", [
    ({}, set(), CLEAN, "no merged PR"),
    ({"videos/letras-fin": {"bbb"}}, {"videos/letras-fin"}, CLEAN, "open PR"),
    ({"videos/letras-fin": {"bbb"}}, set(), Probe(2, False, False, []), "uncommitted changes (2)"),
    ({"videos/letras-fin": {"bbb"}}, set(), Probe(0, True, False, []), "in use"),
    ({"videos/letras-fin": {"bbb"}}, set(), Probe(0, False, True, []), "changed in the last 24 h"),
    ({"videos/letras-fin": {"bbb"}}, set(), Probe(0, False, False, ["media/", ".env"]), "keeps: media/, .env"),
])
def test_verdict_reasons(merged, opened, probe, reason):
    assert verdict(WT, merged, opened, probe) == reason

def test_verdict_keeps_commits_after_merge():
    assert verdict(WT, {"videos/letras-fin": {"old"}}, set(), CLEAN) == "commits after merge"

def test_verdict_detached():
    assert verdict(Worktree(Path("/x/b"), "ccc", None), {}, set(), CLEAN) == "detached HEAD"

def test_review_never_lists_the_main_checkout():
    rows = review(parse_worktrees(PORCELAIN), {}, set(), lambda w: CLEAN)
    assert Path("/x/main") not in [w.path for w, _ in rows]

def test_review_reports_missing_folder():
    rows = dict((w.path, r) for w, r in review(parse_worktrees(PORCELAIN), {}, set(), lambda w: CLEAN))
    assert rows[Path("/x/wt-gone")] == "folder missing"

def test_keepers(tmp_path):
    (tmp_path / "real_media").mkdir()
    (tmp_path / "media").symlink_to(tmp_path / "real_media")
    for d in ("dist", ".astro", "scripts/__pycache__", ".pytest_cache", "node_modules", ".venv", ".superpowers", ".restricted"):
        (tmp_path / d).mkdir(parents=True)
    (tmp_path / ".env").write_text("x")
    status = "\n".join(f"!! {p}" for p in ["media", "dist/", ".astro/", "scripts/__pycache__/", ".pytest_cache/",
                                         "node_modules/", ".venv/", ".superpowers/", ".restricted/", ".env"])
    assert keepers(status, tmp_path) == [".superpowers/", ".restricted/", ".env"]

def test_keepers_real_media_folder(tmp_path):
    (tmp_path / "media").mkdir()
    assert keepers("!! media/", tmp_path) == ["media/"]

def test_changed_since_skips_node_modules(tmp_path):
    old = time.time() - 3 * 86400
    (tmp_path / "a.txt").write_text("x"); os.utime(tmp_path / "a.txt", (old, old))
    (tmp_path / "node_modules").mkdir(); (tmp_path / "node_modules" / "new.js").write_text("x")
    os.utime(tmp_path / "node_modules", (old, old)); os.utime(tmp_path, (old, old))
    assert changed_since(tmp_path, time.time() - 86400) is False
    (tmp_path / "b.txt").write_text("x")
    assert changed_since(tmp_path, time.time() - 86400) is True

def test_processes_inside(tmp_path):
    root = tmp_path / "wt"; (root / "sub").mkdir(parents=True)
    proc = tmp_path / "proc"; (proc / "123").mkdir(parents=True); (proc / "self").mkdir()
    (proc / "123" / "cwd").symlink_to(root / "sub")
    assert processes_inside(root, proc) is True
    assert processes_inside(tmp_path / "other", proc) is False

def test_fetch_prs_stops_on_gh_failure():
    def boom(*a, **k): raise subprocess.CalledProcessError(1, "gh")
    with pytest.raises(SystemExit) as e:
        fetch_prs(run=boom)
    assert e.value.code == 1

def test_branch_verdict():
    assert branch_verdict("a", "1", {"a": {"1"}}, set()) is None
    assert branch_verdict("a", "9", {"a": {"1"}}, set()) == "commits after merge"
    assert branch_verdict("main", "1", {"main": {"1"}}, set()) == "main"
```

- [ ] **Step 2: Run them and see them fail.**
  Run `python3 -m pytest tests/test_limpiar_worktrees.py -q`. Expected: an ImportError
  (the module does not exist yet).

- [ ] **Step 3: Implement `scripts/limpiar_worktrees.py`** with the interfaces above,
  plus a module docstring in the repo's style (purpose, usage lines, the six tests from
  spec §5a):
  - `keepers`: an entry may go when its path (trailing `/` stripped) is a symlink, or when
    its last part is in `{"dist", ".astro", "__pycache__", ".pytest_cache", "node_modules", ".venv"}`.
    Everything else is kept, in input order.
  - `changed_since`: `os.walk` with `followlinks=False`, pruning `node_modules`. It
    compares the mtime of the root, each folder and each file against `since`, and returns
    at the first newer one.
  - `processes_inside`: for each `proc/*/cwd`, `os.readlink`; it skips unreadable entries
    and `self`, and is true when the target is `root` or below it.
  - `verdict`: "folder missing" and "detached HEAD" return on their own; no other check
    runs. Otherwise the order is no merged PR / open PR / commits after merge (at most one
    of these), then every probe reason that applies, joined with `"; "`. `review` doesn't
    call `probe` for a prunable worktree.
  - `branch_verdict`: `"main"` for `main`; otherwise the same PR checks as `verdict`.
  - `main()` runs, in order:
    1. `git rev-parse --git-common-dir` (it works from any worktree);
    2. `git worktree list --porcelain`;
    3. `fetch_prs`;
    4. a probe for each worktree: `git -C <p> status --porcelain`,
       `git -C <p> status --ignored --porcelain`, `changed_since(p, now - 86400)`,
       `processes_inside(p)`;
    5. it prints the table;
    6. with `--borrar`, for each removable row: `git worktree remove <p>` (never `--force`),
       then `git branch -D <branch>`; a failure is printed and the loop goes on. Then
       `git worktree prune`;
    7. local branches with no worktree go through `branch_verdict` and are deleted the
       same way;
    8. remote branches are handled only with `--remotas`
       (`git for-each-ref refs/remotes/origin`, skipping `origin/HEAD` and `origin/main`).

- [ ] **Step 4: Run the tests and see them pass.**
  Run `python3 -m pytest tests/test_limpiar_worktrees.py -q`. Expected: every test passes.
  Then run `python3 -m pytest -q`. Expected: the whole suite passes.

- [ ] **Step 5: Dry run against the real repository** (read-only).
  Run `python3 -m scripts.limpiar_worktrees > "$CLAUDE_JOB_DIR/tmp/dryrun-1.txt"`. Expected:
  about 69 removable and about 13 kept. `amgueddfa-wt-mapa` shows as "in use" or "no
  merged PR". `gorsedd` and `recortes` show "changed in the last 24 h" until 2026-12-12
  17:00. The three real-`media/` worktrees show "keeps: media/". Compare with the manual
  dry run from the design session; investigate any difference before going on.

- [ ] **Step 6: Commit**

```bash
git add scripts/limpiar_worktrees.py tests/test_limpiar_worktrees.py
git commit -m "scripts: limpiar_worktrees lists and removes merged worktrees and branches"
```

### Task 2: Public `CLAUDE.md`, `docs/decisiones.md` and their guard test

**Files:**
- Create: `CLAUDE.md`, `docs/decisiones.md`, `tests/test_mapas_publicos.py`
- Modify: `docs/reglas.md` (one line under the title pointing to `docs/decisiones.md`)

**Interfaces:**
- Consumes: the CLI from Task 1 (documented in the working rules).
- Produces: the files Tasks 5 and 6 point memory notes to.

- [ ] **Step 1: Write the failing guard test** `tests/test_mapas_publicos.py`:

```python
ROOT = Path(__file__).resolve().parents[1]
MAPS = [ROOT / "CLAUDE.md", ROOT / "docs" / "decisiones.md"]
PRIVATE = [r"\.\./\.[A-Za-z]", r"/home/", r"/mnt/", r"\b[\w-]+\.local\b(?!\.)"]  # host.local, not settings.local.json

def test_claude_md_is_short():
    assert len((ROOT / "CLAUDE.md").read_text(encoding="utf-8").splitlines()) <= 150

@pytest.mark.parametrize("path", MAPS, ids=lambda p: p.name)
def test_public_maps_name_nothing_private(path):
    text = path.read_text(encoding="utf-8")
    assert [p for p in PRIVATE if re.search(p, text)] == []

def test_paths_in_claude_md_exist():
    text = (ROOT / "CLAUDE.md").read_text(encoding="utf-8")
    paths = re.findall(r"`([\w.\-]+(?:/[\w.\-]+)+/?)`", text)
    missing = [p for p in paths if not (ROOT / p).exists()]
    assert paths and missing == []
```

- [ ] **Step 2: Run it and see it fail.**
  Run `python3 -m pytest tests/test_mapas_publicos.py -q`. Expected: FileNotFoundError on
  `CLAUDE.md`.

- [ ] **Step 3: Write `CLAUDE.md`**, in English, at most 150 lines, in the sections of
  spec §1. Sources, each one line in the file:
  - **Working rules**, from these memory notes: work-in-worktree (both paragraphs),
    squash-merge-subject (including "N from the PR URL"), no-claude-git-attribution,
    tests-never-real-data ("CI skips `tests-js/build.test.ts`; run it locally"),
    feedback-never-dismiss-findings, pkill-self-match (use the bracket pattern
    `"[a]stro"`; `astro check` hangs), year-pages-need-export (`gh workflow run
    export.yml` after approving data), r2-upload-new-items (`build_catalog --only <id>`,
    then curl 200 before merge), chubut-2025-programa-and-build-in-worktrees (the scan
    skips `amgueddfa*` folders), mockups-self-contained (from the older memory folder),
    and the new cleanup rule in the spec §1 wording.
  - **Repo map**: one line per entry of `ls` at the root, and per folder in `src/data/`,
    `scripts/`, `docs/`.
  - **Skills**: one line each from `.claude/skills/*/SKILL.md` `description`, cut to
    the "use when".

- [ ] **Step 4: Write `docs/decisiones.md`**, in English. It has two tables, as in
  spec §2.
  - **Permissions.** Columns: `Action | Rule | Since | Source`; `Rule` is `without
    asking` or `always ask`. Seed it with the rows in spec §2, plus:
    - the >50-model-windows threshold (deadline-2026-11-23-13h);
    - a single new public item's R2 upload inside its own PR is *without asking*
      (r2-upload-new-items); a collection launch upload is *always ask*
      (prensa-y-mundo-plan);
    - private audio goes to Colab or Kaggle only with an OK (video-reconstruction);
    - `gh workflow run export.yml` is *without asking*.
  - **Decisions.** Columns: `Date | Decision | Scope | Source`, newest first. One row per
    decision found while reading the notes in the Task 5 table marked **D**.
    `merge-as-you-go` becomes a struck-through row: "replaced by worktree + PR + squash
    merge (work-in-worktree, 2026-11-19)".
  - **Conflicts.** Where two notes disagree, the newer one wins and the older one becomes a
    struck-through row. Any conflict the dates don't settle goes in one closed question to
    the maintainer before the PR.

- [ ] **Step 5: Run the guard and the whole suite.**
  Run `python3 -m pytest tests/test_mapas_publicos.py -q && python3 -m pytest -q`.
  Expected: everything passes.

- [ ] **Step 6: Commit**

```bash
git add CLAUDE.md docs/decisiones.md docs/reglas.md tests/test_mapas_publicos.py
git commit -m "docs: CLAUDE.md project map and docs/decisiones.md (decisions and permissions)"
```

### Task 3: PR, merge, GitHub setting, first cleanup run

- [ ] **Step 1:** Push, then `gh pr create`. The body summarises the spec; no attribution
  line. Read N from the printed URL.
- [ ] **Step 2:** `gh pr merge N --squash --subject "docs: project map, decisions file and worktree cleanup (#N)"`.
  Watch the deploy with `gh run watch`; expected: success.
- [ ] **Step 3:** `gh repo edit kevinch3/amgueddfa --delete-branch-on-merge`. Verify with
  `gh repo view --json deleteBranchOnMerge`; expected: `true`.
- [ ] **Step 4:** From `../amgueddfa-wt-mapa`, run `git pull --ff-only origin main`, then
  `python3 -m scripts.limpiar_worktrees --remotas`.
  - Send the table to the maintainer (SendUserFile).
  - Ask one closed question: "remove the N worktrees and local branches marked
    removable?"
  - Then ask one question per kept worktree that has no merged PR, with three answers:
    keep / remove the folder, keep the branch / delete both. Use at most 4 questions per
    AskUserQuestion call.
  - Ask one separate question about the remote backlog.
- [ ] **Step 5:** Run `--borrar`, and add `--remotas` only if the remote backlog was
  approved. Carry out the per-worktree answers with `git worktree remove` and
  `git branch -D`. Verify: `git worktree list | wc -l`, `git branch | wc -l`, `du -sh` of
  the parent folder's `amgueddfa-wt-*`; report before and after.

### Task 4: Private layer

**Files:** (none in the repo)
- Create: `../CLAUDE.md`, and `../<private folder>/NOTAS.md` where Task 5 sends content.

- [ ] **Step 1:** Write `../CLAUDE.md`, at most 150 lines, in the sections of spec §3.
  - For each private folder and archive file in the parent folder, one row:
    `folder | holds | from | sensitivity | backed up (where / no)`. Read the contents with
    `ls` and their notes; don't guess. Where you can't tell, write "unknown — ask".
  - Machines and services: from the notes listed for Task 4 in `plan-memoria-2026-12-12.md`
    (beside the private `CLAUDE.md`).
- [ ] **Step 2:** Verify it loads in a worktree: run
  `cd ../amgueddfa-wt-mapa && claude -p "Quote the first heading of the CLAUDE.md that sits in the parent folder of this repository, nothing else."`.
  Expected: the heading of `../CLAUDE.md`.
- [ ] **Step 3:** File one public issue in generic words: "Backup: the private working
  folders beside the repo have no documented backup (docs/backup.md covers videos and
  media)". File another: "Public files name private working folders (scripts need the
  paths); keep new files from adding more". Neither names a folder.

### Task 5: Memory trim

- [ ] **Step 1:** For each note, read it, then apply the table below. Destinations:
  - **K**: keep, about the maintainer;
  - **C**: public `CLAUDE.md` (Task 2);
  - **D**: `docs/decisiones.md`;
  - **P**: private `../CLAUDE.md`;
  - **N**: `NOTAS.md` in the named private folder;
  - **I**: a comment on the named issue;
  - **X**: delete (finished, or already in reglas/skill/spec, checked).

  A note leaves memory only once all its still-true content has landed.

The note-by-note table is in `plan-memoria-2026-12-12.md` beside the private
`CLAUDE.md`, outside the repository, because it names private notes and folders.

- [ ] **Step 2:** Show the maintainer the list of notes to delete (SendUserFile), with one
  line each on where their content went. Ask one closed question.
- [ ] **Step 3:** After the OK, delete them and rewrite both `MEMORY.md` files. Verify:
  `wc -l` on the current folder's `MEMORY.md` is 25 or fewer, and no index line points to a
  missing file.

### Task 6: Issue triage

- [ ] **Step 1:** For #45 and #139, check each item against `main`, merged PRs and the
  files. Comment with the state of each item, then close the issue, or rewrite its body
  down to what is left.
- [ ] **Step 2:** For each open issue among #2–#15 (12 of them), check the named code
  path. Close each fixed or obsolete one with a comment saying where it was fixed or why it
  no longer applies. Leave the rest open, with a one-line comment confirming it still
  reproduces.
- [ ] **Step 3:** Final report to the maintainer: the worktrees, branches and space
  removed, the files created, the issues closed and opened, and the findings list.
