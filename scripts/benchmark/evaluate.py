"""Run the candidates over a test manifest and score them (#158).

    python -m scripts.benchmark.evaluate run    MANIFEST.jsonl OUT_DIR [--only bangor turbo funnel]
    python -m scripts.benchmark.evaluate report MANIFEST.jsonl OUT_DIR [--csv evaluation-report.csv]

Candidates, each given the whole clip and nothing else (no language told, as in real use):
- `bangor`  techiaith/whisper-large-ft-cy-en-ct2, as the archive runs it (language cy);
- `turbo`   large-v3-turbo choosing the language itself;
- `funnel`  plan B: Bangor's lines, turbo's hearing of each as Spanish, then scripts.reconstruct.mezcla.decide.
`turbo-told` (turbo told the set's language) is the reference for Spanish and English.

`run` appends one JSON line per clip to OUT_DIR/<candidate>.jsonl and skips clips already there, so a stopped
job goes on where it was. One GPU job at a time on KPC.
"""
from __future__ import annotations

import argparse
import csv
import json
import time
from pathlib import Path

from scripts.benchmark.normalise import tagged, tokens
from scripts.benchmark.score import Count, count, count_after_switch

CANDIDATES = ("bangor", "turbo", "turbo-told", "funnel", "parallel")
SR = 16000


def read_rows(path: Path) -> list[dict]:
    return [json.loads(ln) for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]


def reference(row: dict) -> list[tuple[str, str | None]]:
    """The clip's reference words with their languages."""
    lang = None if row["lang"] == "mix" else row["lang"]
    texts = row["text"] if isinstance(row["text"], list) else [row["text"]]
    return [w for t in texts for w in tagged(t, row["style"], "cy" if row["style"] == "chat" else lang)]


def score(rows: list[dict], hyps: dict[str, dict]) -> dict[str, dict]:
    """Per test set: word counts overall, by the language of the reference word, and after a switch;
    seconds of work per second of audio."""
    out: dict[str, dict] = {}
    for r in rows:
        h = hyps.get(r["id"])
        if h is None:
            continue
        ref = reference(r)
        words, langs, hyp = [w for w, _ in ref], [lg for _, lg in ref], tokens(h["text"])
        s = out.setdefault(r["set"], {"clips": 0, "all": Count(), "switch": Count(), "work": 0.0, "audio": 0.0})
        s["clips"] += 1
        s["all"] += count(words, hyp)
        s["switch"] += count_after_switch(words, langs, hyp)
        s["work"] += h["work"]
        s["audio"] += h["audio"]
    return out


def report(manifest: Path, out: Path, csv_path: Path | None) -> list[dict]:
    rows = read_rows(manifest)
    table = []
    from scripts.benchmark.stream_eval import delay_stats
    set_of = {r["id"]: r["set"] for r in rows}
    for f in sorted(out.glob("*.jsonl")):          # every candidate that has run, live runs included
        if f.resolve() == manifest.resolve():
            continue
        cand, hyps = f.stem, {h["id"]: h for h in read_rows(f)}
        for name, s in score(rows, hyps).items():
            pct = lambda c: None if c.wer is None else round(100 * c.wer, 1)
            delays = [d for h in hyps.values() if set_of.get(h["id"]) == name for d in h.get("delays", [])]
            table.append({"set": name, "candidate": cand, "clips": s["clips"], "words": s["all"].words,
                          "wer": pct(s["all"]), "switch_words": s["switch"].words, "switch_wer": pct(s["switch"]),
                          "speed": round(s["work"] / s["audio"], 3) if s["audio"] else None,
                          **delay_stats(delays)})
    table.sort(key=lambda t: (t["set"], t["candidate"]))
    if csv_path and table:
        with csv_path.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(table[0]))
            w.writeheader()
            w.writerows(table)
    return table


# --- running the models (needs faster-whisper and a GPU) ---

def _text(segs) -> str:
    return " ".join(s.text.strip() for s in segs if s.text.strip())


GLOS = "+glos"   # a candidate named "funnel+glos" hears its video's glossary as a hint


