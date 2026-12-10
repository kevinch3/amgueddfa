from collections import Counter
from pathlib import Path

from scripts.prensa import y_gastada as Y

FREQ = Counter({"yn": 800, "hyd": 300, "vn": 2, "Evans": 50, "ya": 60, "Sydney": 30, "dyfodol": 40})


def test_a_worn_y_becomes_y_when_the_y_spelling_is_far_more_common():
    assert Y.arreglar("am v flwyddyn hvd vn awr", FREQ | Counter({"y": 900})) == ("am y flwyddyn hyd yn awr", 3)


def test_every_v_of_a_word_is_read_as_y():
    assert Y.arreglar("Svdnev a'r ddvfodol", FREQ) == ("Sydney a'r ddvfodol", 1)  # «ddyfodol» never printed


def test_names_and_foreign_words_stay():
    assert Y.arreglar("Mr. Evans va a Montevideo", FREQ) == ("Mr. Evans va a Montevideo", 0)


def test_a_v_spelling_nearly_as_common_as_its_y_twin_stays():
    assert Y.arreglar("vn", Counter({"vn": 50, "yn": 100}))[1] == 0


ISSUE = """---
coleccion: y-drafod
fecha: 1917-10-26
numero: 1917-10-26
titulo: Y Drafod
paginas: 1
---

## Cyfarfod {#a1}
@ p=1 tipo=noticia estado=transcrito lang=cy

Bydd y cyfarfod vn y capel. {txt}

## Ad {#a2}
@ p=1 tipo=aviso estado=revisado lang=cy

Darllenwch vn awr.

## Aviso {#a3}
@ p=1 tipo=aviso estado=transcrito lang=es

Se vende vn caballo.
"""


def test_only_welsh_articles_read_from_the_image_are_fixed(tmp_path: Path):
    f = tmp_path / "y-drafod" / "1917" / "1917-10-26.md"
    f.parent.mkdir(parents=True)
    f.write_text(ISSUE.replace("{txt}", "Mae'r yn " * 10), encoding="utf-8")
    assert Y.arreglar_archivos(tmp_path) == (1, 1)
    out = f.read_text(encoding="utf-8")
    assert "Bydd y cyfarfod yn y capel." in out
    assert "Darllenwch vn awr." in out          # a person's reading is not touched
    assert "Se vende vn caballo." in out         # not Welsh
    assert out.startswith("---\ncoleccion: y-drafod\nfecha: 1917-10-26\n")
    assert Y.arreglar_archivos(tmp_path) == (0, 0)  # a second pass changes nothing


def test_the_roman_five_of_a_bible_reference_stays():
    freq = FREQ | Counter({"y": 900})
    assert Y.arreglar("ar Matthew v. 13 a 1 Pedr v, 8 a v gwr", freq) == ("ar Matthew v. 13 a 1 Pedr v, 8 a y gwr", 1)
