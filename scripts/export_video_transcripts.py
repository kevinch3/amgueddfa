"""Video transcriptions for the site's player, from the private video backup.

  python3 -m scripts.export_video_transcripts [BACKUP_ROOT]

Reads the backup (docs/backup.md: INDEX.tsv and, next to each video, YouTube's
.vtt files, .info.json and Whisper's .whisper.json) and writes one small file
per video of the site's list to public/transcripciones-video/<id>.json:

    {"src": "subida" | "youtube" | "whisper", "lang": "cy", "seg": [[12.3, "line"], ...]}

Which one: subtitles someone uploaded, else YouTube's automatic transcription in
the detected language (<lang>-orig), else Whisper's (Spanish only, filtered:
clean_whisper). Only Chubut and Trevelin:
Juventud and Mimosa sessions name children aloud (issue #29), their videos still
play without a transcription. Files of videos that no longer qualify are removed.
"""
from __future__ import annotations

import csv
import json
import os
import re
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from scripts.backup.propios import backup_stems
from scripts.align_lyrics import LETRAS, apply as apply_lyrics, credit, spans_for
from scripts.colecciones import VIDEO_TEXT
from scripts.video_corrections import apply_corrections

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "public" / "transcripciones-video"
OWN_ID = re.compile(r"^[0-9a-f]{12}$")  # a self-hosted video's id (scripts/videos_propios.py)
DEFAULT_BACKUP = Path(os.environ.get("AMG_BACKUP_ROOT") or Path.home() / "amgueddfa-backup")  # docs/backup.md
FESTIVALS = VIDEO_TEXT

# Whisper over music without words: a whole 30 s window with a word or two, stock phrases
# from its training subtitles, loops. Real speech comes in lines of a few seconds.
STOCK = re.compile(r"gracias por ver|suscr[ií]b|subt[ií]tulo|amara\.org|diolch am wylio|thanks for watching|^cymru[.!]?$"
                   r"|\bcc por\b|antarctica films", re.I)
LOOP = re.compile(r"\b(\w+)\b(?:\W+\1\b){2,}", re.I | re.U)
MIN_LINES, MIN_WORDS = 6, 40
# Whisper's Welsh (mostly singing) is often phonetic nonsense that no score here tells apart from
# the good ones: held in the backup until someone checks it (user decision 2026-11-19).
WHISPER_LANGS = {"es"}

# Quality gate (2026-11-20, after a Welsh Gorsedd video showed YouTube's "English" nonsense):
# automatic text is published only in Spanish, with at least 55% real Spanish words and 40 words.
SPANISH_DICT = Path("/usr/share/dict/spanish")
MIN_SPANISH_SHARE, MIN_TEXT_WORDS = 0.55, 40


