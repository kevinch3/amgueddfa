#!/usr/bin/env python3
"""Write INDEX.md at the archive root: every file, by festival, year and category.

The archive's human-readable table of contents (the catalog and the site are the
machine-readable ones). Run it after filing new material:

    python3 scripts/build_index.py [--archive ..]

Rows in SOURCES.tsv say where each file came from; this only lists what is there.
"""
import argparse
import csv
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

FESTIVALS = {
    "Eisteddfod_del_Chubut": "Eisteddfod del Chubut (Trelew) — Asociación Eisteddfod del Chubut",
    "Eisteddfod_de_la_Juventud": "Eisteddfod de la Juventud (Gaiman)",
    "Eisteddfod_Mimosa": "Eisteddfod Mimosa Porth Madryn (Puerto Madryn)",
    "Eisteddfod_de_Trevelin": "Eisteddfod de Trevelin (Valle 16 de Octubre)",
    "Eisteddfod_de_Gaiman": "Eisteddfod de Gaiman",
    "Eisteddfod_de_Dolavon": "Eisteddfod de Dolavon",
}
CATEGORIES = {  # folder -> label, in display order
    "Programa": "Programa / Rhaglen",
    "Programa_del_dia": "Programa del día / Rhaglen y dydd",
    "Preliminares": "Preliminares",
    "Bases_y_avisos": "Bases, avisos e inscripciones",
    "Resultados": "Resultados / Canlyniadau",
    "Prensa": "Prensa",
    "Fotos": "Fotos",
    "Otros": "Otros",
}
DOC_EXT = {".pdf": "PDF", ".doc": "Word", ".docx": "Word", ".html": "web", ".htm": "web",
           ".xls": "planilla", ".xlsx": "planilla", ".csv": "planilla", ".txt": "texto"}
SKIP = {"Thumbs.db", ".DS_Store"}
MAX_LISTED = 6  # more images than this in one place are summarised with a folder link


def link(rel: str) -> str:
    return rel.replace(" ", "%20")


def describe(files: list[str], folder: str) -> str:
    docs = [f for f in files if Path(f).suffix.lower() in DOC_EXT]
    imgs = [f for f in files if f not in docs]
    parts = [f"[{Path(f).name}]({link(f)}) ({DOC_EXT[Path(f).suffix.lower()]})" for f in docs]
    if len(imgs) > MAX_LISTED:
        parts.append(f"{len(imgs)} imágenes en [{folder}/]({link(folder)}/)")
    else:
        parts += [f"[{Path(f).name}]({link(f)})" for f in imgs]
    return "; ".join(parts)


def collect(archive: Path):
    tree = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for fest in FESTIVALS:
        root = archive / fest
        if not root.is_dir():
            continue
        for f in sorted(root.rglob("*")):
            if not f.is_file() or f.name in SKIP or f.name.startswith("._"):
                continue
            rel = f.relative_to(archive).as_posix()
            bits = rel.split("/")
            year = bits[1]
            cat = bits[2] if len(bits) > 3 else "_"
            tree[fest][year][cat].append(rel)
    return tree


def year_key(y: str):
    return (0, int(y)) if y.isdigit() else (1, y)


def render(tree, sources: set[str]) -> str:
    out = ["# Programas del Eisteddfod — Chubut / Patagonia", "",
           "Programas (Programa/Rhaglen), programas del día (Rhaglen y dydd), anexos (preliminares, bases, "
           f"resultados), prensa y fotos. Generado por `amgueddfa/scripts/build_index.py` el {date.today().isoformat()}.",
           "",
           "Estructura: `<Festival>/<Año>/<Tipo>/archivo`; las fotos van en `Fotos/<original>/<Título>.jpg`. "
           "`_general` = sin año (reglamentos, notas); `_sin_fecha` = año no determinado.",
           "",
           "El origen de **cada** archivo (URL, fecha de descarga, notas, derechos) está en "
           "[`SOURCES.tsv`](SOURCES.tsv).",
           "",
           "Prefijos: `fb_` = imagen de una publicación de Facebook (el número final es el `fbid`); "
           "`web_` / `*_wayback_*` = página web archivada; `Tapa_programa_*` = foto de la tapa del programa impreso.",
           "", "", "## Resumen", "",
           "| Festival | Años con programa completo (PDF/Word) | Años con algún material | Archivos |",
           "|---|---|---|---|"]
    for fest, label in FESTIVALS.items():
        if fest not in tree:
            continue
        years = [y for y in tree[fest] if y.isdigit()]
        full = sorted(y for y in years if any(Path(f).suffix.lower() in (".pdf", ".doc", ".docx")
                                               for f in tree[fest][y].get("Programa", [])))
        n = sum(len(v) for y in tree[fest].values() for v in y.values())
        span = (f"{min(years)}–{max(years)} ({len(years)} años)" if len(years) > 1 else years[0]) if years else "—"
        out.append(f"| {label} | {', '.join(full) or '—'} | {span} | {n} |")
    missing = [f for fest in tree.values() for y in fest.values() for c in y.values() for f in c
               if f not in sources]
    if missing:
        out += ["", f"> {len(missing)} archivo(s) sin fila en SOURCES.tsv: "
                + ", ".join(f"`{m}`" for m in missing[:20])]
    for fest, label in FESTIVALS.items():
        if fest not in tree:
            continue
        out += ["", f"## {label}"]
        for year in sorted(tree[fest], key=year_key):
            out += ["", f"### {year}", ""]
            cats = tree[fest][year]
            order = [c for c in CATEGORIES if c in cats] + sorted(c for c in cats if c not in CATEGORIES)
            for cat in order:
                folder = f"{fest}/{year}" + ("" if cat == "_" else f"/{cat}")
                out.append(f"- **{CATEGORIES.get(cat, cat)}**: {describe(cats[cat], folder)}")
    out += ["", "", "## Fuentes consultadas", "",
            "Ver `amgueddfa/docs/research/` (notas de fuentes y huecos) y la columna `source_url` de SOURCES.tsv.",
            ""]
    return "\n".join(out)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive", default=str(REPO.parent))
    a = ap.parse_args(argv)
    archive = Path(a.archive).resolve()
    with open(archive / "SOURCES.tsv", encoding="utf-8") as fh:
        sources = {r["path"] for r in csv.DictReader(fh, delimiter="\t")}
    tree = collect(archive)
    (archive / "INDEX.md").write_text(render(tree, sources), encoding="utf-8")
    n = sum(len(v) for f in tree.values() for y in f.values() for v in y.values())
    print(f"INDEX.md: {n} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
