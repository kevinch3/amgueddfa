"""Test manifests for the model comparison (#158): one JSON line per clip.

Fields: `id`, `set`, `audio` (path beside the manifest), `text` (the reference as its source writes it; a
list of utterances for the Patagonia corpus), `style` (how to read it: scripts.benchmark.normalise),
`lang` (es / cy / en / mix), `speaker_id`, `verified`, `split` (always "test" here), `secs` when known.

    python -m scripts.benchmark.build_manifest public    DATASETS OUT [--per-set 400]
    python -m scripts.benchmark.build_manifest patagonia DATASETS/bangortalk-patagonia OUT [--clips 400]
    python -m scripts.benchmark.build_manifest ours      REVIEWS_DIR AUDIO_DIR OUT

The public sets are sampled with a fixed seed, so every candidate hears the same clips.
The Patagonia corpus is for evaluation only and stays on this machine (its site terms).
"""
from __future__ import annotations

import argparse
import json
import random
import re
from pathlib import Path

from scripts.benchmark.clips import cut

SEED = 158
# set name -> (parquet under the datasets folder, text column, style, language)
PUBLIC = {
    "btb": ("banc-trawsgrifiadau-bangor/26.10/data/test-00000-of-00001.parquet", "sentence", "bangor", "cy"),
    "arfor": ("lleisiau-arfor/data/test-00000-of-00001.parquet", "sentence", "bangor", "cy"),
    "fleurs-cy": ("fleurs/parquet-data/cy_gb/test-00000-of-00001.parquet", "raw_transcription", "plain", "cy"),
    "fleurs-es": ("fleurs/parquet-data/es_419/test-00000-of-00001.parquet", "raw_transcription", "plain", "es"),
    "fleurs-en": ("fleurs/parquet-data/en_us/test-00000-of-00001.parquet", "raw_transcription", "plain", "en"),
}
CHAT_MIN, CHAT_MAX, CHAT_GAP = 8.0, 25.0, 2.0   # s: a Patagonia clip is a run of neighbouring utterances
_BULLET = re.compile(r"\x15(\d+)_(\d+)\x15")


def pick(n: int, k: int, seed: int = SEED) -> list[int]:
    """k row numbers out of n, the same every time, in order."""
    return sorted(random.Random(seed).sample(range(n), min(k, n)))


