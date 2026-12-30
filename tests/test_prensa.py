"""Press collections: one catalog record per dated issue (scripts/prensa, scripts/catalog/scan.py)."""
import json
from pathlib import Path

import pytest
from PIL import Image

from scripts.catalog import scan
from scripts.catalog.derive import derive
from scripts.catalog.model import as_record
from scripts.prensa import importar, numero
from scripts.prensa.numero import Articulo


def issue(archive: Path, fecha: str, name: str, pages: int, numero_: str | None = None, color: int = 0) -> Path:
    folder = archive / ".prensa" / "Y_Drafod" / fecha[:4] / name
    folder.mkdir(parents=True)
    files = []
    for n in range(1, pages + 1):
        f = f"p{n:02d}_{name}{n}.jpg"
        Image.new("RGB", (60 + n, 90), (color, n, 0)).save(folder / f)
        files.append({"archivo": f, "id": f"{name}{n}"})
    (folder / "numero.json").write_text(json.dumps({
        "coleccion": "y-drafod", "fecha": fecha, "numero": numero_ or fecha, "titulo": "Y Drafod",
        "fuente_url": "https://newspapers.library.wales/view/4021959", "obtenido": "2026-11-19",
        "derechos": "Llyfrgell Genedlaethol Cymru, Papurau Newydd Cymru · statws hawlfraint: anhysbys (yn ôl y Llyfrgell)",
        "prestador": None, "paginas": files}))
    return folder


def test_an_issue_is_one_record_with_its_day_and_pages(tmp_path):
    issue(tmp_path, "1913-11-28", "a", 3, color=1)
    issue(tmp_path, "1913-11-28", "b", 2, numero_="1913-11-28-2", color=2)
    items = scan.scan_numeros(tmp_path)
    assert [(i.numero, i.title, len(i.src_pages)) for i in items] == [
        ("1913-11-28", "Y Drafod 1913-11-28", 3), ("1913-11-28-2", "Y Drafod 1913-11-28 (2)", 2)]
    it = items[0]
    assert it.id == numero.issue_id("y-drafod", "1913-11-28") and len({i.id for i in items}) == 2
    assert (it.coleccion, it.tipo, it.year, it.month, it.day) == ("y-drafod", "prensa", 1913, 11, 28)
    assert it.source_label == "Papurau Newydd Cymru" and it.src_path == it.src_pages[0]
    rec = as_record(it)
    assert rec["fecha"] == {"year": 1913, "inferred": False, "undated": False, "month": 11, "day": 28}
    assert rec["numero"] == "1913-11-28" and "src_pages" not in rec and "month" not in rec
    assert "cabecera" not in rec  # one paper: the collection's name heads it


def test_other_records_keep_their_shape():
    rec = as_record(scan.Item(id="x", coleccion="chubut", year=1990, undated=False, tipo="programa", title="t", formato="image", src_path="a.jpg"))
    assert rec["fecha"] == {"year": 1990, "inferred": False, "undated": False}
    assert "numero" not in rec


def test_every_page_gets_a_readable_derivative(tmp_path):
    issue(tmp_path, "1913-11-28", "a", 3)
    it = scan.scan_numeros(tmp_path)[0]
    derive(it, tmp_path, tmp_path / "media")
    assert it.pages == 3 and it.page_paths == [f"{it.id}/p0{n}.webp" for n in (1, 2, 3)]
    assert it.thumb == f"{it.id}/thumb.webp"
    before = (tmp_path / "media" / it.id / "p02.webp").stat().st_mtime_ns
    derive(it, tmp_path, tmp_path / "media")  # fresh: not rebuilt
    assert (tmp_path / "media" / it.id / "p02.webp").stat().st_mtime_ns == before


def test_a_wrong_issue_file_fails_the_build(tmp_path):
    f = issue(tmp_path, "1913-11-28", "a", 1)
    d = json.loads((f / "numero.json").read_text())
    (f / "numero.json").write_text(json.dumps(d | {"numero": "1913-11-29"}))
    with pytest.raises(ValueError, match="is not of"):
        scan.scan_numeros(tmp_path)
    (f / "numero.json").write_text(json.dumps(d | {"paginas": [{"archivo": "nope.jpg", "id": "1"}]}))
    with pytest.raises(ValueError, match="page file missing"):
        scan.scan_numeros(tmp_path)
    issue(tmp_path, "1913-11-28", "b", 1, color=5)
    (f / "numero.json").write_text(json.dumps(d))
    with pytest.raises(ValueError, match="is also"):
        scan.scan_numeros(tmp_path)


