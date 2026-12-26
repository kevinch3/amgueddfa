"""Repair the library's machine reading of a clipping, and translate it, with no person in between.

For a paper whose page images the museum does not hold (Y Drych): the text is all there is. The
model gives the whole article back, repaired (scripts/prensa/ocr_prompt.md); code compares it word
by word with the machine reading and keeps only the repairs that stand (`reparar`): none that
changes a figure, brings in a name nobody printed, adds or drops words. A refused repair leaves
what the machine read. Then the repaired text is translated into Spanish. An article still too
damaged (`MAX_DESCONOCIDAS`) is held, not published. The clipping says that no person has read it
(`estado=corregido`, `estado=traducido`); a person who does marks it `revisado`, and it is then
never touched again.

Each article waits in its folder of the archive, `../.prensa/Recortes/<YYYY>/<fecha>_<diario>/`: `numero.json`
and `original.txt` (the machine reading; first line the headline). Run with nothing to say, it does every waiting one:

  python3 -m scripts.prensa.corregir_ocr                 # every clipping with an original.txt and no text file yet
  python3 -m scripts.prensa.corregir_ocr 1882-11-30 --ver  # ask and show what was refused, write nothing

Replies are kept by the hash of what was asked, so a second run asks nothing.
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
from scripts.prensa.checker import desconocidas, lexico
from scripts.prensa.numero import Articulo, from_markdown, load, to_markdown

MODEL, EFFORT = "claude-sonnet-5-6", "medium"
COLECCION = "recortes"
ESTADOS_AUTOMATICOS = {"corregido", "traducido"}
MIN_PARECIDO = 0.6  # a repaired word is the same word, better read
MIN_RUIDO = 0.4  # the same, when the machine's reading is no word at all («hDt..i» → «fintai»)
MAX_DESCONOCIDAS = 0.12  # share of words nobody else printed, after the repair, above which an article is held
MAX_RECHAZOS = 0.03  # refused repairs per word above which the reply is not a repair of this text
MAX_TITULO = 100  # characters of heading kept as the headline; the rest opens the text
SIN_TITULO = 150  # a first sentence longer than this is no heading at all
PARRAFOS = {"type": "object", "additionalProperties": False, "required": ["titulo", "parrafos"],
            "properties": {"titulo": {"type": "string"}, "parrafos": {"type": "array", "items": {"type": "string"}}}}
_PAL = re.compile(r"[^\W\d_]+")
# What the machine confuses: a figure read as a letter, or the other way round.
_CONFUSO = str.maketrans({"0": "o", "1": "l", "i": "l", "|": "l", "!": "l", "j": "l", "5": "s", "8": "b", "3": "b", "6": "b", "c": "o", "e": "o", "u": "n", "g": "o"})
# Two letters the old type always confuses: the commonest word of all, «ac», read as another.
_AC = {"so", "ao", "sc", "ae", "ec"}


def _liso(s: str) -> str:
    return re.sub(r"\W|_", "", s).lower()


def _plegado(s: str) -> str:
    return re.sub(r"[^\w£$|!]", "", s).lower().translate(_CONFUSO)


def motivo_rechazo(viejo: str, nuevo: str, nombres: set[str], comunes: set[str]) -> str | None:
    """Why a repair does not stand, or None. `viejo`/`nuevo` are the words that differ."""
    x, y = _liso(viejo), _liso(nuevo)
    if x == y:
        return None  # spacing, hyphens, punctuation, capitals
    cifra = bool(re.fullmatch(r"\W*[1-9£$][\d.,£$:]*\W*", viejo))
    if not cifra and x and _plegado(viejo) == _plegado(nuevo) and not (re.search(r"\d", nuevo) and not re.search(r"\d", viejo) and len(y) < 2):
        return None  # the same shapes, read right: «Oaromalan» → «Caromalan», «lOfed» → «10fed»
    if x in _AC and y == "ac":
        return None
    ruido = not cifra and " " not in nuevo.strip() and x not in comunes and y in comunes and not re.search(r"\d", y)
    if ruido and abs(len(x) - len(y)) <= max(2, 0.5 * len(y)) and difflib.SequenceMatcher(None, _plegado(viejo), _plegado(nuevo), autojunk=False).ratio() >= MIN_RUIDO:
        return None  # what the machine read is no word at all, and the repair is a known one of its shape
    if re.findall(r"\d", viejo) != re.findall(r"\d", nuevo):
        return "changes a figure"
    if not y:
        return None if len(x) <= 2 and not re.search(r"\d", x) else "drops a word"
    if not x:
        return "adds a word"
    antes = {w.lower() for w in _PAL.findall(viejo)}
    for w in _PAL.findall(nuevo):
        if len(w) > 1 and w[0].isupper() and w.lower() not in antes and w.lower() not in comunes and w.lower() not in nombres:
            return f"a name nobody else printed: {w}"
    if len(y) - len(x) > max(2, 0.3 * len(x)):
        return "adds a word"
    if len(x) - len(y) > max(3, 0.3 * len(x)):
        return "drops a word"
    una = len(x) == len(y) and sum(p != q for p, q in zip(x, y)) == 1
    if not una and difflib.SequenceMatcher(None, x, y, autojunk=False).ratio() < MIN_PARECIDO:
        return "another word"
    return None


def _bloques(a: list[str], b: list[str]):
    """The runs of words that differ, as small as they come: equal-length runs are taken word by word."""
    for op, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "replace" and j - i == m - k:
            for d in range(j - i):
                yield "replace", i + d, i + d + 1, k + d, k + d + 1
        else:
            yield op, i, j, k, m


def _guiones(s: str) -> str:
    """A word cut at the end of a printed line is one token: «diwr- nod» → «diwr-nod»."""
    return re.sub(r"(\w)- (?=\w)", r"\1-", s)


def reparar(original: str, parrafos: list[str], nombres: set[str], comunes: set[str]) -> tuple[list[str], list[dict]]:
    """The article with the repairs that stand, in the reply's paragraphs, and every repair with its `motivo` (None: made)."""
    a = _guiones(original).split()
    b, corte = [], set()
    for p in parrafos:
        b += p.split()
        corte.add(len(b))
    out: list[str] = []
    cambios: list[dict] = []
    for op, i, j, k, m in _bloques(a, b):
        if op == "equal":
            sal = [(b[k + d], k + d + 1) for d in range(m - k)]
        else:
            viejo, nuevo = " ".join(a[i:j]), " ".join(b[k:m])
            motivo = motivo_rechazo(viejo, nuevo, nombres, comunes)
            cambios.append({"antes": viejo, "despues": nuevo, "motivo": motivo})
            if motivo is None:
                sal = [(b[x], x + 1) for x in range(k, m)]
            else:
                sal = [(w, 0) for w in a[i:j]]
                if sal and any(x in corte for x in range(k + 1, m + 1)):
                    sal[-1] = (sal[-1][0], -1)  # the paragraph break the refused words carried
        for w, fin in sal:
            out.append(w)
            if fin == -1 or fin in corte:
                out.append("\n")
    texto = " ".join(out)
    return [p.strip() for p in texto.split("\n") if p.strip()], cambios


