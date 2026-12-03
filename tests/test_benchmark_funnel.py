from scripts.benchmark.funnel import parallel, rows, timed
from scripts.reconstruct.sources import Line


def seg(*words):
    return {"words": [list(w) for w in words]}


def test_each_bangor_line_takes_the_turbo_words_in_its_share_of_time():
    cy = [seg((0.0, 0.5, "Bore", 0.9), (0.5, 1.0, "da.", 0.9)), seg((3.0, 3.5, "Mae", 0.4), (3.5, 4.0, "nos", 0.4))]
    es = [[0.1, 0.6, "Bore", 0.3], [0.6, 1.1, "da", 0.3], [2.6, 3.4, "Buenas", 0.95], [3.4, 4.2, "noches", 0.95]]
    r = rows(cy, es)
    assert [x["cy"] for x in r] == ["Bore da.", "Mae nos"]
    assert [x["es"] for x in r] == ["Bore da", "Buenas noches"]     # the cut is at 2.0 s, halfway between the lines
    assert (r[1]["cy_p"], r[1]["es_p"]) == (0.4, 0.95)


def test_the_surer_model_gives_each_line():
    cy = [seg((0.0, 0.5, "Bore", 0.9), (0.5, 1.0, "da.", 0.9)), seg((3.0, 3.5, "Mae", 0.4), (3.5, 4.0, "nos", 0.4))]
    es = [[0.1, 0.6, "Bore", 0.3], [0.6, 1.1, "da", 0.3], [2.6, 3.4, "Buenas", 0.95], [3.4, 4.2, "noches", 0.95]]
    assert [(ln.text, ln.lang) for ln in parallel(cy, es)] == [("Bore da.", "cy"), ("Buenas noches", "es")]


def test_turbo_stands_alone_where_bangor_heard_nothing():
    assert [ln.text for ln in parallel([], [[0.0, 0.5, "Buenas", 0.9], [0.5, 1.0, "noches", 0.9]])] == ["Buenas noches"]
    assert parallel([], []) == []


def test_timed_spreads_the_words_over_their_line():
    assert timed([Line(2.0, "Buenas noches a todos", "whisper_es", "es", None, 4.0)]) == [
        ("Buenas", 2.5), ("noches", 3.0), ("a", 3.5), ("todos", 4.0)]
