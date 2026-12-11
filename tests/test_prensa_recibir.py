"""Filing a lender's paper copy of a press issue (scripts/prensa/recibir.py)."""
import json
from pathlib import Path

import pytest
from PIL import Image

from scripts.catalog import scan
from scripts.prensa import numero
from scripts.prensa.recibir import recibir, slug

STORE = Path(".prensa") / "Y_Drafod"


def photos(tmp_path: Path, n: int, tag="a") -> list[Path]:
    out = []
    for k in range(n):
        p = tmp_path / "in" / f"{tag}{k}.jpg"
        p.parent.mkdir(exist_ok=True)
        Image.new("RGB", (60, 90), (k * 20, 0, 0)).save(p)
        out.append(p)
    return out


def library_issue(archive: Path, fecha="1913-11-28") -> Path:
    folder = archive / STORE / fecha[:4] / f"{fecha}_4021959"
    folder.mkdir(parents=True)
    Image.new("RGB", (60, 90), "white").save(folder / "p01_1.jpg")
    (folder / "numero.json").write_text(json.dumps({"coleccion": "y-drafod", "fecha": fecha, "numero": fecha, "titulo": "Y Drafod",
        "fuente_url": "https://newspapers.library.wales/view/4021959", "obtenido": "2026-11-19", "derechos": "x", "prestador": None,
        "paginas": [{"archivo": "p01_1.jpg", "id": "1"}]}), encoding="utf-8")
    return folder


def test_a_new_issue_is_filed_with_its_lender_and_read_by_the_catalog(tmp_path):
    library_issue(tmp_path)
    d = recibir(tmp_path, "y-drafod", "1921-03-11", "Familia Morgan", photos(tmp_path, 3), hoy="2026-12-10")
    assert d["accion"] == "nuevo" and d["numero"] == "1921-03-11" and d["carpeta"] == tmp_path / STORE / "1921" / "1921-03-11_familia-morgan"
    meta = numero.load(d["carpeta"])
    assert meta["prestador"] == "Familia Morgan" and meta["titulo"] == "Y Drafod" and [p["archivo"] for p in meta["paginas"]] == ["p01.jpg", "p02.jpg", "p03.jpg"]
    item = next(i for i in scan.scan_numeros(tmp_path) if i.numero == "1921-03-11")
    assert item.source_label == "Aporte de Familia Morgan" and item.source_url is None and len(item.src_pages) == 3 and item.retrieved == "2026-12-10"


def test_an_issue_the_library_also_has_becomes_a_second_copy_not_a_second_issue(tmp_path):
    folder = library_issue(tmp_path)
    d = recibir(tmp_path, "y-drafod", "1913-11-28", "Familia Morgan", photos(tmp_path, 2), hoy="2026-12-10")
    assert d["accion"] == "copia" and d["numero"] == "1913-11-28" and d["carpeta"] == folder / "copias" / "familia-morgan"
    meta = numero.load(folder)
    assert meta["prestador"] is None and meta["copias"] == [{"prestador": "Familia Morgan", "obtenido": "2026-12-10", "carpeta": "copias/familia-morgan", "paginas": ["p01.jpg", "p02.jpg"]}]
    assert sorted(p.name for p in (folder / "copias" / "familia-morgan").iterdir()) == ["p01.jpg", "p02.jpg"]
    # still one issue for the catalog, shown from the first copy
    issues = scan.scan_numeros(tmp_path)
    assert [(i.numero, len(i.src_pages)) for i in issues] == [("1913-11-28", 1)]
    with pytest.raises(ValueError, match="already has a copy"):
        recibir(tmp_path, "y-drafod", "1913-11-28", "familia  Morgan", photos(tmp_path, 1, "b"))


def test_a_supplement_is_another_issue_of_the_day(tmp_path):
    library_issue(tmp_path)
    d = recibir(tmp_path, "y-drafod", "1913-11-28", "Familia Morgan", photos(tmp_path, 1), suplemento=True)
    assert d["accion"] == "suplemento" and d["numero"] == "1913-11-28-2"
    assert sorted(i.numero for i in scan.scan_numeros(tmp_path)) == ["1913-11-28", "1913-11-28-2"]


def test_it_refuses_what_it_cannot_file_and_a_dry_run_writes_nothing(tmp_path):
    ph = photos(tmp_path, 1)
    for bad in (dict(coleccion="chubut"), dict(fecha="1921-13-40"), dict(prestador=" "), dict(paginas=[]), dict(paginas=[tmp_path / "no.jpg"])):
        args = {"coleccion": "y-drafod", "fecha": "1921-03-11", "prestador": "Familia Morgan", "paginas": ph, **bad}
        with pytest.raises(ValueError):
            recibir(tmp_path, args["coleccion"], args["fecha"], args["prestador"], args["paginas"])
    d = recibir(tmp_path, "y-drafod", "1921-03-11", "Familia Morgan", ph, dry_run=True)
    assert d["accion"] == "nuevo" and not d["carpeta"].exists()
    assert slug("Familia Morgan (Bryn Gwyn)") == "familia-morgan-bryn-gwyn"


def test_in_a_many_paper_collection_each_clipping_names_its_paper(tmp_path):
    with pytest.raises(ValueError, match="name this one"):
        recibir(tmp_path, "recortes", "1954-11-26", "Meirion Griffiths", photos(tmp_path, 1))
    a = recibir(tmp_path, "recortes", "1954-11-26", "Meirion Griffiths", photos(tmp_path, 2), titulo="Jornada", hoy="2026-12-11")
    assert a["accion"] == "nuevo" and a["numero"] == "1954-11-26" and numero.load(a["carpeta"])["titulo"] == "Jornada"
    # another paper of the same day is another entry, not a second copy of Jornada
    b = recibir(tmp_path, "recortes", "1954-11-26", "Meirion Griffiths", photos(tmp_path, 1, "b"), titulo="El Regional", hoy="2026-12-11")
    assert b["numero"] == "1954-11-26-2" and numero.load(b["carpeta"])["titulo"] == "El Regional"
    # the same paper and day from someone else is a copy beside the first
    c = recibir(tmp_path, "recortes", "1954-11-26", "Otra persona", photos(tmp_path, 1, "c"), titulo="Jornada", hoy="2026-12-11")
    assert c["accion"] == "copia" and c["numero"] == "1954-11-26"
    # a day or month not printed is 00, here only
    d = recibir(tmp_path, "recortes", "2016-08-00", "Facebook", photos(tmp_path, 1, "d"), titulo="El Chubut", hoy="2026-12-11")
    assert d["numero"] == "2016-08-00"
    with pytest.raises(ValueError):
        recibir(tmp_path, "y-drafod", "1921-03-00", "Familia Morgan", photos(tmp_path, 1, "e"))
    assert {i.cabecera for i in scan.scan_numeros(tmp_path)} == {"Jornada", "El Regional", "El Chubut"}
