"""Transcribe press issues from their page images, a page at a time.

Each page goes to Claude through Claude Code's non-interactive mode, on the maintainer's
subscription (no API key), as six tiles (scripts/prensa/tiles.py) with, when the issue
has one, the library's machine text as a hint of which articles are there. The reply is
kept by the hash of what was sent (`../.prensa/_transcripcion/`), checked
(scripts/prensa/checker.py) and written into the issue's text file: an article that
passes becomes `estado=transcrito`, one that does not stays as it was and is reported.

  python3 -m scripts.prensa.transcribir --numero 1913-11-28            # every page of an issue
  python3 -m scripts.prensa.transcribir --numero 1913-11-28 --pagina 1 --dry-run
  python3 -m scripts.prensa.transcribir --pendientes --max 20           # next pages in run order
  python3 -m scripts.prensa.transcribir --pendientes --guardadas        # write what a run has already read

One job at a time. At the usage limit it sleeps until the reset the error names, then reads
on; other errors stop it at three in a row. It picks up where it left: replies already kept
are not asked again.
"""
from __future__ import annotations

import argparse
import re
import hashlib
import json
import subprocess
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable

from scripts.prensa import checker, y_gastada
from scripts.prensa.numero import Articulo, from_markdown, load, to_markdown
from scripts.prensa.tiles import cut

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
TEXTOS = REPO / "src" / "data" / "prensa"
MODEL = "claude-sonnet-5-5"
EFFORT = "medium"
PROMPT = HERE / "transcripcion_prompt.md"
SCHEMA = HERE / "transcripcion_schema.json"


def prompt_de(coleccion: str) -> Path:
    """The rules a title is read with: its own file (`transcripcion_prompt.<id>.md`) or the common one.
    A file per title, because a change to the common one re-asks every page kept."""
    propio = HERE / f"transcripcion_prompt.{coleccion}.md"
    return propio if propio.exists() else PROMPT


TIMEOUT = 1500
# What changes a reply: bump when the prompt's meaning, the tiles or the model change.
VERSION = 1


class ModelError(Exception):
    pass


MARGEN = 300  # seconds after the named reset, so the first question is not refused again
_RESET = re.compile(r"resets\s+(\d{1,2})(?::(\d{2}))?\s*([ap]m)(?:\s*\(([^)]+)\))?", re.I)


def es_limite(msg: str) -> bool:
    """The account's usage limit, as `claude -p` reports it, not a fault of the page."""
    return "usage_limit_reached" in msg or "hit your" in msg


def espera(msg: str, ahora: datetime | None = None) -> int:
    """Seconds to sleep for a usage-limit error: to the reset it names («resets 4:40pm
    (Europe/Stockholm)») plus a margin, or half an hour when no time can be read."""
    m = _RESET.search(msg)
    if not m:
        return 1800
    h, mi, ampm, zona = int(m[1]) % 12, int(m[2] or 0), m[3].lower(), m[4]
    h += 12 if ampm == "pm" else 0
    try:
        from zoneinfo import ZoneInfo
        tz = ZoneInfo(zona) if zona else None
    except Exception:
        tz = None
    ahora = ahora or datetime.now().astimezone()
    local = ahora.astimezone(tz) if tz else ahora
    reset = local.replace(hour=h, minute=mi, second=0, microsecond=0)
    if reset <= local:
        reset += timedelta(days=1)
    return int((reset - local).total_seconds()) + MARGEN


def preguntar(pedir: Callable[[], dict], quien: str, dormir: Callable[[float], None] = time.sleep) -> dict:
    """Ask, and at the usage limit sleep to the reset and ask again, as often as it takes.
    Any other error goes up to the caller."""
    while True:
        try:
            return pedir()
        except ModelError as e:
            if not es_limite(str(e)):
                raise
            s = espera(str(e))
            print(f"{quien}: usage limit; sleeping {s // 60} min to the reset", file=sys.stderr, flush=True)
            dormir(s)


@dataclass
class Pagina:
    coleccion: str
    numero: str
    p: int  # 1-based
    imagen: Path
    articulos: list[Articulo]  # the ones that start on this page (empty without a hint)


def work_dir(store: Path) -> Path:
    return store.parent / "_transcripcion"


def issue_folders(store: Path) -> dict[str, Path]:
    """numero → folder, for every issue of a collection's store."""
    return {json.loads(f.read_text(encoding="utf-8"))["numero"]: f.parent for f in sorted(store.glob("*/*/numero.json"))}


