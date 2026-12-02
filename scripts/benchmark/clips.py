"""Clips for the Patagonian test set: 5-20 s stretches of speech cut on the mixed pass's line times.

Input rows are the es-lines file of the mixed pass (scripts/colab/pase_mezcla.py): each Bangor line with both
models' texts and mean word probabilities. A clip is a run of neighbouring lines; its draft text is what the
funnel (scripts/reconstruct/mezcla.decide) would publish, and both models' full texts are kept so the reviewer
can pick the better one before correcting.
"""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

from scripts.reconstruct.mezcla import decide

MIN_S, MAX_S = 5.0, 20.0
GAP = 1.5  # s: a longer silence between two lines ends the clip
SURE = 0.6  # a line neither model hears this surely is music, noise or overlap: it ends the clip and is left out
RATE_MIN = 1.0  # words per second: slower than this is singing or a text with holes
PAD = 0.2  # s of audio kept on each side of a cut clip
RATE = 16000


def _sure(r: dict) -> bool:
    return bool(r["cy_words"]) and max(r["cy_p"], r["es_p"] if r["es_words"] else 0.0) >= SURE


def _clip(video: str, rows: list[dict]) -> dict:
    lines = decide(rows, {})
    langs = {ln.lang for ln in lines}
    return {
        "id": f"{video}-{int(round(rows[0]['s'] * 10)):06d}",
        "video": video,
        "s": rows[0]["s"],
        "e": rows[-1]["e"],
        "text": " ".join(ln.text for ln in lines),
        "lang": "mix" if len(langs) > 1 else next(iter(langs), "cy"),
        "cy": " ".join(r["cy"] for r in rows if r["cy"]),
        "es": " ".join(r["es"] for r in rows if r["es"]),
    }


def candidates(video: str, rows: list[dict]) -> list[dict]:
    """Every clip of MIN_S..MAX_S the rows give: runs of sure lines less than GAP apart, closed before they
    pass MAX_S. Shorter runs and unsure lines are dropped."""
    out, run = [], []

    def close():
        if run and run[-1]["e"] - run[0]["s"] >= MIN_S:
            c = _clip(video, list(run))
            if len(c["text"].split()) >= RATE_MIN * (c["e"] - c["s"]):
                out.append(c)
        run.clear()

    for r in sorted(rows, key=lambda r: r["s"]):
        if not _sure(r) or r["e"] - r["s"] > MAX_S:
            close()
            continue
        if run and (r["s"] - run[-1]["e"] > GAP or r["e"] - run[0]["s"] > MAX_S):
            close()
        run.append(r)
    close()
    return out


def choose(clips: list[dict], seconds: dict[str, float]) -> list[dict]:
    """Clips up to `seconds` of audio per draft language, taken in turn from each video so no recording
    fills a language by itself; inside a video, spread over its length rather than from its start."""
    out = []
    for lang, want in seconds.items():
        by_video: dict[str, list[dict]] = {}
        for c in clips:
            if c["lang"] == lang:
                by_video.setdefault(c["video"], []).append(c)
        queues = [_spread(v) for v in by_video.values()]
        got = 0.0
        while got < want and any(queues):
            for q in queues:
                if q and got < want:
                    c = q.pop(0)
                    out.append(c)
                    got += c["e"] - c["s"]
    return out


def _spread(clips: list[dict]) -> list[dict]:
    """The same clips, middle first, then the middles of each half, and so on."""
    out, parts = [], [sorted(clips, key=lambda c: c["s"])]
    while parts:
        nxt = []
        for p in parts:
            if p:
                m = len(p) // 2
                out.append(p[m])
                nxt += [p[:m], p[m + 1:]]
        parts = nxt
    return out


def cut(audio: Path, s: float, e: float, out: Path) -> None:
    """The stretch s..e of `audio` (plus PAD on each side) as 16 kHz mono wav."""
    out.parent.mkdir(parents=True, exist_ok=True)
    a = max(0.0, s - PAD)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.2f}", "-t", f"{e + PAD - a:.2f}", "-i", str(audio),
                    "-ac", "1", "-ar", str(RATE), str(out)], check=True)


def main() -> int:
    ap = argparse.ArgumentParser(description="clips to review, from a folder of mixed-pass es-lines files")
    ap.add_argument("pase", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--minutes", nargs="+", default=["mix=25", "cy=15", "es=15"], metavar="LANG=MIN")
    a = ap.parse_args()
    clips = []
    for f in sorted(a.pase.glob("*.es-lines.json")):
        d = json.loads(f.read_text())
        clips += candidates(d["id"], d["lines"])
    want = {k: float(v) * 60 for k, v in (m.split("=") for m in a.minutes)}
    chosen = choose(clips, want)
    a.out.write_text(json.dumps(chosen, ensure_ascii=False, indent=1))
    for lang in want:
        secs = sum(c["e"] - c["s"] for c in chosen if c["lang"] == lang)
        print(f"{lang}: {sum(c['lang'] == lang for c in chosen)} clips, {secs / 60:.1f} min")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
