"""Does a page's transcription stand? Mechanical checks, article by article.

The model re-reads the page; the library's machine text read the same scan badly but
whole. A good transcription is the same article, better spelled: about as long, mostly
the same words in the same order, with fewer words nobody has ever printed. One that is
far shorter, far longer, unlike the machine text or worse spelled is not written to the
text file: it stays `ocr` and is reported for another pass or a person.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from difflib import SequenceMatcher
from pathlib import Path

from scripts.prensa.numero import Articulo, from_markdown

WORD = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*")
ILEGIBLE = "[ilegible]"
# Bounds, set with the pilot (docs/research/2026-12-prensa-transcripcion-piloto.md).
LARGO = (0.6, 1.5)  # new length / machine length, in words
PARECIDO = 0.45  # share of words in common, in order
PEOR = 0.03  # how much the share of unknown words may rise
MAX_ILEGIBLE = 0.15  # of the paragraphs' words
CORTO = 25  # words: below this an article is judged only on having text
LEXICO_MIN = 4  # issues a word must appear in to count as known


def fold(s: str) -> str:
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def words(text: str) -> list[str]:
    return [fold(w) for w in WORD.findall(text.replace(ILEGIBLE, " "))]


def lexico(textos: Path, cache: Path | None = None) -> set[str]:
    """Words printed in at least LEXICO_MIN issues of the corpus: what counts as a known word.
    Built from the text files themselves (machine errors rarely repeat across issues)."""
    files = sorted(textos.glob("*/*/*.md"))
    stamp = f"{len(files)}:{max((f.stat().st_mtime_ns for f in files), default=0)}"
    if cache and cache.exists():
        d = json.loads(cache.read_text(encoding="utf-8"))
        if d.get("stamp") == stamp:
            return set(d["words"])
    seen: Counter[str] = Counter()
    for f in files:
        seen.update({w for a in from_markdown(f.read_text(encoding="utf-8"))[1] for w in words(a.texto) if len(w) > 1})
    known = sorted(w for w, n in seen.items() if n >= LEXICO_MIN)
    if cache:
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps({"stamp": stamp, "words": known}, ensure_ascii=False), encoding="utf-8")
    return set(known)


def desconocidas(ws: list[str], lex: set[str]) -> float:
    """Share of words (2+ letters) the corpus does not know."""
    ws = [w for w in ws if len(w) > 1]
    return sum(w not in lex for w in ws) / len(ws) if ws else 0.0


def parecido(a: list[str], b: list[str]) -> float:
    return SequenceMatcher(None, a, b, autojunk=False).ratio() if a and b else 0.0


@dataclass
class Juicio:
    n: int
    ok: bool
    motivo: str = ""
    largo: float = 0.0
    parecido: float = 0.0
    antes: float = 0.0  # unknown-word share of the machine text
    despues: float = 0.0  # … of the transcription
    ilegible: int = 0


def revisar(articulos: list[Articulo], reply: dict, lex: set[str]) -> list[Juicio]:
    """One verdict per article of the page. Articles the reply adds are a verdict too (never written)."""
    nuevos = {a["n"]: a for a in reply.get("articulos", [])}
    out: list[Juicio] = []
    for a in articulos:
        r = nuevos.pop(a.n, None)
        if r is None:
            out.append(Juicio(a.n, False, "missing from the reply"))
            continue
        texto = "\n".join(r["parrafos"])
        old, new = words(a.texto), words(texto)
        j = Juicio(a.n, True, largo=len(new) / len(old) if old else 0.0, parecido=parecido(old, new),
                   antes=desconocidas(old, lex), despues=desconocidas(new, lex), ilegible=texto.count(ILEGIBLE))
        if not new:
            j.ok, j.motivo = False, "no text"
        elif len(old) >= CORTO:
            if not LARGO[0] <= j.largo <= LARGO[1]:
                j.ok, j.motivo = False, f"length {j.largo:.2f} of the machine text"
            elif j.parecido < PARECIDO:
                j.ok, j.motivo = False, f"only {j.parecido:.2f} like the machine text"
            elif j.despues > j.antes + PEOR:
                j.ok, j.motivo = False, f"unknown words rose {j.antes:.3f} → {j.despues:.3f}"
            elif j.ilegible > MAX_ILEGIBLE * max(1, len(new)):
                j.ok, j.motivo = False, f"{j.ilegible} unreadable marks"
        out.append(j)
    out += [Juicio(n, False, "not an article of this page") for n in nuevos]
    return out


EISTEDDFOD = re.compile(r"e[il]stedd?f[oa]d|gorsedd", re.I)
TIPO_ORDEN = {"noticia": 0, "familia": 1, "lista": 2, "aviso": 3}


def orden(folders: dict[str, Path], textos: Path) -> list[str]:
    """Run order of the issues: those that write about an Eisteddfod or the Gorsedd first, then by date."""
    def key(numero: str) -> tuple[int, str]:
        f = next(iter(textos.glob(f"*/{numero[:4]}/{numero}.md")), None)
        arts = from_markdown(f.read_text(encoding="utf-8"))[1] if f else []
        return (0 if any(EISTEDDFOD.search(a.titulo) for a in arts) else 1, numero)
    return sorted(folders, key=key)
