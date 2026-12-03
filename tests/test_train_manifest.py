from collections import Counter

import pytest

from scripts.train import build_training_manifest as bm


def test_target_keeps_the_words_and_drops_bangors_marks():
    assert bm.target("Mae’r *weekend* yn {dau|2}  <chwerthin> hir.", bangor=True) == "Mae'r weekend yn dau hir."
    assert bm.target("¿Qué  color?") == "¿Qué color?"


def _rows(source, lang, n, speakers=None, secs=5.0):
    return [{"id": f"{source}-{i}", "source": source, "lang": lang, "token": lang, "text": f"{lang}{i}",
             "speaker_id": f"s{i % speakers}" if speakers else None, "secs": secs, "split": "train"}
            for i in range(n)]


def test_select_caps_each_source_and_repeats_itself():
    rows = _rows("btb", "cy", 50) + _rows("slr61", "es", 10)
    got = bm.select(rows, {"btb": 20})
    assert Counter(r["source"] for r in got) == {"btb": 20, "slr61": 10}
    assert [r["id"] for r in got] == [r["id"] for r in bm.select(list(reversed(rows))[::-1], {"btb": 20})]


def test_select_spreads_a_cap_over_the_speakers():
    got = bm.select(_rows("slr61", "es", 100, speakers=10), {"slr61": 20})
    assert set(Counter(r["speaker_id"] for r in got).values()) == {2}


def test_joins_reach_the_share_and_never_put_one_language_twice_in_a_row():
    rows = _rows("btb", "cy", 60) + _rows("slr61", "es", 60) + _rows("slr83", "en", 60)
    lang = {r["id"]: r["lang"] for r in rows}
    mixes = bm.joins(rows, 0.25)
    mixed, alone = sum(m["secs"] for m in mixes), sum(r["secs"] for r in rows)
    assert 0.25 <= mixed / (mixed + alone) < 0.27          # a quarter of the audio time
    used = [p for m in mixes for p in m["parts"]]
    assert len(used) == len(set(used))
    for m in mixes:
        langs = [lang[p] for p in m["parts"]]
        assert 2 <= len(langs) <= 3 and all(a != b for a, b in zip(langs, langs[1:]))
        assert m["token"] == langs[0] and m["lang"] == "mix" and m["secs"] <= bm.MIX_MAX
        assert m["text"] == " ".join(p.replace(p.split("-")[0] + "-", lang[p]) for p in m["parts"])


def test_joins_stay_under_the_length_limit_and_stop_when_one_language_is_left():
    rows = _rows("btb", "cy", 10, secs=13.0) + _rows("slr61", "es", 4, secs=13.0)
    mixes = bm.joins(rows, 0.9)
    assert len(mixes) == 4 and all(len(m["parts"]) == 2 for m in mixes)
    with pytest.raises(ValueError):
        bm.joins(rows, 1.0)


def test_hours_per_language_and_source():
    rows = _rows("btb", "cy", 720) + _rows("slr61", "es", 360)
    assert bm.hours(rows) == {"cy": 1.0, "cy/btb": 1.0, "es": 0.5, "es/slr61": 0.5}


def test_common_voice_takes_validated_clips_but_no_test_speaker():
    row = lambda c, p: {"client_id": c, "path": p}
    validated = [row("a", "1"), row("b", "2"), row("c", "3")]
    assert bm.cv_training_rows(validated, [row("a", "1")], [row("b", "9")]) == [row("a", "1"), row("c", "3")]
    assert bm.cv_training_rows([], [row("a", "1")], [row("b", "9")]) == [row("a", "1")]


def test_hold_out_takes_every_language_and_keeps_joined_parts_apart():
    from scripts.train import train as tr
    rows = _rows("btb", "cy", 40) + _rows("slr61", "es", 40)
    rows += [{"id": f"mix-{i}", "source": "joined", "lang": "mix", "token": "cy", "text": "x", "secs": 10.0,
              "parts": [f"btb-{i}", f"slr61-{i}"]} for i in range(20)]
    train, held = tr.hold_out(rows, 12)
    assert {r["lang"] for r in held} == {"cy", "es", "mix"} and len(held) == 12
    assert [r["id"] for r in held] == [r["id"] for r in tr.hold_out(list(reversed(rows)), 12)[1]]
    held_clips = {r["id"] for r in held} | {p for r in held for p in r.get("parts", [])}
    for r in train:
        assert r["id"] not in held_clips and not held_clips & set(r.get("parts", []))


def test_batches_go_on_for_ever_and_reshuffle():
    from scripts.train import train as tr
    gen = tr.batches(_rows("btb", "cy", 8), 4)
    got = [next(gen) for _ in range(4)]
    assert [e for e, _ in got] == [0, 0, 1, 1]
    assert {r["id"] for _, b in got[:2] for r in b} == {f"btb-{i}" for i in range(8)}
