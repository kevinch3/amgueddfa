import json

from scripts.backup.propios import add, backup_stems


def _index(backup):
    (backup / "videos/C/2018").mkdir(parents=True)
    (backup / "INDEX.tsv").write_text("id\tfile\nAAAAAAAAAAA\tC/2018/a_AAAAAAAAAAA.mp4\n", encoding="utf-8")


def test_backup_stems_reads_both_indexes(tmp_path):
    b = tmp_path / "backup"
    _index(b)
    assert backup_stems(b) == {"AAAAAAAAAAA": b / "videos/C/2018/a_AAAAAAAAAAA"}
    (b / "propios").mkdir()
    (b / "propios/INDEX.tsv").write_text("id\tfile\tfestival\tyear\n0123456789ab\t0123456789ab/0123456789ab.mp4\tEisteddfod_del_Chubut\t2006\n",
                                         encoding="utf-8")
    assert backup_stems(b) == {"AAAAAAAAAAA": b / "videos/C/2018/a_AAAAAAAAAAA",
                               "0123456789ab": b / "propios/0123456789ab/0123456789ab"}


def test_add_files_a_video_once_and_leaves_the_youtube_index_alone(tmp_path):
    b = tmp_path / "backup"
    _index(b)
    before = (b / "INDEX.tsv").read_bytes()
    src = tmp_path / "in"
    src.mkdir()
    (src / "v.mp4").write_bytes(b"old")
    (src / "w.json").write_text('{"language": "es", "segments": []}', encoding="utf-8")
    stem = add(b, "0123456789ab", "Eisteddfod_del_Chubut", 2006, {".mp4": src / "v.mp4", ".whisper.json": src / "w.json"})
    assert stem == b / "propios/0123456789ab/0123456789ab"
    (src / "v.mp4").write_bytes(b"new")
    add(b, "0123456789ab", "Eisteddfod_del_Chubut", 2006, {".mp4": src / "v.mp4"})
    rows = (b / "propios/INDEX.tsv").read_text(encoding="utf-8").splitlines()
    assert rows == ["id\tfile\tfestival\tyear", "0123456789ab\t0123456789ab/0123456789ab.mp4\tEisteddfod_del_Chubut\t2006"]
    assert (b / "propios/0123456789ab/0123456789ab.mp4").read_bytes() == b"new"
    assert json.loads((b / "propios/0123456789ab/0123456789ab.whisper.json").read_text())["language"] == "es"
    assert (b / "INDEX.tsv").read_bytes() == before