def _fold(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def spanish_words() -> set[str]:
    if not SPANISH_DICT.exists():
        sys.exit(f"{SPANISH_DICT} missing (install the wspanish word list)")
    raw = SPANISH_DICT.read_bytes()
    try:
        text = raw.decode("utf-8")  # today's wspanish
    except UnicodeDecodeError:
        text = raw.decode("latin-1")  # older packages
    return {_fold(w.strip()) for w in text.splitlines() if w.strip()}


def useful(t: dict, words: set[str]) -> bool:
    """Whether a transcription is worth showing: the author's subtitles always; machine text
    (YouTube automatic, Whisper) only when it is Spanish and reads as Spanish."""
    if t.get("lang") != "es":  # nobody speaks English on stage: no English text, not even the author's
        return False
    if t["src"] == "subida":
        return True
    toks = [_fold(w) for _, line in t["seg"] for w in re.findall(r"[^\W\d_]+", re.sub(r"\[[^\]]*\]", "", line))]
    return len(toks) >= MIN_TEXT_WORDS and sum(w in words for w in toks) / len(toks) >= MIN_SPANISH_SHARE


# "Eisteddfod" as heard by YouTube and Whisper: Stedbot, Estéduo, Steadwood, Istedbot, "stad vot"…
# An invented word that sounds like it becomes Eisteddfod; a real Spanish word (estado, estero,
# estadio) only right before "del Chubut", never in "Santiago del Estero".
_SPLIT = re.compile(r"\b(?:[eiy]?s{1,2}t[ae]d|ist[ae]d)\s+[bv]o[tdl]?\b", re.I)
_CHUBUT = re.compile(r"\b(estados?|estero|estadio|estudo)(?=\s+del\s+ch[iu]but)", re.I)


# Real words that sound like it (missing from the base-form dictionary).
_NOT_IT = {"estetico", "estetica", "esteticas", "esternon", "estertor", "estertores", "estados", "estefan", "esteban",
           "estaba", "estaban", "estabas", "estabamos", "estara", "estaran", "estaras", "estare", "estaremos", "estio",
           "estadia", "estero", "estado", "estadio", "estudio", "estudios"}
# 1. The "-dfod" tail: st + vowel + d/t + b v w f g p (Stedbot, Steadwood, statbot, Istedvo, Steedgod).
_TAIL = re.compile(r"^(?:l|e|i|y|ei|is|es)?s{1,2}t[eai]+[dt]+[bvwfgp]")
# 2. Context: an "est…" word where "Eisteddfod" belongs (Estéduo, Estedo, esteo, Estadua, Estejo).
_EST = r"(?:[eiy]|ei|is|es|l)?s{1,2}t[eéaáií][^\W\d_]{0,9}"
_AFTER = re.compile(r"(?i)\b((?:comisi[oó]n|corona|presidente|asociaci[oó]n|premio|sesi[oó]n|edici[oó]n|organizadora|plata|sill[oó]n)\s+(?:del?|de\s+la)\s+)(" + _EST + r")\b")
_BEFORE = re.compile(r"(?i)(?<!santiago del )\b(" + _EST + r")(?=\s+(?:del\s+ch[iu]but|de\s+la\s+juventud|mimosa|trevelin)\b)")
_WORD = re.compile(r"\b[^\W\d_]{4,}\b(?!@)")
_ENDINGS = [("s", ""), ("es", ""), ("os", "o"), ("as", "a"), ("ido", "er"), ("ido", "ir"), ("ado", "ar"), ("ando", "ar")]


def _real_word(f: str, words: set[str]) -> bool:
    return f in words or f in _NOT_IT or any(f.endswith(e) and f[: -len(e)] + r in words for e, r in _ENDINGS)


def fix_eisteddfod(text: str, words: set[str]) -> str:
    """"Eisteddfod" as heard by YouTube and Whisper (Stedbot, Estéduo, Steadwood, "stad vot"…), written right."""
    text = _SPLIT.sub("Eisteddfod", text)
    text = _AFTER.sub(lambda m: m.group(1) + (m.group(2) if _real_word(_fold(m.group(2)), words) else "Eisteddfod"), text)
    misheard = {"estado", "estados", "estero", "estadio", "estudo"}
    text = _BEFORE.sub(lambda m: "Eisteddfod" if _fold(m.group(1)) in misheard or not _real_word(_fold(m.group(1)), words) else m.group(1), text)
    return _WORD.sub(lambda m: "Eisteddfod" if _fold(m.group(0)) != "eisteddfod" and _TAIL.match(_fold(m.group(0))) and not _real_word(_fold(m.group(0)), words) else m.group(0), text)


# Words Spanish speech recognition writes wrong in every one of these videos (b/v, s/z/c, ll/y, g/j; names
# the archive's own texts spell otherwise): folded form as heard -> (right spelling, is a name). Each was
# checked against every Spanish line of the published transcripts and then argued against by a second
# reviewer (2026-11-22). A name is always written as given; any other word keeps the case of the original.
# Applied to what the Spanish recognisers wrote (Welsh speech included) and to the Welsh model's Spanish
# lines; the Welsh model's Welsh lines and lyrics stay as they are.
TERM_FIXES: dict[str, tuple[str, bool]] = {
    # the Círculo Bárdico, its prizes and the people named at ceremonies
    "vardico": ("bárdico", False), "barbico": ("bárdico", False),
    "sampini": ("Zampini", True),  # Virgilio Zampini; María Alba (Mary) Zampini
    "nelsis": ("Nelcis", True),  # Nelcis Jones, jurado
    "ansor": ("Anzor", True),  # Magda Anzor
    "ciriol": ("Siriol", True),  # Her Siriol, Puerto Madryn
    "samarreno": ("Zamarreño", True), "soralla": ("Soraya", True),  # Cinthia Zamarreño, Soraya Griffiths
    "ejidio": ("Egidio", True),  # Museo Egidio Feruglio
    "amenus": ("Amoenus", True),  # the choir Locus Amoenus
    # Welsh as Spanish recognition writes it (never in a Welsh-model line or in Spanish): Ysgol Gerdd, y gerdd
    "gerd": ("gerdd", False), "gannu": ("ganu", False), "canni": ("canu", False), "brennin": ("brenin", False),
    # common words
    "evanista": ("ebanista", False), "dansa": ("danza", False), "competensia": ("competencia", False),
    "beredicto": ("veredicto", False), "seremonia": ("ceremonia", False), "associacion": ("asociación", False),
    "asosiacion": ("asociación", False), "consejal": ("concejal", False), "consejales": ("concejales", False),
    "grasias": ("gracias", False), "cansion": ("canción", False), "difisil": ("difícil", False),
    "ofresido": ("ofrecido", False), "prosesion": ("procesión", False), "chacarrera": ("chacarera", False),
    "pedaso": ("pedazo", False), "bendimia": ("vendimia", False), "sausal": ("sauzal", False),
    "calecita": ("calesita", False), "galeza": ("galesa", False), "tasita": ("tacita", False),
    "narcissos": ("narcisos", False), "sorvo": ("sorbo", False), "bozarron": ("vozarrón", False),
    "selta": ("celta", False), "silvido": ("silbido", False), "herizo": ("erizo", False), "sorro": ("zorro", False),
}
# Where the heard form is also a real name or word, only next to the words that tell it apart:
# (pattern with the heard word as group "w", right spelling, is a name).
TERM_FIXES_IN_CONTEXT: list[tuple[re.Pattern, str, bool]] = [
    # "veredicto" heard as the name Benedicto (21 of 22 Spanish lines, 2026-11-22)
    (re.compile(r"(?i)\b(?:el|un|al|del|este|pr[oó]ximo|su) (?P<w>benedicto)\b"), "veredicto", False),
    (re.compile(r"(?i)\b(?P<w>benedicto)(?= (?:de la )?competencia\b| dice\b)"), "veredicto", False),
    # the "noveles" category heard as Nobel's plural
    (re.compile(r"(?i)\b(?:categor[ií]a|libre) (?P<w>nobeles)\b"), "noveles", False),
    (re.compile(r"(?i)\b(?P<w>nobeles)(?= en el idioma\b| cantores\b)"), "noveles", False),
    # the musician Silvia Baldor
    (re.compile(r"(?i)\b(?:silvia|sylvia)(?: mar[ií]a)? (?P<w>valdor)\b"), "Baldor", True),
    # the choir Locus Amoenus, written as its name
    (re.compile(r"(?i)\b(?P<w>locus am(?:o?e|ø)nus)\b"), "Locus Amoenus", True),
    # the dance group Her Siriol (Herr Sidior, Herr Cidriol, Herr Sirion)
    (re.compile(r"(?i)\b(?P<w>herr? (?:siriol|sidior|cidriol|sirion))\b"), "Her Siriol", True),
]
_TERM = re.compile(r"[^\W\d_]+")


def _same_case(heard: str, new: str) -> str:
    if len(heard) > 1 and heard.isupper():
        return new.upper()
    return new[0].upper() + new[1:] if heard[0].isupper() else new


def fix_terms(text: str) -> str:
    for rx, new, name in TERM_FIXES_IN_CONTEXT:
        def in_context(m: re.Match, new=new, name=name) -> str:
            a, b = m.span("w")
            w = m.group("w")
            before = m.string[:a].rstrip()
            # a capital the misheard name brought ("el Benedicto") goes; one that starts a sentence stays
            starts = not before or before[-1] in ".!?¡¿:"
            right = new if name else _same_case(w if starts else w.lower(), new)
            return m.group(0)[: a - m.start()] + right + m.group(0)[b - m.start():]
        text = rx.sub(in_context, text)

    def one(m: re.Match) -> str:
        w = m.group(0)
        fix = TERM_FIXES.get(_fold(w))
        if not fix:
            return w
        new, name = fix
        return new if name else _same_case(w, new)
    return _TERM.sub(one, text)


TS = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})\s+-->(?:\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3}))?")
TAG = re.compile(r"<[^>]+>")


