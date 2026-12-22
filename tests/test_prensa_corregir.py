"""The correction pass: which edits code lets through."""
import pytest

from scripts.prensa.corregir import aplicar, motivo_rechazo, tandas
from scripts.prensa.numero import Articulo

COMUN = {"celebración", "deportivo", "deportes", "comenzará", "municipalidad", "un", "tanto", "y"}


@pytest.mark.parametrize("antes, despues", [
    ("la celebrac[ilegible] del", "la celebración del"),
    ("se comen[ilegible]rá después", "se comenzará después"),
    ("Ganancias [ilegible] Pérdidas", "Ganancias y Pérdidas"),
    ("Club Depoptio se dió", "Club Deportivo se dió"),
    ("finalizó uu tanto a", "finalizó un tanto a"),
    ("las quedescendieron efectivos", "las que descendieron efectivos"),
    ("a mu chas personas", "a muchas personas"),
    ("en el el salón", "en el salón"),
    ("Se Extraviò un", "Se Extravió un"),
    ("Frente a la unicipalidad", "Frente a la Municipalidad"),
])
def test_a_slip_or_a_gap_with_one_reading_is_corrected(antes, despues):
    assert motivo_rechazo(antes, despues, COMUN) is None


@pytest.mark.parametrize("antes, despues, por", [
    ("Sr. Vivian Willams, sobre", "Sr. Vivian Williams, sobre", "a name"),
    ("el señor [ilegible] Jones", "el señor Evan Jones", "a name"),
    ("C. [ilegible] Octubre", "C. 12 Octubre", "figure"),
    ("a las 14 hs.", "a las 15 hs.", "figure"),
    ("una linda fiesta", "una hermosa fiesta", "another word"),
    ("se comen[ilegible]rá hoy", "se inaugurará hoy", "printed letters"),
    ("uno", "uno\n\ndos", "paragraphs"),
])
def test_names_figures_and_rewording_are_refused(antes, despues, por):
    assert por in motivo_rechazo(antes, despues, COMUN)


def test_edits_touch_only_transcribed_spanish_articles_and_need_one_place():
    def art(n, **k):
        return Articulo(n, "Tìtulo", "uu tanto y uu gol", tipo="noticia", **{"estado": "transcrito", "lang": "es", **k})
    arts = [art(1), art(2, estado="revisado"), art(3, lang="cy")]
    c = {"en": "texto", "antes": "uu tanto", "despues": "un tanto", "tipo": "errata"}
    r = aplicar(arts, [{**c, "n": 1}, {**c, "n": 2}, {**c, "n": 3}, {**c, "n": 1, "antes": "uu"}], COMUN)
    assert [x["motivo"] is None for x in r] == [True, False, False, False]
    assert arts[0].texto == "un tanto y uu gol" and arts[1].texto == arts[2].texto == "uu tanto y uu gol"


def test_a_long_issue_is_asked_in_parts():
    arts = [Articulo(n, "t", "a b c") for n in range(5)]
    assert [len(t) for t in tandas(arts, 6)] == [2, 2, 1]
