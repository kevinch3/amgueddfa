"""Clean phone photos of paper before filing: cut to the page, turn upright, straighten, even out the light.

  python3 -I .claude/skills/paper-photos/clean.py jobs.json out_dir

jobs.json maps an output name to one job (boxes are x0, y0, x1, y1 in the photo as it arrived):

  {"1980_01_tapa":   {"src": "/abs/photo.jpg", "crop": [0, 340, 850, 1500]},
   "1981_03_lista":  {"src": "/abs/spread.jpg", "crop": [0, 0, 900, 1510], "turn": 90, "trim": true},
   "1983_p1":        {"src": "/abs/page.jpg", "strips": [[0, 280, 900, 398], [0, 735, 900, 1250]], "win": 41},
   "1983_p3":        {"src": "/abs/page.jpg", "crop": [0, 335, 862, 1258], "blank": [[0, 318, 284, 923]],
                      "win": 41, "deskew": false}}

  crop    the page (default: the whole photo)
  strips  instead of crop: boxes stacked top to bottom, to keep the parts of a newspaper page that belong
  turn    degrees counter-clockwise (90 for a spread photographed sideways)
  trim    after turning, drop dark margins (the table around the paper)
  win     size of the light-evening window; 15 for typed pages, about 41 for a page with photographs
  deskew  false to leave the angle alone (pages with large photographs fool the estimate)
  blank   boxes painted paper-white in the finished image (another article, an advertisement)

Writes out_dir/<name>.jpg. Needs Pillow and numpy only.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

PAPER = (242, 242, 242)


def skew(gray: Image.Image) -> float:
    """The angle that makes the text lines level: the rotation whose row-by-row ink count is sharpest."""
    g = gray.resize((gray.width // 2, gray.height // 2))
    best, angle = -1.0, 0.0
    for a in np.arange(-6, 6.01, 0.25):
        r = np.asarray(g.rotate(a, fillcolor=255), dtype=np.float32)
        ink = (r < 140).sum(axis=1).astype(np.float32)
        v = float(((ink[1:] - ink[:-1]) ** 2).sum())
        if v > best:
            best, angle = v, float(a)
    return angle


def flat(im: Image.Image, win: int) -> Image.Image:
    """Divide each colour by its own blurred background: shadows and the paper's tint go, ink colours stay."""
    a = np.asarray(im, dtype=np.float32)
    chans = []
    for c in im.split():
        small = c.resize((max(1, im.width // 4), max(1, im.height // 4)))
        b = small.filter(ImageFilter.MaxFilter(win)).filter(ImageFilter.GaussianBlur(win))
        chans.append(np.asarray(b.resize(im.size, Image.BILINEAR), dtype=np.float32))
    bg = np.stack(chans, axis=-1)
    return Image.fromarray(np.clip(a / np.maximum(bg, 40) * PAPER[0], 0, 255).astype(np.uint8))


def trim(im: Image.Image) -> Image.Image:
    g = np.asarray(im.convert("L"), dtype=np.float32)
    cols = np.where(np.median(g, axis=0) > 95)[0]
    rows = np.where(np.median(g, axis=1) > 95)[0]
    return im.crop((int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1))


def clean(job: dict) -> tuple[Image.Image, float]:
    src = Image.open(job["src"]).convert("RGB")
    if job.get("strips"):
        parts = [src.crop(tuple(b)) for b in job["strips"]]
        im = Image.new("RGB", (max(p.width for p in parts), sum(p.height for p in parts)), PAPER)
        y = 0
        for p in parts:
            im.paste(p, (0, y))
            y += p.height
    else:
        im = src.crop(tuple(job["crop"])) if job.get("crop") else src
    if job.get("turn"):
        im = im.rotate(job["turn"], expand=True)
    if job.get("trim"):
        im = trim(im)
    out = flat(im, job.get("win", 15))
    angle = skew(out.convert("L")) if job.get("deskew", True) else 0.0
    if abs(angle) >= 0.25:
        out = out.rotate(angle, resample=Image.BICUBIC, fillcolor=PAPER)
    out = ImageOps.autocontrast(out, cutoff=(0.5, 0), preserve_tone=True)
    for box in job.get("blank", []):
        out.paste(PAPER, tuple(box))
    return out, angle


def main(argv: list[str]) -> int:
    jobs = json.loads(Path(argv[0]).read_text())
    out = Path(argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name, job in jobs.items():
        im, angle = clean(job)
        im.save(out / f"{name}.jpg", quality=92)
        print(name, im.size, "angle", angle)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
