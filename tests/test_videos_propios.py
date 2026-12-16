import hashlib
import json
import shutil
import subprocess

import pytest

from scripts import videos_propios as vp

ES = {"id": "MOV01266", "model": "turbo", "language": "es", "duration": 20.0,
      "segments": [{"s": 0.0, "e": 16.92, "text": "Voy a cantar un guayno.", "lp": -0.43, "ns": 0.0, "cr": 1.1}]}
CY = {"id": "MOV01266", "model": "techiaith", "language": "cy", "duration": 20.0,
      "segments": [{"s": 1.0, "e": 3.0, "text": "Diolch yn fawr", "lp": -0.2}]}


def test_video_id_is_the_files_sha256_prefix(tmp_path):
    f = tmp_path / "x.mpg"
    f.write_bytes(b"clip bytes")
    assert vp.video_id(f) == hashlib.sha256(b"clip bytes").hexdigest()[:12]


def test_transcode_and_poster_commands(tmp_path):
    cmd = vp.transcode_cmd(tmp_path / "a.MPG", tmp_path / "video.mp4")
    for x in ("libx264", "-crf", "23", "-profile:v", "main", "aac", "96k", "+faststart"):
        assert x in cmd
    assert cmd[-1] == str(tmp_path / "video.mp4")
    p = vp.poster_cmd(tmp_path / "a.MPG", tmp_path / "poster.webp", 23.4)
    assert "23.4" in p and p[-1].endswith(".webp")


def test_whisper_files_shapes():
    out = vp.whisper_files(ES, CY)
    assert out[".whisper.json"] == {"language": "es", "segments": [[0.0, 16.92, "Voy a cantar un guayno."]]}
    assert out[".whisper-es.json"] == {"segments": [{"s": 0.0, "e": 16.92, "text": "Voy a cantar un guayno."}]}
    assert out[".cy-techiaith.json"] == CY


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")
def test_run_without_upload_files_the_video_in_the_backup(tmp_path, monkeypatch):
    archive = tmp_path / "archive"
    orig = archive / "Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV01266.MPG"
    orig.parent.mkdir(parents=True)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=160x120:rate=25", "-f", "lavfi",
                    "-i", "sine=frequency=440", "-t", "1", "-c:v", "mpeg1video", "-c:a", "mp2", "-f", "mpeg", str(orig)], check=True)
    vid = vp.video_id(orig)
    reg = tmp_path / "VIDEOS_PROPIOS.tsv"
    reg.write_text("id\tfestival\tyear\tkind\ttitle\tauthor\tdate\tfile\tduration\trights\tnotes\n"
                   f"{vid}\tEisteddfod_del_Chubut\t2006\tactuacion\tDúo\tR\t2006-10-28\t"
                   "Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV01266.MPG\t1\t©\t\n", encoding="utf-8")
    whisper = tmp_path / "w"
    for lang, d in (("es", ES), ("cy", CY)):
        (whisper / f"out-{lang}").mkdir(parents=True)
        (whisper / f"out-{lang}/MOV01266.json").write_text(json.dumps(d), encoding="utf-8")
    backup = tmp_path / "backup"
    backup.mkdir()
    calls = []
    monkeypatch.setattr(vp, "upload", lambda *a, **k: calls.append(a))
    assert vp.main(["run", "--registry", str(reg), "--archive", str(archive), "--whisper", str(whisper),
                    "--backup", str(backup), "--no-upload"]) == 0
    d = backup / "propios" / vid
    assert (d / f"{vid}.mp4").stat().st_size > 0
    assert (d / f"{vid}.orig.MPG").read_bytes() == orig.read_bytes()
    assert json.loads((d / f"{vid}.whisper.json").read_text())["language"] == "es"
    assert (d / f"{vid}.cy-techiaith.json").exists() and (d / f"{vid}.whisper-es.json").exists()
    assert f"{vid}\t{vid}/{vid}.mp4" in (backup / "propios/INDEX.tsv").read_text()
    assert calls == []


def test_run_refuses_a_registry_id_that_is_not_the_files_hash(tmp_path):
    archive = tmp_path / "archive"
    (archive / "x").mkdir(parents=True)
    (archive / "x/a.MPG").write_bytes(b"bytes")
    reg = tmp_path / "VIDEOS_PROPIOS.tsv"
    reg.write_text("id\tfestival\tyear\tkind\ttitle\tauthor\tdate\tfile\tduration\trights\tnotes\n"
                   "0123456789ab\tEisteddfod_del_Chubut\t2006\tactuacion\tt\tR\t\tx/a.MPG\t1\t©\t\n", encoding="utf-8")
    (tmp_path / "backup").mkdir()
    with pytest.raises(SystemExit, match="0123456789ab"):
        vp.main(["run", "--registry", str(reg), "--archive", str(archive), "--whisper", str(tmp_path),
                 "--backup", str(tmp_path / "backup"), "--no-upload"])


def test_the_url_check_names_itself():
    # Cloudflare answers 403 to Python's default user agent.
    r = vp.check_request("https://media.amgueddfa.org/video/x/video.mp4")
    assert r.get_header("User-agent", "").startswith("amgueddfa") and r.get_header("Range") == "bytes=0-0"


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")
def test_a_clip_marked_without_transcription_gets_no_text_files(tmp_path, monkeypatch):
    # Whisper invents words over choral singing: such a clip is published with no transcription at all.
    archive = tmp_path / "archive"
    orig = archive / "Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV01282.MPG"
    orig.parent.mkdir(parents=True)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=160x120:rate=25", "-f", "lavfi",
                    "-i", "sine=frequency=440", "-t", "1", "-c:v", "mpeg1video", "-c:a", "mp2", "-f", "mpeg", str(orig)], check=True)
    vid = vp.video_id(orig)
    reg = tmp_path / "VIDEOS_PROPIOS.tsv"
    reg.write_text("id\tfestival\tyear\tkind\ttitle\tauthor\tdate\tfile\tduration\trights\tnotes\ttranscripcion\n"
                   f"{vid}\tEisteddfod_del_Chubut\t2006\tactuacion\tCoro\tR\t2006-10-28\t"
                   "Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV01282.MPG\t1\t©\t\tno\n", encoding="utf-8")
    backup = tmp_path / "backup"
    backup.mkdir()
    assert vp.main(["run", "--registry", str(reg), "--archive", str(archive), "--whisper", str(tmp_path / "none"),
                    "--backup", str(backup), "--no-upload"]) == 0
    names = sorted(p.name for p in (backup / "propios" / vid).iterdir())
    assert names == [f"{vid}.mp4", f"{vid}.orig.MPG", f"{vid}.poster.webp"]
