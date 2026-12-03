from scripts.benchmark import stream_eval as se


def _hear(passes, work=0.0):
    """A fake model: `passes` maps a time to what it writes when it has heard that much."""
    return lambda t: (passes[round(t, 1)], work)


def test_a_word_shows_once_two_passes_agree_and_the_last_pass_shows_the_rest():
    passes = {1.0: [("Bore", 0.5)],
              2.0: [("Bore", 0.5), ("da", 1.2), ("y", 1.9)],
              3.0: [("Bore", 0.5), ("da", 1.2), ("i", 1.9), ("bawb", 2.6)]}
    got = se.simulate(3.0, _hear(passes), step=1.0)
    assert got["text"] == "Bore da i bawb"
    # "Bore" agreed at 2.0 (spoken 0.5), "da" at 3.0 (the end), the rest at the end
    assert got["delays"] == [1.5, 1.8, 1.1, 0.4]


def test_a_shown_word_is_never_taken_back():
    passes = {1.0: [("uno", 0.8)], 2.0: [("uno", 0.8), ("dos", 1.6)], 3.0: [("una", 0.8), ("dos", 1.6)],
              4.0: [("una", 0.8), ("dos", 1.6), ("tres", 3.5)]}
    got = se.simulate(4.0, _hear(passes), step=1.0)
    assert got["text"].split()[0] == "uno" and got["text"].split()[-1] == "tres"


def test_a_slow_model_falls_behind_and_its_delay_grows():
    words = [("a", 0.5), ("b", 1.5), ("c", 2.5), ("d", 3.5)]
    hear = lambda work: (lambda t: ([w for w in words if w[1] <= t], work))
    fast, slow = se.simulate(4.0, hear(0.1), 1.0), se.simulate(4.0, hear(1.6), 1.0)
    assert fast["text"] == slow["text"] == "a b c d"
    assert sum(slow["delays"]) > sum(fast["delays"]) and slow["work"] < fast["work"] * 16
    assert fast["work"] == 0.4


def test_agreement_ignores_case_and_punctuation():
    assert se.agreed([("Hola,", 1.0), ("qué", 2.0)], [("hola", 1.0), ("que", 2.0)], 0) == 1
    assert se.agreed([("Hola", 1.0)], [("Adiós", 1.0)], 1) == 1


def test_delay_figures():
    assert se.delay_stats([]) == {"delay_mean": None, "delay_p95": None}
    assert se.delay_stats([1.0] * 19 + [5.0]) == {"delay_mean": 1.2, "delay_p95": 5.0}
