import json

from scripts.export_videos import export

HEADER = "video_id\turl\tfestival\tyear\tyear_source\tkind\ttitle\tchannel\tchannel_id\tupload_date\tduration\tdoc_links\tthumb_path\tretrieved\n"


def row(vid, festival, year, kind="actuacion", title="t", source="titulo"):
    return f"{vid}\thttps://www.youtube.com/watch?v={vid}\t{festival}\t{year}\t{source}\t{kind}\t{title}\tCanal\t@c\t20150101\t60\t\tVideos/x.jpg\t2026-11-14\n"


def test_exports_core_festivals_with_year(tmp_path):
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER
                   + row("AAAAAAAAAAA", "Eisteddfod_del_Chubut", 2015, "ceremonia", "Silla")
                   + row("BBBBBBBBBBB", "Eisteddfod_de_la_Juventud", 2013)
                   + row("CCCCCCCCCCC", "Eisteddfod_de_Dolavon", 2015)
                   + row("DDDDDDDDDDD", "Eisteddfod_Mimosa", "")             # no year: no edition page
                   + row("EEEEEEEEEEE", "Eisteddfod_de_Trevelin", 2014, source="subida"),
                   encoding="utf-8")
    out = tmp_path / "videos.json"
    n = export(tsv, out)
    data = json.loads(out.read_text(encoding="utf-8"))
    assert n == 4
    assert [v["id"] for v in data["videos"]] == ["AAAAAAAAAAA", "CCCCCCCCCCC", "BBBBBBBBBBB", "EEEEEEEEEEE"]
    first = data["videos"][0]
    assert first == {"id": "AAAAAAAAAAA", "coleccion": "chubut",
                     "fecha": {"year": 2015, "inferred": False, "undated": False}, "kind": "ceremonia",
                     "title": "Silla", "channel": "Canal", "date": "2015-01-01", "tipo": "video", "formato": "video"}
    assert data["videos"][3]["fecha"]["inferred"] is True
    # Nothing from the local archive leaks: no paths, no retrieval bookkeeping.
    assert "Videos/" not in out.read_text(encoding="utf-8")


def test_trevelin_children_held_back_until_29(tmp_path):
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER
                   + row("AAAAAAAAAAA", "Eisteddfod_de_Trevelin", 2020, title="Eisteddfod Infantil Trevelin 2020 - x")
                   + row("BBBBBBBBBBB", "Eisteddfod_de_Trevelin", 2012, title="EISTEDDFOD JUVENIL TREVELIN 2012")
                   + row("CCCCCCCCCCC", "Eisteddfod_de_Trevelin", 2019, title="Eisteddfod de los niños Trevelin")
                   + row("DDDDDDDDDDD", "Eisteddfod_de_Trevelin", 2014, title="Eisteddfod de Trevelin 2014 - Coro")
                   # a competition category of the main festival, public before: stays
                   + row("EEEEEEEEEEE", "Eisteddfod_de_Trevelin", 2014, title="Eisteddfod Trevelin 2014 - Canción infantil"),
                   encoding="utf-8")
    out = tmp_path / "videos.json"
    assert export(tsv, out) == 2
    assert [v["id"] for v in json.loads(out.read_text(encoding="utf-8"))["videos"]] == ["DDDDDDDDDDD", "EEEEEEEEEEE"]


def test_any_trevelin_children_title_the_harvest_files_is_held_back(tmp_path):
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER
                   + row("AAAAAAAAAAA", "Eisteddfod_de_Trevelin", 2018, title="Eisteddfod para niños Trevelin 2018")
                   + row("BBBBBBBBBBB", "Eisteddfod_de_Trevelin", 2018, title="Trevelin infantil 2018 - recitado"),
                   encoding="utf-8")
    assert export(tsv, tmp_path / "videos.json") == 0


PROPIOS_HEADER = "id\tfestival\tyear\tkind\ttitle\tauthor\tdate\tfile\tduration\trights\tnotes\n"
RIGHTS = "© Raúl Horacio Comes; reproducida con permiso del autor"


def own(vid="0123456789ab", festival="Eisteddfod_del_Chubut", year="2006"):
    return (f"{vid}\t{festival}\t{year}\tactuacion\tCoro mixto\tRaúl Horacio Comes\t2006-10-28\t"
            f"Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV01281.MPG\t117.3\t{RIGHTS}\tnota privada\n")


def test_self_hosted_rows_join_the_list(tmp_path):
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER + row("AAAAAAAAAAA", "Eisteddfod_del_Chubut", 2015) + row("BBBBBBBBBBB", "Eisteddfod_del_Chubut", 2006),
                   encoding="utf-8")
    plain = tmp_path / "plain.json"
    export(tsv, plain, propios=tmp_path / "missing.tsv")
    reg = tmp_path / "VIDEOS_PROPIOS.tsv"
    reg.write_text(PROPIOS_HEADER + own(), encoding="utf-8")
    out = tmp_path / "videos.json"
    assert export(tsv, out, propios=reg) == 3
    vids = json.loads(out.read_text(encoding="utf-8"))["videos"]
    youtube = [v for v in vids if "src" not in v]
    assert youtube == json.loads(plain.read_text(encoding="utf-8"))["videos"]
    assert [v for v in vids if "src" in v] == [{
        "id": "0123456789ab", "coleccion": "chubut", "fecha": {"year": 2006, "inferred": False, "undated": False},
        "kind": "actuacion", "title": "Coro mixto", "channel": "Raúl Horacio Comes", "date": "2006-10-28",
        "tipo": "video", "formato": "video", "src": {"tipo": "propio", "duracion": 117}, "derechos": RIGHTS}]
    text = out.read_text(encoding="utf-8")
    assert "raul_comes" not in text and "nota privada" not in text  # archive paths and notes stay private


def test_a_missing_registry_changes_nothing(tmp_path):
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER + row("AAAAAAAAAAA", "Eisteddfod_del_Chubut", 2015), encoding="utf-8")
    a, b = tmp_path / "a.json", tmp_path / "b.json"
    export(tsv, a)
    export(tsv, b, propios=tmp_path / "none.tsv")
    assert a.read_text(encoding="utf-8") == b.read_text(encoding="utf-8")


def test_bad_registry_rows_are_refused(tmp_path):
    import pytest
    tsv = tmp_path / "VIDEOS.tsv"
    tsv.write_text(HEADER, encoding="utf-8")
    for bad, vid in [(own(vid="0123456789AB"), "0123456789AB"), (own(festival="Eisteddfod_X"), "0123456789ab"),
                     (own(year=""), "0123456789ab"), (own().replace(RIGHTS, ""), "0123456789ab")]:
        reg = tmp_path / "VIDEOS_PROPIOS.tsv"
        reg.write_text(PROPIOS_HEADER + bad, encoding="utf-8")
        with pytest.raises(SystemExit, match=vid):
            export(tsv, tmp_path / "o.json", propios=reg)
