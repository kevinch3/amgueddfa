"""Link press articles to the Eisteddfod editions they tell about (`ediciones=` in the issue's text file).

  python3 -m scripts.prensa.enlazar el-regional 1969-08-30 3 juventud/1969 [more editions]

The number is the article's anchor (#a3). Editions already named are kept; nothing else in the file changes.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from scripts.colecciones import COLECCIONES

TEXTOS = Path(__file__).resolve().parent.parent.parent / "src" / "data" / "prensa"
EDICION = re.compile(r"^([a-z-]+)/(\d{4})$")


def enlazar(texto: str, n: int, ediciones: list[str]) -> str:
    """The issue's text with the editions added to article `n`."""
    festivales = {c["id"] for c in COLECCIONES if c["forma"] == "ediciones"}
    for e in ediciones:
        m = EDICION.match(e)
        if not m or m[1] not in festivales:
            raise ValueError(f"not an edition: {e}")
    lines = texto.split("\n")
    i = next((k for k, ln in enumerate(lines) if ln.startswith("## ") and ln.endswith(f"{{#a{n}}}")), None)
    if i is None or not lines[i + 1].startswith("@ "):
        raise ValueError(f"no article a{n}")
    kv = lines[i + 1].split(" ")
    ya = next((x[len("ediciones="):].split(",") for x in kv if x.startswith("ediciones=")), [])
    todas = ya + [e for e in ediciones if e not in ya]
    lines[i + 1] = " ".join([x for x in kv if not x.startswith("ediciones=")] + [f"ediciones={','.join(todas)}"])
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    if len(argv) < 4:
        print(__doc__)
        return 2
    f = TEXTOS / argv[0] / argv[1][:4] / f"{argv[1]}.md"
    f.write_text(enlazar(f.read_text(encoding="utf-8"), int(argv[2]), argv[3:]), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
