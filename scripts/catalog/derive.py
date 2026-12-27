"""Build low-res derivatives (WebP) and text excerpts for catalog items."""
import csv
import html
from html.parser import HTMLParser
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from PIL import Image, ImageOps

from .model import Item

PAGE_LONG, PAGE_Q = 1200, 70
# A newspaper page is dense small type: unreadable at 1200 px (the press, docs/reglas.md).
PRESS_LONG = 2000
# A clipping cut to its column is a strip, many times taller than wide: 2000 px of height would
# leave its type unreadable, so its width is what is limited.
STRIP_RATIO, STRIP_WIDTH = 2.5, 1200
THUMB_LONG, THUMB_Q = 320, 60
PDF_DPI = 110
EXCERPT_LEN = 600
TEXT_LEN = 20000  # private text.txt of restricted doc/web/table items

Image.MAX_IMAGE_PIXELS = None


def _save(im: Image.Image, dest: Path, long_side: int, quality: int) -> None:
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, "white")
        bg.paste(im, mask=im.getchannel("A"))
        im = bg
    elif im.mode != "RGB":
        im = im.convert("RGB")
    im = im.copy()
    im.thumbnail((long_side, long_side), Image.LANCZOS)
    im.save(dest, "WEBP", quality=quality, method=6)


def _save_press(im: Image.Image, page: Path, thumb: Path | None) -> None:
    im = ImageOps.exif_transpose(im)
    strip = im.height > STRIP_RATIO * im.width
    if strip and im.width > STRIP_WIDTH:
        im = im.resize((STRIP_WIDTH, round(im.height * STRIP_WIDTH / im.width)), Image.LANCZOS)
    _save(im, page, im.height if strip else PRESS_LONG, PAGE_Q)
    if thumb:  # a strip's thumbnail is its top, where the headline is
        _save(im.crop((0, 0, im.width, round(im.width * 1.5))) if strip else im, thumb, THUMB_LONG, THUMB_Q)


def _excerpt(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()[:EXCERPT_LEN]


def _long_text(text: str) -> str:
    """Readable text for text.txt: spaces collapsed, paragraph breaks kept."""
    lines = (re.sub(r"[ \t\f\v\u00a0]+", " ", ln).strip() for ln in text.replace("\r", "\n").split("\n"))
    out = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    return out[:TEXT_LEN].rstrip()


def _table_text(rows: list[dict]) -> str:
    if not rows:
        return ""
    cols = list(rows[0].keys())
    lines = [" | ".join(str(c or "") for c in cols)]
    for r in rows:
        lines.append(" | ".join(str(r.get(c) or "").replace("\n", " / ") for c in cols))
    return "\n".join(lines)


# Elements whose whole subtree is boilerplate (navigation, widgets, comments).
_SKIP_TAGS = {"script", "style", "head", "noscript", "nav", "header", "footer",
              "aside", "form", "iframe", "svg", "button", "select", "textarea"}
_VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
         "meta", "param", "source", "track", "wbr"}
_SKIP_ATTR = re.compile(
    r"(?i)^(?:.*comment.*|.*respond.*|.*reply.*|menu.*|.*-menu|sub-?menu|"
    r"widget.*|sidebar.*|.*breadcrumb.*|subheader|header.*|footer.*|top_bar.*|"
    r"share.*|social.*|navigation|nav|.*-nav|.*-nav-.*|nav-.*|.*related.*|"
    r".*searchform.*)$")
_BLOCK = {"p", "div", "li", "tr", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6",
          "br", "section", "article", "table", "ul", "ol", "dd", "dt", "blockquote"}
# Text-level comment-section markers: cut the excerpt at the first one
# (with any comment count right before it, e.g. "2 Comentarios").
_COMMENT_MARK = re.compile(
    r"(?i)(?:\d+\s+)?(?:comentarios|deja(?:r)? un comentario|leave a reply|"
    r"responder|commented on|comments)|\s(?:dice|says):")


_BR = "\x00"  # block boundary marker
_NAME_SPAN = 60  # a marker this close to its block start: drop the whole block


class _TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out: list[str] = []
        self.skip_tag: str | None = None
        self.skip_depth = 0

    def _skippable(self, tag, attrs) -> bool:
        if tag in _SKIP_TAGS:
            return True
        if tag in ("html", "body"):
            return False
        for k, v in attrs:
            if k in ("class", "id") and v and any(_SKIP_ATTR.match(t) for t in v.split()):
                return True
        return False

    def handle_starttag(self, tag, attrs):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth += 1
            return
        if tag not in _VOID and self._skippable(tag, attrs):
            self.skip_tag, self.skip_depth = tag, 1
            return
        if tag in _BLOCK:
            self.out.append(_BR)

    def handle_endtag(self, tag):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth -= 1
                if self.skip_depth == 0:
                    self.skip_tag = None
            return
        if tag in _BLOCK:
            self.out.append(_BR)

    def handle_data(self, data):
        if not self.skip_tag:
            self.out.append(data)


