"""One text form for scoring, whatever the source writes around the words.

Three sources mark their transcripts differently:
- our own checked clips and model output: plain text, `[Música]`-style tags;
- Bangor (Banc Trawsgrifiadau, Lleisiau Arfor): `*english words*`, `{dau|2}`, `<chwerthin>`;
- BangorTalk CHAT (the Patagonia corpus): `word@s:spa`, `[- spa]`, `xxx`, `&=laugh`, `[/]`, `(.)`.

`tokens()` gives the words to compare; `tagged()` gives each word with its language, for
counting the errors right after a switch.
"""
from __future__ import annotations

import re
import unicodedata

STYLES = ("plain", "bangor", "chat")

_APOS = str.maketrans({"’": "'", "‘": "'", "`": "'", "´": "'"})
_WORD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)*'?|\d+")
_CLITIC = re.compile(r"(?<=[^\W\d_])\s+'(?=(?:r|n|i|w|m|u|th|ch)\b)")   # Bangor's model writes "mae 'n" for "mae'n"
_SQUARE = re.compile(r"\[[^\]]*\]")
_ANGLE_TAG = re.compile(r"<[^<>\s]*>")           # <chwerthin>, <anadlu>: one token, no spaces
_BRACES = re.compile(r"\{([^{}|]*)\|[^{}]*\}")    # {dau|2} -> dau (what was said)
_STARS = re.compile(r"\*([^*]*)\*")

_CHAT_BULLET = re.compile(r"\x15[^\x15]*\x15")
_CHAT_PRECODE = re.compile(r"\[-\s*(\w+)\]")
_CHAT_DROP = re.compile(r"(?<!\S)&\S+|(?<!\S)\+\S*|\b(?:xxx|yyy|www)\b|\(\.+\)|\(\d[\d.:]*\)")
_CHAT_Y = re.compile(r"(?<=\w)\s+\(y\)(?=[nr]\b)")   # "o (y)n" is said, and written by the models, "o'n"
_CHAT_OMITTED = re.compile(r"\([^()\s]*\)")       # (be)cause -> cause
_CHAT_LANG = {"spa": "es", "cym": "cy", "eng": "en"}


def _words(text: str) -> list[str]:
    text = _CLITIC.sub("'", unicodedata.normalize("NFC", text).translate(_APOS).lower())
    return [w.strip("'") for w in _WORD.findall(text) if w.strip("'")]


def _chat_default(line: str, default: str) -> tuple[str, str]:
    m = _CHAT_PRECODE.search(line)
    if m:
        default = _CHAT_LANG.get(m.group(1), default)
    return _CHAT_PRECODE.sub(" ", line), default


def tagged(text: str, style: str = "plain", lang: str | None = None) -> list[tuple[str, str | None]]:
    """Words with the language each was spoken in. `lang` is the line's own language
    (`None` when unknown: plain text carries no marks, so every word gets `lang`)."""
    if style not in STYLES:
        raise ValueError(f"unknown style {style!r}")
    if style == "plain":
        return [(w, lang) for w in _words(_SQUARE.sub(" ", text))]
    if style == "bangor":
        base = lang or "cy"
        text = _ANGLE_TAG.sub(" ", _BRACES.sub(r"\1", text))
        out, pos = [], 0
        for m in _STARS.finditer(text):
            out += [(w, base) for w in _words(text[pos:m.start()])]
            out += [(w, "en") for w in _words(m.group(1))]
            pos = m.end()
        return out + [(w, base) for w in _words(text[pos:])]
    # CHAT main tier
    text, base = _chat_default(_CHAT_BULLET.sub(" ", text), lang or "cy")
    text = _CHAT_DROP.sub(" ", _SQUARE.sub(" ", text))
    text = _CHAT_OMITTED.sub("", _CHAT_Y.sub("'", text)).replace("<", " ").replace(">", " ")
    out = []
    for raw in text.split():
        word, _, mark = raw.partition("@")
        if mark and not mark.startswith("s"):
            continue                               # @o, @i…: sounds, not words
        code = mark[2:] if mark.startswith("s:") else ""
        if "&" in code or "+" in code:
            spoken = None                          # undetermined or mixed word: no language claimed
        elif code:
            spoken = _CHAT_LANG.get(code, None)
        elif mark == "s":
            spoken = "es" if base == "cy" else "cy"   # bare @s: the corpus's other language
        else:
            spoken = base
        out += [(w, spoken) for w in _words(word.replace("_", " "))]
    return out


def tokens(text: str, style: str = "plain") -> list[str]:
    return [w for w, _ in tagged(text, style)]
