"""List, and with --borrar remove, the git worktrees and local branches whose work is merged.

Design: docs/superpowers/specs/2026-12-11-mapa-y-limpieza-design.md (§5a). A worktree is
removable only when all six hold:
  1. its branch has a merged PR (gh);
  2. the branch head is one of that branch's merged PR heads (nothing committed after);
  3. `git status --porcelain` is empty;
  4. no running process has its working folder inside it;
  5. nothing in it (outside node_modules) changed in the last 24 hours;
  6. it holds no ignored file worth keeping (only build output, caches, installs and
     symlinks may go: a real media/, .restricted/, .env or .superpowers/ blocks removal).
Local branches with no worktree need 1 and 2. The main checkout is never touched.

  python3 -m scripts.limpiar_worktrees                     # list only
  python3 -m scripts.limpiar_worktrees --borrar            # remove worktrees + local branches
  python3 -m scripts.limpiar_worktrees --remotas           # also list merged remote branches
  python3 -m scripts.limpiar_worktrees --borrar --remotas  # ...and delete them (ask first)

After the first approved run, sessions may run --borrar without asking; --remotas deletes
on GitHub and needs the maintainer's OK each time (docs/decisiones.md).
"""
import argparse
import json
import os
import subprocess
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

DISPOSABLE = {"dist", ".astro", "__pycache__", ".pytest_cache", "node_modules", ".venv"}
DISPOSABLE_PATHS = {
    "supabase/.temp", "supabase/.branches",  # Supabase CLI state, rewritten on demand
    "public/tts",  # voice library, copied from node_modules by scripts/copy_tts_assets.mjs
}
DAY = 86400


@dataclass(frozen=True)
class Worktree:
    path: Path
    head: str
    branch: str | None
    prunable: bool = False


@dataclass(frozen=True)
class Probe:
    dirty: int
    in_use: bool
    recent: bool
    kept: list[str] = field(default_factory=list)


def parse_worktrees(porcelain: str) -> list[Worktree]:
    """Read `git worktree list --porcelain`."""
    out = []
    for block in porcelain.strip().split("\n\n"):
        info = {"branch": None, "prunable": False, "head": ""}
        for line in block.splitlines():
            key, _, value = line.partition(" ")
            if key == "worktree":
                info["path"] = Path(value)
            elif key == "HEAD":
                info["head"] = value
            elif key == "branch":
                info["branch"] = value.removeprefix("refs/heads/")
            elif key == "prunable":
                info["prunable"] = True
        if "path" in info:
            out.append(Worktree(info["path"], info["head"], info["branch"], info["prunable"]))
    return out


def fetch_prs(run=subprocess.run) -> list[dict]:
    """Every PR's branch, head and state; stops the script when gh fails."""
    cmd = ["gh", "pr", "list", "--state", "all", "--limit", "2000",
           "--json", "headRefName,headRefOid,state"]
    try:
        res = run(cmd, check=True, capture_output=True, text=True)
    except (subprocess.CalledProcessError, OSError) as e:
        print(f"gh failed, nothing was touched: {e}", file=sys.stderr)
        raise SystemExit(1)
    return json.loads(res.stdout)


def merged_heads(prs: list[dict]) -> dict[str, set[str]]:
    heads: dict[str, set[str]] = {}
    for pr in prs:
        if pr["state"] == "MERGED":
            heads.setdefault(pr["headRefName"], set()).add(pr["headRefOid"])
    return heads


def open_branches(prs: list[dict]) -> set[str]:
    return {pr["headRefName"] for pr in prs if pr["state"] == "OPEN"}


def keepers(status_ignored: str, root: Path) -> list[str]:
    """Ignored entries (`!! path` lines of `git status --ignored --porcelain`) worth keeping."""
    kept = []
    for line in status_ignored.splitlines():
        if not line.startswith("!! "):
            continue
        entry = line[3:]
        rel = entry.rstrip("/")
        if (root / rel).is_symlink() or Path(rel).name in DISPOSABLE or rel in DISPOSABLE_PATHS:
            continue
        kept.append(entry)
    return kept


