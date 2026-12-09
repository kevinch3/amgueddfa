#!/usr/bin/env python3
"""Import a newspaper run preserved from the National Library of Wales into the press collection.

Reads the private store built on 2026-11-19 (`<archive>/.prensa/Y_Drafod/`: one folder
per issue with its page images and `articles.json`, the Library's OCR per article) and
writes, per issue:

  - `numero.json` beside the page images (scripts/prensa/numero.py), which the catalog
    builder reads to make one record per issue;
  - the issue's text file under `--out` (src/data/prensa/<coleccion>/<YYYY>/<numero>.md),
    every article as `estado: ocr`. An existing text file is never overwritten: the
    transcription run owns it from then on (pass --force to rebuild from the OCR).

  python3 -m scripts.prensa.importar [--archive ..] [--out src/data/prensa] [--dry-run]
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO))

from scripts.colecciones import COLECCIONES  # noqa: E402
from scripts.prensa.numero import Articulo, to_markdown  # noqa: E402

COLECCION = "y-drafod"
TITULO = "Y Drafod"
OBTENIDO = "2026-11-19"
VIEW = "https://newspapers.library.wales/view"
DERECHOS = "Llyfrgell Genedlaethol Cymru, Papurau Newydd Cymru · statws hawlfraint: anhysbys (yn ôl y Llyfrgell)"
# The Library's article categories → ours.
TIPOS = {"News": "noticia", "Advertising": "aviso", "Detailed Lists, Results and Guides": "lista", "Family Notices": "familia"}


def strip_lead(text: str, cat: str, title: str) -> str:
    """The Library's OCR text starts with the category and the headline: keep only the body."""
    t = text.strip()
    if cat and t.startswith(cat):
        t = t[len(cat):].lstrip()
    # The headline is repeated with small OCR differences ("-I ADOLYGIAD. I" / "I ADOLYGIAD."): compare letters only.
    letters = lambda s: re.sub(r"[^0-9A-Za-zÀ-ÿ]", "", s).lower()  # noqa: E731
    want = letters(title)
    if want:
        seen = ""
        for m in re.finditer(r"\S+\s*", t):
            seen += letters(m.group())
            if seen == want:
                return t[m.end():].lstrip()
            if not want.startswith(seen):
                break
    return t


def article_number(art: str) -> int:
    return int(re.sub(r"\D", "", art))


def issues(store: Path):
    """Every issue folder, oldest first, with its address: the date, "-2" for a second issue of the day."""
    seen: dict[str, int] = defaultdict(int)
    for folder in sorted(p for p in store.glob("[12][0-9][0-9][0-9]/*") if (p / "articles.json").is_file()):
        fecha = folder.name.split("_")[0]
        seen[fecha] += 1
        yield folder, fecha, fecha if seen[fecha] == 1 else f"{fecha}-{seen[fecha]}"


def build(folder: Path, fecha: str, numero: str) -> tuple[dict, list[Articulo]]:
    data = json.loads((folder / "articles.json").read_text(encoding="utf-8"))
    files = {re.match(r"p\d+_(\d+)\.jpg$", f.name)[1]: f.name for f in folder.glob("p[0-9]*_*.jpg")}
    paginas = [{"archivo": files[pg["id"]], "id": pg["id"]} for pg in data["pages"]]
    meta = {
        "coleccion": COLECCION, "fecha": fecha, "numero": numero, "titulo": TITULO,
        "fuente_url": f"{VIEW}/{data['id']}", "obtenido": OBTENIDO, "derechos": DERECHOS,
        "prestador": None, "paginas": paginas,
    }
    arts: list[Articulo] = []
    used: set[int] = set()
    for p, pg in enumerate(data["pages"], 1):
        for a in sorted(pg["arts"], key=lambda x: article_number(x["art"])):  # the source lists them out of order
            n = article_number(a["art"])
            if n in used:  # numbered per page in this issue: keep anchors unique
                n = p * 100 + n
            used.add(n)
            arts.append(Articulo(
                n=n, titulo=a.get("title") or "", texto=strip_lead(a.get("text") or "", a.get("cat") or "", a.get("title") or ""),
                p=p, tipo=TIPOS.get(a.get("cat") or "", "noticia"), estado="ocr", lang="cy",
                fuente=f"{VIEW}/{data['id']}/{pg['id']}/{article_number(a['art'])}/",
            ))
    return meta, arts


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", default=str(REPO.parent))
    ap.add_argument("--out", default=str(REPO / "src" / "data" / "prensa"))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="rebuild text files from the OCR, losing transcriptions")
    a = ap.parse_args(argv)
    col = next(c for c in COLECCIONES if c["id"] == COLECCION)
    store, out = Path(a.archive) / col["carpeta"], Path(a.out)
    n_issues = n_arts = n_text = 0
    for folder, fecha, numero in issues(store):
        meta, arts = build(folder, fecha, numero)
        n_issues += 1
        n_arts += len(arts)
        dest = out / COLECCION / fecha[:4] / f"{numero}.md"
        if a.dry_run:
            continue
        (folder / "numero.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        if a.force or not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(to_markdown(meta, arts), encoding="utf-8")
            n_text += 1
    print(f"{n_issues} issues, {n_arts} articles; {n_text} text files written" + (" (dry run)" if a.dry_run else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