def run(manifest: Path, out: Path, only: list[str], compute_type: str = "int8",
        extra: dict[str, str] | None = None, glossary: Path | None = None) -> None:
    """`extra` adds candidates of our own: name -> a CTranslate2 model folder, run with the language guessed.
    `glossary` is the file scripts.benchmark.glossary writes (video id -> terms), for the "+glos" candidates."""
    from scripts.benchmark.glossary import hint, video_of
    from faster_whisper import WhisperModel, decode_audio
    from scripts.colab import pase_mezcla as pm
    from scripts.reconstruct.mezcla import decide

    pm.log(f"CUDA 12 libraries preloaded: {pm.preload_cuda12()}")
    rows = read_rows(manifest)
    out.mkdir(parents=True, exist_ok=True)
    models: dict[str, object] = {}

    def model(name):
        if name not in models:
            models[name] = WhisperModel(name, device="cuda", compute_type=compute_type)
        return models[name]

    terms = json.loads(glossary.read_text(encoding="utf-8")) if glossary else {}

    def plain(name, audio, lang, hot):
        segs, info = model(name).transcribe(audio, language=lang, beam_size=5, vad_filter=False,
                                            condition_on_previous_text=False, hotwords=hot)
        return {"text": _text(list(segs)), "detected": info.language}

    def funnel(audio, hot):
        cy = pm.cy_words(model(pm.CY_MODEL), audio, hot)
        chosen = decide(pm.es_lines(model(pm.ES_MODEL), audio, cy, hot), {})
        return {"text": " ".join(ln.text for ln in chosen), "sides": [ln.lang for ln in chosen]}

    def both(audio, hot):   # the funnel with the two models in parallel (scripts.benchmark.funnel)
        from scripts.benchmark.funnel import parallel
        cy = pm.cy_words(model(pm.CY_MODEL), audio, hot)
        es = [w for s in pm.es_words(model(pm.ES_MODEL), audio, hot) for w in s["words"]]
        chosen = parallel(cy, es)
        return {"text": " ".join(ln.text for ln in chosen), "sides": [ln.lang for ln in chosen]}

    for name in only:
        cand = name.removesuffix(GLOS)
        f = out / f"{name}.jsonl"
        done = {h["id"] for h in read_rows(f)} if f.exists() else set()
        todo = [r for r in rows if r["id"] not in done]
        pm.log(f"{name}: {len(todo)} clips to do")
        with f.open("a", encoding="utf-8") as fh:
            for n, r in enumerate(todo, 1):
                audio = decode_audio(str(manifest.parent / r["audio"]), sampling_rate=SR)
                hot = (hint(terms.get(video_of(r["id"]), [])) or None) if name.endswith(GLOS) else None
                t0 = time.time()
                if extra and cand in extra:
                    h = plain(extra[cand], audio, None, hot)
                elif cand == "bangor":
                    h = plain(pm.CY_MODEL, audio, "cy", hot)
                elif cand == "turbo":
                    h = plain(pm.ES_MODEL, audio, None, hot)
                elif cand == "turbo-told":
                    if r["lang"] == "mix":
                        continue
                    h = plain(pm.ES_MODEL, audio, r["lang"], hot)
                elif cand == "parallel":
                    h = both(audio, hot)
                else:
                    h = funnel(audio, hot)
                h.update(id=r["id"], work=round(time.time() - t0, 3), audio=round(len(audio) / SR, 2))
                fh.write(json.dumps(h, ensure_ascii=False) + "\n")
                fh.flush()
                if n % 100 == 0:
                    pm.log(f"{name}: {n} of {len(todo)}")
    pm.log("done")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("cmd", choices=("run", "report"))
    ap.add_argument("manifest", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", nargs="+", default=list(CANDIDATES))
    ap.add_argument("--model", nargs="*", default=[], metavar="NAME=PATH", help="a model of our own to run")
    ap.add_argument("--csv", type=Path)
    ap.add_argument("--glossary", type=Path, help='video id -> terms, for candidates named "<candidate>+glos"')
    a = ap.parse_args()
    if a.cmd == "run":
        run(a.manifest, a.out, a.only, extra=dict(m.split("=", 1) for m in a.model), glossary=a.glossary)
        return 0
    for t in report(a.manifest, a.out, a.csv):
        print("\t".join(str(t[k]) for k in t))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
