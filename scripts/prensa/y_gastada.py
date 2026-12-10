"""The worn «y» of the Y Drafod type prints like a «v» («vn», «hvd», «ddvfodol»), and the reading
copies it as printed. Welsh has no «v»: in a Welsh article read from the page image, a word with
a lowercase «v» becomes its «y» spelling when the readings print that spelling far more often.
Names (Evans, Davies, Vaughan) and Spanish or English words have no common «y» twin and stay.

  python3 -m scripts.prensa.y_gastada            # fix the text files in place
  python3 -m scripts.prensa.y_gastada --dry-run  # only count
"""
from __future__ import annotations

import argparse
import re
from collections import Counter
from pathlib import Path

from scripts.prensa.numero import from_markdown, to_markdown

TEXTOS = Path("src/data/prensa")
PALABRA = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*")
VECES = 10   # the «y» spelling must be this many times as common as the «v» one
MINIMO = 5   # and printed at least this often
# Real words of the Spanish or English printed inside Welsh articles.
QUEDAN = {"va", "vs", "vu", "vi", "ve", "via"}
# A lone «v» before a number is the Roman five of a Bible reference («Matthew v. 13»).
CAPITULO = re.compile(r"[.,:]?\s*\d")


def _galesas(arts):
    return [a for a in arts if a.estado == "transcrito" and a.lang == "cy"]


def frecuencias(textos: Path = TEXTOS) -> Counter[str]:
    """How often each word is printed in the Welsh articles read from the page image."""
    c: Counter[str] = Counter()
    for f in sorted(textos.glob("*/*/*.md")):
        for a in _galesas(from_markdown(f.read_text(encoding="utf-8"))[1]):
            c.update(PALABRA.findall(a.texto))
    return c


def arreglar(texto: str, freq: Counter[str]) -> tuple[str, int]:
    """The text with each worn «y» written as «y», and how many words changed."""
    n = 0

    def una(m: re.Match) -> str:
        nonlocal n
        w = m[0]
        if "v" not in w or w.lower() in QUEDAN:
            return w
        if w == "v" and CAPITULO.match(texto, m.end()):
            return w
        y = w.replace("v", "y")
        if freq[y] >= MINIMO and freq[y] >= VECES * freq[w]:
            n += 1
            return y
        return w

    return PALABRA.sub(una, texto), n


def arreglar_archivos(textos: Path = TEXTOS, dry_run: bool = False) -> tuple[int, int]:
    """Fix every Welsh transcribed article; returns (files changed, words changed)."""
    freq = frecuencias(textos)
    archivos = palabras = 0
    for f in sorted(textos.glob("*/*/*.md")):
        raw = f.read_text(encoding="utf-8")
        arts = from_markdown(raw)[1]
        cambio = 0
        for a in _galesas(arts):
            a.texto, n = arreglar(a.texto, freq)
            a.titulo, m = arreglar(a.titulo, freq)
            cambio += n + m
        if not cambio:
            continue
        archivos, palabras = archivos + 1, palabras + cambio
        if not dry_run:
            head = raw[4:].partition("\n---\n")[0]
            body = to_markdown({"coleccion": "x", "fecha": "x", "numero": "x", "titulo": "x", "paginas": []}, arts).partition("\n---\n")[2]
            f.write_text("---\n" + head + "\n---\n" + body, encoding="utf-8")
    return archivos, palabras


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    archivos, palabras = arreglar_archivos(dry_run=a.dry_run)
    print(f"worn y: {palabras} words in {archivos} files" + (" (dry run)" if a.dry_run else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
