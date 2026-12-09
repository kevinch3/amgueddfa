"""The transcription pilot: 20 pages read three times, and what that says.

Each page is read twice with the library's machine text as a hint (two independent
readings) and once with no hint (how a lender's paper copy will be read). Nothing is
written to the text files. The report says how often the checker passes, how much two
readings of the same page agree, how the spelling changes, and how long a page takes.

  python3 -m scripts.prensa.piloto --run            # ask what is not kept yet (resumable)
  python3 -m scripts.prensa.piloto --report docs/research/2026-12-prensa-transcripcion-piloto.md
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from pathlib import Path

from scripts.prensa import checker
from scripts.prensa import transcribir as T

# Twenty pages across the seven years: front pages and inner pages, news, lists, family
# notices and advertising, an Eisteddfod programme and its results, issues of 4 and 8 pages.
PAGINAS = [
    ("1913-03-07", 1), ("1913-11-28", 1), ("1913-11-28", 2),
    ("1914-03-13", 3), ("1914-10-16", 2), ("1914-07-10", 7),
    ("1915-02-19", 1), ("1915-08-06", 2), ("1915-10-22", 8),
    ("1916-04-21", 4), ("1916-09-15", 1), ("1916-12-01", 5),
    ("1917-02-23", 1), ("1917-06-15", 6), ("1917-11-30", 2),
    ("1918-03-15", 6), ("1918-08-02", 3), ("1918-11-01", 3),
    ("1919-03-28", 5), ("1919-11-14", 2),
]
PASES = [("pista-1", True, 1), ("pista-2", True, 2), ("sin-pista", False, 1)]


def page_words(reply: dict) -> list[str]:
    return checker.words("\n".join(p for a in reply["articulos"] for p in a["parrafos"]))


def select(store: Path) -> list[T.Pagina]:
    folders = T.issue_folders(store)
    out = []
    for numero, p in PAGINAS:
        if numero not in folders:
            raise SystemExit(f"pilot page not in the store: {numero}")
        pages = T.paginas(folders[numero])
        out.append(pages[min(p, len(pages)) - 1])
    return out


def run(store: Path, model: str, only: set[str]) -> int:
    work = T.work_dir(store) / "piloto"
    errors = 0
    for pg in select(store):
        for name, pista, pase in PASES:
            if only and name not in only:
                continue
            t0 = time.time()
            try:
                r = T.ask(pg, work, pista=pista, pase=pase, model=model)
            except T.ModelError as e:
                errors += 1
                print(f"{pg.numero} p{pg.p} {name}: ERROR {e}", file=sys.stderr, flush=True)
                if errors >= 3:
                    print("three errors in a row: stopping (usage limit?). Run again to resume.", file=sys.stderr)
                    return 2
                continue
            errors = 0
            print(f"{pg.numero} p{pg.p} {name}: {len(r['articulos'])} articles, {(r.get('_ms') or 0) / 1000:.0f}s"
                  f"{'' if time.time() - t0 > 2 else ' (kept)'}", flush=True)
    return 0


def report(store: Path, model: str) -> str:
    work = T.work_dir(store) / "piloto"
    lex = checker.lexico(T.TEXTOS, T.work_dir(store) / "lexico.json")
    rows, secs, usd = [], [], []
    tot = {"arts": 0, "ok": 0, "words_ocr": 0, "words_new": 0, "ileg": 0}
    for pg in select(store):
        got = {}
        for name, pista, pase in PASES:
            f = work / pg.coleccion / pg.numero / f"p{pg.p:02d}" / f"respuesta-{T.reply_key(pg, pista, pase, model)}.json"
            if f.exists():
                got[name] = json.loads(f.read_text(encoding="utf-8"))
        if "pista-1" not in got:
            rows.append(f"| {pg.numero} p{pg.p} | not read yet | | | | | | |")
            continue
        r1 = got["pista-1"]
        juicios = checker.revisar(pg.articulos, r1, lex)
        ok = sum(j.ok for j in juicios)
        ocr = checker.words("\n".join(a.texto for a in pg.articulos))
        w1 = page_words(r1)
        ag2 = checker.parecido(w1, page_words(got["pista-2"])) if "pista-2" in got else None
        ag3 = checker.parecido(w1, page_words(got["sin-pista"])) if "sin-pista" in got else None
        ileg = sum(p.count(checker.ILEGIBLE) for a in r1["articulos"] for p in a["parrafos"])
        for r in got.values():
            if r.get("_ms"):
                secs.append(r["_ms"] / 1000)
            if r.get("_usd"):
                usd.append(r["_usd"])
        tot["arts"] += len(juicios); tot["ok"] += ok; tot["words_ocr"] += len(ocr); tot["words_new"] += len(w1); tot["ileg"] += ileg
        fmt = lambda x: "–" if x is None else f"{x:.3f}"
        rows.append(f"| {pg.numero} p{pg.p} | {len(ocr):,} | {ok}/{len(juicios)} | {checker.desconocidas(ocr, lex):.3f} | "
                    f"{checker.desconocidas(w1, lex):.3f} | {fmt(ag2)} | {fmt(ag3)} | {ileg} |")
    head = ["| Page | Words (machine) | Articles passing | Unknown words, machine | Unknown words, transcription | Two readings agree | Hint vs no hint | `[ilegible]` |",
            "|---|---|---|---|---|---|---|---|"]
    pace = statistics.mean(secs) if secs else 0
    lines = [f"Model: `{model}`. Pages read: {sum('not read' not in r for r in rows)} of {len(rows)}.", "",
             *head, *rows, "",
             f"- Articles passing the checker: {tot['ok']} of {tot['arts']}.",
             f"- Words: {tot['words_ocr']:,} in the machine text, {tot['words_new']:,} transcribed; `[ilegible]` marks: {tot['ileg']}.",
             f"- Time per reading: mean {pace:.0f} s, median {statistics.median(secs) if secs else 0:.0f} s, longest {max(secs, default=0):.0f} s ({len(secs)} readings).",
             f"- The whole run (2,204 pages, one reading each) at this pace: {2204 * pace / 3600:.0f} hours of model time.",
             f"- API-equivalent cost the tool reports (not billed on the subscription): mean ${statistics.mean(usd) if usd else 0:.2f} a reading."]
    return "\n".join(lines) + "\n"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--store", default=str(T.REPO.parent / ".prensa" / "Y_Drafod"))
    ap.add_argument("--model", default=T.MODEL)
    ap.add_argument("--run", action="store_true")
    ap.add_argument("--only", action="append", default=[], help="pista-1, pista-2 or sin-pista")
    ap.add_argument("--report", help="write the numbers (Markdown) to this file, or - for the screen")
    a = ap.parse_args(argv)
    code = run(Path(a.store), a.model, set(a.only)) if a.run else 0
    if a.report:
        text = report(Path(a.store), a.model)
        print(text) if a.report == "-" else Path(a.report).write_text(text, encoding="utf-8")
    return code


if __name__ == "__main__":
    raise SystemExit(main())
