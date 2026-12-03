from scripts.benchmark.glossary import fix, hint, names, video_of

COMMON = frozenset({"sesiones", "medalla", "thomas", "terminar", "danza"})


def test_names_are_runs_of_capitalised_words_joined_over_small_words():
    assert names("Medalla de Plata (Asociación San David): Arié Lloyd de Lewis", COMMON) == [
        "Medalla de Plata", "Asociación San David", "Arié Lloyd de Lewis"]
    got = names("ganó Arié Lloyd de Lewis, de Trelew, y Dai Jones", COMMON)
    assert got == ["Arié Lloyd de Lewis", "Trelew", "Dai Jones"]


def test_a_single_everyday_word_is_no_name_and_a_run_never_ends_on_a_joiner():
    assert names("Sesiones en el Salón de la ciudad", COMMON) == ["Salón"]
    assert names("Terwyn Tomos de", COMMON) == ["Terwyn Tomos"]


def test_hint_keeps_the_first_terms_that_fit():
    assert hint(["Terwyn Tomos", "Dai Jones", "Esyllt Nest Roberts"], max_chars=26) == "Terwyn Tomos, Dai Jones"


def test_fix_gives_a_capitalised_near_word_the_names_spelling_and_leaves_the_rest():
    terms = ["Terwyn Tomos", "Esyllt Nest Roberts", "Dyffryn Camwy"]
    assert fix("sef Terwin Tomos o Dyffrin Camwy", terms, COMMON) == "sef Terwyn Tomos o Dyffryn Camwy"
    assert fix("vamos a terminar la danza", terms, COMMON) == "vamos a terminar la danza"


def test_fix_never_touches_everyday_words_or_words_that_only_sound_alike():
    terms = ["Terwyn Tomos", "Medalla de Plata", "Alwen Green", "Cadair yr Eisteddfod", "Robat"]
    assert fix("Terwyn Thomas", terms, COMMON) == "Terwyn Thomas"              # a real name of its own
    assert fix("las niñas del grupo Plant", terms, COMMON | {"plata"}) == "las niñas del grupo Plant"
    assert fix("ffugenw Heulwen, cada rhywbeth", terms, COMMON) == "ffugenw Heulwen, cada rhywbeth"


def test_video_of_a_clip_id():
    assert video_of("cRbcne-Rdj0-001075") == "cRbcne-Rdj0"
