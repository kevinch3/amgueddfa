"""The automatic repair of a machine reading: what the code lets the model change."""
from scripts.prensa.corregir_ocr import ajenas, motivo_rechazo, nombres_impresos, partir_titulo, pendientes, reparar, revisar_traduccion

NOMBRES = {"prichard", "madryn"}
COMUNES = {"llythyr", "chwech", "wythnos", "dyffryn", "fintai", "aeth", "newyddion", "iawn"}


def m(a, b):
    return motivo_rechazo(a, b, NOMBRES, COMUNES)


def test_misread_letters_are_repaired():
    assert m("ohwech", "chwech") is None
    assert m("LLYTHYB", "LLYTHYR") is None
    assert m("diwr-nod", "diwrnod") is None
    assert m("PBICHABD", "PRICHARD") is None


def test_a_figure_never_changes_but_a_letter_read_for_a_figure_may():
    assert m("lOfed", "10fed") is None
    assert m("0", "O") is None
    assert m("01", "ol") is None  # no figure is printed with a leading nought
    assert m("1876", "1878") == "changes a figure"
    assert m("11", "II") == "changes a figure"
    assert m("$100", "$1000") == "changes a figure"
    assert m("mil", "1000") == "changes a figure"


def test_no_word_comes_or_goes_and_no_name_is_made_up():
    assert m("", "iawn") == "adds a word"
    assert m("iawn", "") == "drops a word"
    assert m("I", "") is None  # a stray mark
    assert m("Oaetfyrddin", "Aberdar").startswith("a name")
    assert m("Oaromalan", "Caromalan") is None  # the same shapes: a name read right
    assert m("newyddion", "chwech") == "another word"


def test_noise_gives_way_to_a_known_word_of_its_shape_and_a_real_word_does_not():
    assert m("hDt..i", "fintai") is None
    assert m("A6th", "Aeth") is None
    assert m("so", "ac") is None
    assert m("iawn", "aeth") == "another word"
    assert m("hDt..i", "Llanelli") is not None


def test_the_article_keeps_every_word_and_takes_the_paragraphs():
    antes = "LLYTHYB. Yn mhen ohwech wyth- nos daethom i Fadryn. Yr oedd 153 yno."
    ps, cambios = reparar(antes, ["LLYTHYR.", "Yn mhen chwech wythnos daethom i Fadryn yn iach.", "Yr oedd 158 yno."], NOMBRES, COMUNES)
    assert ps == ["LLYTHYR.", "Yn mhen chwech wythnos daethom i Fadryn.", "Yr oedd 153 yno."]
    assert [c["motivo"] for c in cambios if c["motivo"]] == ["adds a word", "changes a figure"]


def test_names_are_the_ones_printed_more_than_once():
    assert nombres_impresos(["Daeth Prichard a Jnoes", "Mr. Prichard"]) == {"prichard"}


def test_a_translation_keeps_the_paragraphs_and_the_figures():
    assert revisar_traduccion(["Yr oedd 153 yno."], ["Eran 153."]) is None
    assert revisar_traduccion(["Yr oedd 153 yno."], ["Eran 158."]).startswith("figures")
    assert revisar_traduccion(["dwy fil o bobl"], ["2.000 personas"]) is None
    assert revisar_traduccion(["Un.", "Dau."], ["Uno. Dos."]) == "1 paragraphs for 2"


def test_only_what_has_no_text_file_waits(tmp_path):
    import json
    for f in ("1882-11-30", "1891-12-10"):
        d = tmp_path / "Recortes" / f[:4] / f"{f}_y-drych"
        d.mkdir(parents=True)
        (d / "original.txt").write_text("x")
        (d / "numero.json").write_text(json.dumps({"coleccion": "recortes", "fecha": f, "numero": f, "titulo": "Y Drych", "formato": "web", "fuente_url": "https://x/", "paginas": []}))
    t = tmp_path / "textos" / "recortes" / "1882"
    t.mkdir(parents=True)
    (t / "1882-11-30.md").write_text("x")
    assert [d.name for d in pendientes(tmp_path / "Recortes", tmp_path / "textos")] == ["1891-12-10_y-drych"]


def test_a_long_heading_keeps_its_headline_and_gives_the_summary_to_the_text():
    t = "LLITH O PATAGONIA. ODDIWRTH EIN GOHEBYDD W. H. WILLIAMS. Priodi a Marw—Mintai yr Andes—Cloch Llanllyfni—Manion."
    assert partir_titulo(t) == ("LLITH O PATAGONIA. ODDIWRTH EIN GOHEBYDD W. H. WILLIAMS.", "Priodi a Marw—Mintai yr Andes—Cloch Llanllyfni—Manion.")
    assert partir_titulo("Y WLADFA GYMREIG. LLYTHYR ODDIWRTH Y PARCH. M. D. JONES.") == ("Y WLADFA GYMREIG. LLYTHYR ODDIWRTH Y PARCH. M. D. JONES.", "")
    assert partir_titulo("YMDDENGYS oddiwrth lythyr " * 8 + "ddoe. Hwyliasant.")[0] == "[sin título]"


def test_names_do_not_count_as_damage():
    assert ajenas("Philip Jones, 24 Fforchaman Road", {"dyffryn"}) == 0
    assert ajenas("dyffryn hdti Fforchaman", {"dyffryn"}) == 0.5
