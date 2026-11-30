"""The language of each Bangor line, from both models' confidence (design:
docs/superpowers/specs/2026-11-24-gales-castellano-mezclados-design.md, step 2).

Input rows are the es-lines file of the mixed pass (scripts/colab/pase_mezcla.py es_lines()):
{"s", "e", "cy", "cy_p", "cy_words", "es", "es_p", "es_words"}, words as [start, end, word, probability].
"""
from __future__ import annotations

import bisect
import math

from scripts.export_video_transcripts import LOOP, STOCK
from scripts.reconstruct.sources import Line

CLEAR = 0.10  # a model whose mean word confidence is this much above the other's gives the whole line
MIN_RUN = 3  # a run of fewer words takes its neighbours' language
JOIN_GAP = 1.0  # s: lines of one source closer than this that repeat a word at the cut are joined
CLIP_PAD = 0.2  # s: turbo heard each Bangor line's clip with this much more on each side (pase_mezcla.PAD)
MAX_REPEAT = 6  # words: the longest run two clips' Spanish is checked for at a cut (#168)
HEARD_NEAR = 3.0  # s on each side of a cut where turbo's long-form transcript is searched for that run


def _text(ws: list) -> str:
    return " ".join(w[2] for w in ws if w[2])


def _usable(ws: list) -> bool:
    """Turbo's words can win: there are some, and they are not a stock phrase or a loop."""
    t = _text(ws)
    return bool(t) and not STOCK.search(t) and not LOOP.search(t)


def _cy(ws: list, conf: float | None) -> Line:
    return Line(ws[0][0], _text(ws), "cy", "cy", conf, ws[-1][1])


def _es(ws: list) -> Line:
    return Line(ws[0][0], _text(ws), "whisper_es", "es", None, ws[-1][1])


def _labels(cy: list, es: list) -> list[str]:
    """cy for each Bangor word at least as sure as the surest turbo word overlapping it in time, es otherwise."""
    out = []
    for s, e, _, p in cy:
        over = [w[3] for w in es if w[0] < e and w[1] > s]
        out.append("cy" if p >= max(over, default=0.0) else "es")
    return out


def _runs(labels: list[str]) -> list[list]:
    """[[label, first index, end index], ...], with runs shorter than MIN_RUN given the longer neighbour's label
    (the only one's at an edge; the left one's on a tie), shortest first, interior before edge."""
    runs = []
    for i, lab in enumerate(labels):
        if runs and runs[-1][0] == lab:
            runs[-1][2] = i + 1
        else:
            runs.append([lab, i, i + 1])
    while len(runs) > 1:
        # the shortest short run first, interior runs before edge ones, so a lone word inside a run joins it
        # instead of an edge run growing into it
        short = [k for k, r in enumerate(runs) if r[2] - r[1] < MIN_RUN]
        if not short:
            break
        short = min(short, key=lambda k: (k in (0, len(runs) - 1), runs[k][2] - runs[k][1], k))
        near = [runs[k] for k in (short - 1, short + 1) if 0 <= k < len(runs)]
        runs[short][0] = max(near, key=lambda r: r[2] - r[1])[0]
        runs = _merge(runs)
    return runs


def _merge(runs: list[list]) -> list[list]:
    out = []
    for r in runs:
        if out and out[-1][0] == r[0]:
            out[-1][2] = r[2]
        else:
            out.append(list(r))
    return out


def _bounds(r: dict, cy: list, runs: list[list]) -> list[tuple[float, float]]:
    """Each run's share of the clip, [lo, hi): the first run's from the clip's start, the last one's to its end,
    and between two runs the midpoint of the gap between their Bangor words. Every turbo word is in one run's."""
    cuts = [(cy[a[2] - 1][1] + cy[b[1]][0]) / 2 for a, b in zip(runs, runs[1:])]
    lo = r["s"] - CLIP_PAD if r.get("s") is not None else -math.inf
    hi = r["e"] + CLIP_PAD if r.get("e") is not None else math.inf
    return list(zip([lo] + cuts, cuts + [hi]))


def _word_by_word(r: dict, conf: float | None) -> list[Line]:
    """An es run publishes turbo's words starting within its share of the clip; one left with none usable is
    Welsh."""
    cy, es = r["cy_words"], r["es_words"]
    runs = _runs(_labels(cy, es))
    parts = []  # [label, first index, end index, turbo words]; an es run without usable words joins the Welsh
    for run, (lo, hi) in zip(runs, _bounds(r, cy, runs)):
        turbo = [w for w in es if lo <= w[0] < hi]
        lab = "es" if run[0] == "es" and _usable(turbo) else "cy"
        if lab == "cy" and parts and parts[-1][0] == "cy":
            parts[-1][2] = run[2]
        else:
            parts.append([lab, run[1], run[2], turbo])
    return [_es(p[3]) if p[0] == "es" else _cy(cy[p[1]:p[2]], conf) for p in parts]


