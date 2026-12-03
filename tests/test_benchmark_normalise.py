import pytest

from scripts.benchmark.normalise import tagged, tokens


def test_plain_text_loses_case_punctuation_and_tags():
    assert tokens("[Música] ¡Muchas gracias, Señora!") == ["muchas", "gracias", "señora"]


def test_welsh_apostrophes_stay_inside_words():
    assert tokens("Mae’n braf, 'sti. I'r llwyfan!") == ["mae'n", "braf", "sti", "i'r", "llwyfan"]


def test_accents_are_kept_and_composed():
    assert tokens("café tŷ") == ["café", "tŷ"]


def test_bangor_marks_english_and_keeps_the_spoken_number():
    line = "oedd o'n {ddau|2} *really good* <chwerthin> ynde"
    assert tagged(line, "bangor") == [
        ("oedd", "cy"), ("o'n", "cy"), ("ddau", "cy"), ("really", "en"), ("good", "en"), ("ynde", "cy")]


def test_chat_line_from_patagonia():
    line = "wel mae o (y)n dweud bueno@s:spa xxx &=laugh no@s:cym&spa [/] dw i (.) New_York . \x15123_456\x15"
    assert tagged(line, "chat") == [
        ("wel", "cy"), ("mae", "cy"), ("o'n", "cy"), ("dweud", "cy"), ("bueno", "es"),
        ("no", None), ("dw", "cy"), ("i", "cy"), ("new", "cy"), ("york", "cy")]


def test_chat_precode_makes_the_line_spanish():
    assert tagged("[- spa] sí claro diolch@s:cym .", "chat") == [
        ("sí", "es"), ("claro", "es"), ("diolch", "cy")]


def test_chat_scoped_words_keep_their_words():
    assert tokens("<dw i> [//] dw i isio +...", "chat") == ["dw", "i", "dw", "i", "isio"]


def test_unknown_style():
    with pytest.raises(ValueError):
        tokens("x", "other")


def test_a_clitic_written_apart_is_the_same_word_as_written_joined():
    assert tokens("mae 'n dda i 'r plant") == tokens("mae’n dda i'r plant") == ["mae'n", "dda", "i'r", "plant"]
    assert tokens("ma' 'na ddrws") == ["ma", "na", "ddrws"]
