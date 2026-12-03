"""The edition's glossary for a recording: the names its video title, approved facts and programa give.
It reaches the models as a decoding hint (faster-whisper `hotwords`), and `fix` is the second layer:
a heard word that is nearly one of those names takes the name's spelling."""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from scripts.reconstruct.context import FUNCTION_WORDS, NAME_MIN, common_words, fold, programa_lines

HINT_CHARS = 400      # the hint shares the model's 224-token prompt; Welsh names cost about a token per 2.5 letters
JOINERS = frozenset("de del la las los ap yr van von".split())   # small words inside a name
_CAP = re.compile(r"[A-ZÁÉÍÓÚÑÜŴŶÂÊÎÔÛ][^\W\d_]*(?:['’-][^\W\d_]+)*")
_TOKEN = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*|\S")
_WORD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)*")


def names(text: str, common: frozenset = frozenset()) -> list[str]:
    """Runs of capitalised words, joined over "de", "la", "ap"… ("Arié Lloyd de Lewis", "Dyffryn Camwy").
    A single capitalised word that is an everyday word ("Sesiones", "En") is no name."""
    out, run = [], []

    def close():
        while run and not _CAP.fullmatch(run[-1]):
            run.pop()
        if len(run) > 1 or (run and len(run[0]) >= NAME_MIN and fold(run[0]) not in common):
            out.append(" ".join(run))
        run.clear()

    for tok in _TOKEN.findall(text):
        if _CAP.fullmatch(tok) or (run and tok.lower() in JOINERS):
            run.append(tok)
        else:
            close()
    close()
    return list(dict.fromkeys(out))


def video_terms(repo: Path, video: dict, facts: list, common: frozenset | None = None) -> list[str]:
    """Names for one video, the surest first: its title, its edition's approved facts, then the programa."""
    common = common_words() if common is None else common
    festival, year = video["coleccion"], int(video["fecha"]["year"])
    texts = [video.get("title", "")]
    texts += [str(c["payload"]["value"]) for c in facts
              if c.get("type") == "fact" and c.get("status", "approved") == "approved" and c.get("coleccion") == festival
              and c.get("year") == year and (c.get("payload") or {}).get("value")
              and not isinstance(c["payload"]["value"], bool)]
    sure = [n for t in texts for n in names(t, common)]
    # a programa line starts with a capital whatever the word ("Stori", "Llinell"): only runs of two words or more
    more = [n for t in programa_lines(repo, festival, year).values() for n in names(t, common) if " " in n]
    return list(dict.fromkeys(sure + more))


def hint(terms: list[str], max_chars: int = HINT_CHARS) -> str:
    """The first terms that fit the prompt, as one comma-separated line."""
    kept, size = [], 0
    for t in terms:
        if size + len(t) + 2 > max_chars:
            break
        kept.append(t)
        size += len(t) + 2
    return ", ".join(kept)


SPELLED_NEAR = 0.8   # the first try also took words that only sound alike: 13 of its 16 changes on checked text were wrong


def fix(text: str, terms: list[str], common: frozenset | None = None) -> str:
    """A capitalised heard word spelled nearly like one glossary name takes its spelling ("Terwin" -> "Terwyn").
    Kept narrow on purpose: only names that are no everyday word ("Plata", "Premio" never pull a word to them),
    only one candidate, and the same first letter."""
    from difflib import SequenceMatcher
    common = common_words() if common is None else common
    parts = {}
    for t in terms:
        for w in _WORD.findall(t):
            if len(w) >= NAME_MIN and fold(w) not in common and fold(w) not in FUNCTION_WORDS:
                parts.setdefault(fold(w), w)

    def swap(m):
        w = m.group(0)
        f = fold(w)
        if not w[0].isupper() or len(f) < NAME_MIN or f in parts or f in common:
            return w
        near = [n for n in parts if n[0] == f[0] and SequenceMatcher(None, f, n).ratio() >= SPELLED_NEAR]
        return parts[near[0]] if len(near) == 1 else w

    return _WORD.sub(swap, text)


def video_of(clip_id: str) -> str:
    return clip_id.rsplit("-", 1)[0]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("manifest", type=Path)
    ap.add_argument("out", type=Path, help="JSON: video id -> its terms")
    a = ap.parse_args()
    repo = Path(__file__).resolve().parents[2]
    videos = json.loads((repo / "src/data/videos.json").read_text(encoding="utf-8"))
    videos = {v["id"]: v for v in (videos["videos"] if isinstance(videos, dict) else videos)}
    facts = json.loads((repo / "data/approved/contributions.json").read_text(encoding="utf-8"))
    ids = sorted({video_of(json.loads(l)["id"]) for l in a.manifest.read_text(encoding="utf-8").splitlines() if l.strip()})
    doc = {i: video_terms(repo, videos[i], facts) for i in ids if i in videos}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(doc), "videos,", sum(map(len, doc.values())), "terms")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
