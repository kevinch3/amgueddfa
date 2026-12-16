"""Export the archive's VIDEOS.tsv (YouTube links) to src/data/videos.json for the site.

Self-hosted videos (on R2, docs/superpowers/specs/2026-12-16-videos-propios-design.md) come from the private
VIDEOS_PROPIOS.tsv beside it, when it exists; their entries carry `src` and `derechos`.

  python3 -m scripts.export_videos            # reads ../VIDEOS.tsv

Only the eisteddfodau the site has pages for, and only videos with a year. Thumbnails
are not committed: the site loads them from YouTube's image server.
"""
import csv
import json
import re
import sys
from pathlib import Path

from scripts.colecciones import BY_FOLDER

REPO = Path(__file__).resolve().parent.parent
# Archive folder → collection id, from src/data/colecciones.json.
SLUGS = BY_FOLDER
# Upload date alone is a weak guess for the edition year; the others come from the video itself.
INFERRED = {"subida"}
# Trevelin's Infantil/Juvenil sessions: children, kept off the site until the privacy
# periods of issue #29 are decided. They stay in the archive (Eisteddfod_de_Trevelin).
# Same words as the harvest's Trevelin children pattern (harvest.py FESTIVALS), so any
# title it files there is held back; except the "Canción infantil" category of the main
# festival, public before.
_KID = r"(?<!canci[oó]n )(infantil|juvenil|ni[ñn]os)"
CHILDREN = re.compile(rf"{_KID}.{{0,25}}trevelin|trevelin.{{0,25}}{_KID}", re.I)


def held_back(row: dict) -> bool:
    return row["festival"] == "Eisteddfod_de_Trevelin" and bool(CHILDREN.search(row["title"]))


OWN_ID = re.compile(r"^[0-9a-f]{12}$")
KINDS = {"ceremonia", "sesion", "noticia", "actuacion"}


def own_videos(reg: Path) -> list[dict]:
    """The registry's rows as site entries. A bad row stops the export (it names the id)."""
    if not reg.exists():
        return []
    with open(reg, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    out = []
    for r in rows:
        vid = (r.get("id") or "").strip()
        slug = SLUGS.get(r.get("festival", ""))
        year = (r.get("year") or "").strip()
        if (not OWN_ID.match(vid) or not slug or not year.isdigit() or r.get("kind") not in KINDS
                or not (r.get("rights") or "").strip()):
            sys.exit(f"{reg.name}: bad row {vid or '(no id)'}: needs a 12-hex id, a known festival, a year, a kind and rights")
        out.append({
            "id": vid, "coleccion": slug, "fecha": {"year": int(year), "inferred": False, "undated": False},
            "kind": r["kind"], "title": r["title"], "channel": r["author"], "date": r.get("date") or "",
            "tipo": "video", "formato": "video",
            "src": {"tipo": "propio", "duracion": int(float(r.get("duration") or 0))}, "derechos": r["rights"],
        })
    return out


def export(tsv: Path, out: Path, propios: Path | None = None) -> int:
    with open(tsv, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    videos = []
    for r in rows:
        slug = SLUGS.get(r["festival"])
        if not slug or not r["year"] or held_back(r):
            continue
        d = r.get("upload_date") or ""
        videos.append({
            # The core record fields (docs/reglas.md, rule 2); `kind` is the video's own subtype.
            "id": r["video_id"], "coleccion": slug,
            "fecha": {"year": int(r["year"]), "inferred": r["year_source"] in INFERRED, "undated": False},
            "kind": r["kind"], "title": r["title"], "channel": r["channel"],
            "date": f"{d[:4]}-{d[4:6]}-{d[6:8]}" if len(d) == 8 else "",
            "tipo": "video", "formato": "video",
        })
    videos += own_videos(propios if propios is not None else tsv.parent / "VIDEOS_PROPIOS.tsv")
    videos.sort(key=lambda v: (v["coleccion"], v["fecha"]["year"], v["id"]))
    out.write_text(json.dumps({"videos": videos}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    return len(videos)


if __name__ == "__main__":
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO.parent / "VIDEOS.tsv"
    print(export(src, REPO / "src" / "data" / "videos.json"), "videos exported")