def nombres_impresos(textos: list[str], minimo: int = 2) -> set[str]:
    """Capitalised words printed in at least `minimo` articles: a machine error in a name rarely repeats."""
    c: Counter = Counter()
    for t in textos:
        c.update({w.lower() for w in _PAL.findall(t) if w[0].isupper() and len(w) > 2})
    return {w for w, n in c.items() if n >= minimo}


def pedir(prompt: str, pregunta: str, folder: Path) -> dict:
    """The model's reply, kept by the hash of what was asked."""
    fichero = T.HERE / prompt
    h = hashlib.sha256((fichero.read_text(encoding="utf-8") + json.dumps([PARRAFOS, MODEL, EFFORT]) + pregunta).encode()).hexdigest()[:16]
    kept = folder / f"{prompt.partition('_')[0]}-{h}.json"
    if kept.exists():
        return json.loads(kept.read_text(encoding="utf-8"))
    folder.mkdir(parents=True, exist_ok=True)
    argv = ["claude", "-p", "--model", MODEL, "--effort", EFFORT, "--tools", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers": {}}',
            "--no-session-persistence", "--output-format", "json", "--system-prompt-file", str(fichero), "--json-schema", json.dumps(PARRAFOS), "--", pregunta]  # «--»: an article may start with a dash
    cp = T._run_claude(argv, str(folder))
    if cp.returncode != 0:
        raise T.ModelError(f"claude exited {cp.returncode}: {(cp.stderr or cp.stdout)[-300:]}")
    out = T.parse_reply(cp.stdout)
    kept.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


_FRASE = re.compile(r"(?<=[^\W\d_]{4}[.)\]])(?<!Parch\.)(?<!PARCH\.)(?<!Will\.)\s+")


def partir_titulo(titulo: str, maximo: int = MAX_TITULO) -> tuple[str, str]:
    """The headline, and the summary the paper printed under it («Priodi a Marw—Cloch Llanllyfni—Manion»).
    A note printed with no headline comes whole as its title: it is text."""
    frases = _FRASE.split(titulo)
    if len(frases[0]) > SIN_TITULO:
        return "[sin título]", titulo
    n = 1
    while n < len(frases) and len(" ".join(frases[:n + 1])) <= maximo:
        n += 1
    return " ".join(frases[:n]), " ".join(frases[n:])


def ajenas(texto: str, lex: set[str]) -> float:
    """The share of words nobody else printed, names aside: a list of passengers is all surnames and streets."""
    return desconocidas([w.lower() for w in _PAL.findall(texto) if w.islower()], lex)


def cifras(s: str) -> Counter:
    return Counter(re.findall(r"\d+", re.sub(r"(?<=\d)[.,](?=\d{3}\b)", "", s)))


