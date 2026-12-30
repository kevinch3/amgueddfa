"""Add the Spanish translations of an issue to its text file, each right before its original
(docs/reglas.md, «A press article in two languages»).

  python3 -m scripts.prensa.traducciones src/data/prensa/y-drafod/1919/1919-05-23.md <translations.json>
  python3 -m scripts.prensa.traducciones … --escribir

The JSON names each article by its number in the file:

  {"articulos": {"2": {"titulo": "El valle del Camwy", "parrafos": ["…", "…"]},
                 "18": {"titulo": "…", "parrafos": […], "idioma": "cy", "revisados": [4]}}}

`parrafos` has one paragraph per paragraph of the original; one already in Spanish is repeated as printed.
`idioma` is the other language of an article filed as Spanish that also holds paragraphs in it: the article
is marked with it, since what is in Spanish is the same in both and is printed once. `revisados` lists the
paragraphs (from 1) whose figures are different on purpose ("dwy" → "2"), once someone has looked at them.
`traductor` names the person who made it, when a program did not.

Without --escribir it only checks. Nothing is written if one article fails, and the text of the originals
is never touched: the file without the new sections must be the file as it was. An article that already has
its translation keeps it.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

from scripts.prensa.checker import ILEGIBLE
from scripts.prensa.numero import Articulo, encabezado, escapar, from_markdown

SECCION = re.compile(r"^## .* \{#a(\d+)\}$", re.M)
_CIFRA = re.compile(r"\d+(?:[.,]\d+)*")


def cifras(texto: str) -> Counter:
    """The figures of a paragraph, whatever separates their thousands (1,500 and 1.500)."""
    return Counter(re.sub(r"[.,](?=\d{3}(?!\d))", "", n) for n in _CIFRA.findall(texto))


def parrafos(a: Articulo) -> list[str]:
    return [p for p in a.texto.split("\n\n") if p.strip()]


def traducido(arts: list[Articulo], a: Articulo) -> Articulo | None:
    """The translation an article already has: the section right before it."""
    k = arts.index(a)
    antes = arts[k - 1] if k else None
    return antes if antes and antes.estado == "traducido" and antes.lang != a.lang else None


def problemas(a: Articulo, t: dict) -> list[str]:
    """What is wrong with the translation of an article; empty when it can go in."""
    out = []
    es, orig = t.get("parrafos") or [], parrafos(a)
    if not (t.get("titulo") or "").strip():
        out.append("no title")
    if a.lang == "es" and t.get("idioma", "es") == "es":
        out.append("filed as Spanish: if it also holds another language, say which in `idioma`")
    if a.lang != "es" and t.get("idioma", a.lang) != a.lang:
        out.append(f"`idioma` says {t['idioma']}, the file {a.lang}")
    if len(es) != len(orig):
        return [*out, f"{len(orig)} paragraphs in the original, {len(es)} in the translation"]
    for i, (o, e) in enumerate(zip(orig, es), 1):
        if not e.strip() or "\n\n" in e.strip():
            out.append(f"paragraph {i}: empty, or two in one")
        if o.count(ILEGIBLE) != e.count(ILEGIBLE):
            out.append(f"paragraph {i}: {ILEGIBLE} does not match")
        if cifras(o) != cifras(e) and i not in t.get("revisados", []):
            out.append(f"paragraph {i}: figures {sorted((cifras(o) - cifras(e)).elements())} became {sorted((cifras(e) - cifras(o)).elements())}")
    return out


def insertar(texto: str, trad: dict[str, dict]) -> tuple[str, list[int], list[int]]:
    """The issue's text with the translations in, the articles translated and those that already were.
    Raises ValueError with every problem found."""
    _, arts = from_markdown(texto)
    por_n = {a.n: a for a in arts}
    mal = [f"a{n}: not in the issue" for n in trad if int(n) not in por_n]
    nuevos: dict[int, Articulo] = {}
    ya: list[int] = []
    n = max(por_n, default=0)
    for a in arts:
        t = trad.get(str(a.n))
        if t is None:
            continue
        if a.estado in ("traducido", "ocr"):
            mal.append(f"a{a.n}: {a.estado}, not an original to translate")
        elif traducido(arts, a):
            ya.append(a.n)
        elif p := problemas(a, t):
            mal += [f"a{a.n}: {x}" for x in p]
        else:
            n += 1
            nuevos[a.n] = Articulo(n=n, titulo=t["titulo"], texto="\n\n".join(x.strip() for x in t["parrafos"]), p=a.p, tipo=a.tipo,
                                   estado="traducido", lang="es", fuente=a.fuente, ediciones=a.ediciones, traductor=t.get("traductor", ""))
    if mal:
        raise ValueError("\n".join(mal))

    def seccion(m: re.Match) -> str:
        t = nuevos.get(int(m[1]))
        return "\n\n".join([encabezado(t), *map(escapar, parrafos(t)), m[0]]) if t else m[0]

    salida = SECCION.sub(seccion, texto)
    for k in nuevos:
        if por_n[k].lang == "es":  # of mixed language: marked with the one that is not Spanish
            salida = re.sub(rf"(^## .* \{{#a{k}\}}\n@ .*?\blang=)es\b", rf"\g<1>{trad[str(k)]['idioma']}", salida, flags=re.M)
    _comprobar(texto, salida, nuevos)
    return salida, sorted(nuevos), ya


def _comprobar(antes: str, despues: str, nuevos: dict[int, Articulo]) -> None:
    """The result read back: the originals word for word, each new translation right before its own."""
    a0, a1 = from_markdown(antes)[1], from_markdown(despues)[1]
    puestos = {t.n for t in nuevos.values()}
    sin_lang = lambda xs: [{**vars(x), "lang": None if x.n in nuevos else x.lang} for x in xs]  # noqa: E731
    if sin_lang(a0) != sin_lang(x for x in a1 if x.n not in puestos):
        raise ValueError("the originals would change")
    for k, t in nuevos.items():
        i = next(i for i, x in enumerate(a1) if x.n == k)
        if a1[i - 1].n != t.n or parrafos(a1[i - 1]) != parrafos(t) or a1[i].lang == "es":
            raise ValueError(f"a{k}: its translation did not go in as it is")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("numero", type=Path, help="the issue's text file")
    ap.add_argument("traducciones", type=Path, help="the JSON with the translations")
    ap.add_argument("--escribir", action="store_true", help="write the file; without it, only check")
    o = ap.parse_args(argv)
    texto = o.numero.read_text(encoding="utf-8")
    try:
        salida, puestos, ya = insertar(texto, json.loads(o.traducciones.read_text(encoding="utf-8"))["articulos"])
    except ValueError as e:
        print(f"{o.numero.name}: nothing written\n{e}", file=sys.stderr)
        return 1
    if o.escribir:
        o.numero.write_text(salida, encoding="utf-8")
    print(f"{o.numero.name}: {len(puestos)} translations {'added' if o.escribir else 'ready (add --escribir)'}"
          + (f"; already there: {', '.join(f'a{n}' for n in ya)}" if ya else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
