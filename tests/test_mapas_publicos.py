"""The public project map and decisions file stay short, current and free of private details
(design 2026-12-11, anti-goals)."""
import re
from pathlib import Path

import pytest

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
