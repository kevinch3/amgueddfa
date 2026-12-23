"""Correct the text of transcribed press issues: lost letters the sentence gives back, the
printer's slips, spacing. A second pass, on text alone, after the letter-by-letter reading.

The model proposes small edits (scripts/prensa/correccion_prompt.md); code decides which are
made (`motivo_rechazo`): none that changes a figure, a name or more than the slip itself. The
literal reading stays in the store (`../.prensa/_transcripcion/`), with every edit proposed, made
or refused, beside it. Only `transcrito` articles in Spanish are touched, never `revisado`.

  python3 -m scripts.prensa.corregir el-regional 1972-10-09 --ver     # ask and show, write nothing
  python3 -m scripts.prensa.corregir el-regional 1972-10-09 1972-10-16
"""
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

from scripts.prensa import transcribir as T
from scripts.prensa.checker import ILEGIBLE
from scripts.prensa.numero import Articulo, from_markdown, to_markdown

PROMPT = T.HERE / "correccion_prompt.md"
MODEL, EFFORT = "claude-sonnet-5-6", "low"
TIPOS = ("letras", "errata", "espacio", "puntuacion")
TANDA = 5000  # words per question
COMUN = 3  # times a word is printed in lower case, in the title's texts, to count as a common word
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["cambios"], "properties": {"cambios": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["n", "en", "antes", "despues", "tipo"], "properties": {
        "n": {"type": "integer"}, "en": {"enum": ["titulo", "texto"]}, "antes": {"type": "string"}, "despues": {"type": "string"},
        "tipo": {"enum": list(TIPOS)}}}}}}
# Accents Spanish does not use: the printer's worn or borrowed type (`Extraviò`, `Hîpico`), a slip even in a name.
_AJENOS = str.maketrans("àèìòùâêîôûãõÀÈÌÒÙÂÊÎÔÛÃÕ", "áéíóúáéíóúáóÁÉÍÓÚÁÉÍÓÚÁÓ")
_PAL = re.compile(r"[^\W\d_]+")


def comunes(textos: Path) -> set[str]:
    """The words the title prints in lower case: a capitalised word outside them is taken for a name."""
    c: Counter = Counter()
    for f in textos.glob("*/*.md"):
        c.update(w for w in _PAL.findall(f.read_text(encoding="utf-8")) if w.islower())
    return {w for w, k in c.items() if k >= COMUN}


