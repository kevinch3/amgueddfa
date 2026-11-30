from scripts.reconstruct.mezcla import CLEAR, JOIN_GAP, MIN_RUN, _is_double, _times, decide, heard_words


def words(text, start, p, step=0.5):
    return [[round(start + i * step, 2), round(start + i * step + 0.4, 2), w, p] for i, w in enumerate(text.split())]


def row(cy_words, es_words):
    mean = lambda ws: round(sum(w[3] for w in ws) / len(ws), 3) if ws else 0.0
    return {"s": cy_words[0][0], "e": cy_words[-1][1], "cy": " ".join(w[2] for w in cy_words), "cy_p": mean(cy_words),
            "cy_words": cy_words, "es": " ".join(w[2] for w in es_words), "es_p": mean(es_words), "es_words": es_words}


def test_constants():
    assert (CLEAR, MIN_RUN, JOIN_GAP) == (0.10, 3, 1.0)


def test_clear_welsh_line_is_bangor_whole():
    r = row(words("diolch yn fawr iawn", 10.0, 0.90), words("dios jen four", 10.0, 0.50))
    out = decide([r], {10.0: 0.8})
    assert len(out) == 1
    ln = out[0]
    assert (ln.src, ln.lang, ln.text, ln.t, ln.e, ln.conf) == ("cy", "cy", "diolch yn fawr iawn", r["s"], r["e"], 0.8)


def test_clear_spanish_line_is_turbo_whole():
    r = row(words("bwenas tardes a todos", 5.0, 0.78), words("buenas tardes a todos", 5.1, 0.92))
    out = decide([r], {5.0: 0.7})
    assert len(out) == 1
    ln = out[0]
    assert (ln.src, ln.lang, ln.text, ln.conf) == ("whisper_es", "es", "buenas tardes a todos", None)
    assert (ln.t, ln.e) == (5.1, r["es_words"][-1][1])


def test_close_line_splits_word_by_word():
    cy = words("diolch yn fawr iawn", 0.0, 0.95) + words("bwenas tardes a todos ystod", 2.0, 0.4)
    es = words("dios jen four ian", 0.0, 0.4) + words("buenas tardes a todos hoy", 2.05, 0.95)
    r = row(cy, es)
    assert abs(r["cy_p"] - r["es_p"]) < CLEAR
    out = decide([r], {0.0: 0.9})
    assert [(ln.src, ln.lang) for ln in out] == [("cy", "cy"), ("whisper_es", "es")]
    assert out[0].text == "diolch yn fawr iawn"
    assert (out[0].t, out[0].e, out[0].conf) == (0.0, cy[3][1], 0.9)
    assert out[1].text == "buenas tardes a todos hoy"
    assert (out[1].t, out[1].e, out[1].conf) == (2.05, es[-1][1], None)


def test_short_run_takes_neighbours_language():
    labels = "cy cy cy es es cy cy cy".split()
    cy = [[i * 0.5, i * 0.5 + 0.4, f"gair{i}", 0.9 if lab == "cy" else 0.3] for i, lab in enumerate(labels)]
    es = [[i * 0.5, i * 0.5 + 0.4, f"palabra{i}", 0.3 if lab == "cy" else 0.9] for i, lab in enumerate(labels)]
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    out = decide([r], {0.0: 0.9})
    assert len(out) == 1
    assert (out[0].src, out[0].text) == ("cy", " ".join(w[2] for w in cy))


def labelled(labels):
    cy = [[i * 0.5, i * 0.5 + 0.4, f"gair{i}", 0.9 if lab == "cy" else 0.3] for i, lab in enumerate(labels.split())]
    es = [[i * 0.5, i * 0.5 + 0.4, f"palabra{i}", 0.3 if lab == "cy" else 0.9] for i, lab in enumerate(labels.split())]
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    return r


def test_lone_word_inside_a_run_joins_it_before_an_edge_run_grows():
    out = decide([labelled("cy cy es cy cy es es es")], {})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "gair0 gair1 gair2 gair3 gair4"),
                                                 ("whisper_es", "palabra5 palabra6 palabra7")]


def test_short_run_between_one_language_takes_it():
    out = decide([labelled("cy es es cy cy cy")], {})
    assert [(ln.src, ln.text) for ln in out] == [("cy", " ".join(f"gair{i}" for i in range(6)))]


