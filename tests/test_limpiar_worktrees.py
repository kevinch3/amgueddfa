"""scripts/limpiar_worktrees.py removes only merged, clean, idle worktrees (design 2026-12-11 §5a)."""
import os
import subprocess
import time
from pathlib import Path

import pytest

from scripts.limpiar_worktrees import (
    Probe,
    Worktree,
    branch_verdict,
    changed_since,
    fetch_prs,
    keepers,
    merged_heads,
    open_branches,
    parse_worktrees,
    processes_inside,
    review,
    verdict,
    delete_branch,
    delete_remote_branch,
    remove_worktree,
)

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
    assert parse_worktrees(PORCELAIN)[1].prunable is False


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


def test_verdict_joins_several_reasons():
    assert verdict(WT, {}, set(), Probe(1, True, False, [])) == "no merged PR; uncommitted changes (1); in use"


def test_verdict_keeps_commits_after_merge():
    assert verdict(WT, {"videos/letras-fin": {"old"}}, set(), CLEAN) == "commits after merge"


def test_verdict_detached():
    assert verdict(Worktree(Path("/x/b"), "ccc", None), {}, set(), CLEAN) == "detached HEAD"


def test_review_never_lists_the_main_checkout():
    rows = review(parse_worktrees(PORCELAIN), {}, set(), lambda w: CLEAN)
    assert Path("/x/main") not in [w.path for w, _ in rows]


def test_review_reports_missing_folder():
    def probe(w):
        assert not w.prunable, "a missing folder must not be probed"
        return CLEAN
    rows = {w.path: r for w, r in review(parse_worktrees(PORCELAIN), {}, set(), probe)}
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


def test_keepers_ignores_tracked_and_untracked_lines(tmp_path):
    assert keepers(" M a.txt\n?? b.txt\n", tmp_path) == []


def test_changed_since_skips_node_modules(tmp_path):
    old = time.time() - 3 * 86400
    (tmp_path / "a.txt").write_text("x")
    os.utime(tmp_path / "a.txt", (old, old))
    (tmp_path / "node_modules").mkdir()
    (tmp_path / "node_modules" / "new.js").write_text("x")
    os.utime(tmp_path / "node_modules", (old, old))
    os.utime(tmp_path, (old, old))
    assert changed_since(tmp_path, time.time() - 86400) is False
    (tmp_path / "b.txt").write_text("x")
    assert changed_since(tmp_path, time.time() - 86400) is True


def test_processes_inside(tmp_path):
    root = tmp_path / "wt"
    (root / "sub").mkdir(parents=True)
    proc = tmp_path / "proc"
    (proc / "123").mkdir(parents=True)
    (proc / "self").mkdir()
    (proc / "123" / "cwd").symlink_to(root / "sub")
    assert processes_inside(root, proc) is True
    assert processes_inside(tmp_path / "other", proc) is False


def test_processes_inside_does_not_match_a_sibling_prefix(tmp_path):
    proc = tmp_path / "proc"
    (proc / "9").mkdir(parents=True)
    (tmp_path / "wt-ab").mkdir()
    (proc / "9" / "cwd").symlink_to(tmp_path / "wt-ab")
    assert processes_inside(tmp_path / "wt-a", proc) is False


def test_fetch_prs_stops_on_gh_failure():
    def boom(*a, **k):
        raise subprocess.CalledProcessError(1, "gh")
    with pytest.raises(SystemExit) as e:
        fetch_prs(run=boom)
    assert e.value.code == 1


def test_branch_verdict():
    assert branch_verdict("a", "1", {"a": {"1"}}, set()) is None
    assert branch_verdict("a", "9", {"a": {"1"}}, set()) == "commits after merge"
    assert branch_verdict("a", "1", {"a": {"1"}}, {"a"}) == "open PR"
    assert branch_verdict("b", "1", {}, set()) == "no merged PR"
    assert branch_verdict("main", "1", {"main": {"1"}}, set()) == "main"


def test_keepers_lets_supabase_cli_state_go(tmp_path):
    for d in ("supabase/.temp", "supabase/.branches", "other/.temp"):
        (tmp_path / d).mkdir(parents=True)
    status = "!! supabase/.temp/\n!! supabase/.branches/\n!! other/.temp/\n"
    assert keepers(status, tmp_path) == ["other/.temp/"]