def text_file(coleccion: str, numero: str, textos: Path = TEXTOS) -> Path:
    return textos / coleccion / numero[:4] / f"{numero}.md"


def paginas(folder: Path, textos: Path = TEXTOS) -> list[Pagina]:
    meta = load(folder)
    tf = text_file(meta["coleccion"], meta["numero"], textos)
    arts = from_markdown(tf.read_text(encoding="utf-8"))[1] if tf.exists() else []
    return [Pagina(meta["coleccion"], meta["numero"], k, folder / pg["archivo"], [a for a in arts if a.p == k])
            for k, pg in enumerate(meta["paginas"], 1)]


def page_prompt(pg: Pagina, tiles: list, pista: bool) -> str:
    out = [f"PAGE {pg.p} of the issue of {pg.numero[:10]}.", "", "TILES:"]
    out += [f"- {path} ({t.where})" for t, path in tiles]
    if pista and pg.articulos:
        out += ["", "ARTICLES:"]
        for a in pg.articulos:
            out += [f"### n={a.n} · {a.titulo}", a.texto, ""]
    else:
        out += ["", "No ARTICLES are given: find them yourself (rule 9)."]
    return "\n".join(out)


def argv_for(prompt: str, model: str = MODEL, effort: str = EFFORT, reglas: Path = PROMPT) -> list[str]:
    return ["claude", "-p", "--model", model, "--effort", effort, "--tools", "Read", "--allowedTools", "Read",
            "--strict-mcp-config", "--mcp-config", '{"mcpServers": {}}', "--no-session-persistence",
            "--output-format", "json", "--system-prompt-file", str(reglas),
            "--json-schema", SCHEMA.read_text(encoding="utf-8"), prompt]


def _run_claude(argv: list[str], cwd: str) -> subprocess.CompletedProcess:
    return subprocess.run(argv, cwd=cwd, capture_output=True, text=True, timeout=TIMEOUT)


def parse_reply(stdout: str) -> dict:
    try:
        events = json.loads(stdout)
    except ValueError as e:
        raise ModelError("output is not JSON") from e
    events = events if isinstance(events, list) else [events]
    results = [e for e in events if isinstance(e, dict) and e.get("type") == "result"]
    if not results or results[-1].get("is_error") or not isinstance(results[-1].get("structured_output"), dict):
        raise ModelError(f"no structured output: {str(results[-1:])[:300]}")
    out = dict(results[-1]["structured_output"])
    out["_ms"] = results[-1].get("duration_ms")
    out["_usd"] = results[-1].get("total_cost_usd")
    return out


def reply_key(pg: Pagina, pista: bool, pase: int, model: str, effort: str = EFFORT) -> str:
    """The hash of everything the reply depends on: the image, the hint, the rules, the model, the pass."""
    h = hashlib.sha256()
    h.update(pg.imagen.read_bytes())
    h.update(prompt_de(pg.coleccion).read_bytes() + SCHEMA.read_bytes())
    h.update(json.dumps([VERSION, model, pista, pase, [(a.n, a.titulo, a.texto) for a in pg.articulos] if pista else None],
                        ensure_ascii=False).encode())
    if effort != EFFORT:  # the replies kept before the effort could be chosen keep their name
        h.update(effort.encode())
    return h.hexdigest()[:16]


def guardada(pg: Pagina, work: Path, *, pista: bool = True, pase: int = 1, model: str = MODEL) -> dict | None:
    """The reply already kept for this page and question, if any (no model is asked)."""
    kept = work / pg.coleccion / pg.numero / f"p{pg.p:02d}" / f"respuesta-{reply_key(pg, pista, pase, model)}.json"
    return json.loads(kept.read_text(encoding="utf-8")) if kept.exists() else None


def ultima(pg: Pagina, work: Path) -> dict | None:
    """The newest reading kept for this page, whatever question it answered. Writing a page's
    other articles changes its question (the hint), not the image: a held article's reading
    stands, and a second look need not ask again."""
    folder = work / pg.coleccion / pg.numero / f"p{pg.p:02d}"
    kept = sorted(folder.glob("respuesta-*.json"), key=lambda f: f.stat().st_mtime) if folder.exists() else []
    return json.loads(kept[-1].read_text(encoding="utf-8")) if kept else None


