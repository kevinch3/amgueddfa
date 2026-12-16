"""Self-hosted videos on the backup disk (docs/superpowers/specs/2026-12-16-videos-propios-design.md).

    propios/INDEX.tsv            id, file, festival, year (file relative to propios/)
    propios/<id>/<id>.mp4        the MP4 served from R2, plus .orig.<ext> (the original) and the
                                 transcription files the export and reconstruction read
                                 (.whisper.json, .whisper-es.json, .cy-techiaith.json)

The YouTube backup (INDEX.tsv, videos/) is never touched here; the monthly run skips these videos.
"""
from __future__ import annotations

import csv
import shutil
from pathlib import Path

INDEX_COLS = ["id", "file", "festival", "year"]


def _rows(p: Path) -> list[dict]:
    if not p.exists():
        return []
    with p.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def backup_stems(backup: Path) -> dict[str, Path]:
    """Every backed-up video's path without suffix, by id: YouTube ones (INDEX.tsv) and ours (propios/INDEX.tsv)."""
    out = {r["id"]: (backup / "videos" / r["file"]).with_suffix("") for r in _rows(backup / "INDEX.tsv") if r.get("file")}
    out.update({r["id"]: (backup / "propios" / r["file"]).with_suffix("")
                for r in _rows(backup / "propios" / "INDEX.tsv") if r.get("file")})
    return out


def add(backup: Path, vid: str, festival: str, year: int, files: dict[str, Path]) -> Path:
    """Copy `files` ({suffix: path}) to propios/<vid>/<vid><suffix> and list the video; returns its stem."""
    folder = backup / "propios" / vid
    folder.mkdir(parents=True, exist_ok=True)
    for suffix, src in files.items():
        shutil.copyfile(src, folder / f"{vid}{suffix}")
    index = backup / "propios" / "INDEX.tsv"
    rows = [r for r in _rows(index) if r["id"] != vid]
    rows.append({"id": vid, "file": f"{vid}/{vid}.mp4", "festival": festival, "year": str(year)})
    rows.sort(key=lambda r: (r["festival"], r["year"], r["id"]))
    tmp = index.with_suffix(".tsv.tmp")
    with tmp.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, INDEX_COLS, delimiter="\t", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    tmp.replace(index)
    return folder / vid