def _decode(b: bytes) -> str:
    try:
        return b.decode("utf-8")
    except UnicodeDecodeError:
        return b.decode("cp1252", errors="replace")


def _html_text(path: Path, keep_breaks: bool = False) -> str:
    p = _TextOnly()
    p.feed(_decode(path.read_bytes()))
    p.close()
    text = re.sub(r"[ \t\r\n\f\v]+", " ", "".join(p.out).replace("\u00a0", " "))
    m = _COMMENT_MARK.search(text)
    if m:
        cut = m.start()
        start = text.rfind(_BR, 0, cut)
        if start >= 0 and cut - start <= _NAME_SPAN:  # e.g. "<p>María López dice: …"
            cut = start
        text = text[:cut]
    if keep_breaks:  # block boundaries become line breaks (for text.txt)
        return re.sub(r"\s*\n\s*", "\n", text.replace(_BR, "\n")).strip()
    return re.sub(r"\s+", " ", text.replace(_BR, " ")).strip()


# Line breaks lost in the SQL->CSV export of the competition tables survive as
# literal "\r\n"/"\n" or as bare "rn"/"n" glued to the neighbouring words.
_L = r"[^\W\d_]"  # a letter
_CELL_FIXES = [
    (re.compile(r"\\r\\n|\\n|\r\n|\r"), "\n"),
    (re.compile(r"(?:rn){2,}"), "\n"),                       # "artesrnrnvisuales"
    (re.compile(rf"(?<!{_L})rn"), "\n"),                     # word-initial: " rn", ":rnNivel", "rna)"
    (re.compile(rf"(?<={_L})rn(?=[A-ZÁÉÍÓÚÑ0-9¿¡]|[\"“]+[¿¡]?[A-ZÁÉÍÓÚÑ])"), "\n"),  # "EisteddfodrnTrabajo"
    (re.compile(rf"(?<={_L})rn$"), ""),                       # trailing "Freyerrn"
    (re.compile(rf"(?:(?<=\s)|(?<=[.…:;]))n(?=\s|$|[a-z]\))"), "\n"),  # lone "n" from "\n"
]


def _demojibake(s: str) -> str:
    if "Ã" not in s and "Â" not in s:
        return s
    try:
        return s.encode("cp1252").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s


def clean_cell(v):
    if not isinstance(v, str):
        return v
    s = _demojibake(v)
    for rx, rep in _CELL_FIXES:
        s = rx.sub(rep, s)
    s = re.sub(r"[ \t]*\n\s*", "\n", s)
    s = re.sub(r"[ \t]{2,}", " ", s)
    return s.strip()


