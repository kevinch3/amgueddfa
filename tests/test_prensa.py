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
