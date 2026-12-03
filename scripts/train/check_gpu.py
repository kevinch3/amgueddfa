"""What this machine can train with: GPU name, memory, and whether half precision works.

    python -m scripts.train.check_gpu
"""
from __future__ import annotations

import json
import shutil
import subprocess


def report() -> dict:
    out: dict = {"nvidia_smi": shutil.which("nvidia-smi") is not None}
    if out["nvidia_smi"]:
        q = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total,memory.used", "--format=csv,noheader"],
                           capture_output=True, text=True).stdout.strip()
        out["gpus"] = q.splitlines()
    try:
        import torch
        out["torch"] = torch.__version__
        out["cuda"] = torch.cuda.is_available()
        if out["cuda"]:
            out["device"] = torch.cuda.get_device_name(0)
            out["memory_gb"] = round(torch.cuda.get_device_properties(0).total_memory / 2**30, 1)
            with torch.autocast("cuda", dtype=torch.float16):
                out["fp16"] = bool((torch.ones(2, 2, device="cuda") @ torch.ones(2, 2, device="cuda")).sum() == 8)
    except ImportError:
        out["torch"] = None
    return out


if __name__ == "__main__":
    print(json.dumps(report(), indent=1))
