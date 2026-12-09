"""A newspaper page cut into overlapping tiles a vision model can read at full size.

A page of Y Drafod is about 1970 x 2990 px with three or four columns of small type.
Shown whole it is shrunk until the type blurs. Three tall strips, each half the page
wide and a quarter page apart, hold every column whole in at least one strip whatever
the layout; two rows keep each tile's long side near 1,570 px, which is shown unshrunk.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from PIL import Image

COLS, ROWS = 3, 2
ROW_OVERLAP = 0.06  # of the page height: a line cut by the row edge is whole in the other row
QUALITY = 88


@dataclass(frozen=True)
class Tile:
    name: str  # "f1c2": row 1, strip 2
    box: tuple[int, int, int, int]
    where: str  # for the prompt: "top row, middle strip"


def grid(width: int, height: int) -> list[Tile]:
    """The tiles of a page, in reading order of rows; strips left to right."""
    strip = width // 2
    xs = [round(k * (width - strip) / (COLS - 1)) for k in range(COLS)]
    over = round(height * ROW_OVERLAP)
    band = height // ROWS
    names_c = ("left", "middle", "right")
    names_r = ("top", "bottom")
    out = []
    for r in range(ROWS):
        y0 = max(0, r * band - over)
        y1 = min(height, (r + 1) * band + over)
        for c in range(COLS):
            out.append(Tile(f"f{r + 1}c{c + 1}", (xs[c], y0, xs[c] + strip, y1), f"{names_r[r]} row, {names_c[c]} strip"))
    return out


def cut(image: Path, out: Path) -> list[tuple[Tile, Path]]:
    """Write the tiles of `image` into `out` (kept when already there) and return them with their files."""
    out.mkdir(parents=True, exist_ok=True)
    with Image.open(image) as im:
        im = im.convert("RGB")
        made = []
        for t in grid(*im.size):
            path = out / f"{t.name}.jpg"
            if not path.exists():
                im.crop(t.box).save(path, "JPEG", quality=QUALITY)
            made.append((t, path))
    return made