def changed_since(root: Path, since: float) -> bool:
    """True when the folder, or anything below it outside node_modules, changed after `since`."""
    for here, dirs, files in os.walk(root, followlinks=False):
        dirs[:] = [d for d in dirs if d != "node_modules"]
        for name in [None, *dirs, *files]:
            p = Path(here) if name is None else Path(here) / name
            try:
                if p.lstat().st_mtime > since:
                    return True
            except OSError:
                continue
    return False


def _inside(path: Path, root: Path) -> bool:
    return path == root or root in path.parents


def processes_inside(root: Path, proc: Path = Path("/proc")) -> bool:
    """True when a running process works inside the worktree, or was started with a path
    inside it (`python3 <worktree>/scripts/x.py` run from elsewhere)."""
    root = Path(os.path.abspath(root))
    for entry in proc.iterdir():
        if entry.name == "self":
            continue
        try:
            if _inside(Path(os.readlink(entry / "cwd")), root):
                return True
        except OSError:
            pass
        try:
            args = (entry / "cmdline").read_bytes().split(b"\0")
        except OSError:
            continue
        for arg in args:
            if arg.startswith(b"/") and _inside(Path(os.fsdecode(arg)), root):
                return True
    return False


def _pr_reason(branch: str, head: str, merged: dict[str, set[str]], opened: set[str]) -> str | None:
    if branch not in merged:
        return "no merged PR"
    if branch in opened:
        return "open PR"
    if head not in merged[branch]:
        return "commits after merge"
    return None


def verdict(wt: Worktree, merged: dict[str, set[str]], opened: set[str], probe: Probe) -> str | None:
    """None when the worktree may be removed, else every reason it stays."""
    if wt.prunable:
        return "folder missing"
    if wt.branch is None:
        return "detached HEAD"
    reasons = []
    pr = _pr_reason(wt.branch, wt.head, merged, opened)
    if pr:
        reasons.append(pr)
    if probe.dirty:
        reasons.append(f"uncommitted changes ({probe.dirty})")
    if probe.in_use:
        reasons.append("in use")
    if probe.recent:
        reasons.append("changed in the last 24 h")
    if probe.kept:
        reasons.append("keeps: " + ", ".join(probe.kept))
    return "; ".join(reasons) or None


def branch_verdict(branch: str, head: str, merged: dict[str, set[str]], opened: set[str]) -> str | None:
    if branch == "main":
        return "main"
    return _pr_reason(branch, head, merged, opened)


def review(worktrees: list[Worktree], merged: dict[str, set[str]], opened: set[str],
           probe: Callable[[Worktree], Probe]) -> list[tuple[Worktree, str | None]]:
    """A verdict for every worktree but the first (the main checkout)."""
    empty = Probe(0, False, False, [])
    return [(wt, verdict(wt, merged, opened, empty if wt.prunable else probe(wt)))
            for wt in worktrees[1:]]


def _git(*args: str, cwd: Path | None = None, check: bool = True) -> str:
    res = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if check and res.returncode != 0:
        print(f"git {' '.join(args)} failed, nothing was touched:\n{res.stderr}", file=sys.stderr)
        raise SystemExit(1)
    return res.stdout


def probe_worktree(wt: Worktree, since: float) -> Probe:
    status = _git("-C", str(wt.path), "status", "--porcelain")
    ignored = _git("-C", str(wt.path), "status", "--ignored", "--porcelain")
    return Probe(dirty=len(status.splitlines()),
                 in_use=processes_inside(wt.path),
                 recent=changed_since(wt.path, since),
                 kept=keepers(ignored, wt.path))


def _branches(ref_prefix: str) -> list[tuple[str, str]]:
    out = _git("for-each-ref", "--format=%(refname:short) %(objectname)", ref_prefix)
    return [tuple(line.split(" ", 1)) for line in out.splitlines() if line]


def _act(cmd: list[str]) -> bool:
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"  failed: {' '.join(cmd)}: {res.stderr.strip()}")
        return False
    return True