def revisar_traduccion(cy: list[str], es: list[str]) -> str | None:
    """Why a translation does not stand, or None: a paragraph for each, and no figure the Welsh does not print."""
    if len(cy) != len(es):
        return f"{len(es)} paragraphs for {len(cy)}"
    if any(not p.strip() for p in es):
        return "an empty paragraph"
    # «dwy fil» may be written 2.000: a round thousand passes when the Welsh spells thousands out
    miles = bool(re.search(r"\b[mf]il(oedd)?\b", " ".join(cy)))
    nuevas = [n for n in cifras(" ".join(es)) - cifras(" ".join(cy)) if len(n) > 2 and not (miles and n.endswith("000"))]
    return f"figures the Welsh does not print: {', '.join(nuevas)}" if nuevas else None


def pendientes(recortes: Path, textos: Path) -> list[Path]:
    """The clippings that wait: an original.txt, and no text file a person has touched or that is done."""
    out = []
    for f in sorted(recortes.glob("*/*/original.txt")):
        numero = load(f.parent)["numero"]
        if not T.text_file(COLECCION, numero, textos).exists():
            out.append(f.parent)
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("numero", nargs="*", help="only these (default: every one that waits)")
    ap.add_argument("--ver", action="store_true", help="ask and show the refused repairs, write nothing")
    a = ap.parse_args(argv)
    recortes = T.REPO.parent / ".prensa" / "Recortes"
    work = T.work_dir(recortes)
    todos = {load(f.parent)["numero"]: f.parent for f in sorted(recortes.glob("*/*/original.txt"))}
    lista = [todos[n] for n in a.numero] if a.numero else pendientes(recortes, T.TEXTOS)
    lex = lexico(T.TEXTOS, work / "lexico.json")
    impresos = [f.read_text(encoding="utf-8") for f in T.TEXTOS.glob("*/*/*.md")] + [(d / "original.txt").read_text(encoding="utf-8") for d in todos.values()]
    nombres = nombres_impresos(impresos)
    retenidos = 0
    for d in lista:
        meta = load(d)
        numero = meta["numero"]
        tf = T.text_file(COLECCION, numero)
        if tf.exists() and any(x.estado not in ESTADOS_AUTOMATICOS for x in from_markdown(tf.read_text(encoding="utf-8"))[1]):
            print(f"{numero}: read by a person, left as it is")
            continue
        original = " ".join((d / "original.txt").read_text(encoding="utf-8").split())
        folder = work / COLECCION / numero
        r = T.preguntar(lambda: pedir("ocr_prompt.md", original, folder), numero)
        cy, cambios = reparar(original, r["parrafos"] if _liso(" ".join(r["parrafos"]))[:12] == _liso(r["titulo"])[:12] else [r["titulo"], *r["parrafos"]], nombres, lex)
        no = [c for c in cambios if c["motivo"]]
        antes, despues = ajenas(_guiones(original).replace("-", ""), lex), ajenas(" ".join(cy), lex)
        informe = f"{numero}: {len(cambios) - len(no)} repairs, {len(no)} refused, unknown words {antes:.0%} → {despues:.0%}"
        if a.ver:
            print(informe)
            for c in no:
                print(f"  x {c['motivo']}: {c['antes'][:90]} → {c['despues'][:90]}")
        if despues > MAX_DESCONOCIDAS or len(no) > MAX_RECHAZOS * len(original.split()):
            print(f"{informe}: HELD", flush=True)
            retenidos += 1
            continue
        titulo, cuerpo = cy[0], cy[1:]
        q = f"TITULO: {titulo}\n\n" + "\n\n".join(f"[{i}] {p}" for i, p in enumerate(cuerpo, 1))
        tr = T.preguntar(lambda: pedir("traduccion_prompt.md", q, folder), numero)
        es = [re.sub(r"^\[\d+\]\s*", "", p) for p in tr["parrafos"]]
        motivo = revisar_traduccion(cuerpo, es)
        if motivo:
            print(f"{informe}: translation refused ({motivo}), only the Welsh is written")
        if a.ver:
            continue
        def articulo(n: int, titular: str, parrafos: list[str], estado: str, lang: str) -> Articulo:
            t, sumario = partir_titulo(titular)
            return Articulo(n=n, titulo=t, texto="\n\n".join([sumario, *parrafos] if sumario else parrafos), p=meta.get("pagina") or 1,
                            estado=estado, lang=lang, fuente=meta["fuente_url"], ediciones=meta.get("ediciones") or [])
        arts = [articulo(1, titulo, cuerpo, "corregido", "cy")]
        if not motivo:
            arts.insert(0, articulo(2, tr["titulo"], es, "traducido", "es"))
        tf.parent.mkdir(parents=True, exist_ok=True)
        tf.write_text(to_markdown(meta, arts), encoding="utf-8")
        (folder / "reparaciones.json").write_text(json.dumps(cambios, ensure_ascii=False, indent=1), encoding="utf-8")
        print(informe, flush=True)
    return 1 if retenidos else 0


if __name__ == "__main__":
    sys.exit(main())