def seconds(h: str | None, m: str, s: str, ms: str) -> float:
    return int(h or 0) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000


def parse_vtt_timed(text: str) -> list[list]:
    """Cues as [[start, end, line], ...]: tags stripped, each line once.

    YouTube's automatic captions repeat the previous line in every cue (rolling
    two-line display) and carry per-word timing tags; a line is kept the first
    time it appears, with the start and end of the cue it first appears in.
    """
    out: list[list] = []
    recent: list[str] = []
    start = end = None
    for raw in text.replace("\r", "").split("\n"):
        if "-->" in raw:
            m = TS.search(raw)
            start = round(seconds(*m.groups()[:4]), 1) if m else None
            end = round(seconds(*m.groups()[4:]), 1) if m and m.group(6) else start
            continue
        if start is None:
            continue  # header (WEBVTT, Kind, Language) or a cue id
        line = re.sub(r"\s+", " ", TAG.sub("", raw)).strip()
        if not line or line in recent:
            continue
        out.append([start, end, line])
        recent = (recent + [line])[-2:]  # the rolling display repeats the last two lines
    return out


def parse_vtt(text: str) -> list[list]:
    """Cues as [[start, line], ...]: parse_vtt_timed without the end."""
    return [[s, line] for s, _, line in parse_vtt_timed(text)]


