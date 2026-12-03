"""Training manifest for the trilingual model (#158): one JSON line per sample, audio as 16 kHz mono FLAC.

Fields: `id`, `source`, `audio` (path beside the manifest), `text` (what the model must write: the words as
spoken, with case and punctuation, without the source's annotation marks), `lang` (es / cy / en / mix),
`token` (the Whisper language token the sample is trained under), `speaker_id` when the source gives one,
`secs`, `split` ("train"), and `parts` for a joined sample.

    python -m scripts.train.build_training_manifest DATASETS OUT [--pilot] [--caps btb=300 slr61=300 …]
                                                    [--mixed 0.25] [--jobs 6]

Only the publishers' training parts are read, so no test clip or test speaker gets in. Sung pieces, lyrics
and rebuilt video text are never sources. The Patagonia corpus is not a source (evaluation only).

Mixed speech is made by joining clips of different languages into one sample of at most MIX_MAX seconds.
A joined sample is trained under the language token of its first part: that is the token Whisper itself
would pick when it hears the start of such audio.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import random
import re
import subprocess
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SEED = 158
RATE = 16000
MAX_S, MIN_S = 30.0, 1.0      # Whisper hears 30 s at a time
MIX_MAX = 28.0
# source -> language. Order is the order of the manifest.
SOURCES = {"btb": "cy", "arfor": "cy", "cv-cy": "cy", "cv-cy-spont": "cy",
           "slr61": "es", "cv-es-rio": "es",
           "slr83": "en", "cv-en-gb": "en", "cv-en-ie": "en"}
PILOT = {"btb": 300, "arfor": 300, "cv-cy": 150, "cv-cy-spont": 50, "slr61": 300, "cv-es-rio": 300,
         "slr83": 300, "cv-en-gb": 150, "cv-en-ie": 50}
_CV = {"cv-cy": "x-*27-0-welsh*", "cv-es-rio": "x-*riopla*", "cv-en-gb": "x-*britis*", "cv-en-ie": "x-*irish*"}
_SLR83 = {"we": "welsh", "ir": "irish", "mi": "midlands", "no": "northern", "sc": "scottish", "so": "southern"}

_APOS = str.maketrans({"’": "'", "‘": "'", "`": "'", "´": "'", "ʼ": "'"})
_ANGLE_TAG = re.compile(r"<[^<>\s]*>")
_BRACES = re.compile(r"\{([^{}|]*)\|[^{}]*\}")
_STARS = re.compile(r"\*([^*]*)\*")


def target(text: str, bangor: bool = False) -> str:
    """The text the model learns to write. Bangor's marks go, the words they wrap stay."""
    text = unicodedata.normalize("NFC", text).translate(_APOS)
    if bangor:
        text = _STARS.sub(r"\1", _ANGLE_TAG.sub(" ", _BRACES.sub(r"\1", text)))
    return " ".join(text.split())


def select(rows: list[dict], caps: dict[str, int], seed: int = SEED) -> list[dict]:
    """At most caps[source] rows per source (all of them when the source has no cap), the same every time,
    spread over speakers where the source names them: one clip per speaker in turn."""
    out = []
    for source in SOURCES:
        mine = [r for r in rows if r["source"] == source]
        rng = random.Random(f"{seed}-{source}")
        rng.shuffle(mine)
        cap = caps.get(source)
        if cap is not None and cap < len(mine):
            by_speaker: dict = {}
            for r in mine:
                by_speaker.setdefault(r.get("speaker_id") or r["id"], []).append(r)
            queues, mine = list(by_speaker.values()), []
            while len(mine) < cap:
                for q in queues:
                    if q and len(mine) < cap:
                        mine.append(q.pop())
        out += mine
    return out