def completos(todo: list[Pagina], work: Path, *, pista: bool = True, model: str = MODEL) -> list[Pagina]:
    """The pages of the issues whose every page in `todo` already has its reply kept: a batch goes out
    as whole issues (the site shows only new text, so a half-read issue would lose pages of text)."""
    falta = {pg.numero for pg in todo if guardada(pg, work, pista=pista, model=model) is None}
    return [pg for pg in todo if pg.numero not in falta]


def ask(pg: Pagina, work: Path, *, pista: bool = True, pase: int = 1, model: str = MODEL, effort: str = EFFORT,
        run: Callable[[list[str], str], subprocess.CompletedProcess] = _run_claude) -> dict:
    """The model's reading of one page, from the cache when the same question was asked before."""
    folder = work / pg.coleccion / pg.numero / f"p{pg.p:02d}"
    kept = folder / f"respuesta-{reply_key(pg, pista, pase, model, effort)}.json"
    if kept.exists():
        return json.loads(kept.read_text(encoding="utf-8"))
    tiles = cut(pg.imagen, folder / "tiles")
    try:
        cp = run(argv_for(page_prompt(pg, tiles, pista), model, effort, reglas=prompt_de(pg.coleccion)), str(folder))
    except subprocess.TimeoutExpired as e:
        raise ModelError(f"timeout after {e.timeout}s") from e
    if cp.returncode != 0:
        raise ModelError(f"claude exited {cp.returncode}: {(cp.stderr or cp.stdout)[-300:]}")
    out = parse_reply(cp.stdout)
    out["_pista"], out["_pase"], out["_model"], out["_effort"] = pista, pase, model, effort
    kept.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out


def apply(pg: Pagina, reply: dict, lexico: set[str], textos: Path = TEXTOS, dry_run: bool = False, rehacer: bool = False) -> list[checker.Juicio]:
    """Write the articles of a page that pass the checker into the issue's text file. Only machine
    text is replaced: an article a person reviewed is never touched, and one already transcribed
    only with `rehacer` (a better pass)."""
    juicios = checker.revisar(pg.articulos, reply, lexico)
    libres = {a.n for a in pg.articulos if a.estado == "ocr" or (rehacer and a.estado == "transcrito")}
    ok = {j.n for j in juicios if j.ok} & libres
    if dry_run or not ok:
        return juicios
    tf = text_file(pg.coleccion, pg.numero, textos)
    head, _, _ = tf.read_text(encoding="utf-8")[4:].partition("\n---\n")
    arts = from_markdown(tf.read_text(encoding="utf-8"))[1]
    nuevos = {a["n"]: a for a in reply["articulos"]}
    for a in arts:
        if a.p == pg.p and a.n in ok:
            r = nuevos[a.n]
            a.texto = "\n\n".join(p.strip() for p in r["parrafos"] if p.strip())
            a.titulo = r["titulo"].strip() or a.titulo
            a.lang, a.estado = r["lang"], "transcrito"
    # Keep the front matter as it is; only the articles are rewritten.
    body = to_markdown({"coleccion": pg.coleccion, "fecha": pg.numero[:10], "numero": pg.numero, "titulo": "x", "paginas": []}, arts)
    tf.write_text("---\n" + head + "\n---\n" + body.partition("\n---\n")[2], encoding="utf-8")
    return juicios


