from scripts.benchmark.clips import _spread, candidates, choose


def row(s, e, cy="bore da i chi gyd " * 5, es="buen día a todos " * 5, cy_p=0.9, es_p=0.3):
    cw = [[s, e, w, cy_p] for w in cy.split()]
    ew = [[s, e, w, es_p] for w in es.split()]
    return {"s": s, "e": e, "cy": cy, "cy_p": cy_p, "cy_words": cw, "es": es, "es_p": es_p, "es_words": ew}


def test_neighbouring_lines_make_one_clip_with_the_funnels_text():
    cs = candidates("vid", [row(10, 13), row(13.5, 17, cy="buenas tardes", es="buenas tardes", cy_p=0.4, es_p=0.95)])
    assert len(cs) == 1
    c = cs[0]
    assert (c["s"], c["e"], c["lang"]) == (10, 17, "mix")
    assert c["text"] == ("bore da i chi gyd " * 5).strip() + " buenas tardes"
    assert c["es"].split()[-3:] == ["todos", "buenas", "tardes"]
    assert c["id"] == "vid-000100"


def test_short_runs_long_silences_and_unsure_lines_are_left_out():
    rows = [row(0, 3),  # 3 s alone: too short
            row(10, 16), row(20, 26),  # 4 s apart: two clips
            row(26.5, 30, cy_p=0.4, es_p=0.3),  # music: ends the clip, not in any
            row(30.5, 34)]  # too short after it
    cs = candidates("v", rows)
    assert [(c["s"], c["e"]) for c in cs] == [(10, 16), (20, 26)]
    assert all(c["lang"] == "cy" for c in cs)


def test_a_clip_closes_before_twenty_seconds():
    cs = candidates("v", [row(i * 6, i * 6 + 5.5) for i in range(5)])
    assert [(c["s"], c["e"]) for c in cs] == [(0, 17.5), (18, 29.5)]


def test_choose_takes_turns_between_videos_up_to_the_seconds_asked():
    clips = [{"id": f"{v}{i}", "video": v, "s": i * 10.0, "e": i * 10.0 + 10, "lang": "cy"}
             for v in "ab" for i in range(4)] + [{"id": "x", "video": "a", "s": 0.0, "e": 10.0, "lang": "es"}]
    got = choose(clips, {"cy": 40, "es": 100})
    assert [c["video"] for c in got] == ["a", "b", "a", "b", "a"]
    assert got[-1]["id"] == "x"


def test_spread_starts_from_the_middle():
    assert [c["s"] for c in _spread([{"s": i} for i in range(5)])] == [2, 1, 4, 0, 3]


def test_a_clip_with_under_a_word_per_second_is_singing_and_left_out():
    assert candidates("v", [row(0, 12, cy="haleliwia amen")]) == []