def _office_text(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in (".docx", ".pptx"):
        try:
            with zipfile.ZipFile(path) as z:
                names = sorted(n for n in z.namelist()
                               if re.match(r"(word/document|ppt/slides/slide\d+)\.xml$", n))
                parts = [re.sub(r"<[^>]+>", " ", z.read(n).decode("utf-8", "replace"))
                         for n in names]
            return html.unescape(" ".join(parts))
        except (zipfile.BadZipFile, KeyError):
            return ""
    cmd = ["xls2csv", str(path)] if ext == ".xls" else ["catdoc", "-w", str(path)]
    if shutil.which(cmd[0]):
        r = subprocess.run(cmd, capture_output=True, text=True, errors="replace")
        if r.returncode == 0:
            return r.stdout
    return ""


def _fresh(files: list[Path], src: Path) -> bool:
    mt = src.stat().st_mtime
    return bool(files) and all(f.exists() and f.stat().st_mtime >= mt for f in files)


def _pages_on_disk(d: Path) -> list[Path]:
    return sorted(d.glob("p[0-9][0-9]*.webp"))


def derive(item: Item, archive: Path, out_root: Path) -> Item:
    archive, out_root = Path(archive), Path(out_root)
    src = archive / item.src_path
    out = out_root / item.id

    def rel(p: Path) -> str:
        return p.relative_to(out_root).as_posix()

    if item.restricted:  # captions of restricted items may name participants
        item.note_public = ""

    if item.numero and not item.src_pages:  # a press entry saved from a web page: its text is its file in src/data/prensa
        item.pages, item.thumb, item.page_paths = 0, None, []
        return item

    if item.src_pages:  # a dated issue: one image per page, in order
        thumb = out / "thumb.webp"
        srcs = [archive / s for s in item.src_pages]
        pages = [out / f"p{n:02d}.webp" for n in range(1, len(srcs) + 1)]
        stale = _pages_on_disk(out) != pages or not all(_fresh([pg], s) for pg, s in zip(pages, srcs)) or not _fresh([thumb], srcs[0])
        if stale:
            tmp = out_root / f".tmp-{item.id}"
            shutil.rmtree(tmp, ignore_errors=True)
            tmp.mkdir(parents=True)
            try:
                for n, s in enumerate(srcs, 1):
                    with Image.open(s) as im:
                        _save_press(im, tmp / f"p{n:02d}.webp", tmp / "thumb.webp" if n == 1 else None)
                shutil.rmtree(out, ignore_errors=True)
                tmp.rename(out)
            finally:
                shutil.rmtree(tmp, ignore_errors=True)
    elif item.formato == "image":
        thumb, page = out / "thumb.webp", out / "p01.webp"
        if not _fresh([thumb, page], src):
            tmp = out_root / f".tmp-{item.id}"
            shutil.rmtree(tmp, ignore_errors=True)
            tmp.mkdir(parents=True)
            try:
                with Image.open(src) as im:
                    _save(im, tmp / "p01.webp", PAGE_LONG, PAGE_Q)
                    _save(im, tmp / "thumb.webp", THUMB_LONG, THUMB_Q)
                shutil.rmtree(out, ignore_errors=True)
                tmp.rename(out)
            finally:
                shutil.rmtree(tmp, ignore_errors=True)
        pages = [page]
    elif item.formato == "pdf":
        thumb = out / "thumb.webp"
        pages = _pages_on_disk(out)
        if not _fresh([thumb, *pages], src):
            tmp = out_root / f".tmp-{item.id}"
            shutil.rmtree(tmp, ignore_errors=True)
            tmp.mkdir(parents=True)
            try:
                r = subprocess.run(["pdftoppm", "-r", str(PDF_DPI), "-png", str(src),
                                    str(tmp / "pg")], capture_output=True, text=True,
                                   errors="replace")
                if r.returncode != 0:
                    raise RuntimeError(f"pdftoppm failed (exit {r.returncode}): {r.stderr.strip()}")
                rendered = sorted(tmp.glob("pg-*.png"))
                if not rendered:
                    raise RuntimeError("pdftoppm produced no pages")
                for n, png in enumerate(rendered, 1):
                    with Image.open(png) as im:
                        _save(im, tmp / f"p{n:02d}.webp", PAGE_LONG, PAGE_Q)
                        if n == 1:
                            _save(im, tmp / "thumb.webp", THUMB_LONG, THUMB_Q)
                    png.unlink()
                shutil.rmtree(out, ignore_errors=True)
                tmp.rename(out)
            finally:
                shutil.rmtree(tmp, ignore_errors=True)
            pages = _pages_on_disk(out)
    else:
        item.pages, item.thumb, item.page_paths = 0, None, []
        text_file = out / "text.txt"
        if item.restricted and _fresh([text_file], src):
            item.text_excerpt, item.table = None, None
            return item
        full = ""
        if item.formato == "doc":
            raw = _office_text(src)
            item.text_excerpt = _excerpt(raw) or None
            full = _long_text(raw)
        elif item.formato == "web":
            item.text_excerpt = _excerpt(_html_text(src)) or None
            if item.restricted:
                full = _long_text(_html_text(src, keep_breaks=True))
        elif item.formato == "table":
            with open(src, newline="", encoding="utf-8-sig", errors="replace") as f:
                item.table = [{clean_cell(k): clean_cell(v) for k, v in row.items()}
                              for row in csv.DictReader(f)]
            full = _long_text(_table_text(item.table))
        if item.restricted:
            # Extracted text must never reach the public catalog; admins read it
            # privately from text.txt (restricted bucket) before releasing it.
            item.text_excerpt, item.table = None, None
            if full:
                out.mkdir(parents=True, exist_ok=True)
                tmp = out / ".text.txt.tmp"
                tmp.write_text(full + "\n", encoding="utf-8")
                tmp.replace(text_file)
            else:
                text_file.unlink(missing_ok=True)
        return item

    item.pages = len(pages)
    item.thumb = rel(thumb)
    item.page_paths = [rel(p) for p in pages]
    if pages:
        with Image.open(pages[0]) as im:  # reads the header only
            item.page_size = list(im.size)
    return item