def motivo_rechazo(antes: str, despues: str, comun: set[str]) -> str | None:
    """Why an edit is not made, or None."""
    if antes == despues or not despues.strip():
        return "nothing changes"
    if "\n" in antes or "\n" in despues:
        return "crosses paragraphs"
    if re.findall(r"\d", antes) != re.findall(r"\d", despues):
        return "changes a figure"
    if despues.count(ILEGIBLE) > antes.count(ILEGIBLE):
        return "loses text"
    a, d = antes.split(), despues.split()
    for op, i, j, k, m in difflib.SequenceMatcher(None, a, d, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        viejo, nuevo = " ".join(a[i:j]).translate(_AJENOS), " ".join(d[k:m])
        if viejo == nuevo:
            continue
        sueltas = Counter(_PAL.findall(viejo.replace(ILEGIBLE, " ")))
        for w in _PAL.findall(nuevo):
            if w[0].isupper() and not sueltas[w] and w.lower() not in comun:
                return f"a name: {w}"
        for w in sueltas:
            if w[0].isupper() and w not in _PAL.findall(nuevo) and ILEGIBLE not in viejo and w.lower() not in comun and nuevo.lower() not in comun:
                return f"a name: {w}"
        if ILEGIBLE in viejo:
            # what is printed around the gap stays: the reading must fit between those letters
            patron = r".{0,24}".join(re.escape(x) for x in viejo.split(ILEGIBLE))
            if not re.fullmatch(patron, nuevo) and difflib.SequenceMatcher(None, viejo.replace(ILEGIBLE, ""), nuevo).ratio() < 0.6:
                return "does not fit the printed letters"
        else:
            x, y = (re.sub(r"\W", "", s).lower() for s in (viejo, nuevo))
            repetida = not nuevo and i > 0 and a[i:j] == a[i - (j - i):i]
            una = len(x) == len(y) and sum(p != q for p, q in zip(x, y)) == 1  # «uu» → «un»
            if x != y and not repetida and not una and difflib.SequenceMatcher(None, x, y).ratio() < 0.6:
                return "another word"
    return None


def aplicar(arts: list[Articulo], cambios: list[dict], comun: set[str]) -> list[dict]:
    """Make the edits that stand, in place; every edit comes back with its `motivo` (None: made)."""
    por = {a.n: a for a in arts if corregible(a)}
    out = []
    for c in cambios:
        a = por.get(c["n"])
        campo = c["en"]
        if a is None:
            m = "not an article to correct"
        elif getattr(a, campo).count(c["antes"]) != 1:
            m = f"found {getattr(a, campo).count(c['antes'])} times"
        else:
            m = motivo_rechazo(c["antes"], c["despues"], comun)
            if m is None:
                setattr(a, campo, getattr(a, campo).replace(c["antes"], c["despues"]))
        out.append({**c, "motivo": m})
    return out


def corregible(a: Articulo) -> bool:
    return a.estado == "transcrito" and a.lang == "es"


def tandas(arts: list[Articulo], maximo: int = TANDA) -> list[list[Articulo]]:
    out: list[list[Articulo]] = [[]]
    n = 0
    for a in arts:
        k = len(a.texto.split())
        if out[-1] and n + k > maximo:
            out.append([])
            n = 0
        out[-1].append(a)
        n += k
    return [t for t in out if t]


def pedir(arts: list[Articulo], folder: Path) -> dict:
    """The model's edits for some articles, kept by the hash of what was asked."""
    q = "ARTICLES:\n\n" + "\n\n".join(f"### n={a.n}\nTITULO: {a.titulo}\nTEXTO:\n{a.texto}" for a in arts)
    h = hashlib.sha256((PROMPT.read_text(encoding="utf-8") + json.dumps([SCHEMA, MODEL, EFFORT]) + q).encode()).hexdigest()[:16]
    kept = folder / f"correccion-{h}.json"
    if kept.exists():
        return json.loads(kept.read_text(encoding="utf-8"))
    folder.mkdir(parents=True, exist_ok=True)
    argv = ["claude", "-p", "--model", MODEL, "--effort", EFFORT, "--tools", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers": {}}',
            "--no-session-persistence", "--output-format", "json", "--system-prompt-file", str(PROMPT), "--json-schema", json.dumps(SCHEMA), q]
    cp = T._run_claude(argv, str(folder))
    if cp.returncode != 0:
        raise T.ModelError(f"claude exited {cp.returncode}: {(cp.stderr or cp.stdout)[-300:]}")
    out = T.parse_reply(cp.stdout)
    kept.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("coleccion")
    ap.add_argument("numero", nargs="+")
    ap.add_argument("--ver", action="store_true", help="ask and show every edit, write nothing")
    a = ap.parse_args(argv)
    work = T.work_dir(T.REPO.parent / ".prensa" / "x")
    # A short run prints too few words to tell a name by: El Regional's 255 issues are counted too.
    comun = comunes(T.TEXTOS / a.coleccion) | comunes(T.TEXTOS / "el-regional")
    for numero in a.numero:
        tf = T.text_file(a.coleccion, numero)
        registro = work / a.coleccion / numero / "correcciones.json"
        if registro.exists() and not a.ver:
            print(f"{numero}: corrected before, left as it is ({registro})")
            continue
        src = tf.read_text(encoding="utf-8")
        head = src[4:].partition("\n---\n")[0]
        arts = from_markdown(src)[1]
        antes = src.count(ILEGIBLE)
        hechos, usd, ms = [], 0.0, 0
        for t in tandas([x for x in arts if corregible(x)]):
            r = T.preguntar(lambda: pedir(t, work / a.coleccion / numero), numero)
            hechos += aplicar(arts, r["cambios"], comun)
            usd, ms = usd + (r["_usd"] or 0), ms + (r["_ms"] or 0)
        body = to_markdown({"coleccion": a.coleccion, "fecha": numero[:10], "numero": numero, "titulo": "x", "paginas": []}, arts).partition("\n---\n")[2]
        ok = [c for c in hechos if c["motivo"] is None]
        print(f"{numero}: {len(ok)} edits made, {len(hechos) - len(ok)} refused, [ilegible] {antes} → {body.count(ILEGIBLE)}, {ms / 1000:.0f}s, ${usd:.2f}", flush=True)
        if a.ver:
            for c in hechos:
                print(f"  {'x ' + c['motivo'] if c['motivo'] else 'ok'} [{c['tipo']}] a{c['n']}: {c['antes']} → {c['despues']}")
        else:
            tf.write_text("---\n" + head + "\n---\n" + body, encoding="utf-8")
            registro.write_text(json.dumps(hechos, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