def delete_branch(repo: Path, branch: str, head: str) -> bool:
    """Delete a local branch only if it still points at `head` (the commit that was checked)."""
    return _act(["git", "-C", str(repo), "update-ref", "-d", f"refs/heads/{branch}", head])


def delete_remote_branch(repo: Path, branch: str, head: str) -> bool:
    """Delete a branch on origin only if origin still has it at `head`, not a later push."""
    return _act(["git", "-C", str(repo), "push", f"--force-with-lease=refs/heads/{branch}:{head}",
                 "origin", "--delete", branch])


def remove_worktree(repo: Path, wt: Worktree, merged: dict[str, set[str]], opened: set[str], since: float) -> bool:
    """Check the worktree again right before removing it (a session may have worked there
    since the listing), then remove it and its branch."""
    current = _git("-C", str(wt.path), "rev-parse", "HEAD", check=False).strip()
    if current != wt.head:
        print(f"  skipped {wt.path.name}: HEAD moved since the check")
        return False
    reason = verdict(wt, merged, opened, probe_worktree(wt, since))
    if reason:
        print(f"  skipped {wt.path.name}: {reason}")
        return False
    if not _act(["git", "-C", str(repo), "worktree", "remove", str(wt.path)]):
        return False
    return delete_branch(repo, wt.branch, wt.head)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--borrar", action="store_true", help="remove what passes every test")
    ap.add_argument("--remotas", action="store_true", help="include merged remote branches")
    args = ap.parse_args(argv)

    common = Path(_git("rev-parse", "--path-format=absolute", "--git-common-dir").strip())
    worktrees = parse_worktrees(_git("-C", str(common.parent), "worktree", "list", "--porcelain"))
    prs = fetch_prs()
    merged, opened = merged_heads(prs), open_branches(prs)
    since = time.time() - DAY
    rows = review(worktrees, merged, opened, lambda wt: probe_worktree(wt, since))

    with_worktree = {wt.branch for wt in worktrees if wt.branch}
    local = [(b, h, branch_verdict(b, h, merged, opened))
             for b, h in _branches("refs/heads") if b not in with_worktree]
    remote = []
    if args.remotas:
        for ref, h in _branches("refs/remotes/origin"):
            b = ref.removeprefix("origin/")
            if b in ("HEAD", "main", "origin"):
                continue
            remote.append((b, h, branch_verdict(b, h, merged, opened)))

    print("worktrees")
    for wt, reason in sorted(rows, key=lambda r: (r[1] is not None, str(r[0].path))):
        print(f"  {'REMOVE' if reason is None else 'KEEP  '}  {wt.path.name}  {wt.branch or '-'}  {reason or ''}".rstrip())
    print("local branches without a worktree")
    for b, _, reason in sorted(local, key=lambda r: (r[2] is not None, r[0])):
        print(f"  {'REMOVE' if reason is None else 'KEEP  '}  {b}  {reason or ''}".rstrip())
    if args.remotas:
        print("remote branches")
        for b, _, reason in sorted(remote, key=lambda r: (r[2] is not None, r[0])):
            print(f"  {'REMOVE' if reason is None else 'KEEP  '}  origin/{b}  {reason or ''}".rstrip())
    n_wt = sum(r is None for _, r in rows)
    n_lb = sum(r is None for *_, r in local)
    n_rb = sum(r is None for *_, r in remote)
    print(f"removable: {n_wt} worktrees, {n_lb} local branches" + (f", {n_rb} remote branches" if args.remotas else ""))

    if not args.borrar:
        return 0
    repo = common.parent
    for wt, reason in rows:
        if reason is None:
            remove_worktree(repo, wt, merged, opened, since)
    _act(["git", "-C", str(repo), "worktree", "prune"])
    for b, h, reason in local:
        if reason is None:
            delete_branch(repo, b, h)
    for b, h, reason in remote:
        if reason is None:
            delete_remote_branch(repo, b, h)
    return 0


if __name__ == "__main__":
    sys.exit(main())
