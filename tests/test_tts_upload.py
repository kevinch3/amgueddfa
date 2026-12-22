from pathlib import Path

from scripts import tts_upload


def test_voices_only_allow_onnx_and_json():
    for v in tts_upload.VOICES:
        assert tts_upload.is_safe_artifact(v.onnx_rel)
        assert tts_upload.is_safe_artifact(v.config_rel)
        assert ".ckpt" not in v.onnx_url
        assert ".ckpt" not in v.config_url
    assert not tts_upload.is_safe_artifact("model.ckpt")
    assert not tts_upload.is_safe_artifact("weights.pkl")


def test_sha256_file_and_upload_cmds(tmp_path: Path):
    f = tmp_path / "sample.onnx"
    f.write_bytes(b"piper-test")
    assert len(tts_upload.sha256_file(f)) == 64

    cmds = tts_upload.upload_cmds(tmp_path, "r2:bucket/tts")
    assert len(cmds) == 4
    assert all(c[0] == "rclone" and c[1] == "copyto" for c in cmds)
    assert all(not c[3].endswith(".ckpt") for c in cmds)


def test_dry_run_exits_zero(capsys):
    rc = tts_upload.main([])
    assert rc == 0
    out = capsys.readouterr().out
    assert "Dry run" in out
    assert "cy_GB-bu_tts" in out
    assert "es_AR-daniela-high" in out