def crear_texto(folder: Path, replies: list[dict], textos: Path = TEXTOS) -> Path:
    """The text file of an issue that has none (a lender's paper copy, read with no hint): the
    articles the model found on each page, numbered through the issue in reading order.
    Refuses to replace an existing file: that one is corrected article by article."""
    meta = load(folder)
    tf = text_file(meta["coleccion"], meta["numero"], textos)
    if tf.exists():
        raise FileExistsError(f"{tf} exists: transcribe it with its articles as the hint")
    if len(replies) != len(meta["paginas"]):
        raise ValueError(f"{meta['numero']}: {len(replies)} pages read of {len(meta['paginas'])}")
    arts: list[Articulo] = []
    for p, reply in enumerate(replies, 1):
        for r in sorted(reply["articulos"], key=lambda r: r["n"]):
            texto = "\n\n".join(x.strip() for x in r["parrafos"] if x.strip())
            if texto:
                arts.append(Articulo(len(arts) + 1, r["titulo"].strip() or "[sin título]", texto, p=p, tipo=r["tipo"], estado="transcrito", lang=r["lang"]))
    tf.parent.mkdir(parents=True, exist_ok=True)
    tf.write_text(to_markdown(meta, arts), encoding="utf-8")
    return tf


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--store", default=str(REPO.parent / ".prensa" / "Y_Drafod"))
    ap.add_argument("--numero", action="append", default=[])
    ap.add_argument("--pagina", type=int)
    ap.add_argument("--pendientes", action="store_true", help="pages with an article still `ocr`, in run order")
    ap.add_argument("--max", type=int, default=0, help="stop after this many pages asked")
    ap.add_argument("--sin-pista", action="store_true", help="do not give the machine text (a paper copy has none)")
    ap.add_argument("--model", default=MODEL)
    ap.add_argument("--faltan", action="store_true", help="with --dry-run: only pages with no reading kept, whatever model or rules read it (a change of rules does not ask the rest again)")
    ap.add_argument("--effort", default=EFFORT, choices=("low", "medium", "high"))
    ap.add_argument("--dry-run", action="store_true", help="ask and check, do not write the text files")
    ap.add_argument("--guardadas", action="store_true", help="only pages whose reply is already kept: write a batch while a run fills the store, asking nothing")
    ap.add_argument("--completos", action="store_true", help="with --guardadas: only issues whose every page waiting is kept, so an issue is never half new text")
    ap.add_argument("--retenidos", action="store_true", help="held articles: check them again against the newest reading kept for their page, asking nothing")
    ap.add_argument("--rehacer", action="store_true", help="also replace articles already `transcrito` (never `revisado`)")
    a = ap.parse_args(argv)
    store = Path(a.store)
    work = work_dir(store)
    folders = issue_folders(store)
    lexico = checker.lexico(TEXTOS, work / "lexico.json")
    todo: list[Pagina] = []
    numeros = a.numero or (checker.orden(folders, TEXTOS) if a.pendientes else [])
    for n in numeros:
        for pg in paginas(folders[n]):
            if a.pagina and pg.p != a.pagina:
                continue
            if a.pendientes and not any(x.estado == "ocr" for x in pg.articulos):
                continue
            todo.append(pg)
    if a.faltan:
        todo = [pg for pg in todo if ultima(pg, work) is None]
    if a.completos:
        todo = completos(todo, work, pista=not a.sin_pista, model=a.model)
    asked = errors = 0
    sin_texto: dict[str, list[dict]] = {}
    for pg in todo:
        if a.max and asked >= a.max:
            break
        t0 = time.time()
        # A page with no hint is written from its newest reading, whatever model and rules read it.
        ya = ultima(pg, work) if a.guardadas and a.sin_pista else guardada(pg, work, pista=not a.sin_pista, model=a.model) if a.guardadas else None
        if a.guardadas and ya is None:
            continue
        try:
            reply = ya or (ultima(pg, work) if a.retenidos else None) if a.guardadas or a.retenidos else preguntar(lambda: ask(pg, work, pista=not a.sin_pista, model=a.model, effort=a.effort), f"{pg.numero} p{pg.p}")
        except ModelError as e:
            errors += 1
            print(f"{pg.numero} p{pg.p}: ERROR {e}", file=sys.stderr)
            if errors >= 3:
                print("three errors in a row: stopping (usage limit?)", file=sys.stderr)
                return 2
            continue
        if reply is None:
            continue
        errors = 0
        asked += 1
        if a.sin_pista and not text_file(pg.coleccion, pg.numero).exists():
            # An issue with no text yet: its pages are gathered and written together below.
            sin_texto.setdefault(pg.numero, []).append(reply)
            print(f"{pg.numero} p{pg.p}: {len(reply['articulos'])} articles found, {time.time() - t0:.0f}s", flush=True)
            continue
        juicios = apply(pg, reply, lexico, dry_run=a.dry_run or a.sin_pista, rehacer=a.rehacer)
        bad = [j for j in juicios if not j.ok]
        print(f"{pg.numero} p{pg.p}: {len(juicios) - len(bad)}/{len(juicios)} articles ok, {time.time() - t0:.0f}s"
              + "".join(f"\n   a{j.n}: {j.motivo}" for j in bad), flush=True)
    for numero, replies in sin_texto.items():
        if a.dry_run or a.pagina:
            continue
        try:
            print(f"{numero}: text file written, {crear_texto(folders[numero], replies)}")
        except ValueError as e:
            print(f"{numero}: not written ({e}); run it again to finish its pages", file=sys.stderr)
    if not a.dry_run:
        archivos, palabras = y_gastada.arreglar_archivos(TEXTOS)
        print(f"worn y written as y: {palabras} words in {archivos} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
