"""A dated issue of a press collection (forma "numeros"), as the archive files it.

Each issue is a folder `<carpeta>/<YYYY>/<anything>/` holding its page images and a
`numero.json`:

  {"coleccion": "y-drafod", "fecha": "1913-11-28", "numero": "1913-11-28",
   "titulo": "Y Drafod", "fuente_url": "https://…", "obtenido": "2026-11-19",
   "derechos": "…", "prestador": null,
   "paginas": [{"archivo": "p01_4021960.jpg", "id": "4021960"}, …]}

`numero` is the issue's address under its collection (/prensa/y-drafod/1913-11-28/):
its date, with "-2" for a second issue of the same day (a supplement). `prestador`
names who lent a paper copy (docs/reglas.md: the lender is credited), null for a
library's scan.

The text of an issue is one Markdown file, src/data/prensa/<coleccion>/<YYYY>/<numero>.md:
front matter, then one section per article:

  ## Headline as printed {#a7}
  @ p=2 tipo=noticia estado=ocr lang=cy fuente=https://… ediciones=chubut/1913

  The article's text.

`estado` is `ocr` (machine text, unreviewed), `transcrito` (re-read from the page
image) or `revisado` (checked by a person).
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

ESTADOS = ("ocr", "transcrito", "revisado")
TIPOS_ARTICULO = ("noticia", "aviso", "lista", "familia")
NUMERO = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:-([2-9]))?$")


@dataclass
class Articulo:
    n: int  # the anchor: #a<n>, unique within the issue
    titulo: str
    texto: str
    p: int = 1  # page of the issue it starts on
    tipo: str = "noticia"
    estado: str = "ocr"
    lang: str = "cy"
    fuente: str = ""
    ediciones: list[str] = field(default_factory=list)  # "chubut/1913"


def issue_id(coleccion: str, numero: str) -> str:
    """An issue's catalog id: from its collection and address, not from a file. A page of it may
    also be filed as a document of its own (an Eisteddfod article under its edition), and a
    document's id is its file's hash; the two must not meet."""
    return hashlib.sha256(f"prensa:{coleccion}:{numero}".encode()).hexdigest()[:12]


def parse_numero(numero: str) -> tuple[date, int]:
    """("1913-11-28-2") → (date, 2): the day and which issue of that day it is."""
    m = NUMERO.match(numero)
    if not m:
        raise ValueError(f"not an issue address: {numero!r}")
    return date(int(m[1]), int(m[2]), int(m[3])), int(m[4] or 1)


def load(folder: Path) -> dict:
    """An issue's numero.json, checked: a wrong one must fail the catalog build, not reach a page."""
    d = json.loads((folder / "numero.json").read_text(encoding="utf-8"))
    for k in ("coleccion", "fecha", "numero", "titulo", "paginas"):
        if not d.get(k):
            raise ValueError(f"{folder}/numero.json: missing {k}")
    day, _ = parse_numero(d["numero"])
    if day.isoformat() != d["fecha"]:
        raise ValueError(f"{folder}/numero.json: numero {d['numero']} is not of {d['fecha']}")
    for p in d["paginas"]:
        if not (folder / p["archivo"]).is_file():
            raise ValueError(f"{folder}/numero.json: page file missing: {p['archivo']}")
    return d


def _clean(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def to_markdown(meta: dict, articulos: list[Articulo]) -> str:
    """The issue's text file. One line per paragraph; headings and the `@` line are ours."""
    head = ["---", f"coleccion: {meta['coleccion']}", f"fecha: {meta['fecha']}", f"numero: {meta['numero']}",
            f"titulo: {meta['titulo']}", f"paginas: {len(meta['paginas'])}"]
    if meta.get("fuente_url"):
        head.append(f"fuente: {meta['fuente_url']}")
    if meta.get("prestador"):
        head.append(f"prestador: {meta['prestador']}")
    out = ["\n".join(head + ["---"])]
    for a in articulos:
        if a.estado not in ESTADOS or a.tipo not in TIPOS_ARTICULO:
            raise ValueError(f"{meta['numero']} a{a.n}: unknown estado or tipo ({a.estado}, {a.tipo})")
        titulo = _clean(a.titulo).replace("{", "(").replace("}", ")") or "[sin título]"
        at = [f"p={a.p}", f"tipo={a.tipo}", f"estado={a.estado}", f"lang={a.lang}"]
        if a.fuente:
            at.append(f"fuente={a.fuente}")
        if a.ediciones:
            at.append(f"ediciones={','.join(a.ediciones)}")
        # A text line may not look like a heading or a metadata line of ours.
        body = "\n\n".join(re.sub(r"^([#@])", r"\\\1", _clean(par)) for par in a.texto.split("\n\n") if _clean(par))
        out.append(f"## {titulo} {{#a{a.n}}}\n@ {' '.join(at)}\n\n{body}".rstrip())
    return "\n\n".join(out) + "\n"


HEADING = re.compile(r"^## (.*) \{#a(\d+)\}$")


def from_markdown(text: str) -> tuple[dict, list[Articulo]]:
    """Read an issue's text file back (the transcription run rewrites articles in place)."""
    if not text.startswith("---\n"):
        raise ValueError("no front matter")
    fm, _, rest = text[4:].partition("\n---\n")
    meta: dict = {}
    for ln in fm.splitlines():
        k, _, v = ln.partition(": ")
        meta[k] = int(v) if k == "paginas" else v
    arts: list[Articulo] = []
    cur: Articulo | None = None
    buf: list[str] = []

    def close() -> None:
        if cur is not None:
            cur.texto = "\n\n".join(re.sub(r"^\\([#@])", r"\1", p) for p in "\n".join(buf).strip().split("\n\n") if p.strip())
            arts.append(cur)

    for ln in rest.splitlines():
        m = HEADING.match(ln)
        if m:
            close()
            cur, buf = Articulo(n=int(m[2]), titulo=m[1], texto=""), []
        elif cur is not None and ln.startswith("@ ") and not buf:
            for kv in ln[2:].split():
                k, _, v = kv.partition("=")
                if k == "p":
                    cur.p = int(v)
                elif k == "ediciones":
                    cur.ediciones = v.split(",")
                elif k in ("tipo", "estado", "lang", "fuente"):
                    setattr(cur, k, v)
        elif cur is not None:
            buf.append(ln)
    close()
    return meta, arts