def pick(stem: Path) -> dict | None:
    """The transcription to publish for one backed-up video (its path without suffix)."""
    folder, name = stem.parent, stem.name
    vtts = {p.name[len(name) + 1:-4]: p for p in folder.glob(f"{glob_escape(name)}.*.vtt")}
    try:
        info = json.loads((folder / f"{name}.info.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        info = {}
    uploaded = [k for k in (info.get("subtitles") or {}) if k != "live_chat" and k in vtts]
    if uploaded:
        lang = sorted(uploaded, key=lambda k: (not k.startswith(("es", "cy")), k))[0]
        return {"src": "subida", "lang": lang.split("-")[0], "seg": parse_vtt(vtts[lang].read_text(encoding="utf-8"))}
    orig = [k for k in vtts if k.endswith("-orig")]
    if orig:
        k = sorted(orig)[0]
        return {"src": "youtube", "lang": k[:-5], "seg": parse_vtt(vtts[k].read_text(encoding="utf-8"))}
    w = folder / f"{name}.whisper.json"
    if w.exists():
        d = json.loads(w.read_text(encoding="utf-8"))
        if d.get("language") not in WHISPER_LANGS:
            return None
        seg = clean_whisper(d.get("segments", []))
        return {"src": "whisper", "lang": d.get("language", ""), "seg": seg} if seg else None
    return None


def clean_whisper_timed(segments: list) -> list:
    """Whisper's [start, end, text] segments worth publishing, as [start, end, text]; [] when too little is left."""
    out = []
    for start, end, text in segments:
        text = text.strip()
        words = len(text.split())
        if not words or STOCK.search(text) or LOOP.search(text):
            continue
        if end - start >= 25 and words / (end - start) < 0.5:
            continue
        out.append([round(float(start), 1), round(float(end), 1), text])
    if len(out) < MIN_LINES or sum(len(t.split()) for _, _, t in out) < MIN_WORDS:
        return []
    return out


def clean_whisper(segments: list) -> list:
    """Whisper's [start, end, text] segments worth publishing, as [start, text]; [] when too little is left."""
    return [[s, t] for s, _, t in clean_whisper_timed(segments)]


def glob_escape(name: str) -> str:
    return re.sub(r"([\[\]*?])", r"[\1]", name)


RECON = REPO / "data" / "reconstruccion"
APPROVED = REPO / "data" / "approved" / "contributions.json"


# Joining caption fragments into sentences (issue #97). YouTube's captions come in 2-5 s chunks with no
# punctuation ("de" / "tomando" / "quien"), and the reconstruction keeps their timing.
SENTENCE_END = re.compile(r"[.?!…»\"]\s*$")
MARKER = re.compile(r"^\s*[\[(][^\])]*[\])]\s*$")  # [música], (aplausos): always a line of their own
TRAILING_MARKERS = re.compile(r"(\s*[\[(][^\])]*[\])])+\s*$")  # "menos. [canto]": the sentence ends before the tag
# Whisper (Spanish and the Welsh model) starts each sentence or verse with a capital, often with no full stop
# before it: a capitalised Whisper fragment begins a new line.
WHISPER_SOURCES = ("whisper_es", "cy")
CAPITAL_START = re.compile(r"^[¿¡«\"'(]*[A-ZÁÉÍÓÚÑÜŴŶÂÊÎÔÛ]")
JOIN_GAP = 6.0     # s from one fragment's start to the next: 85% of continuations, measured on the published text
JOIN_WORDS = 20    # a joined line stays a readable subtitle
JOIN_SPAN = 15.0   # s from the line's first fragment to its last


def join_fragments(t: dict, spans: list[tuple[float, float]] | tuple = ()) -> dict:
    """A reconstruction with consecutive fragments of one sentence joined into one line (first time, the
    union of their sources). Lines are never joined across a sentence end (a full stop, or a capital that
    starts a Whisper fragment), a pause over JOIN_GAP, the same second (two subtitle lines), a change of
    language (a Welsh-model line vs a Spanish one), a lyric (the transcript's spans and `spans`, those
    declared in data/letras/videos.json: one verse per line) or a tag."""
    fu = t.get("fuentes")
    if not fu or len(fu) != len(t["seg"]):
        return t
    spans = [(l["desde"], l["hasta"]) for l in t.get("letras", [])] + list(spans)
    lyric = lambda time, f: "letra" in f or any(a <= time < b for a, b in spans)
    lang = lambda f: "cy" if "cy" in f else "es"
    seg, fuentes = [], []
    for (time, text), f in zip(t["seg"], fu):
        if seg:
            t0, prev = seg[-1]
            pf = fuentes[-1]
            whisper_start = any(x in f for x in WHISPER_SOURCES) and CAPITAL_START.match(text)
            if (not SENTENCE_END.search(TRAILING_MARKERS.sub("", prev)) and not MARKER.match(prev) and not MARKER.match(text)
                    and not whisper_start and time != prev_time
                    and time - prev_time <= JOIN_GAP and time - t0 <= JOIN_SPAN
                    and len(prev.split()) + len(text.split()) <= JOIN_WORDS
                    and lang(pf) == lang(f) and not lyric(t0, pf) and not lyric(time, f)):
                seg[-1] = [t0, f"{prev} {text}"]
                fuentes[-1] = pf + [x for x in f if x not in pf]
                prev_time = time
                continue
        seg.append([time, text])
        fuentes.append(list(f))
        prev_time = time
    return {**t, "seg": seg, "fuentes": fuentes}


# English is never published (the site is Spanish and Welsh). Bangor's model is Welsh *and English*, so it
# writes English songs sung in the hall as English: a Welsh-model line that reads as English is dropped.
EN_WORDS = set("""the and you your you're you'll are is was were be been being am i'm i'll i've i'd me my mine we we're our us they they're them their he he's him his she her it it's its this that these those with have has had having will would can can't could should shall must may might do does did don't doesn't didn't won't isn't aren't wasn't not no yes of to in on at for from by as but or if so than then there here where when what who whom which why how all any some every each just like know love lord oh go going gonna come came see saw say said tell told take let get got make made way day night time down up out over into about only never ever always little old man men woman sky water heart sing song dance free""".split())
# Common in English songs and speech, never Welsh or Spanish words (Chubut 2021 UW0GV9sicGs kept pop songs without them).
EN_WORDS |= set("""cannot now own yet myself yourself even stop back eyes run dark want wanting need true best friend feel still give look baby cry life world dream light again away home alone around through gone much very really thing something nothing everything people think thought because""".split())
CY_WORDS = set("""y yr ac yn ar am mae maen ein eich ei fy dy hi ni chi nhw efo gyda gan wedi bod roedd oedd hyn hon hwn sydd fel ond neu na nad dim mewn wrth dros heb rhwng hefyd iawn diolch croeso cymru cymraeg eisteddfod gorsedd""".split())
WELSH_SPELL = re.compile(r"ll|dd|ch|rh|ff|[ŵŷâêîôû]|wy|yw")
LATIN_WORD = re.compile(r"[a-zA-Zâêîôûŵŷ']+")
ENGLISH_I = re.compile(r"(?<![\w'])I(?![\w'])")

def is_english(text: str) -> bool:
    """True when a line is mostly English function words and shows little Welsh (words or spelling)."""
    w = LATIN_WORD.findall(text.lower())
    if len(w) < 4:
        return False
    # "I" counts only as a capital: Welsh writes its "i" (to, me) in lower case. And only next to other English:
    # Whisper capitalises the Welsh refrain "I Patagonia" too.
    en = sum(z in EN_WORDS for z in w)
    en += len(ENGLISH_I.findall(text)) if en else 0
    cy = sum(z in CY_WORDS for z in w) + sum(1 for z in w if z not in EN_WORDS and WELSH_SPELL.search(z))
    return en / len(w) >= 0.35 and en > 2 * cy


def drop_english(t: dict) -> dict:
    """The transcript without the Welsh-model lines that read as English."""
    fu = t.get("fuentes")
    if not fu or len(fu) != len(t["seg"]):
        return t
    keep = [i for i, ((_, x), f) in enumerate(zip(t["seg"], fu)) if not ("cy" in f and is_english(x))]
    return {**t, "seg": [t["seg"][i] for i in keep], "fuentes": [fu[i] for i in keep]}


# Telling a Welsh-model line's language from its words. The model writes Spanish speech as Spanish (Chubut
# 2021 UW0GV9sicGs has only its text: Whisper took the session for Welsh), so "heard by the Welsh model"
# is not "Welsh". Words both languages use (y, a, o, i, e, ni, un, da, pan, mi) and the ll/ch of Spanish spelling
# tell nothing; ñ and the acute accents do.
ES_WORDS = set("""el la los las lo le les de del que en por para con es son se no si sí al como más mas pero muy
ya este esta esto estos estas ese esa eso está están estaba fue era ser hay porque cuando donde todo todos toda
todas nos sobre entre hasta desde también tambien una unos unas su sus me te yo usted ustedes nosotros ahora
entonces bueno bien gracias muchas mucho muchísimas buenas noches tardes señor señora vamos aquí aqui así asi
qué cómo""".split())
CY_MARKERS = CY_WORDS - {"y", "ni"}
WELSH_ONLY_SPELL = re.compile(r"dd|ff|rh|[ŵŷâêîôû]|wy|yw")
SPANISH_SPELL = re.compile(r"[ñáéíóú]")
ANY_WORD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)?")


def _welsh_marker(z: str) -> bool:
    return z in CY_MARKERS or bool(WELSH_ONLY_SPELL.search(z))


def line_language(text: str, fuentes: list[str]) -> str:
    """A published line's language. A Welsh-model line is Spanish when its Spanish words outnumber its Welsh
    ones (words or spelling), else Welsh. A Spanish source's line is Spanish unless two or more Welsh words
    outnumber its Spanish ones: Spanish Whisper writes Welsh speech as Welsh too, with "en" for "yn" (769
    lines in 26 videos, 2026-11-22). There a capitalised word doesn't count, except the first: a Spanish
    announcement names Welsh choirs and chapels (Côr Ysgol Gerdd, Capel Bethel)."""
    words = ANY_WORD.findall(text)
    w = [z.lower() for z in words]
    es = sum(z in ES_WORDS or bool(SPANISH_SPELL.search(z)) for z in w)
    if "cy" in fuentes:
        cy = sum(_welsh_marker(z) for z in w)
        return "es" if es > cy else "cy"
    cy = sum(_welsh_marker(z.lower()) and (i == 0 or not z[0].isupper()) for i, z in enumerate(words))
    return "cy" if cy >= 2 and cy > es else "es"


def line_languages(t: dict) -> list[str] | None:
    """Every line's language (a lyric's comes from its text file, so it is left as the line's source says)."""
    fu = t.get("fuentes")
    if not fu or len(fu) != len(t["seg"]):
        return None
    # Welsh and Spanish passes compared in the rebuild: a Bangor line there won as Welsh. Its Bangor segments
    # without word times are taken as Welsh too, though they were not decided (rare: no words to compare).
    mezcla = t.get("mezcla")
    return [("cy" if "cy" in f else "es") if "letra" in f else "cy" if mezcla and f == ["cy"] else line_language(x, f)
            for (_, x), f in zip(t["seg"], fu)]


def with_term_fixes(t: dict) -> dict:
    """The transcript with TERM_FIXES applied to the lines a Spanish recogniser wrote, Welsh speech
    included, and to the Welsh model's Spanish lines; never to its Welsh lines or to lyrics."""
    langs = line_languages(t)
    if langs is None:
        return {**t, "seg": [[s, fix_terms(x)] for s, x in t["seg"]]} if t.get("lang") == "es" else t
    return {**t, "seg": [[s, x if "letra" in f or ("cy" in f and lang == "cy") else fix_terms(x)]
                         for (s, x), f, lang in zip(t["seg"], t["fuentes"], langs)]}


def main_language(t: dict) -> str:
    """The language most of a reconstruction's text is in, by length of its lines (line_language).
    Counting source lines instead lets YouTube's many short "Spanish" mishearings of Welsh outvote it
    (Chubut 2008 3u6cv4eV1IA was labelled castellano)."""
    langs = line_languages(t)
    if langs is None:
        return t.get("lang", "es")
    size = {"cy": 0, "es": 0}
    for (_, text), f, lang in zip(t["seg"], t["fuentes"], langs):
        if "letra" not in f:
            size[lang] += len(text)
    return max(size, key=size.get) if any(size.values()) else t.get("lang", "es")


def with_line_languages(t: dict, explicit: dict[int, str] | None = None) -> dict:
    """The transcript with `idiomas` (one per line) when the player's rule (a Welsh-model line is Welsh,
    any other the transcript's language) would label some line wrongly; without it otherwise.
    `explicit` (line index -> language) are languages a collaborator's correction set: they win over the
    recomputed ones, and are always written."""
    langs = line_languages(t)
    t = {k: v for k, v in t.items() if k != "idiomas"}
    if langs is None:
        return t
    for i, l in (explicit or {}).items():
        langs[i] = l
    default = ["cy" if "cy" in f else t["lang"] for f in t["fuentes"]]
    lyric = ["letra" in f for f in t["fuentes"]]
    if explicit or any(l != d and not y for l, d, y in zip(langs, default, lyric)):
        t["idiomas"] = langs
    return t


def approved_corrections(approved: Path) -> dict[str, list[dict]]:
    """The approved video_text contributions by video id; no file, no corrections."""
    if not approved.exists():
        return {}
    by_video: dict[str, list[dict]] = {}
    for row in json.loads(approved.read_text(encoding="utf-8")):
        if row.get("type") != "video_text":
            continue
        payload = row.get("payload")
        video = payload.get("video") if isinstance(payload, dict) else None
        vid = video.get("id") if isinstance(video, dict) else None
        if isinstance(vid, str):
            by_video.setdefault(vid, []).append(row)
    return by_video


STALE_HOURS = 24  # data/approved older than this was not merged from main lately


def stale_approved(approved: Path, now: float | None = None) -> str | None:
    """A warning when the approved data the export bakes is over a day old in this checkout: data/approved/stamp.json's
    age (the export workflow rewrites it with every change it commits to main), else the contributions file's. A
    worktree that has not merged main lately would put corrections an admin withdrew since back into the files."""
    stamp = approved.parent / "stamp.json"
    src = stamp if stamp.exists() else approved
    if not src.exists():
        return None
    hours = ((time.time() if now is None else now) - src.stat().st_mtime) / 3600
    if hours <= STALE_HOURS:
        return None
    return f"warning: data/approved is {int(hours)} h old: merge main before exporting video corrections"


def write_if_changed(p: Path, t: dict) -> None:
    """Writes t with a fresh `exportado` only when the file's content, apart from its `exportado`, differs."""
    body = json.dumps(t, ensure_ascii=False, separators=(",", ":"))
    if p.exists():
        try:
            old = {k: v for k, v in json.loads(p.read_text(encoding="utf-8")).items() if k != "exportado"}
            if json.dumps(old, ensure_ascii=False, separators=(",", ":")) == body:
                return
        except ValueError:
            pass
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    p.write_text(json.dumps({**t, "exportado": stamp}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def export(backup: Path, videos: list[dict], out: Path = OUT, words: set[str] | None = None, recon: Path = RECON, letras: Path = LETRAS,
           approved: Path = APPROVED, only: set[str] | None = None) -> dict:
    """`only`: export just these ids and leave every other file alone (a backup that holds only some videos)."""
    warning = stale_approved(approved)
    if warning:
        print(warning)
    corrections = approved_corrections(approved)
    sin_anclar_total = 0
    wanted = {v["id"] for v in videos if v["coleccion"] in FESTIVALS and (only is None or v["id"] in only)}
    stems = backup_stems(backup)  # YouTube videos (INDEX.tsv) and self-hosted ones (propios/INDEX.tsv)
    out.mkdir(parents=True, exist_ok=True)
    written = set()
    counts = {"subida": 0, "youtube": 0, "whisper": 0}
    for vid in sorted(wanted):
        if vid not in stems:
            continue
        rec = recon / f"{vid}.json"
        if rec.exists():
            # The reconstruction (scripts/reconstruct_videos.py) already chose and checked every line.
            t = {k: v for k, v in json.loads(rec.read_text(encoding="utf-8")).items() if k not in ("ventanas", "modelo")}
            if t.get("letras"):
                t["letras"] = credit(t["letras"], spans_for(vid, letras), letras)
            t = drop_english(t)
            if not t["seg"]:
                continue  # only English was heard: the video has no text
            t = join_fragments(t, [(sp["desde"], sp["hasta"]) for sp in spans_for(vid, letras)])
            t = with_term_fixes(t)
            explicit: dict[int, str] = {}
            rows = corrections.get(vid)
            if rows:
                t = {k: v for k, v in t.items() if k != "idiomas"}
                corregidas: list[int] = []
                t, ids, unplaced = apply_corrections(t, rows, corregidas)
                if ids:
                    t["correcciones"] = ids
                if unplaced:
                    t["sin_anclar"] = [{"id": u["id"], "t": u["cambio"].get("t") if isinstance(u["cambio"], dict) else None,
                                        "antes": u["cambio"].get("antes") if isinstance(u["cambio"], dict) else None,
                                        "motivo": u["motivo"]} for u in unplaced]
                    for u in t["sin_anclar"]:
                        print(f"sin anclar {vid} {u['t']} «{u['antes']}» (contribución {u['id']})")
                    sin_anclar_total += len(unplaced)
                # indices of the lines whose language a correction set (side channel of apply_corrections)
                explicit = {i: t["idiomas"][i] for i in corregidas}
            t["lang"] = main_language(t)
            t = {k: v for k, v in with_line_languages(t, explicit).items() if k != "mezcla"}
            p = out / f"{vid}.json"
            write_if_changed(p, t)
            written.add(vid)
            counts["reconstruida"] = counts.get("reconstruida", 0) + 1
            continue
        t = pick(stems[vid])
        if not t or not t["seg"] or (words is not None and not useful(t, words)):
            continue
        if words is not None:
            t["seg"] = [[s, fix_terms(fix_eisteddfod(x, words))] for s, x in t["seg"]]
        # Known lyrics of the pieces sung, in place of the automatic guesses (data/letras/).
        t = apply_lyrics(t, spans_for(vid, letras), letras)
        body = json.dumps(t, ensure_ascii=False, separators=(",", ":"))
        p = out / f"{vid}.json"
        if not p.exists() or p.read_text(encoding="utf-8") != body:
            p.write_text(body, encoding="utf-8")
        written.add(vid)
        counts[t["src"]] = counts.get(t["src"], 0) + 1
    removed = 0
    has_propios = (backup / "propios" / "INDEX.tsv").exists()
    for p in out.glob("*.json"):
        if p.stem in written or (only is not None and p.stem not in only):
            continue
        if OWN_ID.match(p.stem) and not has_propios:  # a backup without propios/ cannot speak for self-hosted clips
            continue
        p.unlink()
        removed += 1
    return {"written": len(written), "removed": removed, "sin_anclar": sin_anclar_total, **counts}


if __name__ == "__main__":
    # python3 -m scripts.export_video_transcripts [BACKUP] [--only ID ...]
    args = sys.argv[1:]
    only = set(args[args.index("--only") + 1:]) if "--only" in args else None
    args = args[: args.index("--only")] if "--only" in args else args
    backup = Path(args[0]) if args else DEFAULT_BACKUP
    if only is None and not (backup / "INDEX.tsv").exists():
        sys.exit(f"{backup}: no INDEX.tsv (backup not reachable?); a partial backup needs --only")
    videos = json.loads((REPO / "src" / "data" / "videos.json").read_text(encoding="utf-8"))["videos"]
    print(export(backup, videos, words=spanish_words(), only=only))