def test_stock_phrase_cannot_win():
    r = row(words("diolch yn fawr i chi", 3.0, 0.70), words("gracias por ver el video", 3.0, 0.95))
    out = decide([r], {3.0: 0.8})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "diolch yn fawr i chi")]


def test_loop_cannot_win():
    r = row(words("diolch yn fawr i chi", 3.0, 0.70), words("hola hola hola hola", 3.0, 0.95))
    out = decide([r], {3.0: 0.8})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "diolch yn fawr i chi")]


def test_empty_turbo_is_welsh():
    r = row(words("diolch yn fawr", 1.0, 0.5), [])
    out = decide([r], {1.0: 0.7})
    assert [(ln.src, ln.lang, ln.text) for ln in out] == [("cy", "cy", "diolch yn fawr")]


def test_es_run_without_turbo_words_is_welsh():
    cy = words("diolch yn fawr iawn", 0.0, 0.95) + words("bore da i bawb", 2.0, 0.4)
    # one long turbo word over the whole second run, but starting inside the Welsh run's window (before the
    # midpoint 1.95 between the runs) and after Bangor's "iawn" ends, so it is the Welsh run's and the es run has none
    es = words("dios jen four ian", 0.0, 0.4) + [[1.92, 4.0, "buenas", 0.95]]
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    out = decide([r], {0.0: 0.9})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "diolch yn fawr iawn bore da i bawb")]


def test_repeat_at_cut_is_joined():
    a = row(words("estod gair", 0.0, 0.5), words("ahora el número", 0.0, 0.95))
    b = row(words("nymero dau", 1.8, 0.5), words("número doce", 2.0, 0.95))
    out = decide([a, b], {0.0: 0.7, 1.8: 0.7})
    assert len(out) == 1
    ln = out[0]
    assert (ln.src, ln.text, ln.t, ln.e) == ("whisper_es", "ahora el número doce", 0.0, b["es_words"][-1][1])


def test_no_join_without_repeat_or_when_far():
    a = row(words("estod gair", 0.0, 0.5), words("ahora el número", 0.0, 0.95))
    b = row(words("nymero dau", 1.8, 0.5), words("doce y trece", 2.0, 0.95))
    assert len(decide([a, b], {})) == 2
    c = row(words("nymero dau", 5.0, 0.5), words("número doce", 5.0, 0.95))
    assert len(decide([a, c], {})) == 2


def test_sorted_by_t():
    a = row(words("diolch yn fawr", 9.0, 0.9), [])
    b = row(words("bore da", 1.0, 0.9), [])
    assert [ln.t for ln in decide([a, b], {})] == [1.0, 9.0]


def test_turbo_word_past_bangors_last_word_stays_in_the_last_run():
    cy = words("diolch yn fawr iawn", 0.0, 0.95) + words("bwenas tardes a todos", 2.0, 0.4)  # Bangor ends 3.9
    es = words("dios jen four ian", 0.0, 0.4) + words("buenas tardes a", 2.05, 0.95) + [[3.95, 4.05, "todos", 0.95]]
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    out = decide([r], {0.0: 0.9})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "diolch yn fawr iawn"), ("whisper_es", "buenas tardes a todos")]


def test_turbo_word_before_bangors_first_word_stays_in_the_first_run():
    cy = words("bwenas tardes a todos", 1.0, 0.4) + words("diolch yn fawr iawn", 3.0, 0.95)
    es = [[0.85, 0.98, "buenas", 0.95]] + words("tardes a todos", 1.5, 0.95) + words("dios jen four ian", 3.0, 0.4)
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    out = decide([r], {1.0: 0.9})
    assert [(ln.src, ln.text) for ln in out] == [("whisper_es", "buenas tardes a todos"), ("cy", "diolch yn fawr iawn")]


def test_turbo_words_in_a_gap_go_to_the_nearer_run():
    # Welsh run ends 1.9, Spanish run starts 4.0: the midpoint 2.95 splits the gap's turbo words.
    cy = words("diolch yn fawr iawn", 0.0, 0.95) + words("bwenas tardes a todos", 4.0, 0.4)
    es = [[2.5, 2.8, "uno", 0.95], [3.1, 3.4, "dos", 0.95]] + words("buenas tardes a todos", 4.0, 0.95)
    r = row(cy, es)
    r["cy_p"] = r["es_p"] = 0.6
    out = decide([r], {0.0: 0.9})
    assert [(ln.src, ln.text) for ln in out] == [("cy", "diolch yn fawr iawn"), ("whisper_es", "dos buenas tardes a todos")]