def write_rows(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def public(datasets: Path, out: Path, per_set: int) -> list[dict]:
    import pyarrow.parquet as pq   # only on the machine that holds the datasets
    rows = []
    for name, (rel, col, style, lang) in PUBLIC.items():
        table = pq.read_table(datasets / rel, columns=[col, "audio"])
        for i in pick(table.num_rows, per_set):
            r = table.slice(i, 1).to_pylist()[0]
            ext = Path(r["audio"]["path"] or "a.wav").suffix or ".wav"
            audio = out / "audio" / name / f"{i:05d}{ext}"
            audio.parent.mkdir(parents=True, exist_ok=True)
            audio.write_bytes(r["audio"]["bytes"])
            rows.append({"id": f"{name}-{i:05d}", "set": name, "audio": str(audio.relative_to(out)), "text": r[col],
                         "style": style, "lang": lang, "speaker_id": None, "verified": True, "split": "test"})
    return rows


def utterances(cha: str) -> list[dict]:
    """The main tiers of a CHAT file that carry a time: speaker, text as written, start and end in seconds."""
    out, cur = [], None
    for line in cha.splitlines():
        if line.startswith("*"):
            spk, _, text = line[1:].partition(":")
            cur = {"speaker": spk, "text": text.strip()}
            out.append(cur)
        elif line.startswith("\t") and cur is not None:
            cur["text"] += " " + line.strip()
        else:
            cur = None
    timed = []
    for u in out:
        m = _BULLET.search(u["text"])
        if m:
            timed.append({"speaker": u["speaker"], "text": _BULLET.sub("", u["text"]).strip(),
                          "s": int(m.group(1)) / 1000, "e": int(m.group(2)) / 1000})
    return timed


def chat_clips(utts: list[dict]) -> list[list[dict]]:
    """Runs of neighbouring utterances lasting CHAT_MIN..CHAT_MAX, cut at silences over CHAT_GAP."""
    out, run = [], []

    def close():
        if run and max(u["e"] for u in run) - run[0]["s"] >= CHAT_MIN:
            out.append(list(run))
        run.clear()

    for u in sorted(utts, key=lambda u: u["s"]):
        if run:
            end = max(x["e"] for x in run)
            if u["s"] - end > CHAT_GAP or max(end, u["e"]) - run[0]["s"] > CHAT_MAX:
                close()
        if u["e"] - u["s"] <= CHAT_MAX:
            run.append(u)
    close()
    return out


def patagonia(corpus: Path, out: Path, clips: int) -> list[dict]:
    found = []
    for cha in sorted((corpus / "patagonia").glob("*.cha")):
        mp3 = corpus / "audio" / f"{cha.stem}.mp3"
        if mp3.exists():
            found += [(cha.stem, mp3, c) for c in chat_clips(utterances(cha.read_text(encoding="utf-8")))]
    rows = []
    for i in pick(len(found), clips):
        name, mp3, c = found[i]
        s, e = c[0]["s"], max(u["e"] for u in c)
        audio = out / "audio" / "patagonia" / f"{name}-{int(s * 10):06d}.wav"
        if not audio.exists():
            cut(mp3, s, e, audio)
        rows.append({"id": audio.stem, "set": "patagonia", "audio": str(audio.relative_to(out)),
                     "text": [u["text"] for u in c], "style": "chat", "lang": "mix",
                     "speaker_id": "+".join(sorted({f"{name}:{u['speaker']}" for u in c})),
                     "verified": True, "split": "test", "secs": round(e - s, 1)})
    return rows


REPEATS = 4   # times in a row


def unfit(text: str) -> str | None:
    """Why an accepted clip cannot be test material: its text is a recogniser's loop (the same three words
    again and again) or wordless singing ("la la la la"). Such text was accepted by mistake: nobody says it."""
    from collections import Counter
    from scripts.benchmark.normalise import tokens
    ws = tokens(text)
    if any(len(set(ws[i:i + REPEATS])) == 1 for i in range(len(ws) - REPEATS + 1)):
        return "sung"
    if ws and max(Counter(zip(ws, ws[1:], ws[2:])).values(), default=0) >= REPEATS:
        return "loop"
    return None


def ours(reviews: Path, audio_dir: Path, out: Path) -> list[dict]:
    """The clips accepted on the review page (one JSON file per decision, as the page's store gives them).
    Accepted clips whose text is a loop or wordless singing are left out and named on the way."""
    rows = []
    for f in sorted(reviews.glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        d = d.get("data", d)
        if d.get("status") != "ok" or not d.get("text"):
            continue
        if unfit(d["text"]):
            print(f"left out ({unfit(d['text'])}): {f.stem}")
            continue
        src = next(iter(audio_dir.glob(f"{d['video']}.*")), None)
        if src is None:
            raise SystemExit(f"no audio for {d['video']} in {audio_dir}")
        audio = out / "audio" / "ours" / f"{f.stem}.wav"
        if not audio.exists():
            cut(src, d["s"], d["e"], audio)
        rows.append({"id": f.stem, "set": "ours", "audio": str(audio.relative_to(out)), "text": d["text"],
                     "style": "plain", "lang": d["lang"], "speaker_id": d.get("speaker") or None,
                     "verified": True, "split": "test", "secs": d.get("secs")})
    return rows


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("public"); p.add_argument("datasets", type=Path); p.add_argument("out", type=Path)
    p.add_argument("--per-set", type=int, default=400)
    p = sub.add_parser("patagonia"); p.add_argument("corpus", type=Path); p.add_argument("out", type=Path)
    p.add_argument("--clips", type=int, default=400)
    p = sub.add_parser("ours"); p.add_argument("reviews", type=Path); p.add_argument("audio", type=Path)
    p.add_argument("out", type=Path)
    a = ap.parse_args()
    rows = (public(a.datasets, a.out, a.per_set) if a.cmd == "public"
            else patagonia(a.corpus, a.out, a.clips) if a.cmd == "patagonia" else ours(a.reviews, a.audio, a.out))
    write_rows(a.out / f"{a.cmd}.jsonl", rows)
    print(f"{len(rows)} clips -> {a.out / (a.cmd + '.jsonl')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
