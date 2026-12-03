from scripts.benchmark.build_manifest import chat_clips, pick, utterances

CHA = """@Begin
*MBL:\tond rwyt ti (y)n byw ar bwys (y)r coleg ia ? \x15917_3576\x15
%eng:\tbut you live next to the college right?
*DIA:\tia (.) tua (.) pedwar bloc . \x153704_6641\x15
*DIA:\tsin tiempo .
*MBL:\t[- spa] claro que
\tsí . \x157000_9500\x15
@End
"""


def test_utterances_keep_speaker_text_and_times_and_skip_untimed_lines():
    us = utterances(CHA)
    assert [(u["speaker"], u["s"], u["e"]) for u in us] == [("MBL", 0.917, 3.576), ("DIA", 3.704, 6.641), ("MBL", 7.0, 9.5)]
    assert us[0]["text"] == "ond rwyt ti (y)n byw ar bwys (y)r coleg ia ?"
    assert us[2]["text"] == "[- spa] claro que sí ."


def test_chat_clips_join_neighbours_and_cut_at_silence_and_length():
    u = lambda s, e: {"speaker": "A", "text": "x", "s": s, "e": e}
    runs = chat_clips([u(0, 5), u(5.5, 10), u(14, 17), u(30, 42), u(42.5, 54), u(54.5, 60)])
    assert [(r[0]["s"], r[-1]["e"]) for r in runs] == [(0, 10), (30, 54)]


def test_pick_is_the_same_every_time():
    assert pick(1000, 5) == pick(1000, 5) and len(pick(3, 5)) == 3


def test_looped_text_and_wordless_singing_are_unfit_for_the_test_set():
    from scripts.benchmark.build_manifest import unfit
    assert unfit("ac yn neall gwybod, " + "ac en ea llgwibod, " * 6) == "loop"
    assert unfit("La la la la, la, la la la, reddwydion o fy mwla dros y llu") == "sung"
    assert unfit("Ag am y tro olaf, os yw breuddwyd yn bresennol yn y neuadd") is None
    assert unfit("sí, sí, sí, muchas gracias, muchas gracias a todos") is None