def joins(rows: list[dict], share: float, seed: int = SEED, max_s: float = MIX_MAX) -> list[dict]:
    """Joined samples so that `share` of the final set's audio time is mixed speech. Each takes 2 or 3 clips, neighbours
    never in the same language, under max_s in all. A clip goes into one join at most (and stays in the set
    on its own too)."""
    if not 0 <= share < 1:
        raise ValueError("share must be in [0, 1)")
    rng = random.Random(f"{seed}-mix")
    pools: dict[str, list[dict]] = {}
    for r in rows:
        if r["lang"] in ("cy", "es", "en"):
            pools.setdefault(r["lang"], []).append(r)
    for p in pools.values():
        rng.shuffle(p)
    want, have, out, misses = sum(r["secs"] for r in rows) * share / (1 - share), 0.0, [], 0
    while have < want and misses < 50:
        langs = [l for l, p in pools.items() if p]
        if len(langs) < 2:
            break
        parts, total = [], 0.0
        for _ in range(rng.choice((2, 2, 3))):
            options = [l for l in langs if pools[l] and (not parts or l != parts[-1]["lang"])]
            if not options:
                break
            # Welsh and Spanish meet most often in the hall, so they are drawn twice as often as English
            lang = rng.choice([l for l in options for _ in range(1 if l == "en" else 2)])
            r = pools[lang].pop()
            if total + r["secs"] > max_s:
                pools[lang].insert(0, r)             # too long for this one: back in the queue
                continue
            parts.append(r)
            total += r["secs"]
        if len(parts) < 2:
            for r in parts:
                pools[r["lang"]].insert(0, r)
            misses += 1
            continue
        misses, have = 0, have + total
        out.append({"id": f"mix-{len(out):06d}", "source": "joined", "text": " ".join(p["text"] for p in parts),
                    "lang": "mix", "token": parts[0]["lang"], "speaker_id": None, "secs": round(total, 2),
                    "split": "train", "parts": [p["id"] for p in parts]})
    return out


# ---- reading the sources (on the machine that holds the datasets) ----

def _parquet(datasets: Path, source: str, pattern: str, keep=lambda r: True) -> list[dict]:
    import pyarrow.parquet as pq
    rows = []
    for f in sorted(datasets.glob(pattern)):
        cols = [c for c in ("sentence", "language") if c in pq.read_schema(f).names]
        for i, r in enumerate(pq.read_table(f, columns=cols).to_pylist()):
            if keep(r):
                rows.append({"id": f"{source}-{f.stem.split('-of-')[0]}-{i:05d}", "source": source,
                             "text": target(r["sentence"], bangor=True), "speaker_id": None,
                             "at": ("parquet", str(f), i)})
    return rows


def _tsv(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))


def cv_training_rows(validated: list[dict], train: list[dict], held: list[dict]) -> list[dict]:
    """Common Voice's own training part is small. Every validated clip is usable as long as its speaker
    is not one of the dev or test speakers."""
    out_speakers = {r["client_id"] for r in held}
    return [r for r in (validated or train) if r["client_id"] not in out_speakers]


def _common_voice(datasets: Path, source: str, pattern: str) -> list[dict]:
    rows = []
    for tsv in sorted((datasets / "common-voice").glob(f"{pattern}/**/train.tsv")):
        d = tsv.parent
        for r in cv_training_rows(_tsv(d / "validated.tsv"), _tsv(tsv), _tsv(d / "dev.tsv") + _tsv(d / "test.tsv")):
            rows.append({"id": f"{source}-{Path(r['path']).stem.split('_')[-1]}", "source": source,
                         "text": target(r["sentence"]), "speaker_id": f"cv-{r['client_id'][:16]}",
                         "at": ("file", str(d / "clips" / r["path"]))})
    return rows


def _spontaneous(datasets: Path) -> list[dict]:
    rows = []
    for tsv in sorted((datasets / "common-voice").glob("x-*spontaneous*/**/ss-corpus-cy.tsv")):
        with tsv.open(encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
                text = target(r.get("transcription") or "")
                if text and r.get("split") in ("", "train") and int(r["duration_ms"] or 0) <= MAX_S * 1000:
                    rows.append({"id": f"cv-cy-spont-{r['audio_id']}", "source": "cv-cy-spont", "text": text,
                                 "speaker_id": f"cvs-{r['client_id'][:16]}",
                                 "at": ("file", str(tsv.parent / "audios" / r["audio_file"]))})
    return rows


def _slr(datasets: Path, source: str) -> list[dict]:
    rows = []
    if source == "slr61":
        for sex in ("male", "female"):
            index = datasets / "slr61-es-ar" / f"line_index_{sex}.tsv"
            if index.exists():
                for line in index.read_text(encoding="utf-8").splitlines():
                    name, _, text = line.partition("\t")
                    rows.append((name.strip(), text, datasets / "slr61-es-ar" / f"es_ar_{sex}.zip"))
    else:
        index = datasets / "slr83-en-uk-ie" / "line_index_all.csv"
        if index.exists():
            for line in index.read_text(encoding="utf-8").splitlines():
                _, name, text = (x.strip() for x in line.split(",", 2))
                sex = "female" if name[2] == "f" else "male"
                rows.append((name, text, datasets / "slr83-en-uk-ie" / f"{_SLR83[name[:2]]}_english_{sex}.zip"))
    return [{"id": f"{source}-{name}", "source": source, "text": target(text),
             "speaker_id": f"{source}-{'_'.join(name.split('_')[:2])}", "at": ("zip", str(z), f"{name}.wav")}
            for name, text, z in rows if z.exists()]


def index(datasets: Path, only: list[str] | None = None) -> list[dict]:
    """Every training clip the datasets folder offers, without touching the audio. Missing sources are skipped."""
    readers = {
        "btb": lambda: _parquet(datasets, "btb", "banc-trawsgrifiadau-bangor/*/data/train-*.parquet"),
        "arfor": lambda: _parquet(datasets, "arfor", "lleisiau-arfor/data/train-*.parquet"),
        "cv-cy-spont": lambda: _spontaneous(datasets),
        "slr61": lambda: _slr(datasets, "slr61"),
        "slr83": lambda: _slr(datasets, "slr83"),
        **{s: (lambda s=s: _common_voice(datasets, s, _CV[s])) for s in _CV},
    }
    rows = []
    for source, lang in SOURCES.items():
        if only and source not in only:
            continue
        for r in readers[source]():
            if r["text"]:
                rows.append({**r, "lang": lang, "token": lang, "split": "train"})
    return rows


def _bytes(at: tuple) -> bytes:
    if at[0] == "file":
        return Path(at[1]).read_bytes()
    if at[0] == "zip":
        with zipfile.ZipFile(at[1]) as z:
            return z.read(at[2])
    import pyarrow.parquet as pq
    return pq.read_table(at[1], columns=["audio"]).slice(at[2], 1).to_pylist()[0]["audio"]["bytes"]


def _flac(data: bytes, out: Path) -> float:
    """Any audio in, 16 kHz mono FLAC out; returns its length in seconds."""
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", "pipe:0", "-ac", "1", "-ar", str(RATE),
                    "-sample_fmt", "s16", str(out)], input=data, check=True)
    import soundfile as sf
    return round(sf.info(str(out)).duration, 2)


