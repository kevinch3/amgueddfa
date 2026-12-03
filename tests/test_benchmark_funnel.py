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


def test_tidy_drops_a_scrap_of_welsh_turbo_never_heard_inside_spanish():
    from scripts.benchmark.funnel import tidy
    row = lambda cy, cy_p, es, es_p: {"cy_words": [[0, 1, w, cy_p] for w in cy.split()], "cy_p": cy_p,
                                      "es_words": [[0, 1, w, es_p] for w in es.split()], "es_p": es_p}
    spanish, scrap = row("la seremoni y cleddyf", 0.4, "la ceremonia de la espada", 0.9), row("ei chysgu", 0.5, "", 0.0)
    assert tidy([spanish, scrap, spanish]) == [spanish, spanish]
    assert tidy([spanish, scrap]) == [spanish]
    heard = row("Bore da.", 0.9, "Bore da", 0.3)                      # turbo heard it too: real speech
    assert tidy([spanish, heard, spanish]) == [spanish, heard, spanish]
    welsh = row("Diolch yn fawr iawn", 0.9, "Dioj en bau", 0.3)
    assert tidy([welsh, scrap, spanish]) == [welsh, scrap, spanish]   # beside Welsh it stays