def _decide_row(r: dict, conf: float | None) -> list[Line]:
    if not r["cy_words"]:
        return []
    gap = round(r["cy_p"] - r["es_p"], 3)  # 0.912 - 0.812 is 0.0999... in floats
    if gap >= CLEAR or not r["es_words"]:
        return [_cy(r["cy_words"], conf)]
    if gap <= -CLEAR:
        return [_es(r["es_words"])] if _usable(r["es_words"]) else [_cy(r["cy_words"], conf)]
    return _word_by_word(r, conf)


def _fold(w: str) -> str:
    return "".join(c for c in w.lower() if c.isalnum())


def _repeat(a: list[str], b: list[str], most: int) -> int:
    """How many words (up to `most`) the line `a` ends with and `b` starts with, the longest such run; 0 for none."""
    fa, fb = [_fold(w) for w in a[-most:]], [_fold(w) for w in b[:most]]
    for k in range(min(len(fa), len(fb)), 0, -1):
        if fa[-k:] == fb[:k] and all(fb[:k]):
            return k
    return 0


def _times(gram: list[str], heard: list[tuple[float, str]], lo: float, hi: float) -> int | None:
    """How often the folded words `gram` run in turbo's long-form words `heard` ((start, folded), sorted) between
    lo and hi; None when it has no words there."""
    i, j = bisect.bisect_left(heard, (lo,)), bisect.bisect_right(heard, (hi, chr(0x10FFFF)))
    ws = [w for _, w in heard[i:j]]
    if not ws:
        return None
    return sum(ws[n:n + len(gram)] == gram for n in range(len(ws) - len(gram) + 1))


def _is_double(k: int, times: int | None) -> bool:
    """Two Spanish lines meet at a cut and the first ends with the k words the second starts with. Is that one
    stretch of speech heard in both clips (True: published once) or words the speaker said twice (False: both
    lines stay as they are)?

    Each clip holds CLIP_PAD more than its row on each side and Bangor's row times drift, so the words at a cut are
    often in both clips (#168). `times` is how often turbo's long-form transcript, which heard the audio in one go,
    has those k words within HEARD_NEAR s of the cut: 0, 1, 2 or more, or None when it has no words there at all.

    One word is joined whatever the count, as before #168: a lone "de" or "el" is often there twice by chance.
    Longer runs are joined only when heard once. Heard twice they were said twice, and with no evidence (0 or
    None: the long-form heard something else, or nothing) both lines stay: a double left in is easier to see and
    correct than a real repeat merged away.
    """
    return k == 1 or times == 1


def _join(lines: list[Line], heard: list[tuple[float, str]] | None = None) -> list[Line]:
    """Adjacent lines of one source under JOIN_GAP apart where the second starts with the words the first ends
    with: one line, those words once (the second line's copy, which has what follows them; its first letter cased
    as in the first line's). One word is always joined. With turbo's long-form words (`heard`), Spanish lines are
    checked for up to MAX_REPEAT words, and _is_double decides."""
    out: list[Line] = []
    for ln in lines:
        if out:
            prev = out[-1]
            a, b = prev.text.split(), ln.text.split()
            if prev.src == ln.src and prev.e is not None and ln.t - prev.e < JOIN_GAP and a and b:
                if heard is not None and ln.src == "whisper_es":
                    k = _repeat(a, b, MAX_REPEAT)
                    gram = [_fold(w) for w in b[:k]]
                    if k and not _is_double(k, _times(gram, heard, prev.e - HEARD_NEAR, ln.t + HEARD_NEAR)):
                        k = 0
                else:
                    k = _repeat(a, b, 1)
                if k:
                    first = b[0][:1].upper() + b[0][1:] if a[-k][:1].isupper() else b[0][:1].lower() + b[0][1:]
                    confs = [c for c in (prev.conf, ln.conf) if c is not None]
                    conf = min(confs) if confs else None
                    out[-1] = prev._replace(text=" ".join(a[:-k] + [first] + b[1:]), e=ln.e, conf=conf)
                    continue
        out.append(ln)
    return out


def heard_words(segments: list[dict]) -> list[tuple[float, str]]:
    """Turbo's long-form segments (the es-words file of the mixed pass) as (start, folded word), sorted."""
    return sorted((w[0], _fold(w[2])) for g in segments for w in g.get("words") or [] if _fold(w[2]))


def decide(rows: list[dict], conf: dict[float, float], heard: list[tuple[float, str]] | None = None) -> list[Line]:
    """Each Bangor line of the es-lines rows as Welsh (src "cy", Bangor's words, conf from `conf` by the row's
    start) or Spanish (src "whisper_es", turbo's words), split word by word when neither model is clearly surer.
    Sorted by start time, with repeats at a cut joined (checked against `heard`, heard_words(), when given)."""
    lines = [ln for r in rows for ln in _decide_row(r, conf.get(r["s"]))]
    return _join(sorted(lines, key=lambda ln: ln.t), heard)
