"""The funnel with both models in parallel: Bangor and turbo each hear the same audio once, and the choice
between them is made afterwards, line by line (`scripts.reconstruct.mezcla.decide`).

The first funnel (the mixed pass) let turbo hear every Bangor line again as a clip of its own: one pass of
Bangor plus one of turbo per line. Here it is two passes whatever the number of lines, so it is quicker and
it can run in live mode, where both models hear the growing buffer at every step.
"""
from __future__ import annotations

from scripts.colab.pase_mezcla import mean_p, split_lines
from scripts.reconstruct.mezcla import _es, _usable, decide
from scripts.reconstruct.sources import Line

Word = tuple[str, float]          # text, end time (s), as scripts.benchmark.stream_eval


def rows(cy_segments: list[dict], es_words: list[list]) -> list[dict]:
    """The rows `decide` reads, from two passes over the same audio. Bangor's words are cut into lines
    (`split_lines`); each line takes the turbo words whose middle falls in its share of time: from halfway
    back to the line before, to halfway on to the next one. The first and last lines take all before and after."""
    lines = [ln for seg in cy_segments for ln in split_lines(seg["words"])]
    cuts = [(a[-1][1] + b[0][0]) / 2 for a, b in zip(lines, lines[1:])]
    out = []
    for ln, lo, hi in zip(lines, [float("-inf")] + cuts, cuts + [float("inf")]):
        ws = [w for w in es_words if lo <= (w[0] + w[1]) / 2 < hi]
        # no "s"/"e": the row's share has no edge, so no turbo word between two lines is lost at a cut
        out.append({"s": None, "e": None, "cy": " ".join(w[2] for w in ln), "cy_p": mean_p(ln),
                    "cy_words": ln, "es": " ".join(w[2] for w in ws), "es_p": mean_p(ws), "es_words": ws})
    return out


SCRAP = 3   # words


def tidy(rs: list[dict]) -> list[dict]:
    """The fixing layer, before the choice. Bangor writes a word or two over a pause or a breath in Spanish
    speech ("acw", "ei chysgu") where turbo heard nothing. A row of fewer than SCRAP Bangor words with no
    turbo word in its time, whose neighbours turbo hears more surely than Bangor, is dropped. A short Welsh
    line that turbo also heard ("Bore da"), or one beside Welsh, stays."""
    def spanish(r):
        return bool(r["es_words"]) and r["es_p"] > r["cy_p"]

    out = []
    for k, r in enumerate(rs):
        near = [rs[j] for j in (k - 1, k + 1) if 0 <= j < len(rs)]
        if len(r["cy_words"]) < SCRAP and not r["es_words"] and near and all(spanish(n) for n in near):
            continue
        out.append(r)
    return out


def parallel(cy_segments: list[dict], es_words: list[list], fix: bool = True) -> list[Line]:
    """The chosen lines. Where Bangor heard nothing at all, turbo's words stand alone (when usable)."""
    rs = rows(cy_segments, es_words)
    if not rs:
        return [_es(es_words)] if es_words and _usable(es_words) else []
    return decide(tidy(rs) if fix else rs, {})


def timed(lines: list[Line]) -> list[Word]:
    """Each word of the chosen lines with the time it ends, spread evenly over its line (the lines are a few
    seconds long, so a word's time is off by a fraction of a second at most)."""
    out = []
    for ln in lines:
        ws = ln.text.split()
        end = ln.e if ln.e is not None else ln.t
        out += [(w, round(ln.t + (end - ln.t) * (k + 1) / len(ws), 2)) for k, w in enumerate(ws)]
    return out
