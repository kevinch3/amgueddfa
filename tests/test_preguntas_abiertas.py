"""scripts/preguntas_abiertas.py: what to ask people, from what the archive lacks."""
from scripts.preguntas_abiertas import preguntas, tramos

COLS = [
    {"id": "chubut", "ganadores_publicos": True},
    {"id": "juventud", "ganadores_publicos": False},
]


def item(col, year, tipo):
    return {"coleccion": col, "fecha": {"year": year}, "tipo": tipo}


def fact(col, year, field, value="x"):
    return {"type": "fact", "coleccion": col, "year": year, "payload": {"field": field, "value": value}}


def tipos(qs, col, year):
    return sorted(q["tipo"] for q in qs if q["coleccion"] == col and q["year"] == year)


def test_tramos_groups_consecutive_years():
    assert tramos([1962, 1960, 1961, 1970, 1975, 1976]) == [(1960, 1962), (1970, 1970), (1975, 1976)]
    assert tramos([]) == []


def test_asks_only_for_what_is_missing():
    items = [item("chubut", 1990, "programa"), item("chubut", 1991, "otros"), item("chubut", 1992, "resultados")]
    facts = [
        fact("chubut", 1990, "ganador_silla"), fact("chubut", 1990, "venue"),
        fact("chubut", 1991, "ganador_silla"), fact("chubut", 1991, "ganador_corona"),
    ]
    qs = preguntas(items, facts, COLS, 1992)
    # 1990: the crown is missing; 1991: venue and programa; 1992: a results list names the winners.
    assert tipos(qs, "chubut", 1990) == ["ganadores"]
    assert "la corona" in next(q for q in qs if q["year"] == 1990)["es"]
    assert "y Goron" in next(q for q in qs if q["year"] == 1990)["cy"]
    assert tipos(qs, "chubut", 1991) == ["programa", "sede"]
    assert tipos(qs, "chubut", 1992) == ["programa", "sede"]


def test_never_asks_about_a_year_that_was_not_held_nor_winners_where_they_are_private():
    items = [item("chubut", 1990, "programa"), item("juventud", 1990, "programa")]
    facts = [fact("chubut", 1990, "edicion_realizada", "no")]
    qs = preguntas(items, facts, COLS, 1990)
    assert tipos(qs, "chubut", 1990) == []
    assert tipos(qs, "juventud", 1990) == ["sede"]


def test_years_with_nothing_become_one_question_per_run_with_the_festival_link():
    items = [item("chubut", 1990, "programa"), item("chubut", 1994, "programa")]
    facts = [fact("chubut", y, f) for y in (1990, 1994) for f in ("ganador_silla", "ganador_corona", "venue")]
    qs = preguntas(items, facts, COLS, 1995)
    assert [(q["tipo"], q["year"], q["hasta"]) for q in qs] == [("sin_nada", 1991, 1993), ("sin_nada", 1995, 1995)]
    assert "entre 1991 y 1993" in qs[0]["es"] and "https://amgueddfa.org/eisteddfod/chubut/ " in qs[0]["es"]
    assert "https://amgueddfa.org/cy/eisteddfod/chubut/ " in qs[0]["cy"]
    assert "de 1995?" in qs[1]["es"]


def test_nothing_older_than_living_memory():
    qs = preguntas([item("chubut", 1930, "otros"), item("chubut", 1960, "programa")], [], COLS, 1960)
    assert {q["year"] for q in qs} == {1960}
