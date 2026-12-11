"""File a lender's paper copy of a press issue: cleaned page images in, an issue folder out.

  python3 -m scripts.prensa.recibir --coleccion y-drafod --fecha 1921-03-11 \\
      --prestador "Familia Morgan" p1.jpg p2.jpg p3.jpg p4.jpg

What it does depends on what the collection already holds for that day:

- nothing: a new issue (`<carpeta>/<YYYY>/<fecha>_<lender>/` with the pages as p01.jpg… and
  a `numero.json` naming the lender in `prestador`). The catalog credits it «Aporte de …».
- the same issue from another source (a library's scan): the pages are kept beside it as a
  second copy (`<issue folder>/copias/<lender>/`) and named in its `numero.json` under
  `copias`. The site shows the first copy; the second is held for comparison and for pages
  the first lacks (docs/reglas.md, «A press collection»).
- `--suplemento`: it is another issue of the same day (a supplement), filed as `<fecha>-2`.

The images must already be cleaned (skill `paper-photos`); the originals are not kept.
Nothing is public by this: a new title is `privado` until the maintainer opens it.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import unicodedata
from datetime import date
from pathlib import Path

from scripts.colecciones import COLECCIONES
from scripts.prensa.numero import load, partes

REPO = Path(__file__).resolve().parent.parent.parent
IMAGES = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"}


def slug(name: str) -> str:
    s = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "prestador"


def existing(root: Path, fecha: str) -> dict[str, Path]:
    """numero → folder of the issues the collection holds for one day."""
    out = {}
    for f in sorted(root.glob(f"{fecha[:4]}/*/numero.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        if d.get("fecha") == fecha:
            out[d["numero"]] = f.parent
    return out


def _titulo(root: Path, coleccion: str) -> str:
    """The title as the collection's issues already carry it; its id until it has one."""
    first = next(iter(sorted(root.glob("[12][0-9][0-9][0-9]/*/numero.json"))), None)
    return json.loads(first.read_text(encoding="utf-8"))["titulo"] if first else coleccion


def recibir(archive: Path, coleccion: str, fecha: str, prestador: str, paginas: list[Path], *, titulo: str | None = None,
            suplemento: bool = False, derechos: str = "", hoy: str | None = None, dry_run: bool = False) -> dict:
    """File the pages; returns what was done: {"accion": "nuevo" | "copia" | "suplemento", "carpeta", "numero"}."""
    col = next((c for c in COLECCIONES if c["id"] == coleccion and c["forma"] == "numeros"), None)
    if col is None:
        raise ValueError(f"{coleccion} is not a press collection (add it to src/data/colecciones.json first)")
    parcial = bool(col.get("fecha_parcial"))
    partes(fecha, parcial)  # a real date (00 for an unknown month or day where the collection allows it)
    porcab = bool(col.get("cabecera_por_numero"))
    if porcab and not (titulo or "").strip():
        raise ValueError(f"{coleccion} holds many papers: name this one (--titulo)")
    if not prestador.strip():
        raise ValueError("who lent it? (--prestador)")
    if not paginas:
        raise ValueError("no page images")
    for p in paginas:
        if p.suffix.lower() not in IMAGES or not p.is_file():
            raise ValueError(f"not a page image: {p}")
    hoy = hoy or date.today().isoformat()
    root = archive / col["carpeta"]
    dia = existing(root, fecha)
    # In a many-paper collection, the same day of another paper is another entry, not a second copy.
    held = {n: f for n, f in dia.items() if not porcab or load(f)["titulo"] == titulo.strip()}
    files = [f"p{k:02d}{p.suffix.lower()}" for k, p in enumerate(paginas, 1)]
    who = slug(prestador)

    if held and not suplemento:
        # The same issue from another source: a second copy beside the first.
        numero = fecha if fecha in held else sorted(held)[0]
        folder = held[numero]
        meta = load(folder)
        if any(slug(c["prestador"]) == who for c in meta.get("copias", [])) or slug(meta.get("prestador") or "") == who:
            raise ValueError(f"{numero} already has a copy from {prestador}")
        dest = folder / "copias" / who
        done = {"accion": "copia", "carpeta": dest, "numero": numero}
        if not dry_run:
            dest.mkdir(parents=True)
            for src, name in zip(paginas, files):
                shutil.copy2(src, dest / name)
            meta.setdefault("copias", []).append({"prestador": prestador.strip(), "obtenido": hoy, "carpeta": f"copias/{who}", "paginas": files})
            (folder / "numero.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return done

    nth = 1 + max((partes(n, parcial)[3] for n in dia), default=0)
    if nth > 9:
        raise ValueError(f"{fecha}: too many issues of one day")
    numero = fecha if nth == 1 else f"{fecha}-{nth}"
    folder = root / fecha[:4] / f"{numero}_{who}"
    done = {"accion": "suplemento" if nth > 1 else "nuevo", "carpeta": folder, "numero": numero}
    if not dry_run:
        folder.mkdir(parents=True)
        for src, name in zip(paginas, files):
            shutil.copy2(src, folder / name)
        meta = {"coleccion": coleccion, "fecha": fecha, "numero": numero, "titulo": (titulo or "").strip() or _titulo(root, coleccion),
                "fuente_url": None, "obtenido": hoy, "derechos": derechos, "prestador": prestador.strip(),
                "paginas": [{"archivo": f, "id": None} for f in files]}
        (folder / "numero.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        load(folder)  # as the catalog will read it
    return done


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--archive", default=str(REPO.parent))
    ap.add_argument("--coleccion", required=True)
    ap.add_argument("--fecha", required=True, help="the printed date of the issue, YYYY-MM-DD (00 for an unknown month or day, where the collection allows it)")
    ap.add_argument("--prestador", required=True, help="who lent the paper copy, as they are to be credited")
    ap.add_argument("--titulo", help="the title as printed (default: the collection's; required in a many-paper collection)")
    ap.add_argument("--derechos", default="")
    ap.add_argument("--suplemento", action="store_true", help="another issue of the same day, not a second copy")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("paginas", nargs="+", help="cleaned page images, in page order")
    a = ap.parse_args(argv)
    try:
        d = recibir(Path(a.archive), a.coleccion, a.fecha, a.prestador, [Path(p) for p in a.paginas], titulo=a.titulo,
                    suplemento=a.suplemento, derechos=a.derechos, dry_run=a.dry_run)
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    print(f"{'would file' if a.dry_run else 'filed'}: {d['accion']} · {d['numero']} · {d['carpeta']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