def _concat(parts: list[Path], out: Path) -> None:
    import numpy as np
    import soundfile as sf
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out), np.concatenate([sf.read(str(p), dtype="int16")[0] for p in parts]), RATE, subtype="PCM_16")


def build(datasets: Path, out: Path, caps: dict[str, int], mixed: float, jobs: int = 6,
          only: list[str] | None = None) -> list[dict]:
    chosen = select(index(datasets, only), caps)
    by_file: dict = {}
    for r in chosen:                       # parquet rows of one file are read together, not one by one
        by_file.setdefault(r["at"][1] if r["at"][0] == "parquet" else None, []).append(r)

    def one(r: dict, data: bytes | None = None) -> dict | None:
        audio = out / "audio" / r["source"] / f"{r['id']}.flac"
        try:
            secs = _flac(data if data is not None else _bytes(r["at"]), audio)
        except (subprocess.CalledProcessError, OSError, KeyError):
            return None
        if not MIN_S <= secs <= MAX_S:
            audio.unlink(missing_ok=True)
            return None
        return {**{k: v for k, v in r.items() if k != "at"}, "audio": str(audio.relative_to(out)), "secs": secs}

    done = []
    with ThreadPoolExecutor(jobs) as pool:
        for f, rows in by_file.items():
            if f is None:
                done += pool.map(one, rows)
            else:
                import pyarrow.parquet as pq
                audio = pq.read_table(f, columns=["audio"]).column("audio")
                done += pool.map(lambda r: one(r, audio[r["at"][2]].as_py()["bytes"]), rows)
    kept = [r for r in done if r]
    where = {r["id"]: out / r["audio"] for r in kept}
    mixes = joins(kept, mixed)
    for m in mixes:
        m["audio"] = f"audio/joined/{m['id']}.flac"
        _concat([where[p] for p in m["parts"]], out / m["audio"])
    rows = kept + mixes
    out.mkdir(parents=True, exist_ok=True)
    with (out / "train.jsonl").open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return rows


def hours(rows: list[dict]) -> dict[str, float]:
    """Hours of audio per language and per source."""
    out: dict[str, float] = {}
    for r in rows:
        for key in (r["lang"], f"{r['lang']}/{r['source']}"):
            out[key] = out.get(key, 0.0) + r["secs"] / 3600
    return {k: round(v, 2) for k, v in sorted(out.items())}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("datasets", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--pilot", action="store_true", help="the small set for the trial run")
    ap.add_argument("--caps", nargs="*", default=[], metavar="SOURCE=N")
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--mixed", type=float, default=0.25)
    ap.add_argument("--jobs", type=int, default=6)
    a = ap.parse_args()
    caps = dict(PILOT) if a.pilot else {}
    caps.update({k: int(v) for k, v in (c.split("=") for c in a.caps)})
    rows = build(a.datasets, a.out, caps, a.mixed, a.jobs, a.only)
    print(json.dumps({"samples": len(rows), "hours": hours(rows)}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
