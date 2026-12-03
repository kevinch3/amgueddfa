"""A random draw of stretches for the "random recorded Eisteddfod" test (#158): videos of one channel taken
at random, and inside each one stretch at a random place. The same seed gives the same draw.

    python -m scripts.benchmark.draw ../VIDEOS.tsv --have have.txt --skip used.txt --videos 20 --minutes 10 > draw.tsv
"""
from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

CHANNEL = "@eisteddfoddelchubut"   # the one uploader whose permission is on record
SEED = 158


def seconds(duration: str) -> float:
    """"1:02:03", "12:30" or plain seconds."""
    try:
        parts = [float(x) for x in str(duration).split(":")]
    except ValueError:
        return 0.0
    return sum(p * 60 ** k for k, p in enumerate(reversed(parts)))


def draw(videos: list[dict], n: int, minutes: float, seed: int = SEED) -> list[tuple[str, int]]:
    """(video id, start second) for `n` videos long enough to hold a stretch, never two from one video.
    A longer video is no likelier than a short one: every recording counts once."""
    rng = random.Random(seed)
    fit = sorted((v for v in videos if seconds(v["duration"]) >= minutes * 60), key=lambda v: v["video_id"])
    out = []
    for v in rng.sample(fit, min(n, len(fit))):
        out.append((v["video_id"], rng.randrange(0, int(seconds(v["duration"]) - minutes * 60) + 1)))
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("videos", type=Path)
    ap.add_argument("--have", type=Path, help="ids whose audio is at hand, one per line")
    ap.add_argument("--skip", type=Path, help="ids already used in a test or review round")
    ap.add_argument("--videos-n", "--videos", dest="n", type=int, default=20)
    ap.add_argument("--minutes", type=float, default=10)
    a = ap.parse_args()
    ids = lambda p: set(p.read_text().split()) if p else None
    have, skip = ids(a.have), ids(a.skip) or set()
    with a.videos.open(encoding="utf-8") as fh:
        rows = [r for r in csv.DictReader(fh, delimiter="\t") if r["channel_id"] == CHANNEL
                and r["video_id"] not in skip and (have is None or r["video_id"] in have)]
    for vid, start in draw(rows, a.n, a.minutes):
        print(f"{vid}\t{start}\t{a.minutes:g}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