def test_the_text_file_round_trips():
    meta = {"coleccion": "y-drafod", "fecha": "1913-11-28", "numero": "1913-11-28", "titulo": "Y Drafod",
            "fuente_url": "https://newspapers.library.wales/view/1", "paginas": [{}, {}]}
    arts = [
        Articulo(n=1, titulo="EISTEDDFOD  Plynyddol {Camwy}", texto="Un.\n\n# nid pennawd\n\n@ nid metadata", p=1, fuente="https://x/1/2/1/", ediciones=["chubut/1913"]),
        Articulo(n=7, titulo="", texto="Hysbyseb", p=2, tipo="aviso", estado="transcrito", lang="es"),
    ]
    text = numero.to_markdown(meta, arts)
    assert "## EISTEDDFOD Plynyddol (Camwy) {#a1}\n@ p=1 tipo=noticia estado=ocr lang=cy fuente=https://x/1/2/1/ ediciones=chubut/1913\n" in text
    back_meta, back = numero.from_markdown(text)
    assert back_meta["numero"] == "1913-11-28" and back_meta["paginas"] == 2
    assert [(a.n, a.p, a.tipo, a.estado, a.lang, a.ediciones) for a in back] == [
        (1, 1, "noticia", "ocr", "cy", ["chubut/1913"]), (7, 2, "aviso", "transcrito", "es", [])]
    assert back[0].texto == "Un.\n\n# nid pennawd\n\n@ nid metadata" and back[1].titulo == "[sin título]"
    assert numero.to_markdown(back_meta | {"paginas": [{}, {}], "fuente_url": back_meta["fuente"]}, back) == numero.to_markdown(meta, back)


def test_the_importer_drops_the_category_and_headline_the_ocr_repeats():
    assert importar.strip_lead("News Byd y MeddwU Pwy sydd yn byw", "News", "Byd y MeddwU") == "Pwy sydd yn byw"
    assert importar.strip_lead("Detailed Lists, Results and Guides I ADOLYGIAD. Hr. GoL", "Detailed Lists, Results and Guides", "-I ADOLYGIAD. I") == "I ADOLYGIAD. Hr. GoL"
    assert importar.strip_lead("News Rhywbeth arall", "News", "Pennawd") == "Rhywbeth arall"


def test_second_issue_of_a_day_gets_its_own_address(tmp_path):
    store = tmp_path
    for name in ("1913-11-28_100", "1913-11-28_200", "1913-12-05_300"):
        d = store / "1913" / name
        d.mkdir(parents=True)
        (d / "articles.json").write_text("{}")
    assert [(f.name, n) for f, _, n in importar.issues(store)] == [
        ("1913-11-28_100", "1913-11-28"), ("1913-11-28_200", "1913-11-28-2"), ("1913-12-05_300", "1913-12-05")]


def test_a_private_issue_gets_no_derivatives(tmp_path):
    from datetime import date
    from scripts.catalog.visibilidad import apply_visibility, sin_derivados
    issue(tmp_path, "1913-11-28", "a", 2)
    it = scan.scan_numeros(tmp_path)[0]
    doc = scan.Item(id="x", coleccion="chubut", year=1990, undated=False, tipo="resultados", title="t", formato="image", src_path="a.jpg", restricted=True)
    apply_visibility([it, doc], {}, date(2026, 12, 9))
    it.visibilidad = "privado"  # as the collection is until it opens
    assert sin_derivados(it)
    assert not sin_derivados(doc)  # a held document keeps its admin-only copy
    it.visibilidad = "publico"
    assert not sin_derivados(it)


# «Recortes»: one press collection of clippings from many papers (cabecera_por_numero, fecha_parcial).
def recorte(archive: Path, numero_: str, titulo: str, pages: int = 1, **extra) -> Path:
    folder = archive / ".prensa" / "Recortes" / numero_[:4] / f"{numero_}_{titulo.lower().replace(' ', '-')}"
    folder.mkdir(parents=True)
    files = []
    for n in range(1, pages + 1):
        f = f"p{n:02d}.jpg"
        Image.new("RGB", (40 + n, 60), (n, 0, 0)).save(folder / f)
        files.append({"archivo": f, "id": None})
    (folder / "numero.json").write_text(json.dumps({
        "coleccion": "recortes", "fecha": numero_[:10], "numero": numero_, "titulo": titulo, "fuente_url": None,
        "obtenido": "2026-12-11", "derechos": "", "prestador": "Meirion Griffiths", "paginas": files} | extra))
    return folder


