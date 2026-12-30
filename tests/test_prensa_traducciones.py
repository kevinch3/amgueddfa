"""scripts/prensa/traducciones.py: the translations of an issue go in beside their originals, which never change."""
import json

import pytest

from scripts.prensa import traducciones as T
from scripts.prensa.numero import from_markdown

NUMERO = """---
coleccion: y-drafod
fecha: 1919-05-23
numero: 1919-05-23
titulo: Y Drafod
paginas: 2
---

## Yr Eisteddfod. {#a1}
@ p=1 tipo=noticia estado=transcrito lang=cy fuente=https://x/1/ ediciones=chubut/1919

Rhoddir 1,500 o ddoleri.

\\# llinell
a'i hail

## Aviso. {#a2}
@ p=2 tipo=aviso estado=transcrito lang=es

Se vende.

Ar werth, 2 fuwch.

## Ya está. {#a7}
@ p=2 tipo=noticia estado=traducido lang=es traductor=Ann_Jones

Uno.

## Eisoes. {#a3}
@ p=2 tipo=noticia estado=transcrito lang=cy

Un.
"""
BIEN = {"1": {"titulo": "El Eisteddfod", "parrafos": ["Se dan 1.500 pesos.", "# línea\ny la segunda"]},
        "2": {"titulo": "Aviso.", "parrafos": ["Se vende.", "En venta, 2 vacas."], "idioma": "cy"},
        "3": {"titulo": "Otra", "parrafos": ["Otra."]}}


def test_each_translation_stands_right_before_its_original_with_a_new_number():
    texto, puestos, ya = T.insertar(NUMERO, BIEN)
    arts = from_markdown(texto)[1]
    assert [(a.n, a.estado, a.lang) for a in arts] == [
        (8, "traducido", "es"), (1, "transcrito", "cy"), (9, "traducido", "es"), (2, "transcrito", "cy"), (7, "traducido", "es"), (3, "transcrito", "cy")]
    assert (puestos, ya) == ([1, 2], [3])  # the one a person translated stays
    assert (arts[0].fuente, arts[0].ediciones, arts[0].p, arts[2].tipo) == ("https://x/1/", ["chubut/1919"], 1, "aviso")
    assert arts[0].texto == "Se dan 1.500 pesos.\n\n# línea\ny la segunda"


def test_the_originals_stay_byte_for_byte():
    texto, _, _ = T.insertar(NUMERO, BIEN)
    for a in ("Rhoddir 1,500 o ddoleri.\n\n\\# llinell\na'i hail\n\n## ", "Se vende.\n\nAr werth, 2 fuwch.\n\n## Ya está. {#a7}"):
        assert a in texto
    una, _, _ = T.insertar(NUMERO, {"1": BIEN["1"]})
    i = una.index("## El Eisteddfod")
    assert una[:i] + una[una.index("## Yr Eisteddfod."):] == NUMERO


@pytest.mark.parametrize("n, cambio, dice", [
    ("1", {"parrafos": ["Se dan 1.500 pesos."]}, "2 paragraphs in the original, 1 in the translation"),
    ("1", {"parrafos": ["Se dan 1.600 pesos.", "x"]}, "paragraph 1: figures ['1500'] became ['1600']"),
    ("1", {"parrafos": ["Se dan 1.500 pesos.", " "]}, "paragraph 2: empty"),
    ("1", {"parrafos": ["Se dan 1.500 [ilegible].", "x"]}, "paragraph 1: [ilegible] does not match"),
    ("1", {"titulo": ""}, "a1: no title"),
    ("1", {"idioma": "en"}, "`idioma` says en"),
    ("2", {"idioma": "es"}, "a2: filed as Spanish"),
])
def test_one_wrong_article_and_nothing_goes_in(n, cambio, dice):
    with pytest.raises(ValueError) as e:
        T.insertar(NUMERO, {**BIEN, n: {**BIEN[n], **cambio}})
    assert dice in str(e.value)


def test_a_figure_someone_looked_at_may_differ():
    T.insertar(NUMERO, {"1": {**BIEN["1"], "parrafos": ["Se dan 1.500 pesos en 2 pagos.", "x"], "revisados": [1]}})


def test_only_originals_of_the_issue():
    for n, dice in (("9", "a9: not in the issue"), ("7", "a7: traducido, not an original")):
        with pytest.raises(ValueError, match=dice):
            T.insertar(NUMERO, {n: BIEN["3"]})


def test_the_command_writes_only_when_told_and_twice_is_once(tmp_path, capsys):
    md, js = tmp_path / "n.md", tmp_path / "t.json"
    md.write_text(NUMERO, encoding="utf-8")
    js.write_text(json.dumps({"articulos": BIEN}), encoding="utf-8")
    assert T.main([str(md), str(js)]) == 0 and md.read_text(encoding="utf-8") == NUMERO
    assert T.main([str(md), str(js), "--escribir"]) == 0
    puesto = md.read_text(encoding="utf-8")
    assert T.main([str(md), str(js), "--escribir"]) == 0 and md.read_text(encoding="utf-8") == puesto
    js.write_text(json.dumps({"articulos": {"1": {"titulo": "x", "parrafos": []}}}), encoding="utf-8")
    md.write_text(NUMERO, encoding="utf-8")
    assert T.main([str(md), str(js), "--escribir"]) == 1 and md.read_text(encoding="utf-8") == NUMERO
    assert "paragraphs in the original" in capsys.readouterr().err