def test_a_gap_of_exactly_clear_is_clear():
    r = labelled("cy cy cy es es es")
    r["cy_p"], r["es_p"] = 0.912, 0.812  # 0.912 - 0.812 is 0.0999... in floats
    assert [ln.src for ln in decide([r], {})] == ["cy"]
    r["cy_p"], r["es_p"] = 0.812, 0.912
    assert [(ln.src, ln.text) for ln in decide([r], {})] == [("whisper_es", " ".join(f"palabra{i}" for i in range(6)))]


# --- #168: the words at a cut, heard in both clips ---

def heard(text, start, step=0.4):
    return heard_words([{"words": words(text, start, 0.9, step)}])


def cut(first, second, t=0.0):
    """Two Spanish rows that meet: `second` starts 0.02 s after `first` ends."""
    a = row(words("x " * len(first.split()), t, 0.3), words(first, t, 0.95))
    t2 = a["e"] + 0.02
    return [a, row(words("x " * len(second.split()), t2, 0.3), words(second, t2, 0.95))]


def test_words_heard_once_at_a_cut_are_published_once():
    rows = cut("me parece que merecen el...", "merecen el primer premio.")
    out = decide(rows, {}, heard("me parece que merecen el primer premio", 0.0))
    assert [ln.text for ln in out] == ["me parece que merecen el primer premio."]
    assert (out[0].t, out[0].e) == (rows[0]["s"], rows[1]["es_words"][-1][1])


def test_joined_words_keep_the_first_lines_case():
    rows = cut("Conjunto o coro de...", "Coro de capilla, mínimo ocho.")
    out = decide(rows, {}, heard("conjunto o coro de capilla mínimo ocho", 0.0))
    assert [ln.text for ln in out] == ["Conjunto o coro de capilla, mínimo ocho."]


def test_words_said_twice_at_a_cut_stay_twice():
    rows = cut("Comedia musical.", "Comedia musical, a ver quién.")
    out = decide(rows, {}, heard("comedia musical comedia musical a ver quién", 0.0))
    assert [ln.text for ln in out] == ["Comedia musical.", "Comedia musical, a ver quién."]


def test_without_the_long_form_only_one_word_is_joined():
    assert len(decide(cut("me parece que merecen el...", "merecen el primer premio."), {})) == 2
    assert [ln.text for ln in decide(cut("ahora el número", "número doce"), {})] == ["ahora el número doce"]


def test_welsh_lines_are_not_checked_against_the_spanish_long_form():
    a = row(words("mae hen wlad", 0.0, 0.95), [])
    b = row(words("hen wlad fy nhadau", 1.3, 0.95), [])
    assert len(decide([a, b], {}, heard("mae hen wlad fy nhadau", 0.0))) == 2


def test_times_counts_the_run_near_the_cut_only():
    h = heard("uno dos tres uno dos", 10.0, step=1.0)  # 10, 11, 12, 13, 14
    assert _times(["uno", "dos"], h, 9.0, 15.0) == 2
    assert _times(["uno", "dos"], h, 9.0, 12.5) == 1
    assert _times(["dos", "uno"], h, 9.0, 15.0) == 0
    assert _times(["uno"], h, 20.0, 30.0) is None


def test_is_double_rule():
    assert all(_is_double(1, n) for n in (None, 0, 1, 2))  # one word: always, as before
    assert all(_is_double(3, n) for n in (None, 0))  # not heard twice in a row, or no long-form text: once
    assert not _is_double(3, 1) and not _is_double(2, 2)  # heard twice in a row: said twice


def test_no_evidence_at_a_cut_joins():
    rows = cut("vamos con la caja de...", "caja de herramientas")
    assert [ln.text for ln in decide(rows, {}, heard("otra cosa distinta", 0.0))] == ["vamos con la caja de herramientas"]
    assert len(decide(rows, {}, heard("muy lejos de aquí", 500.0))) == 1  # no words near the cut


def test_words_twice_nearby_but_not_in_a_row_are_joined():
    rows = cut("a los jurados, a los...", "a los traductores.")
    out = decide(rows, {}, heard("a los jurados a los traductores", 0.0))
    assert [ln.text for ln in out] == ["a los jurados, a los traductores."]


def test_music_stamp_is_a_stock_phrase():
    r = row(words("x x x x x", 3.0, 0.3), words("CC por Antarctica Films Argentina", 3.0, 0.95))
    assert [ln.src for ln in decide([r], {})] == ["cy"]
