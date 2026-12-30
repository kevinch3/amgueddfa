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
library's scan. The catalog credits it «Aporte de <prestador>», or `fuente` when given: the
label the rest of that lender's papers carry in SOURCES.tsv, so all of them share one
/fuente/ page.

A collection of clippings from many papers («Recortes», `cabecera_por_numero` in
colecciones.json) names the paper of each entry in `titulo`. Where its collection allows it
(`fecha_parcial`), an unknown month or day is written 00 ("2011-00-00", "2016-08-00") and
`fecha_estimada: true` marks a year guessed from elsewhere. An entry saved from a web page
or a document has no page images: `"formato": "web"` or `"doc"`, its address in
`fuente_url` and `"paginas": []`; the saved file may sit beside it, named in `original`
(kept for the record, never served). `nota` is shown under the entry's heading: what the
reader should know about the copy (a date read from the content, the pages kept).

The text of an issue is one Markdown file, src/data/prensa/<coleccion>/<YYYY>/<numero>.md:
front matter, then one section per article:

  ## Headline as printed {#a7}
  @ p=2 tipo=noticia estado=ocr lang=cy fuente=https://… ediciones=chubut/1913

  The article's text.

`estado` is `ocr` (machine text, unreviewed), `corregido` (machine text repaired by
scripts/prensa/corregir_ocr.py, with no image and no person), `traducido` (its automatic
translation), `transcrito` (re-read from the page image) or `revisado` (checked by a person).
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

ESTADOS = ("ocr", "corregido", "traducido", "transcrito", "revisado")
TIPOS_ARTICULO = ("noticia", "aviso", "lista", "familia")
NUMERO = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:-([2-9]))?$")
# An entry saved from a web page or a document: text and its address, no page images.
SIN_PAGINAS = ("web", "doc")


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
    traductor: str = ""  # the person who translated it; empty when a program did


def issue_id(coleccion: str, numero: str) -> str:
    """An issue's catalog id: from its collection and address, not from a file. A page of it may
    also be filed as a document of its own (an Eisteddfod article under its edition), and a
    document's id is its file's hash; the two must not meet."""
    return hashlib.sha256(f"prensa:{coleccion}:{numero}".encode()).hexdigest()[:12]


def partes(numero: str, parcial: bool = False) -> tuple[int, int, int, int]:
    """("1913-11-28-2") → (1913, 11, 28, 2). With `parcial` (a collection whose clippings may lack
    a day or a month), an unknown month or day is 0: "2011-00-00" → (2011, 0, 0, 1). A known
    month with an unknown day is fine; an unknown month with a known day is not."""
    m = NUMERO.match(numero)
    if not m:
        raise ValueError(f"not an issue address: {numero!r}")
    y, mo, d, nth = int(m[1]), int(m[2]), int(m[3]), int(m[4] or 1)
    if parcial and (mo == 0 or d == 0):
        if (mo == 0 and d != 0) or mo > 12:
            raise ValueError(f"not an issue address: {numero!r}")
        return y, mo, d, nth
    date(y, mo, d)  # a real day
    return y, mo, d, nth


def _coleccion(cid: str) -> dict:
    from scripts.colecciones import COLECCIONES
    return next((c for c in COLECCIONES if c["id"] == cid), {})


def load(folder: Path) -> dict:
    """An issue's numero.json, checked: a wrong one must fail the catalog build, not reach a page."""
    d = json.loads((folder / "numero.json").read_text(encoding="utf-8"))
    for k in ("coleccion", "fecha", "numero", "titulo"):
        if not d.get(k):
            raise ValueError(f"{folder}/numero.json: missing {k}")
    formato = d.get("formato") or "image"
    if formato not in ("image", *SIN_PAGINAS):
        raise ValueError(f"{folder}/numero.json: unknown formato {formato!r}")
    if not isinstance(d.get("paginas"), list) or (not d["paginas"] and formato == "image"):
        raise ValueError(f"{folder}/numero.json: missing paginas")
    if formato in SIN_PAGINAS and (d["paginas"] or not d.get("fuente_url")):
        raise ValueError(f"{folder}/numero.json: a {formato} entry has no page images and needs its fuente_url")
    partes(d["numero"], bool(_coleccion(d["coleccion"]).get("fecha_parcial")))
    if d["numero"][:10] != d["fecha"]:
        raise ValueError(f"{folder}/numero.json: numero {d['numero']} is not of {d['fecha']}")
    if d.get("original") and not (folder / d["original"]).is_file():
        raise ValueError(f"{folder}/numero.json: original file missing: {d['original']}")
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
        body = "\n\n".join(escapar(_clean(par)) for par in a.texto.split("\n\n") if _clean(par))
        try:
            out.append(f"{encabezado(a)}\n\n{body}".rstrip())
        except ValueError as e:
            raise ValueError(f"{meta['numero']} {e}") from None
    return "\n\n".join(out) + "\n"


def escapar(parrafo: str) -> str:
    """A text line may not look like a heading or a metadata line of ours."""
    return re.sub(r"^([#@])", r"\\\1", parrafo)


def encabezado(a: Articulo) -> str:
    """An article's heading and its `@` line."""
    if a.estado not in ESTADOS or a.tipo not in TIPOS_ARTICULO:
        raise ValueError(f"a{a.n}: unknown estado or tipo ({a.estado}, {a.tipo})")
    titulo = _clean(a.titulo).replace("{", "(").replace("}", ")") or "[sin título]"
    at = [f"p={a.p}", f"tipo={a.tipo}", f"estado={a.estado}", f"lang={a.lang}"]
    if a.fuente:
        at.append(f"fuente={a.fuente}")
    if a.traductor:
        at.append(f"traductor={'_'.join(a.traductor.split())}")
    if a.ediciones:
        at.append(f"ediciones={','.join(a.ediciones)}")
    return f"## {titulo} {{#a{a.n}}}\n@ {' '.join(at)}"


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
                elif k == "traductor":
                    cur.traductor = v.replace("_", " ")
                elif k == "ediciones":
                    cur.ediciones = v.split(",")
                elif k in ("tipo", "estado", "lang", "fuente"):
                    setattr(cur, k, v)
        elif cur is not None:
            buf.append(ln)
    close()
    return meta, arts