def test_a_clipping_names_its_paper_and_may_lack_a_day_or_month(tmp_path):
    recorte(tmp_path, "1954-11-26", "Jornada", 2)
    recorte(tmp_path, "2016-08-00", "El Chubut")
    recorte(tmp_path, "2011-00-00", "Municipalidad de Trevelin", 0, formato="doc", fuente_url="http://web.archive.org/x", fecha_estimada=True)
    items = {i.numero: i for i in scan.scan_numeros(tmp_path) if i.coleccion == "recortes"}
    j = items["1954-11-26"]
    assert (j.title, j.cabecera, j.year, j.month, j.day, len(j.src_pages)) == ("Jornada 1954-11-26", "Jornada", 1954, 11, 26, 2)
    assert j.source_label == "Aporte de Meirion Griffiths"
    # filed with the label the rest of the lender's papers carry: the same /fuente/ page
    f = recorte(tmp_path, "1983-04-06", "Diario Esquel", fuente="Copia en papel facilitada por Meirion Griffiths, Archivo Personal")
    e = next(i for i in scan.scan_numeros(tmp_path) if i.numero == "1983-04-06")
    assert (e.source_label, e.source_url) == ("Copia en papel facilitada por Meirion Griffiths, Archivo Personal", None)
    c = items["2016-08-00"]
    assert (c.title, c.month, c.day) == ("El Chubut 2016-08", 8, None)
    assert as_record(c)["fecha"] == {"year": 2016, "inferred": False, "undated": False, "month": 8, "day": None}
    t = items["2011-00-00"]
    assert (t.title, t.formato, t.src_pages, t.year_inferred) == ("Municipalidad de Trevelin 2011", "doc", [], True)
    assert as_record(t)["fecha"] == {"year": 2011, "inferred": True, "undated": False} and as_record(t)["cabecera"] == "Municipalidad de Trevelin"
    assert t.src_path.endswith("numero.json")
    derive(t, tmp_path, tmp_path / "media")  # no page images: nothing to make
    assert (t.pages, t.thumb, t.page_paths, t.text_excerpt) == (0, None, [], None)
    assert not (tmp_path / "media" / t.id).exists()


def test_partial_dates_and_pageless_entries_are_checked(tmp_path):
    assert numero.partes("1913-11-28-2") == (1913, 11, 28, 2)
    assert numero.partes("2016-08-00", parcial=True) == (2016, 8, 0, 1)
    for bad, parcial in (("2016-08-00", False), ("2011-00-05", True), ("2011-13-00", True), ("1913-02-30", False)):
        with pytest.raises(ValueError):
            numero.partes(bad, parcial)
    # Y Drafod dates its issues to the day
    f = issue(tmp_path, "1913-11-28", "a", 1)
    d = json.loads((f / "numero.json").read_text())
    (f / "numero.json").write_text(json.dumps(d | {"fecha": "1913-11-00", "numero": "1913-11-00"}))
    with pytest.raises(ValueError):
        numero.load(f)
    # a web entry has no pages, and says where it is
    w = recorte(tmp_path, "2006-00-00", "Vistas del Valle", 0, formato="web")
    with pytest.raises(ValueError, match="needs its fuente_url"):
        numero.load(w)
    d = json.loads((w / "numero.json").read_text())
    (w / "numero.json").write_text(json.dumps(d | {"fuente_url": "https://web.archive.org/x", "original": "original.html"}))
    with pytest.raises(ValueError, match="original file missing"):
        numero.load(w)
    (w / "original.html").write_text("<p>x</p>")
    assert numero.load(w)["formato"] == "web"
    # an image entry needs its pages
    i = recorte(tmp_path, "1969-10-28", "Jornada", 0)
    with pytest.raises(ValueError, match="missing paginas"):
        numero.load(i)


def test_a_saved_copy_of_an_offline_source_is_credited_to_the_source():
    base = "https://web.archive.org/web/2024/"
    assert scan._source(base + "https://www.archivospatagonicos.cenpat-conicet.gob.ar/index.php/x?sf_culture=es")[1].startswith("Archivos patagónicos en red")
    assert scan._source(base + "http://eisteddfod.org.ar/")[1] == "Wayback Machine"


def test_a_translator_survives_reading_and_writing_the_file():
    a = numero.Articulo(n=1, titulo="Una nota", texto="Texto.", estado="traducido", lang="es", traductor="Ann Jones")
    texto = numero.to_markdown({"coleccion": "y-drafod", "fecha": "1913-11-28", "numero": "1913-11-28", "titulo": "Y Drafod", "paginas": []}, [a])
    assert "traductor=Ann_Jones" in texto
    assert numero.from_markdown(texto)[1][0].traductor == "Ann Jones"


def test_an_article_is_linked_to_the_editions_it_tells_about():
    import pytest
    from scripts.prensa.enlazar import enlazar
    texto = "---\nnumero: 1969-08-30\n---\n\n## Fiestas {#a3}\n@ p=2 tipo=noticia estado=transcrito lang=es\n\nTexto.\n\n## Otra {#a30}\n@ p=3 tipo=noticia estado=transcrito lang=es\n\nMás.\n"
    uno = enlazar(texto, 3, ["juventud/1969"])
    assert "lang=es ediciones=juventud/1969\n\nTexto." in uno and uno.count("ediciones=") == 1
    dos = enlazar(uno, 3, ["juventud/1969", "chubut/1969"])  # kept once, the new one added
    assert "ediciones=juventud/1969,chubut/1969\n" in dos
    assert numero.from_markdown(dos)[1][0].ediciones == ["juventud/1969", "chubut/1969"]
    for mal in ("y-drafod/1969", "juventud", "nada/1969"):
        with pytest.raises(ValueError):
            enlazar(texto, 3, [mal])
    with pytest.raises(ValueError):
        enlazar(texto, 4, ["juventud/1969"])
