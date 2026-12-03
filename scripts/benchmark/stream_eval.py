"""Live-caption mode for the model comparison (#158): the same test clips, heard as they would arrive.

The audio is fed in steps. At every step the model transcribes all it has heard of the clip so far, and a
word is shown only once two passes in a row agree on it ("local agreement", as in whisper_streaming). The
last pass, when the clip ends, shows the rest. For each word we keep how long after it was spoken it
appeared, counting the model's own working time: a slow model falls behind and its delay grows.

    python -m scripts.benchmark.stream_eval run MANIFEST OUT --only bangor turbo parallel [--step 1.0] [--model NAME=PATH]
    python -m scripts.benchmark.evaluate report MANIFEST OUT     # reads the `<candidate>-live.jsonl` files too

Clips are under 30 s, so the buffer is never cut here; cutting a long buffer is the live service's job.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Callable

from scripts.benchmark.normalise import tokens

SR = 16000
Word = tuple[str, float]          # text, end time in the clip (s)


def agreed(prev: list[Word], cur: list[Word], shown: int) -> int:
    """How many words can be shown now: the start that the last two passes share, never fewer than before."""
    n = 0
    for a, b in zip(prev, cur):
        if tokens(a[0]) != tokens(b[0]):
            break
        n += 1
    return max(shown, n)


def simulate(duration: float, hear: Callable[[float], tuple[list[Word], float]], step: float = 1.0) -> dict:
    """Play a clip of `duration` seconds. `hear(t)` transcribes its first t seconds and returns the words
    and the seconds of work it took. Returns the words shown, each word's delay, and the total work."""
    shown: list[Word] = []
    delays: list[float] = []
    prev: list[Word] = []
    work_total, t = 0.0, min(step, duration)
    while True:
        last = t >= duration
        words, work = hear(min(t, duration))
        work_total += work
        ready = t + work                              # when this pass's words reach the screen
        n = len(words) if last else agreed(prev, words, len(shown))
        for w in words[len(shown):n]:
            shown.append(w)
            delays.append(round(max(0.0, ready - min(w[1], duration)), 3))
        if last:
            break
        prev = words
        t = min(duration, max(t + step, ready))       # a pass that took longer than a step delays the next
    return {"text": " ".join(w for w, _ in shown), "delays": delays, "work": round(work_total, 3)}


def delay_stats(delays: list[float]) -> dict:
    if not delays:
        return {"delay_mean": None, "delay_p95": None}
    d = sorted(delays)
    return {"delay_mean": round(sum(d) / len(d), 2), "delay_p95": round(d[min(len(d) - 1, int(0.95 * len(d)))], 2)}


def run(manifest: Path, out: Path, only: list[str], models: dict[str, str], step: float,
        glossary: Path | None = None) -> None:
    """Candidates: "bangor", "turbo", a model of our own, or "parallel" (both models at every step, the choice
    made by scripts.benchmark.funnel). "<candidate>+glos" gives the models the video's glossary as a hint."""
    import time
    from faster_whisper import WhisperModel, decode_audio
    from scripts.benchmark.evaluate import GLOS, read_rows
    from scripts.benchmark.funnel import parallel, timed
    from scripts.benchmark.glossary import hint, video_of
    from scripts.colab import pase_mezcla as pm

    pm.log(f"CUDA 12 libraries preloaded: {pm.preload_cuda12()}")
    known = {"bangor": (pm.CY_MODEL, "cy"), "turbo": (pm.ES_MODEL, None)}
    known.update({name: (path, None) for name, path in models.items()})
    terms = json.loads(glossary.read_text(encoding="utf-8")) if glossary else {}
    rows = read_rows(manifest)
    out.mkdir(parents=True, exist_ok=True)
    for full in only:
        cand = full.removesuffix(GLOS)
        if cand == "parallel":
            cy_model = WhisperModel(pm.CY_MODEL, device="cuda", compute_type="int8")
            model = WhisperModel(pm.ES_MODEL, device="cuda", compute_type="int8")
        else:
            name, lang = known[cand]
            model = WhisperModel(name, device="cuda", compute_type="int8")
        f = out / f"{full}-live.jsonl"
        done = {h["id"] for h in read_rows(f)} if f.exists() else set()
        todo = [r for r in rows if r["id"] not in done]
        pm.log(f"{full} live: {len(todo)} clips to do")
        with f.open("a", encoding="utf-8") as fh:
            for n, r in enumerate(todo, 1):
                audio = decode_audio(str(manifest.parent / r["audio"]), sampling_rate=SR)

                hot = (hint(terms.get(video_of(r["id"]), [])) or None) if full.endswith(GLOS) else None

                def hear(t: float) -> tuple[list[Word], float]:
                    t0 = time.time()
                    heard = audio[:int(t * SR)]
                    if cand == "parallel":
                        es = [w for s in pm.es_words(model, heard, hot) for w in s["words"]]
                        return timed(parallel(pm.cy_words(cy_model, heard, hot), es)), time.time() - t0
                    segs, _ = model.transcribe(heard, language=lang, beam_size=5, vad_filter=False,
                                               condition_on_previous_text=False, word_timestamps=True, hotwords=hot)
                    words = [(w.word.strip(), w.end) for s in segs for w in (s.words or []) if w.word.strip()]
                    return words, time.time() - t0

                h = simulate(len(audio) / SR, hear, step)
                h.update(id=r["id"], audio=round(len(audio) / SR, 2))
                fh.write(json.dumps(h, ensure_ascii=False) + "\n")
                fh.flush()
                if n % 100 == 0:
                    pm.log(f"{full} live: {n} of {len(todo)}")
        del model
        cy_model = None
    pm.log("done")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("cmd", choices=("run",))
    ap.add_argument("manifest", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--only", nargs="+", required=True)
    ap.add_argument("--model", nargs="*", default=[], metavar="NAME=PATH")
    ap.add_argument("--step", type=float, default=1.0)
    ap.add_argument("--glossary", type=Path, help='video id -> terms, for candidates named "<candidate>+glos"')
    a = ap.parse_args()
    run(a.manifest, a.out, a.only, dict(m.split("=", 1) for m in a.model), a.step, a.glossary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
