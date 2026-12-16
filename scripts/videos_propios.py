"""Publish self-hosted videos (docs/superpowers/specs/2026-12-16-videos-propios-design.md).

    python3 -m scripts.videos_propios run --whisper DIR [--ids ID ...] [--no-upload]

For each row of the private registry (../VIDEOS_PROPIOS.tsv): check its id is the original's hash, convert the
original to MP4 and take a poster frame, upload both to R2 under video/<id>/ (never deletes there), check the
public URLs answer 200, and file the original, the MP4 and its transcriptions on the backup disk under
propios/<id>/ (scripts/backup/propios.py). Transcriptions come from trawsgrifio's JSON in DIR/out-es/ and
DIR/out-cy/, named after the original's file name (MOV01266.json).
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import shlex
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

from scripts.backup.propios import add

REPO = Path(__file__).resolve().parent.parent
REMOTE = "r2:amgueddfa-media/video"  # outside media/, which build_catalog mirrors (and deletes in)
PUBLIC = "https://media.amgueddfa.org/video"
CACHE = "Cache-Control: public, max-age=86400"
ENV = Path.home() / ".config" / "amgueddfa-backup.env"


def video_id(path: Path) -> str:
    """The first 12 hex digits of the file's SHA-256 (like catalog item ids)."""
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:12]


def transcode_cmd(src: Path, dst: Path) -> list[str]:
    return ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-c:v", "libx264", "-profile:v", "main", "-preset", "slow",
            "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(dst)]


def poster_cmd(src: Path, dst: Path, at: float) -> list[str]:
    return ["ffmpeg", "-v", "error", "-y", "-ss", f"{at:.1f}", "-i", str(src), "-frames:v", "1", "-q:v", "80", str(dst)]


def whisper_files(es: dict, cy: dict) -> dict[str, dict]:
    """trawsgrifio's Spanish and Welsh JSON as the files the export and reconstruction read."""
    segs = [g for g in es.get("segments", []) if (g.get("text") or "").strip()]
    return {
        ".whisper.json": {"language": "es", "segments": [[g["s"], g["e"], g["text"]] for g in segs]},
        ".whisper-es.json": {"segments": [{"s": g["s"], "e": g["e"], "text": g["text"]} for g in segs]},
        ".cy-techiaith.json": cy,  # read as written: segments with s, e, text and lp (the model's log-probability)
    }


TEXT_SUFFIXES = (".whisper.json", ".whisper-es.json", ".cy-techiaith.json")


def no_text(row: dict) -> bool:
    """Registry column `transcripcion` = no: Whisper's text for the clip is invented (choral singing heard as words),
    so no transcription is kept for it and none is published."""
    return (row.get("transcripcion") or "").strip().lower() == "no"


def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out or 0)


def check_request(url: str) -> urllib.request.Request:
    """One byte of the file (206), under a named user agent: Cloudflare refuses Python's default one (403)."""
    return urllib.request.Request(url, headers={"Range": "bytes=0-0", "User-Agent": "amgueddfa-check/1"})


def upload(vid: str, files: list[Path]) -> None:
    """Copy each file to R2 under video/<vid>/ and stop unless its public URL answers 200."""
    for f in files:
        subprocess.run(["rclone", "copyto", str(f), f"{REMOTE}/{vid}/{f.name}", "--header-upload", CACHE], check=True)
        url = f"{PUBLIC}/{vid}/{f.name}?x={random.randrange(10**9)}"  # Cloudflare may hold an earlier 404
        with urllib.request.urlopen(check_request(url)) as r:
            if r.status not in (200, 206):
                sys.exit(f"{url}: HTTP {r.status}")
        print(f"ok {PUBLIC}/{vid}/{f.name}")


def backup_root() -> Path:
    for line in ENV.read_text(encoding="utf-8").splitlines() if ENV.exists() else []:
        if line.startswith("AMG_BACKUP_ROOT="):
            return Path(shlex.split(line.split("=", 1)[1])[0])
    sys.exit(f"{ENV}: no AMG_BACKUP_ROOT")


def run(registry: Path, archive: Path, whisper: Path, backup: Path, ids: set[str], no_upload: bool) -> int:
    if not backup.is_dir():
        sys.exit(f"{backup}: not found (backup disk not mounted?)")
    with registry.open(newline="", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f, delimiter="\t") if not ids or r["id"] in ids]
    for r in rows:
        orig = archive / r["file"]
        if video_id(orig) != r["id"]:
            sys.exit(f"{r['id']}: is not the hash of {r['file']} ({video_id(orig)})")
    for r in rows:
        vid, orig = r["id"], archive / r["file"]
        with tempfile.TemporaryDirectory() as tmp:
            mp4, poster = Path(tmp) / "video.mp4", Path(tmp) / "poster.webp"
            subprocess.run(transcode_cmd(orig, mp4), check=True)
            subprocess.run(poster_cmd(mp4, poster, duration(mp4) * 0.1), check=True)
            if not no_upload:
                upload(vid, [mp4, poster])
            read = lambda lang: json.loads((whisper / f"out-{lang}" / f"{orig.stem}.json").read_text(encoding="utf-8"))
            files = {".mp4": mp4, f".orig{orig.suffix}": orig, ".poster.webp": poster}
            texts = {} if no_text(r) else whisper_files(read("es"), read("cy"))
            for suffix, data in texts.items():
                p = Path(tmp) / f"t{suffix}"
                p.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
                files[suffix] = p
            stem = add(backup, vid, r["festival"], int(r["year"]), files)
            if no_text(r):  # an earlier run's text files would still feed the export and the reconstruction
                for suffix in TEXT_SUFFIXES:
                    stem.with_name(stem.name + suffix).unlink(missing_ok=True)
        print(f"{vid} {r['title']} → {stem}")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("run")
    p.add_argument("--registry", default=str(REPO.parent / "VIDEOS_PROPIOS.tsv"))
    p.add_argument("--archive", default=str(REPO.parent))
    p.add_argument("--whisper", required=True, help="folder with out-es/ and out-cy/ (trawsgrifio JSON)")
    p.add_argument("--backup", help="backup root (default: AMG_BACKUP_ROOT)")
    p.add_argument("--ids", nargs="*", default=[])
    p.add_argument("--no-upload", action="store_true")
    a = ap.parse_args(argv)
    backup = Path(a.backup) if a.backup else backup_root()
    return run(Path(a.registry), Path(a.archive), Path(a.whisper), backup, set(a.ids), a.no_upload)


if __name__ == "__main__":
    sys.exit(main())
