"""Word error rate, and the errors right after a language switch."""
from __future__ import annotations

from typing import NamedTuple, Sequence

SWITCH_WINDOW = 3     # words after a change of language that count as "right after the switch"


class Count(NamedTuple):
    words: int = 0        # reference words
    sub: int = 0
    dele: int = 0
    ins: int = 0

    @property
    def errors(self) -> int:
        return self.sub + self.dele + self.ins

    @property
    def wer(self) -> float | None:
        return self.errors / self.words if self.words else None

    def __add__(self, other):  # type: ignore[override]
        return Count(*(a + b for a, b in zip(self, other)))


def align(ref: Sequence[str], hyp: Sequence[str]) -> list[tuple[str, int | None, int | None]]:
    """Cheapest edit path: ("ok"|"sub"|"del"|"ins", index in ref, index in hyp)."""
    n, m = len(ref), len(hyp)
    cost = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        cost[i][0] = i
    for j in range(1, m + 1):
        cost[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost[i][j] = min(cost[i - 1][j - 1] + (ref[i - 1] != hyp[j - 1]),
                             cost[i - 1][j] + 1, cost[i][j - 1] + 1)
    ops, i, j = [], n, m
    while i or j:
        if i and j and cost[i][j] == cost[i - 1][j - 1] + (ref[i - 1] != hyp[j - 1]):
            ops.append(("ok" if ref[i - 1] == hyp[j - 1] else "sub", i - 1, j - 1))
            i, j = i - 1, j - 1
        elif i and cost[i][j] == cost[i - 1][j] + 1:
            ops.append(("del", i - 1, None))
            i -= 1
        else:
            ops.append(("ins", None, j - 1))
            j -= 1
    return ops[::-1]


def count(ref: Sequence[str], hyp: Sequence[str]) -> Count:
    ops = [op for op, _, _ in align(ref, hyp)]
    return Count(len(ref), ops.count("sub"), ops.count("del"), ops.count("ins"))


def after_switch(langs: Sequence[str | None], window: int = SWITCH_WINDOW) -> set[int]:
    """Reference positions within `window` words after the language changes.
    Words with no language (`None`) neither start a switch nor end one."""
    marked, last, left = set(), None, 0
    for i, lang in enumerate(langs):
        if lang is not None:
            if last is not None and lang != last:
                left = window
            last = lang
        if left:
            marked.add(i)
            left -= 1
    return marked


def count_after_switch(ref: Sequence[str], langs: Sequence[str | None], hyp: Sequence[str],
                       window: int = SWITCH_WINDOW) -> Count:
    """Errors on the reference words right after each switch (insertions are not placed, so not counted)."""
    marked = after_switch(langs, window)
    sub = dele = 0
    for op, r, _ in align(ref, hyp):
        if r in marked:
            sub += op == "sub"
            dele += op == "del"
    return Count(len(marked), sub, dele, 0)
