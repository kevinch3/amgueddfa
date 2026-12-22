"""Fetch, SHA-256 verify, and upload Piper TTS ONNX artifacts to Cloudflare R2.

    python3 -m scripts.tts_upload            # dry-run (default)
    python3 -m scripts.tts_upload --upload   # download, verify SHA-256, upload to r2:amgueddfa-media/tts

Strictly downloads ONLY `.onnx` and `.onnx.json` artifacts; `.ckpt` Pickle training
checkpoints are never fetched or uploaded.
"""
from __future__ import annotations

import argparse
import hashlib
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from dataclasses import dataclass
from pathlib import Path

REMOTE = "r2:amgueddfa-media/tts"
CACHE = "Cache-Control: public, max-age=31536000, immutable"


@dataclass(frozen=True)
class VoiceArtifact:
    voice_id: str
    onnx_url: str
    config_url: str
    onnx_rel: str
    config_rel: str
    sha256: str
    size_bytes: int


VOICES: tuple[VoiceArtifact, ...] = (
    VoiceArtifact(
        voice_id="cy_GB-bu_tts",
        onnx_url="https://huggingface.co/techiaith/cy_GB-bu_tts/resolve/main/cy_GB-bu_tts.onnx",
        config_url="https://huggingface.co/techiaith/cy_GB-bu_tts/resolve/main/cy_GB-bu_tts.onnx.json",
        onnx_rel="cy_GB-bu_tts/cy_GB-bu_tts.onnx",
        config_rel="cy_GB-bu_tts/cy_GB-bu_tts.onnx.json",
        sha256="13511d46f195733c36f5e443be34c0c0dcaf3f43c7e0f8ecd9a1808107e44ac9",
        size_bytes=77_061_326,
    ),
    VoiceArtifact(
        voice_id="es_AR-daniela-high",
        onnx_url="https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_AR/daniela/high/es_AR-daniela-high.onnx",
        config_url="https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_AR/daniela/high/es_AR-daniela-high.onnx.json",
        onnx_rel="es_AR-daniela-high/es_AR-daniela-high.onnx",
        config_rel="es_AR-daniela-high/es_AR-daniela-high.onnx.json",
        sha256="7ceb1fc0dab349418c5b54a639ae9ee595212d7c9ea422220d8419163d5cc985",
        size_bytes=114_199_011,
    ),
)


def is_safe_artifact(path: str) -> bool:
    """Allow only ONNX inference weights and JSON config files (never .ckpt Pickle files)."""
    return path.endswith(".onnx") or path.endswith(".onnx.json")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def upload_cmds(src_dir: Path, remote: str = REMOTE) -> list[list[str]]:
    cmds: list[list[str]] = []
    for v in VOICES:
        for rel in (v.onnx_rel, v.config_rel):
            if not is_safe_artifact(rel):
                raise ValueError(f"Unsafe artifact path: {rel}")
            cmds.append(["rclone", "copyto", str(src_dir / rel), f"{remote}/{rel}", "--header-upload", CACHE])
    return cmds


def _download(url: str, dst: Path) -> None:
    if not is_safe_artifact(dst.name):
        raise ValueError(f"Refusing non-ONNX artifact: {dst.name}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as resp, dst.open("wb") as out:
        shutil.copyfileobj(resp, out, length=1 << 20)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--upload", action="store_true", help="Actually download, verify, and upload to R2")
    ap.add_argument("--remote", default=REMOTE, help="rclone destination remote/prefix")
    args = ap.parse_args(argv)

    if not args.upload:
        print("Dry run (--upload not passed). Planned artifacts:")
        for v in VOICES:
            print(f"  - {v.voice_id}: {v.onnx_rel} ({v.size_bytes} B, sha256={v.sha256[:12]}...)")
            print(f"    -> {args.remote}/{v.onnx_rel}")
            print(f"    -> {args.remote}/{v.config_rel}")
        return 0

    if shutil.which("rclone") is None:
        print("ERROR: rclone not found in PATH", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory(prefix="amg-tts-") as tmp:
        tmp_dir = Path(tmp)
        for v in VOICES:
            onnx_dst = tmp_dir / v.onnx_rel
            cfg_dst = tmp_dir / v.config_rel
            print(f"Downloading {v.voice_id}...")
            _download(v.config_url, cfg_dst)
            _download(v.onnx_url, onnx_dst)
            digest = sha256_file(onnx_dst)
            if digest != v.sha256:
                raise RuntimeError(f"SHA-256 mismatch for {v.voice_id}: expected {v.sha256}, got {digest}")
            print(f"Verified {v.voice_id} SHA-256 ({digest[:12]}...)")

        for cmd in upload_cmds(tmp_dir, args.remote):
            print("Running:", " ".join(cmd))
            subprocess.run(cmd, check=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
