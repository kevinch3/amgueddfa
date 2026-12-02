from scripts.benchmark.score import Count, after_switch, align, count, count_after_switch


def test_counts_by_hand():
    ref = "muy buenas tardes a todos".split()
    hyp = "y muy buenas tarde todos".split()
    c = count(ref, hyp)                       # "y" added, tardes->tarde, "a" lost
    assert c == Count(5, 1, 1, 1)
    assert c.wer == 3 / 5


def test_empty_reference_has_no_rate():
    assert count([], ["algo"]) == Count(0, 0, 0, 1)
    assert count([], ["algo"]).wer is None


def test_counts_add_up_over_clips():
    total = count(["a", "b"], ["a"]) + count(["c"], ["c"])
    assert total == Count(3, 0, 1, 0) and total.wer == 1 / 3


def test_align_lines_up_equal_words():
    assert align(["a", "b", "c"], ["a", "c"]) == [("ok", 0, 0), ("del", 1, None), ("ok", 2, 1)]


def test_three_words_after_each_switch():
    langs = ["cy", "cy", "es", "es", "es", "es", "es", "cy"]
    assert after_switch(langs) == {2, 3, 4, 7}


def test_words_without_language_do_not_switch():
    assert after_switch(["cy", None, "cy", "es"], window=1) == {3}
    assert after_switch([None, "es", "es"]) == set()


def test_errors_right_after_the_switch():
    ref = "diolch yn fawr muchas gracias a todos ustedes".split()
    langs = ["cy", "cy", "cy", "es", "es", "es", "es", "es"]
    hyp = "diolch yn fawr mucha gracias todos ustedes".split()
    assert count_after_switch(ref, langs, hyp) == Count(3, 1, 1, 0)   # muchas wrong, "a" lost