def test_keepers_lets_the_copied_voice_library_go(tmp_path):
    """scripts/copy_tts_assets.mjs writes public/tts/ again on every install and build."""
    for d in ("public/tts", "other/tts"):
        (tmp_path / d).mkdir(parents=True)
    assert keepers("!! public/tts/\n!! other/tts/\n", tmp_path) == ["other/tts/"]


# --- review fixes: act only on what was checked (re-check right before acting) ---

def _git(*args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def _repo(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    _git("init", "-q", "-b", "main", cwd=repo)
    _git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init", cwd=repo)
    return repo


def _worktree(repo, tmp_path, branch):
    path = tmp_path / f"wt-{branch.replace('/', '-')}"
    _git("worktree", "add", "-q", "-b", branch, str(path), cwd=repo)
    return Worktree(path, _git("rev-parse", "HEAD", cwd=path), branch)


FUTURE = time.time() + 3600   # nothing counts as "changed in the last 24 h"


def test_remove_worktree_removes_a_checked_worktree(tmp_path):
    repo = _repo(tmp_path)
    wt = _worktree(repo, tmp_path, "videos/a")
    assert remove_worktree(repo, wt, {"videos/a": {wt.head}}, set(), FUTURE) is True
    assert not wt.path.exists()
    assert _git("branch", "--list", "videos/a", cwd=repo) == ""


def test_remove_worktree_refuses_when_a_commit_arrived_after_the_check(tmp_path):
    repo = _repo(tmp_path)
    wt = _worktree(repo, tmp_path, "videos/a")
    _git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "late", cwd=wt.path)
    assert remove_worktree(repo, wt, {"videos/a": {wt.head}}, set(), FUTURE) is False
    assert wt.path.exists()
    assert _git("branch", "--list", "videos/a", cwd=repo) != ""


def test_remove_worktree_refuses_when_a_file_arrived_after_the_check(tmp_path):
    repo = _repo(tmp_path)
    wt = _worktree(repo, tmp_path, "videos/a")
    (wt.path / "new.txt").write_text("x")
    assert remove_worktree(repo, wt, {"videos/a": {wt.head}}, set(), FUTURE) is False
    assert (wt.path / "new.txt").exists()


def test_delete_branch_refuses_a_branch_that_moved(tmp_path):
    repo = _repo(tmp_path)
    old = _git("rev-parse", "HEAD", cwd=repo)
    _git("branch", "b", cwd=repo)
    _git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "x", cwd=repo)
    _git("branch", "-f", "b", "HEAD", cwd=repo)
    assert delete_branch(repo, "b", old) is False
    assert _git("branch", "--list", "b", cwd=repo) != ""
    assert delete_branch(repo, "b", _git("rev-parse", "b", cwd=repo)) is True
    assert _git("branch", "--list", "b", cwd=repo) == ""


def test_delete_remote_branch_refuses_when_the_remote_moved(tmp_path):
    bare = tmp_path / "origin.git"
    _git("init", "-q", "--bare", "-b", "main", str(bare), cwd=tmp_path)
    mine = _repo(tmp_path)
    _git("remote", "add", "origin", str(bare), cwd=mine)
    _git("push", "-q", "origin", "main", "main:b", cwd=mine)
    seen = _git("rev-parse", "HEAD", cwd=mine)
    other = tmp_path / "other"
    _git("clone", "-q", str(bare), str(other), cwd=tmp_path)
    _git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "pushed later", cwd=other)
    _git("push", "-q", "origin", "HEAD:b", cwd=other)
    assert delete_remote_branch(mine, "b", seen) is False
    assert _git("ls-remote", "--heads", str(bare), "b", cwd=tmp_path) != ""
    moved = _git("rev-parse", "HEAD", cwd=other)
    assert delete_remote_branch(mine, "b", moved) is True
    assert _git("ls-remote", "--heads", str(bare), "b", cwd=tmp_path) == ""


def test_processes_inside_sees_a_script_path_in_the_command_line(tmp_path):
    proc = tmp_path / "proc"
    (proc / "7").mkdir(parents=True)
    (proc / "7" / "cwd").symlink_to(tmp_path)
    (proc / "7" / "cmdline").write_bytes(b"python3\0/x/wt/scripts/run.py\0--ids\0")
    assert processes_inside(Path("/x/wt"), proc) is True
    assert processes_inside(Path("/x/w"), proc) is False
