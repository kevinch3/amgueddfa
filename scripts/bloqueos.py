"""List every record that is not public, with the reason it is held back, as TSV.

Used by the revisar-bloqueos skill (.claude/skills/revisar-bloqueos/). Reads the built
src/data/catalog.json, data/restricted_extra.txt (the comment header above each id is its
reason), data/visibilidad.json and, for photos, the archive files themselves.

  python3 scripts/bloqueos.py > /tmp/bloqueos.tsv
  python3 scripts/bloqueos.py --no-hash   # skip the duplicate check (fast)

Columns: id, coleccion, año, edad (years since the event), tipo, origen (restricted_extra,
resultados, visibilidad.json or default), motivo (the header or motivo text), publico_desde,
copia_publica (for images: the nearest PUBLIC image by 16x16 average hash and its distance;
<= 12 means a public copy exists, so holding this one back is only best-of curation),
title, src_path.
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
IMG = (".jpg", ".jpeg", ".png", ".webp")


def extra_reasons(repo: Path) -> dict[str, str]:
    """Each id in restricted_extra.txt -> its section header (the comment block after a blank
    line) plus the sub-header right above it (a comment between ids, e.g. "# Chubut 2008")."""
    out, section, sub, in_section_head, last_was_id = {}, [], [], True, False
    for ln in (repo / "data" / "restricted_extra.txt").read_text().splitlines():
        s = ln.strip()
        if s.startswith("#"):
            text = s.lstrip("# ").strip()
            if in_section_head:
                section.append(text)
            else:
                if last_was_id:
                    sub = []
                sub.append(text)
            last_was_id = False
        elif s:
            in_section_head = False
            head = [] if section and section[0].startswith("One item id") else section  # file preamble
            out[s] = " / ".join(x for x in (" ".join(head), " ".join(sub)) if x) or " ".join(section)
            last_was_id = True
        else:
            section, sub, in_section_head, last_was_id = [], [], True, False
    return out


def ahash(path: Path):
    from PIL import Image
    im = Image.open(path).convert("L").resize((16, 16))
    px = list(im.tobytes())
    m = sum(px) / len(px)
    return [x > m for x in px]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", default=str(REPO.parent))
    ap.add_argument("--no-hash", action="store_true")
    a = ap.parse_args(argv)
    archive = Path(a.archive)
    cat = json.loads((REPO / "src" / "data" / "catalog.json").read_text())
    items = cat["items"] if isinstance(cat, dict) else cat
    extra = extra_reasons(REPO)
    vis = json.loads((REPO / "data" / "visibilidad.json").read_text())
    held = [i for i in items if i.get("visibilidad", "publico") != "publico"]

    hashes = {}
    if not a.no_hash:
        for i in items:
            if i["src_path"].lower().endswith(IMG):
                try:
                    hashes[i["id"]] = ahash(archive / i["src_path"])
                except Exception:
                    pass
    public_imgs = [(i["id"], hashes[i["id"]]) for i in items
                   if i.get("visibilidad", "publico") == "publico" and i["id"] in hashes]

    w = sys.stdout.write
    w("\t".join(["id", "coleccion", "año", "edad", "tipo", "origen", "motivo", "publico_desde",
                 "copia_publica", "title", "src_path"]) + "\n")
    this_year = date.today().year
    for i in sorted(held, key=lambda i: (i["coleccion"], str(i["fecha"].get("year") or ""))):
        year = i["fecha"].get("year")
        o = vis.get(i["id"], {})
        if i["id"] in extra:
            origen, motivo = "restricted_extra", extra[i["id"]]
        elif i["tipo"] == "resultados" and i.get("restricted"):
            origen, motivo = "resultados", "results lists are restricted by the scanner"
        elif o:
            origen, motivo = "visibilidad.json", o.get("motivo", "")
        else:
            origen, motivo = "default", "collection default"
        copia = ""
        if i["id"] in hashes and public_imgs:
            h = hashes[i["id"]]
            d, pid = min((sum(x != y for x, y in zip(h, ph)), pid) for pid, ph in public_imgs)
            copia = f"{pid} ({d})"
        w("\t".join(str(x).replace("\t", " ") for x in [
            i["id"], i["coleccion"], year or "", (this_year - year) if year else "", i["tipo"],
            origen, motivo, i.get("publico_desde") or o.get("publico_desde", ""), copia,
            i["title"], i["src_path"]]) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
